import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { dataLisboa, somarDias } from "./core-rank";
import { dashboard2027ParaTodos } from "./dashboard-tp-2027";
import type { AtorOnboarding } from "./onboarding-tp-servidor";
import { diaValidoCore, ErroPercursoCore, estadoPercursoCore, prazoPercursoCore, resumirCheckinsCore, validarPedidoPercursoCore,
  type DadosPercursoCore, type EventoPercursoCore, type ResultadosPercursoCore } from "./core-rank-acompanhamento";
import { lerMembrosPeriodo } from "./core-rank-grupo-atualizar";
import type { Periodo } from "./dashboard-sincronizar";
import { periodosCoreForaPrazo, PREFIXO_RESULTADO_TARDIO } from "./core-rank-fora-prazo";
import { atividadePartilhadaCore } from "./atividade-partilhada-core";
import { estadoIndividual, type EventoIndividual } from "./percursos-individuais";
import type { EstadoIntegracao } from "./integracao-tp";

const prefixoCore = (tp: string) => `dashboard2027:core-rank:${tp}:evento:`;
const atorEmail = (a: AtorOnboarding) => a.admin ? "admin" : a.email.trim().toLowerCase();
type Consulta = Pick<PoolClient, "query">;
/** Toda a linha ascendente atual consulta o Core Rank de cada TP; mais ninguém. */
export async function autorizarCorePiloto(ator: AtorOnboarding, q: Consulta = db(), bloquear = false, tp = demo) {
  const { rows } = await q.query<{ email: string; nome: string; nome_ator: string | null }>(`with recursive linha as (
    select email, upline_email, array[email]::text[] as caminho from equipa_afiliados where email = $1
    union all select e.email, e.upline_email, l.caminho || e.email from equipa_afiliados e
      join linha l on e.email = l.upline_email where not e.email = any(l.caminho)
  )${bloquear ? ", bloqueados as materialized (select e.email from equipa_afiliados e where e.email in (select email from linha) for share)" : ""}
  select tp.email, tp.nome, (select a.nome from equipa_afiliados a where a.email = $2) as nome_ator
  from equipa_afiliados tp where tp.email = $1 and ($3::boolean or exists(select 1 from linha where email = $2))
  ${bloquear ? "and exists(select 1 from bloqueados)" : ""}`, [tp, atorEmail(ator), !!ator.admin]);
  if (!rows[0]) throw new ErroPercursoCore("Este acompanhamento só está disponível ao próprio TP, à sua linha ascendente atual e ao admin.", 403);
  return { conta: rows[0], papel: ator.admin ? "admin" as const : atorEmail(ator) === tp ? "tp" as const : "upline" as const };
}
export async function eventosPercursoCore(q: Consulta = db(), tp = demo): Promise<EventoPercursoCore[]> {
  const { rows } = await q.query<{ valor: EventoPercursoCore }>("select valor from dashboard_config where starts_with(chave, $1) order by (valor->>'ordem')::bigint desc", [prefixoCore(tp)]);
  return rows.map(r => r.valor);
}
async function individuaisCore(q: Consulta, tp: string): Promise<EventoIndividual[]> {
  const { rows } = await q.query<{ valor: EventoIndividual }>("select valor from dashboard_config where starts_with(chave, $1) order by (valor->>'ordem')::bigint desc", [`dashboard2027:individual:${tp}:evento:`]);
  return rows.map(r => r.valor);
}
function resumoPercurso(eventos: EventoPercursoCore[], id: string, hoje: string, individuais: EventoIndividual[] = []) {
  const inicio = eventos.find(e => e.id === id && e.pedido.acao === "iniciar")!;
  const dia = dataLisboa(new Date(inicio.em)), proprios = eventos.filter(e => e.percursoId === id);
  const pedido = proprios.find(e => e.pedido.acao === "resultados")?.pedido;
  const resultados = pedido?.acao === "resultados" ? pedido.resultados : null;
  const fim = prazoPercursoCore(dia, hoje).fim;
  const limite = periodosDosEventos(eventos, hoje).find(p => p.chave === `core-rank-piloto-${id}`)?.fim ?? fim;
  return { inicio: dia, iniciadoEm: inicio.em, fim, resultados, ...resumirCheckinsCore(atividadePartilhadaCore(proprios, individuais, id, dia, limite)) };
}
function podeIniciar(eventos: EventoPercursoCore[], hoje: string): boolean {
  const atual = eventos.find(e => e.pedido.acao === "iniciar");
  if (!atual) return true;
  const resumo = resumoPercurso(eventos, atual.id, hoje);
  // O filtro do MyOffice usa dias inteiros. Um novo percurso não reutiliza um dia já contado.
  return prazoPercursoCore(resumo.inicio, hoje).expirado || (estadoPercursoCore({ ...resumo, hoje }) === "Concluído" && hoje > resumo.resultados!.fim);
}
function periodosDosEventos(eventos: EventoPercursoCore[], hoje: string): Periodo[] {
  const inicios = eventos.filter(e => e.pedido.acao === "iniciar");
  return inicios.map((e, i) => {
    const inicio = dataLisboa(new Date(e.em));
    const seguinte = i > 0 ? somarDias(dataLisboa(new Date(inicios[i - 1]!.em)), -1) : hoje;
    const limite = prazoPercursoCore(inicio, hoje).ate;
    return { chave: `core-rank-piloto-${e.id}`, inicio, fim: seguinte < limite ? seguinte : limite };
  }).filter(p => p.inicio <= p.fim);
}
export async function consultarPercursoCore(ator: AtorOnboarding, cursor?: unknown, percursoId?: unknown, tp = demo): Promise<DadosPercursoCore> {
  if (cursor !== undefined && (!Number.isSafeInteger(cursor) || Number(cursor) < 1)) throw new ErroPercursoCore("Página de histórico inválida.");
  const q = await db().connect();
  try {
    await q.query("begin isolation level repeatable read");
    const { conta, papel } = await autorizarCorePiloto(ator, q, true, tp);
    const eventos = await eventosPercursoCore(q, tp), individuais = await individuaisCore(q, tp), hoje = dataLisboa();
    const inicios = eventos.filter(e => e.pedido.acao === "iniciar"), atualId = inicios[0]?.id ?? null;
    const selecionado = percursoId === undefined ? atualId : percursoId;
    if (selecionado !== null && !inicios.some(e => e.id === selecionado)) throw new ErroPercursoCore("Percurso não encontrado.", 404);
    const resumo = selecionado ? resumoPercurso(eventos, String(selecionado), hoje, individuais) : { inicio: null, iniciadoEm: null, fim: null, resultados: null, ...resumirCheckinsCore([]) };
    const pagina = eventos.filter(e => e.percursoId === selecionado && (cursor === undefined || e.ordem < Number(cursor)));
    await q.query("commit");
    return { conta: { email: conta.email, nome: conta.nome }, papel, atorEmail: atorEmail(ator), hoje, ...resumo,
      percursoId: selecionado as string | null, atualId, podeIniciar: podeIniciar(eventos, hoje),
      percursos: inicios.map(e => { const r = resumoPercurso(eventos, e.id, hoje); return { id: e.id, inicio: r.inicio, fim: r.fim, estado: estadoPercursoCore({ ...r, hoje }) }; }),
      eventos: pagina.slice(0, 30), proximoCursor: pagina.length > 30 ? pagina[29]!.ordem : null };
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; }
  finally { q.release(); }
}
/** Versões imutáveis e pedidos idempotentes, também em percursos anteriores. */
export async function guardarPercursoCore(ator: AtorOnboarding, valor: unknown, tp = demo): Promise<void> {
  const pedido = validarPedidoPercursoCore(valor), q = await db().connect();
  try {
    await q.query("begin isolation level repeatable read");
    await q.query("select pg_advisory_xact_lock(hashtext($1))", [prefixoCore(tp)]);
    const { conta, papel } = await autorizarCorePiloto(ator, q, true, tp);
    const eventos = await eventosPercursoCore(q, tp), hoje = dataLisboa();
    const repetido = eventos.find(e => e.id === pedido.idPedido);
    if (repetido) {
      if (repetido.autor.email !== atorEmail(ator) || repetido.autor.papel !== papel || JSON.stringify(validarPedidoPercursoCore(repetido.pedido)) !== JSON.stringify(pedido)) throw new ErroPercursoCore("Este identificador já foi usado noutro pedido.", 409);
      await q.query("commit"); return;
    }
    const inicio = eventos.find(e => e.pedido.acao === "iniciar");
    let ordemInicial: number | undefined;
    if (pedido.acao === "iniciar") {
      if (papel !== "tp") throw new ErroPercursoCore("O próprio TP inicia o seu percurso.", 403);
      const ficha = (await q.query<{ valor: EstadoIntegracao }>("select valor from dashboard_config where chave = $1 for share", [`dashboard2027:integracao:${tp}:estado:v1`])).rows[0]?.valor?.orientacao;
      if (ficha?.escolha && (ficha.escolha.opcao !== "ambos" || ficha.escolha.estado !== "ativo")) throw new ErroPercursoCore("Confirma a opção Vendas + liderança no teu plano pessoal antes de aderir.", 409);
      if (ficha?.dependenciasAtivas && !ficha.escolha && !estadoIndividual(await individuaisCore(q, tp)).entrada?.construirEquipa) throw new ErroPercursoCore("Confirma a opção Vendas + liderança no teu plano pessoal antes de aderir.", 409);
      if (ficha?.dependenciasAtivas && inicio && ficha.cicloCoreAutorizado !== inicio.id) throw new ErroPercursoCore("A liderança precisa de validar o próximo ciclo. O prazo anterior mantém-se.", 409);
      if (pedido.anteriorId !== (inicio?.id ?? null) || !podeIniciar(eventos, hoje)) throw new ErroPercursoCore("Já existe um percurso em curso. Se o concluíste hoje, o próximo pode começar amanhã para não repetir resultados do mesmo dia.", 409);
    } else {
      const inicioPedido = eventos.find(e => e.id === pedido.percursoId && e.pedido.acao === "iniciar");
      if (!inicioPedido) throw new ErroPercursoCore("Inicia o Core Rank antes de registar o acompanhamento.", 409);
      const periodo = periodosDosEventos(eventos, hoje).find(p => p.chave === `core-rank-piloto-${pedido.percursoId}`);
      if (!periodo || pedido.ponto.dia < periodo.inicio || pedido.ponto.dia > periodo.fim) throw new ErroPercursoCore("Escolhe um dia decorrido dentro deste percurso.");
      if (papel === "tp" && estadoIndividual(await individuaisCore(q, tp)).dias.some(d => d.dia === pedido.ponto.dia)) throw new ErroPercursoCore("Este dia usa o registo partilhado. Corrige-o em Atualizar atividade, sem duplicar o dia no formulário anterior.", 409);
      if (papel !== "tp" && (pedido.ponto.pedirApoio || Object.values(pedido.ponto.atividade).some(v => v !== null) || Object.values(pedido.ponto.tarefas).some(Boolean))) throw new ErroPercursoCore("Só o TP regista a sua atividade, as tarefas e os pedidos de apoio. A linha ascendente e o admin registam orientações.", 403);
      const atual = eventos.find(e => e.pedido.acao === "registo" && e.pedido.registoId === pedido.registoId);
      if (atual && (atual.autor.email !== atorEmail(ator) || atual.percursoId !== pedido.percursoId)) throw new ErroPercursoCore("Só podes corrigir os teus próprios registos neste percurso.", 403);
      const versao = atual?.pedido.acao === "registo" ? atual.pedido.versao + 1 : 1;
      if (pedido.versao !== versao || (!atual && pedido.registoId !== pedido.idPedido)) throw new ErroPercursoCore("O registo foi atualizado. Consulta o histórico antes de corrigir; o teu texto mantém-se no formulário.", 409);
      if (atual?.pedido.acao === "registo" && atual.pedido.ponto.dia !== pedido.ponto.dia) throw new ErroPercursoCore("Uma correção mantém o dia do registo original.");
      if (!atual && papel === "tp" && eventos.some(e => e.percursoId === pedido.percursoId && e.autor.papel === "tp" && e.pedido.acao === "registo" && e.pedido.ponto.dia === pedido.ponto.dia)) throw new ErroPercursoCore("Já existe um check-in para este dia. Corrige esse registo para evitar duplicar a atividade.", 409);
      ordemInicial = atual?.ordemInicial;
    }
    const ordem = (eventos[0]?.ordem ?? 0) + 1;
    const evento: EventoPercursoCore = { id: pedido.idPedido, percursoId: pedido.acao === "iniciar" ? pedido.idPedido : pedido.percursoId, ordem, ordemInicial: ordemInicial ?? ordem, em: new Date().toISOString(),
      autor: { email: atorEmail(ator), nome: ator.admin ? "Administrador" : conta.nome_ator ?? atorEmail(ator), papel }, pedido };
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [prefixoCore(tp) + evento.id, JSON.stringify(evento)]);
    await q.query("commit");
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; }
  finally { q.release(); }
}
/** Quem já iniciou um percurso. Antes da abertura, só a conta de teste. */
export async function tpsComCore(q: Consulta): Promise<string[]> {
  if (!dashboard2027ParaTodos()) return [demo];
  const { rows } = await q.query<{ tp: string }>("select distinct split_part(chave, ':', 3) as tp from dashboard_config where starts_with(chave, 'dashboard2027:core-rank:') and split_part(chave, ':', 4) = 'evento' order by 1");
  return rows.map(r => r.tp);
}
/** Um intervalo fechado e recolhido uma semana depois do fim já não volta a pedir-se ao MyOffice. */
function periodosPorRecolher(eventos: EventoPercursoCore[], hoje: string): Periodo[] {
  return periodosDosEventos(eventos, hoje).filter(p => {
    const r = eventos.find(e => `core-rank-piloto-${e.percursoId}` === p.chave && e.pedido.acao === "resultados")?.pedido;
    return !(r?.acao === "resultados" && r.resultados.fim === p.fim && dataLisboa(new Date(r.resultados.atualizadoEm)) > somarDias(p.fim, 7));
  });
}
const tipoPeriodo = (chave: string) => /^core-rank-(piloto|tardio)-/.exec(chave)?.[1];
const mesmoPeriodo = (a: Periodo, b: Periodo) => a.chave === b.chave || (!!tipoPeriodo(a.chave) && tipoPeriodo(a.chave) === tipoPeriodo(b.chave) && a.inicio === b.inicio && a.fim === b.fim);
/** A recolha traz a equipa inteira: quem começou no mesmo dia partilha o mesmo pedido. */
export async function periodosRecolhaPercursoCore(hoje = dataLisboa()): Promise<Periodo[]> {
  const periodos: Periodo[] = [];
  for (const tp of await tpsComCore(db())) {
    const eventos = await eventosPercursoCore(db(), tp);
    for (const p of [...periodosPorRecolher(eventos, hoje), ...periodosCoreForaPrazo(eventos, hoje)]) if (!periodos.some(a => mesmoPeriodo(a, p))) periodos.push(p);
  }
  return periodos;
}
/** O pedido mantém-se até o TP o retirar no registo do mesmo dia, durante uma semana. */
function pedeAjudaAgora(eventos: { pedido: unknown }[]): boolean {
  const limite = somarDias(dataLisboa(), -7), vistos = new Set<string>();
  for (const e of eventos) {
    const p = e.pedido as { acao: string; dias?: { dia: string; bloqueio: boolean }[] };
    for (const d of p.acao === "atividade" ? p.dias ?? [] : []) { if (vistos.has(d.dia)) continue; vistos.add(d.dia); if (d.bloqueio && d.dia >= limite) return true; }
  }
  return false;
}
export interface MembroEquipaCore { email: string; nome: string; inicio: string; fim: string; estado: string; vendas: number | null; novosTPs: number | null; ultimaAtividade: string | null; pedeAjuda: boolean }
/** Percursos da descendência atual (ou de toda a equipa, no admin). Não devolve notas nem questionários. */
export async function listarEquipaCore(ator: AtorOnboarding): Promise<{ membros: MembroEquipaCore[]; hoje: string }> {
  const hoje = dataLisboa();
  if (!dashboard2027ParaTodos()) return { membros: [], hoje };
  const { rows } = await db().query<{ email: string; nome: string; tipo: string; valor: EventoPercursoCore }>(`with recursive descendencia as (
    select email, array[email]::text[] as caminho from equipa_afiliados where email = $1
    union all select e.email, d.caminho || e.email from equipa_afiliados e join descendencia d on e.upline_email = d.email where not e.email = any(d.caminho)
  ) select tp.email, tp.nome, split_part(c.chave, ':', 2) as tipo, c.valor from dashboard_config c
    join equipa_afiliados tp on tp.email = split_part(c.chave, ':', 3)
    where split_part(c.chave, ':', 4) = 'evento' and (starts_with(c.chave, 'dashboard2027:core-rank:')
      or (starts_with(c.chave, 'dashboard2027:individual:') and c.valor->'pedido'->>'acao' = 'atividade'))
    and ($2::boolean or (tp.email <> $1 and tp.email in (select email from descendencia)))
    order by (c.valor->>'ordem')::bigint desc`, [atorEmail(ator), !!ator.admin]);
  const porTP = new Map<string, typeof rows>();
  for (const r of rows) porTP.set(r.email, [...(porTP.get(r.email) ?? []), r]);
  const membros = [...porTP].flatMap(([email, linhas]) => {
    const eventos = linhas.filter(l => l.tipo === "core-rank").map(l => l.valor), inicio = eventos.find(e => e.pedido.acao === "iniciar");
    if (!inicio) return [];
    const r = resumoPercurso(eventos, inicio.id, hoje);
    const ultima = linhas.filter(l => l.valor.autor.papel === "tp" && l.valor.em >= inicio.em).map(l => l.valor.em).sort().at(-1) ?? null;
    return [{ email, nome: linhas[0]!.nome, inicio: r.inicio, fim: r.fim, estado: estadoPercursoCore({ ...r, hoje }), vendas: r.resultados?.vendas ?? null, novosTPs: r.resultados?.novosTPs ?? null, ultimaAtividade: ultima, pedeAjuda: pedeAjudaAgora(linhas.map(l => l.valor)) }];
  }).sort((a, b) => b.inicio.localeCompare(a.inicio) || a.nome.localeCompare(b.nome, "pt"));
  return { membros, hoje };
}
export type BrutoPercursoCore = Record<string, { corpo: unknown; recebidoEm: string }>;
/** A coluna sales é própria e respeita o filtro. Nunca repartir o acumulado nem somar a equipa. */
export function prepararResultadosPercursoCore(bruto: BrutoPercursoCore, esperado: Periodo, tp = demo): ResultadosPercursoCore | null {
  const plano = bruto.plano?.corpo as { periodos?: Periodo[] } | undefined;
  const periodo = plano?.periodos?.find(p => p.chave === esperado.chave) ?? plano?.periodos?.find(p => mesmoPeriodo(p, esperado));
  if (!periodo || periodo.inicio !== esperado.inicio || periodo.fim !== esperado.fim) return null;
  const falhas = bruto.falhas?.corpo;
  if (Array.isArray(falhas) && falhas.some(f => typeof f === "string" && f.startsWith(`Equipa ${periodo.chave}:`))) return null;
  const membros = lerMembrosPeriodo(bruto, periodo, v => diaValidoCore(v) ? v : Number.isFinite(Date.parse(v)) ? dataLisboa(new Date(v)) : null);
  if (!membros) return null;
  const proprios = membros.filter(m => m.email.trim().toLowerCase() === tp);
  if (proprios.length !== 1 || Math.abs(proprios[0]!.reservas) > 1e12) return null;
  const proprio = proprios[0]!;
  const diretos = membros.filter(m => m.username.trim().toLowerCase() !== proprio.username.trim().toLowerCase() && m.upline.trim().toLowerCase() === proprio.username.trim().toLowerCase());
  const paginas = Object.entries(bruto).filter(([k]) => k.startsWith(`equipa-${periodo.chave}:p`));
  const datas = paginas.map(([, v]) => Date.parse(v.recebidoEm));
  if (!datas.length || datas.some(d => !Number.isFinite(d))) return null;
  return { inicio: periodo.inicio, fim: periodo.fim, vendas: Math.round(proprio.reservas * 100) / 100,
    novosTPs: diretos.some(m => !diaValidoCore(m.entrada)) ? null : diretos.filter(m => m.entrada! >= periodo.inicio && m.entrada! <= periodo.fim).length,
    atualizadoEm: new Date(Math.max(...datas)).toISOString() };
}
export async function atualizarResultadosPercursoCore(bruto: BrutoPercursoCore, gravar: boolean, hoje = dataLisboa()): Promise<string[]> {
  const q = await db().connect(), avisos: string[] = [];
  try {
    await q.query("begin");
    for (const tp of await tpsComCore(q)) {
      await q.query("select pg_advisory_xact_lock(hashtext($1))", [prefixoCore(tp)]);
      const eventos = await eventosPercursoCore(q, tp);
      let ordem = eventos[0]?.ordem ?? 0;
      for (const periodo of periodosPorRecolher(eventos, hoje)) {
        const percursoId = periodo.chave.slice("core-rank-piloto-".length);
        const resultados = prepararResultadosPercursoCore(bruto, periodo, tp);
        if (!resultados) { avisos.push(`Core Rank (${periodo.inicio}): recolha incompleta; mantêm-se os últimos resultados.`); continue; }
        const inicio = eventos.find(e => e.id === percursoId)!;
        const anterior = eventos.find(e => e.percursoId === percursoId && e.pedido.acao === "resultados")?.pedido;
        if (Date.parse(resultados.atualizadoEm) < Date.parse(inicio.em) || (anterior?.acao === "resultados" && (anterior.resultados.fim > resultados.fim || anterior.resultados.atualizadoEm >= resultados.atualizadoEm))) continue;
        if (gravar) {
          const evento: EventoPercursoCore = { id: randomUUID(), percursoId, ordem: ++ordem, ordemInicial: ordem, em: new Date().toISOString(),
            autor: { email: "admin", nome: "Importação MyOffice", papel: "admin" }, pedido: { acao: "resultados", resultados } };
          await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [prefixoCore(tp) + evento.id, JSON.stringify(evento)]);
        }
      }
      for (const periodo of periodosCoreForaPrazo(eventos, hoje)) {
        const resultados = prepararResultadosPercursoCore(bruto, periodo, tp), id = periodo.chave.slice("core-rank-tardio-".length), chave = PREFIXO_RESULTADO_TARDIO + id;
        if (!resultados) { avisos.push(`Core Rank · após o prazo (${periodo.inicio}): recolha incompleta; mantêm-se os últimos dados.`); continue; }
        const { rows } = await q.query<{ valor: ResultadosPercursoCore }>("select valor from dashboard_config where chave = $1", [chave]);
        const anterior = rows[0]?.valor;
        if (anterior && (anterior.fim > resultados.fim || anterior.atualizadoEm >= resultados.atualizadoEm)) continue;
        if (gravar) {
          await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [chave, JSON.stringify(resultados)]);
          await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [`${chave}:historico:${randomUUID()}`, JSON.stringify(resultados)]);
        }
      }
    }
    await q.query("commit"); return [...new Set(avisos)];
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; }
  finally { q.release(); }
}
