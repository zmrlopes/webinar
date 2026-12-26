import { db } from "./db";
import { temDashboard2027 } from "./dashboard-tp-2027";
import type { AcontecimentoCalendario } from "./calendario-consultor";
import { comDetalhesCalendario, idDetalhesCalendario, validarPedidoDetalhesCalendario, ErroDetalhesCalendario, type DetalhesCalendario } from "./calendario-detalhes";
const PREFIXO = "dashboard2027:calendario:detalhes:";
export async function lerDetalhesCalendario(ids: string[]): Promise<Map<string, DetalhesCalendario>> {
  if (!ids.length) return new Map();
  const { rows } = await db().query<{ valor: DetalhesCalendario }>("select valor from dashboard_config where chave = any($1::text[])", [[...new Set(ids)].map(id => PREFIXO + id)]);
  return new Map(rows.map(r => [r.valor.id, r.valor]));
}
export async function historicoDetalhesCalendario(id: string): Promise<DetalhesCalendario[]> {
  if (!/^[a-zA-Z0-9_-]{1,160}$/.test(id)) throw new ErroDetalhesCalendario("Atividade inválida.");
  const { rows } = await db().query<{ valor: DetalhesCalendario }>("select valor from dashboard_config where starts_with(chave, $1) order by (valor->>'revisao')::bigint desc", [`${PREFIXO}${id}:versao:`]);
  return rows.map(r => r.valor);
}
export async function aplicarDetalhesCalendario(email: string, atividades: AcontecimentoCalendario[]): Promise<AcontecimentoCalendario[]> {
  if (!temDashboard2027(email) || !atividades.length) return atividades;
  const detalhes = await lerDetalhesCalendario(atividades.map(idDetalhesCalendario));
  return atividades.map(a => comDetalhesCalendario(a, detalhes.get(idDetalhesCalendario(a))));
}
export async function guardarDetalhesCalendario(valor: unknown): Promise<DetalhesCalendario> {
  const p = validarPedidoDetalhesCalendario(valor), chave = PREFIXO + p.id, q = await db().connect();
  try {
    await q.query("begin"); await q.query("select pg_advisory_xact_lock(hashtext($1))", [chave]);
    const { rows: pedidos } = await q.query<{ valor: DetalhesCalendario }>("select valor from dashboard_config where chave = $1", [PREFIXO + "pedido:" + p.idPedido]);
    const igual = (d: DetalhesCalendario) => d.id === p.id && d.descricao === p.descricao && d.responsavel === p.responsavel && d.local === p.local && d.formato === p.formato && d.revisao === p.revisao + 1;
    if (pedidos[0]) { if (!igual(pedidos[0].valor)) throw new ErroDetalhesCalendario("Este identificador pertence a outra atualização.", 409); await q.query("commit"); return pedidos[0].valor; }
    const { rows } = await q.query<{ valor: DetalhesCalendario }>("select valor from dashboard_config where chave = $1", [chave]);
    if ((rows[0]?.valor.revisao ?? 0) !== p.revisao) throw new ErroDetalhesCalendario("Os detalhes foram atualizados noutra janela. Consulta a versão atual antes de guardar; o teu texto mantém-se no formulário.", 409);
    const d: DetalhesCalendario = { ...p, revisao: p.revisao + 1, atualizadoEm: new Date().toISOString() };
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [chave, JSON.stringify(d)]);
    for (const c of [`${chave}:versao:${d.revisao}`, PREFIXO + "pedido:" + p.idPedido]) await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [c, JSON.stringify(d)]);
    await q.query("commit"); return d;
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; } finally { q.release(); }
}
