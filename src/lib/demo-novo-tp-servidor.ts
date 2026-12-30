import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { CHAVE_DEMO_NOVO_TP, type SimulacaoNovoTP } from "./demo-novo-tp";
import { dataLisboa } from "./core-rank";
import { configuracaoInicialPercursos, estadoIndividual, type EventoIndividual } from "./percursos-individuais";
import { estadoInicialIntegracao } from "./integracao-tp";

type Q = Pick<PoolClient, "query">;
const prefixos = ["onboarding", "individual", "integracao", "core-rank"].map(p => `dashboard2027:${p}:${demo}:`);
export function registoReiniciavelDemo(chave: string): boolean {
  return prefixos.some(p => chave.startsWith(p)) || chave === `consultor:primeiros-passos:${demo}:v1`
    || chave === `consultor:primeiros-passos:${demo}:v2` || chave === CHAVE_DEMO_NOVO_TP
    || chave.startsWith(`dashboard2027:sino:${demo}:v2:aviso:`)
    || chave.startsWith(`dashboard2027:core-rank-fora-prazo:${demo}:`)
    || chave.startsWith("consultor:mentor-checklist:") && chave.endsWith(`:${demo}:v1`);
}
/** Uma transação, arquivo integral e apenas chaves da conta de teste. Não faz envios. */
export async function reiniciarDemoNovoTP(q: Q, agora = new Date()) {
  await q.query("begin");
  try {
    for (const p of prefixos) await q.query("select pg_advisory_xact_lock(hashtext($1))", [p]);
    const conta = (await q.query("select to_jsonb(tp) as valor from equipa_afiliados tp where email = $1 for update", [demo])).rows[0]?.valor;
    if (!conta) throw Error("A conta de teste não foi encontrada; nada foi reiniciado.");
    // Escolhe primeiro só pelas chaves: ler tudo traria ficheiros e imagens que ficam intactos.
    const chaves = (await q.query<{ chave: string }>("select chave from dashboard_config where chave like $1", [`%${demo}%`])).rows.map(r => r.chave).filter(registoReiniciavelDemo);
    const registos = (await q.query<{ chave: string; valor: unknown; atualizado_em: unknown }>("select chave, valor, atualizado_em from dashboard_config where chave = any($1::text[]) for update", [chaves])).rows;
    const anteriores = registos.filter(r => r.chave.startsWith(`dashboard2027:individual:${demo}:evento:`)).map(r => r.valor as EventoIndividual);
    const mentor = estadoIndividual(anteriores).configuracao.mentor;
    const em = agora.toISOString(), desde = dataLisboa(agora), arquivo = `dashboard2027:arquivo-demo:${demo}:${randomUUID()}`;
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [arquivo, JSON.stringify({ versao: 1, em, autor: "admin", motivo: "Pedido do utilizador: ver a conta de teste como um novo TP, a zeros", contaMyOffice: conta, registos })]);
    if (registos.length) {
      const apagados = await q.query("delete from dashboard_config where chave = any($1::text[])", [registos.map(r => r.chave)]);
      if (apagados.rowCount !== registos.length || registos.length !== chaves.length) throw Error("Os registos mudaram; o reinício foi cancelado.");
    }
    const simulacao: SimulacaoNovoTP = { ativo: true, email: demo, desde, em, arquivo };
    const id = randomUUID(), configuracao = { ...configuracaoInicialPercursos(), mentor, inicioMissao: desde };
    const evento: EventoIndividual = { id, ordem: 1, em, autor: { email: "admin", nome: "Administração", papel: "admin" },
      pedido: { acao: "configurar", idPedido: id, revisao: 0, configuracao } };
    const iniciais = [[CHAVE_DEMO_NOVO_TP, simulacao], [`consultor:primeiros-passos:${demo}:v2`, []],
      [`dashboard2027:integracao:${demo}:estado:v1`, estadoInicialIntegracao()], [`dashboard2027:individual:${demo}:evento:${id}`, evento]] as const;
    for (const [chave, valor] of iniciais) await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [chave, JSON.stringify(valor)]);
    await q.query("commit");
    return { arquivo, arquivados: registos.length, desde, simulacao: true };
  } catch (e) { await q.query("rollback"); throw e; }
}
