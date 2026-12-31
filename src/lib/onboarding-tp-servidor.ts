import { contaInicialDemo, SQL_DEMO_NOVO_TP, type SimulacaoNovoTP } from "./demo-novo-tp";
import type { PoolClient } from "pg";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO } from "./demo";
import { obterProgressoConsultor } from "./progresso-consultor";
import { ErroOnboarding, faturacaoOnboarding, validarPedidoOnboarding, type DadosOnboarding, type EventoOnboarding, type PapelOnboarding, type TarefaOnboarding } from "./onboarding-tp";

export type AtorOnboarding = { email: string; admin?: false } | { admin: true };
const demo = EMAIL_PAINEL_DEMONSTRACAO;
const prefixoOnboarding = (tp: string) => `dashboard2027:onboarding:${tp}:evento:`;
const emailAtor = (ator: AtorOnboarding) => ator.admin ? "admin" : ator.email.trim().toLowerCase();
type Consulta = Pick<PoolClient, "query">;
interface Conta { simulacao?: SimulacaoNovoTP; email: string; nome: string; upline_email: string | null; inicio: string | null; vendas: string | null; atualizado_em: Date | null; nome_ator: string | null }
async function autorizar(ator: AtorOnboarding, q: Consulta = db(), bloquear = false, tp = demo): Promise<{ conta: Conta; papel: PapelOnboarding }> {
  const { rows } = await q.query<Conta>(`select tp.email, tp.nome, tp.upline_email, to_char(tp.data_registo, 'YYYY-MM-DD') as inicio,
    tp.vendas::text, tp.atualizado_em, ${SQL_DEMO_NOVO_TP} as simulacao, (select a.nome from equipa_afiliados a where a.email = $2) as nome_ator
    from equipa_afiliados tp where tp.email = $1 and ($3::boolean or (
      (tp.email = $2 or (tp.upline_email = $2 and tp.email <> $2))
      and exists(select 1 from equipa_afiliados a where a.email = $2)))${bloquear ? " for share of tp" : ""}`, [tp, emailAtor(ator), !!ator.admin]);
  if (!rows[0]) throw new ErroOnboarding("Este acompanhamento só está disponível ao próprio TP, ao seu upline direto atual e ao admin.", 403);
  return { conta: contaInicialDemo(tp, rows[0]).conta, papel: ator.admin ? "admin" : emailAtor(ator) === tp ? "tp" : "upline" };
}
export async function consultarOnboarding(ator: AtorOnboarding, cursor?: unknown, tp = demo): Promise<DadosOnboarding> {
  const PREFIXO = prefixoOnboarding(tp);
  if (cursor !== undefined && (!Number.isSafeInteger(cursor) || Number(cursor) < 1)) throw new ErroOnboarding("Página de histórico inválida.");
  const { conta, papel } = await autorizar(ator, db(), false, tp);
  const [eventos, tarefas, ponto, passos] = await Promise.all([
    db().query<{ valor: EventoOnboarding }>(`select valor from dashboard_config where starts_with(chave, $1)
      and ($2::bigint is null or (valor->>'ordem')::bigint < $2::bigint)
      order by (valor->>'ordem')::bigint desc limit 31`, [PREFIXO, cursor ?? null]),
    db().query<{ valor: EventoOnboarding }>(`select distinct on (valor->'pedido'->>'tarefa') valor from dashboard_config
      where starts_with(chave, $1) and valor->'pedido'->>'acao' = 'tarefa'
      order by valor->'pedido'->>'tarefa', (valor->>'ordem')::bigint desc`, [PREFIXO]),
    db().query<{ valor: EventoOnboarding }>(`select valor from dashboard_config where starts_with(chave, $1)
      and valor->'pedido'->>'acao' = 'registo' and valor->'autor'->>'papel' = 'tp'
      order by coalesce((valor->>'ordemInicial')::bigint, (valor->>'ordem')::bigint) desc,
        (valor->>'ordem')::bigint desc limit 1`, [PREFIXO]),
    obterProgressoConsultor(tp),
  ]);
  const atuais = eventos.rows.slice(0, 30).map(r => r.valor);
  return { conta: { email: conta.email, nome: conta.nome, inicio: conta.inicio, upline: conta.upline_email,
    faturacao: faturacaoOnboarding(conta.vendas), fichaAtualizadaEm: conta.atualizado_em?.toISOString() ?? null },
    papel, atorEmail: emailAtor(ator), feitos: passos.feitos,
    tarefas: tarefas.rows.flatMap(r => r.valor.pedido.acao === "tarefa" && r.valor.pedido.concluido ? [r.valor.pedido.tarefa as TarefaOnboarding] : []),
    ultimoPontoTP: ponto.rows[0]?.valor ?? null, eventos: atuais, proximoCursor: eventos.rows.length > 30 ? atuais.at(-1)!.ordem : null };
}
/** Só acrescenta eventos: correções mantêm as versões anteriores, e o mesmo pedido não duplica registos. */
export async function guardarOnboarding(ator: AtorOnboarding, valor: unknown, tp = demo): Promise<void> {
  const PREFIXO = prefixoOnboarding(tp);
  const pedido = validarPedidoOnboarding(valor);
  const q = await db().connect();
  try {
    await q.query("begin");
    await q.query("select pg_advisory_xact_lock(hashtext($1))", [PREFIXO]);
    const { conta, papel } = await autorizar(ator, q, true, tp);
    if (pedido.acao === "tarefa" && papel !== "tp") throw new ErroOnboarding("As tarefas práticas são assinaladas pelo próprio TP.", 403);
    const { rows: repetidos } = await q.query<{ valor: EventoOnboarding }>("select valor from dashboard_config where chave = $1", [PREFIXO + pedido.idPedido]);
    if (repetidos[0]) {
      const anterior = repetidos[0].valor;
      if (anterior.autor.email !== emailAtor(ator) || anterior.autor.papel !== papel || JSON.stringify(validarPedidoOnboarding(anterior.pedido)) !== JSON.stringify(pedido)) throw new ErroOnboarding("Este identificador já foi usado noutro pedido.", 409);
      await q.query("commit"); return;
    }
    let ordemInicial: number | undefined;
    if (pedido.acao === "registo") {
      const { rows } = await q.query<{ valor: EventoOnboarding }>(`select valor from dashboard_config where starts_with(chave, $1)
        and valor->'pedido'->>'acao' = 'registo' and valor->'pedido'->>'registoId' = $2
        order by (valor->>'ordem')::bigint desc limit 1`, [PREFIXO, pedido.registoId]);
      const atual = rows[0]?.valor;
      ordemInicial = atual?.ordemInicial ?? atual?.ordem;
      if (atual && atual.autor.email !== emailAtor(ator)) throw new ErroOnboarding("Só podes corrigir os teus próprios registos.", 403);
      const versao = atual?.pedido.acao === "registo" ? atual.pedido.versao + 1 : 1;
      if (pedido.versao !== versao || (!atual && pedido.registoId !== pedido.idPedido)) throw new ErroOnboarding("Este registo foi atualizado. Atualiza o histórico antes de corrigir; o teu texto mantém-se no formulário.", 409);
    }
    const { rows } = await q.query<{ ordem: string }>(`select coalesce(max((valor->>'ordem')::bigint), 0) + 1 as ordem
      from dashboard_config where starts_with(chave, $1)`, [PREFIXO]);
    const ordem = Number(rows[0]!.ordem);
    const evento: EventoOnboarding = { id: pedido.idPedido, ordem, ...(pedido.acao === "registo" ? { ordemInicial: ordemInicial ?? ordem } : {}), em: new Date().toISOString(),
      autor: { email: emailAtor(ator), nome: ator.admin ? "Administrador" : conta.nome_ator ?? emailAtor(ator), papel }, pedido };
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [PREFIXO + evento.id, JSON.stringify(evento)]);
    await q.query("commit");
  } catch (erro) { await q.query("rollback").catch(() => {}); throw erro; }
  finally { q.release(); }
}
