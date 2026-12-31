import "./_piloto";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { periodosCoreForaPrazo, PREFIXO_RESULTADO_TARDIO } from "../src/lib/core-rank-fora-prazo";
import { atualizarResultadosPercursoCore, periodosRecolhaPercursoCore, type BrutoPercursoCore } from "../src/lib/core-rank-acompanhamento-servidor";
import type { EventoPercursoCore } from "../src/lib/core-rank-acompanhamento";
import { atividadePartilhadaCore } from "../src/lib/atividade-partilhada-core";
import { diaAtividadeVazio, type EventoIndividual } from "../src/lib/percursos-individuais";
import { resumirCheckinsCore, atividadeVaziaCore } from "../src/lib/core-rank-acompanhamento";

const id = randomUUID(), inicio: EventoPercursoCore = { id, percursoId: id, ordem: 1, ordemInicial: 1, em: "2026-01-01T12:00:00Z", autor: { email: demo, nome: "TP", papel: "tp" }, pedido: { acao: "iniciar", idPedido: id, anteriorId: null } };
assert.equal(periodosCoreForaPrazo([inicio], "2026-03-01").length, 0, "Dia 60 não é fora do prazo");
assert.deepEqual(periodosCoreForaPrazo([inicio], "2026-03-02"), [{ chave: `core-rank-tardio-${id}`, inicio: "2026-01-01", fim: "2026-03-02" }]);
const segundo = { ...inicio, id: randomUUID(), ordem: 3, em: "2026-03-03T12:00:00Z" }; segundo.percursoId = segundo.id;
assert.equal(periodosCoreForaPrazo([inicio, segundo], "2026-03-05")[0]!.fim, "2026-03-02", "Não inclui dias de um novo percurso");
const concluido: EventoPercursoCore = { ...inicio, id: randomUUID(), ordem: 2, pedido: { acao: "resultados", resultados: { inicio: "2026-01-01", fim: "2026-03-01", vendas: 5000, novosTPs: 2, atualizadoEm: "2026-03-01T23:00:00Z" } } };
assert.equal(periodosCoreForaPrazo([inicio, concluido], "2026-03-05").length, 0, "Metas cumpridas no prazo não passam a tardias");
const dia = { ...diaAtividadeVazio("2026-01-02"), revisao: 1, resultadosInformados: true, numeros: { ...diaAtividadeVazio().numeros, contactos: 10 }, referencias: [{ tipo: "reserva" as const, referencia: "R-001", valor: 500, cancelada: false }], proximoPasso: "Rever proposta" };
const individual: EventoIndividual = { id: randomUUID(), ordem: 1, em: "2026-01-02T15:00:00Z", autor: { email: demo, nome: "TP", papel: "tp" }, pedido: { acao: "atividade", idPedido: randomUUID(), dias: [{ ...dia, revisao: 0 }] } };
const legado: EventoPercursoCore = { ...inicio, id: randomUUID(), ordem: 2, ordemInicial: 2, em: "2026-01-02T14:00:00Z", pedido: { acao: "registo", idPedido: randomUUID(), registoId: randomUUID(), percursoId: id, versao: 1, ponto: { dia: dia.dia, atividade: { ...atividadeVaziaCore(), contactos: 999, vendas: 999 }, tarefas: {}, duvidas: "", bloqueios: "", proximosPassos: "Antigo", pedirApoio: false } } };
const resumo = resumirCheckinsCore(atividadePartilhadaCore([legado], [individual], id, "2026-01-01", "2026-03-01"));
assert.equal(resumo.atividade.contactos, 10); assert.equal(resumo.atividade.vendas, 500, "Projeção partilhada substitui o dia antigo, não soma ambos");
assert.equal(legado.pedido.acao === "registo" && legado.pedido.ponto.atividade.contactos, 999, "Histórico não é modificado");
if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), originalQuery = pool.query, originalConnect = pool.connect;
const memoria = new Map<string, unknown>(), planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [], prefixo = `dashboard2027:core-rank:${demo}:evento:`;
async function q(sql: string, args: unknown[] = []) {
  if (/^(begin|commit|rollback)/.test(sql) || sql.includes("pg_advisory_xact_lock")) return { rows: [], rowCount: 0 };
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table")) { /* fixture */ }
  else if (sql.startsWith("select valor") && sql.includes("starts_with")) rows = [...memoria.entries()].filter(([k]) => k.startsWith(String(args[0]))).map(([, valor]) => ({ valor })).sort((a, b) => ((b.valor as { ordem?: number }).ordem ?? 0) - ((a.valor as { ordem?: number }).ordem ?? 0));
  else if (sql.startsWith("select valor")) rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else if (sql.startsWith("insert into dashboard_config")) { if (!sql.includes("do update")) assert(!memoria.has(String(args[0]))); memoria.set(String(args[0]), JSON.parse(String(args[1]))); }
  else throw Error(`SQL inesperado: ${sql}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) }); return { rows, rowCount: rows.length };
}
try {
  await q("create temp table dashboard_config (chave text primary key, valor jsonb not null, atualizado_em timestamptz default now())");
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [prefixo + id, JSON.stringify(inicio)]);
  pool.query = q as unknown as typeof pool.query; pool.connect = (async () => ({ query: q, release() {} })) as unknown as typeof pool.connect;
  const periodos = await periodosRecolhaPercursoCore("2026-03-05"); assert.equal(periodos.length, 2);
  const afiliado = (username: string, email: string, upline: string, sales: number, data: string) => ({ user: { username, email, name: username, creationDate: data }, upline: { username: upline }, stats: { sales } });
  const bruto: BrutoPercursoCore = { plano: { corpo: { periodos }, recebidoEm: "2026-03-05T15:00:00Z" } };
  for (const p of periodos) { const tardio = p.chave.startsWith("core-rank-tardio-"); const content = [afiliado("demo", demo, "upline", tardio ? 5500 : 4500, "2025-01-01"), afiliado("tp1", "um@example.test", "demo", 0, "2026-01-02"), ...(tardio ? [afiliado("tp2", "dois@example.test", "demo", 0, "2026-03-02")] : [])]; bruto[`equipa-${p.chave}:p0`] = { corpo: { list: { content, totalElements: content.length } }, recebidoEm: "2026-03-05T15:00:00Z" }; }
  await atualizarResultadosPercursoCore(bruto, false, "2026-03-05"); assert.equal(memoria.size, 1);
  await atualizarResultadosPercursoCore(bruto, true, "2026-03-05");
  const fechado = [...memoria.entries()].filter(([k]) => k.startsWith(prefixo)).map(([, v]) => v as EventoPercursoCore).find(e => e.pedido.acao === "resultados")!;
  assert.equal(fechado.pedido.acao === "resultados" && fechado.pedido.resultados.vendas, 4500); assert.equal(fechado.pedido.acao === "resultados" && fechado.pedido.resultados.novosTPs, 1);
  const tardio = memoria.get(PREFIXO_RESULTADO_TARDIO + id) as { vendas: number; novosTPs: number; fim: string }; assert.equal(tardio.vendas, 5500); assert.equal(tardio.novosTPs, 2); assert.equal(tardio.fim, "2026-03-05");
  const tamanho = memoria.size; await atualizarResultadosPercursoCore(bruto, true, "2026-03-05"); assert.equal(memoria.size, tamanho, "Repetir a mesma recolha não duplica resultados");
  const incompleto = structuredClone(bruto); delete incompleto[`equipa-core-rank-tardio-${id}:p0`]; await atualizarResultadosPercursoCore(incompleto, true, "2026-03-05"); assert.deepEqual(memoria.get(PREFIXO_RESULTADO_TARDIO + id), tardio);
  console.log("OK: Core Rank no prazo e tardio separados, recolha MyOffice própria, duas metas, corte antes de novo percurso, dados incompletos preservados, prévia sem escritas e atividade partilhada sem duplicação do histórico.");
} finally { pool.query = originalQuery; pool.connect = originalConnect; await fecharDb(); }
if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  planos.forEach((p, i) => { if (p.sql.startsWith("select")) assert.deepEqual(resultados[i], p.rows); });
  console.log(`OK DB: ${planos.length} consultas reais em tabelas temporárias, sem alterar dados reais.`);
}
