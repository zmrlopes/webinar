import { db } from "./db";
import type { AcontecimentoCalendario } from "./calendario-consultor";
import { aplicarAjustesCalendario, validarPedidoDetalhesCalendario, ErroDetalhesCalendario, type AtividadeAdmin, type DetalhesCalendario } from "./calendario-detalhes";
const PREFIXO = "dashboard2027:calendario:detalhes:";
/** Todos os ajustes atuais do admin. São poucos e pequenos; versões e pedidos ficam de fora. */
export async function lerAjustesCalendario(): Promise<DetalhesCalendario[]> {
  const { rows } = await db().query<{ valor: DetalhesCalendario }>(`select valor from dashboard_config
    where starts_with(chave, $1) and chave not like '%:versao:%' and chave not like '%:pedido:%' order by chave`, [PREFIXO]);
  return rows.map(r => r.valor);
}
export async function historicoDetalhesCalendario(id: string): Promise<DetalhesCalendario[]> {
  if (!/^[a-zA-Z0-9_-]{1,160}$/.test(id)) throw new ErroDetalhesCalendario("Atividade inválida.");
  const { rows } = await db().query<{ valor: DetalhesCalendario }>("select valor from dashboard_config where starts_with(chave, $1) order by (valor->>'revisao')::bigint desc", [`${PREFIXO}${id}:versao:`]);
  return rows.map(r => r.valor);
}
/** Retiradas e edições do admin valem para toda a equipa (31/12/2026). */
export async function aplicarDetalhesCalendario(atividades: AcontecimentoCalendario[]): Promise<AcontecimentoCalendario[]> {
  return atividades.length ? aplicarAjustesCalendario(atividades, await lerAjustesCalendario()) : atividades;
}
const originalDe = ({ original: a }: AtividadeAdmin) => ({ titulo: a.titulo, comecaEm: a.comecaEm, diaInteiro: a.diaInteiro, categoria: a.categoria });
/** Retirar ou repor é um estado: repetir o pedido não muda nada. As edições e as fontes mantêm-se. */
export async function mudarRetiradaCalendario(alvos: { id: string; atividade?: AtividadeAdmin }[], retirada: boolean): Promise<string[]> {
  const q = await db().connect(), alterados: string[] = [];
  try {
    await q.query("begin");
    for (const { id, atividade } of [...alvos].sort((a, b) => a.id.localeCompare(b.id))) {
      const chave = PREFIXO + id; await q.query("select pg_advisory_xact_lock(hashtext($1))", [chave]);
      const atual = (await q.query<{ valor: DetalhesCalendario }>("select valor from dashboard_config where chave = $1", [chave])).rows[0]?.valor;
      if (!!atual?.retirada === retirada) continue;
      const d: DetalhesCalendario = { ...(atual ?? { id, descricao: "", responsavel: "", local: "", formato: "" as const, idPedido: "" }), retirada,
        ...(atividade ? { equivalentes: atividade.equivalentes, original: originalDe(atividade) } : {}), revisao: (atual?.revisao ?? 0) + 1, atualizadoEm: new Date().toISOString() };
      await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [chave, JSON.stringify(d)]);
      await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [`${chave}:versao:${d.revisao}`, JSON.stringify(d)]);
      alterados.push(id);
    }
    await q.query("commit"); return alterados;
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; } finally { q.release(); }
}
export async function guardarDetalhesCalendario(valor: unknown, atividade?: AtividadeAdmin): Promise<DetalhesCalendario> {
  const p = validarPedidoDetalhesCalendario(valor), chave = PREFIXO + p.id, q = await db().connect();
  try {
    await q.query("begin"); await q.query("select pg_advisory_xact_lock(hashtext($1))", [chave]);
    const { rows: pedidos } = await q.query<{ valor: DetalhesCalendario }>("select valor from dashboard_config where chave = $1", [PREFIXO + "pedido:" + p.idPedido]);
    const igual = (d: DetalhesCalendario) => d.id === p.id && d.descricao === p.descricao && d.responsavel === p.responsavel && d.local === p.local && d.formato === p.formato && d.titulo === p.titulo && d.dia === p.dia && d.hora === p.hora && d.revisao === p.revisao + 1;
    if (pedidos[0]) { if (!igual(pedidos[0].valor)) throw new ErroDetalhesCalendario("Este identificador pertence a outra atualização.", 409); await q.query("commit"); return pedidos[0].valor; }
    const { rows } = await q.query<{ valor: DetalhesCalendario }>("select valor from dashboard_config where chave = $1", [chave]);
    if ((rows[0]?.valor.revisao ?? 0) !== p.revisao) throw new ErroDetalhesCalendario("Os detalhes foram atualizados noutra janela. Consulta a versão atual antes de guardar; o teu texto mantém-se no formulário.", 409);
    const anterior = rows[0]?.valor;
    const d: DetalhesCalendario = { ...p, ...(anterior?.retirada ? { retirada: true } : {}), ...(atividade ? { equivalentes: atividade.equivalentes, original: originalDe(atividade) } : {}), revisao: p.revisao + 1, atualizadoEm: new Date().toISOString() };
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [chave, JSON.stringify(d)]);
    for (const c of [`${chave}:versao:${d.revisao}`, PREFIXO + "pedido:" + p.idPedido]) await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [c, JSON.stringify(d)]);
    await q.query("commit"); return d;
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; } finally { q.release(); }
}
