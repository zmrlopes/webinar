import "./_piloto";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { ErroOnboarding, faturacaoOnboarding, progressoOnboarding, validarPedidoOnboarding, type EventoOnboarding } from "../src/lib/onboarding-tp";
import { consultarOnboarding, guardarOnboarding } from "../src/lib/onboarding-tp-servidor";
import { POST } from "../app/api/consultor/nova-area/onboarding/route";
import { POST as admin } from "../app/api/admin/onboarding/route";

assert.equal(faturacaoOnboarding(null), null); assert.equal(faturacaoOnboarding(""), null); assert.equal(faturacaoOnboarding(undefined), null);
assert.equal(faturacaoOnboarding("0"), 0); assert.equal(faturacaoOnboarding("14999.99"), 14999.99); assert.equal(faturacaoOnboarding("inválido"), null);
assert.equal(progressoOnboarding(null).faltam, null); assert.equal(progressoOnboarding(0).faltam, 15000);
assert(!progressoOnboarding(9999.99).inicialAtingida); assert(progressoOnboarding(10000).inicialAtingida);
assert(!progressoOnboarding(14999.99).metaAtingida); assert(progressoOnboarding(15000).metaAtingida);
assert.equal(progressoOnboarding(20000).percentagem, 100); assert.equal(progressoOnboarding(-10).percentagem, 0);
const id = randomUUID(), ponto = { duvidas: "Dúvida", bloqueios: "", proximosPassos: "Praticar uma proposta", pedirApoio: false };
const base = { acao: "registo", idPedido: id, registoId: id, versao: 1, ponto };
assert.deepEqual(validarPedidoOnboarding(base), base);
for (const valor of [null, [], {}, { ...base, idPedido: "x" }, { ...base, versao: 0 }, { ...base, versao: 1.5 }, { ...base, ponto: { ...ponto, duvidas: "x".repeat(2001) } },
  { ...base, ponto: { ...ponto, pedirApoio: "sim" } }, { ...base, ponto: { duvidas: " ", bloqueios: "", proximosPassos: "", pedirApoio: false } },
  ...["faturacao", "vendas", "reservas", "inicio", "autor", "papel"].map(k => ({ ...base, [k]: 99999 })),
  { acao: "tarefa", idPedido: id, tarefa: "inventada", concluido: true }]) assert.throws(() => validarPedidoOnboarding(valor), ErroOnboarding);
const request = (corpo: unknown, origin?: string) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(corpo) });
assert.equal((await admin(request({ acao: "consultar" }, "https://outro.test"))).status, 403);
assert.equal((await admin(request({ acao: "consultar", tpEmail: "outro@example.test" }))).status, 403);
const senha = process.env.ADMIN_PASSWORD, utilizador = process.env.ADMIN_USER;
try {
  delete process.env.ADMIN_PASSWORD;
  assert.equal(proxy(new NextRequest("http://localhost/api/admin/onboarding")).status, 401);
  process.env.ADMIN_PASSWORD = "teste-onboarding"; process.env.ADMIN_USER = "admin";
  assert.equal(proxy(new NextRequest("http://localhost/api/admin/onboarding")).status, 401);
  assert.equal(proxy(new NextRequest("http://localhost/api/admin/onboarding", { headers: { authorization: `Basic ${btoa("admin:teste-onboarding")}` } })).status, 200);
} finally {
  if (senha === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = senha;
  if (utilizador === undefined) delete process.env.ADMIN_USER; else process.env.ADMIN_USER = utilizador;
}
if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), queryOriginal = pool.query, connectOriginal = pool.connect, fetchOriginal = globalThis.fetch;
const prefixo = `dashboard2027:onboarding:${demo}:evento:`, mentor = "mentor@example.test", novoMentor = "novo@example.test", avo = "avo@example.test";
const memoria = new Map<string, unknown>();
const planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
let upline = mentor, vendas: string | null = "9000", falha = false;
const nomes = new Map([[demo, "TP de teste"], [mentor, "Mentor"], [novoMentor, "Novo mentor"], [avo, "Upline indireto"]]);
const eventos = () => [...memoria.entries()].filter(([k]) => k.startsWith(prefixo)).map(([, v]) => v as EventoOnboarding).sort((a, b) => b.ordem - a.ordem);
// JSONB não preserva a ordem das chaves. O replay tem de ser idempotente também depois de uma leitura real.
function jsonb(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(jsonb);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).reverse().map(([k, valor]) => [k, jsonb(valor)]));
  return v;
}
async function q(sql: string, args: unknown[] = []) {
  if (/^(begin|commit|rollback)$/.test(sql) || sql.includes("pg_advisory_xact_lock")) return { rows: [], rowCount: 0 };
  if (falha && sql.includes("from equipa_afiliados tp")) throw Error("Falha simulada");
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table") || sql.startsWith("insert into equipa_afiliados")) { /* só fixtures isoladas */ }
  else if (sql.startsWith("update equipa_afiliados set upline_email")) upline = String(args[0]);
  else if (sql.startsWith("update equipa_afiliados set vendas")) vendas = args[0] === null ? null : String(args[0]);
  else if (sql.includes("from equipa_afiliados tp")) {
    const ator = String(args[1]);
    if (args[2] || (nomes.has(ator) && [demo, upline].includes(ator))) rows = [{ email: demo, nome: nomes.get(demo), upline_email: upline, inicio: "2024-03-01", vendas, atualizado_em: new Date("2026-12-23T10:00:00Z"), simulacao: null, nome_ator: nomes.get(ator) ?? null }];
  } else if (sql.startsWith("insert into dashboard_config")) {
    assert(!memoria.has(String(args[0])), "Não substitui eventos ou progresso existentes");
    memoria.set(String(args[0]), jsonb(JSON.parse(String(args[1]))));
  } else if (sql.startsWith("select chave, valor")) {
    rows = (args[0] as string[]).flatMap(chave => memoria.has(chave) ? [{ chave, valor: memoria.get(chave) }] : []);
  } else if (sql.startsWith("select coalesce(max")) rows = [{ ordem: String((eventos()[0]?.ordem ?? 0) + 1) }];
  else if (sql.startsWith("select distinct on")) {
    const vistos = new Set<string>();
    rows = eventos().filter(e => e.pedido.acao === "tarefa" && !vistos.has(e.pedido.tarefa) && !!vistos.add(e.pedido.tarefa)).sort((a, b) => a.pedido.acao === "tarefa" && b.pedido.acao === "tarefa" ? a.pedido.tarefa.localeCompare(b.pedido.tarefa) : 0).map(valor => ({ valor }));
  } else if (sql.includes("and valor->'pedido'->>'registoId'")) rows = eventos().filter(e => e.pedido.acao === "registo" && e.pedido.registoId === args[1]).slice(0, 1).map(valor => ({ valor }));
  else if (sql.includes("valor->'autor'->>'papel' = 'tp'")) rows = eventos().filter(e => e.pedido.acao === "registo" && e.autor.papel === "tp").sort((a, b) => (b.ordemInicial ?? b.ordem) - (a.ordemInicial ?? a.ordem) || b.ordem - a.ordem).slice(0, 1).map(valor => ({ valor }));
  else if (sql.includes("and ($2::bigint is null")) rows = eventos().filter(e => args[1] == null || e.ordem < Number(args[1])).slice(0, 31).map(valor => ({ valor }));
  else if (sql === "select valor from dashboard_config where chave = $1") rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else throw Error(`SQL inesperado: ${sql}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) });
  return { rows, rowCount: rows.length };
}
try {
  await q("create temp table equipa_afiliados (like public.equipa_afiliados including all)");
  await q("create temp table dashboard_config (like public.dashboard_config including all)");
  await q(`insert into equipa_afiliados (email,nome,upline_email,vendas,data_registo,atualizado_em) values ($1,'TP de teste',$2,9000,'2024-03-01','2026-12-23T10:00:00Z'), ($2,'Mentor',$3,999999,'2020-01-01','2026-12-23T10:00:00Z'), ($3,'Upline indireto',null,999999,'2020-01-01','2026-12-23T10:00:00Z'), ($4,'Novo mentor',null,999999,'2020-01-01','2026-12-23T10:00:00Z')`, [demo, mentor, avo, novoMentor]);
  await q("insert into dashboard_config (chave,valor) values ($1,$2::jsonb)", [`consultor:primeiros-passos:${demo}:v2`, "[1,3]"]);
  await q("insert into dashboard_config (chave,valor) values ($1,$2::jsonb)", ["preservar:outra-conta", '{"naoAlterar":true}']);
  pool.query = q as unknown as typeof pool.query;
  pool.connect = (async () => ({ query: q, release() {} })) as unknown as typeof pool.connect;
  globalThis.fetch = (async () => { throw Error("Não são permitidas comunicações ou serviços externos neste teste."); }) as typeof fetch;
  const consultar = (email: string) => POST(request({ email, acao: "consultar" }));
  assert.equal((await consultar(demo)).status, 200); assert.equal((await consultar(mentor)).status, 200);
  for (const ator of [avo, novoMentor, "apensarnaproxima@gmail.com", "fora@example.test"]) assert.equal((await consultar(ator)).status, 403, "Só upline direto atual");
  const antesAlheio = planos.length;
  assert.equal((await POST(request({ email: demo, tpEmail: "outro@example.test", acao: "consultar" }))).status, 403);
  assert.equal(planos.length, antesAlheio);
  const dados = await consultarOnboarding({ email: demo });
  assert.equal(dados.conta.faturacao, 9000); assert.equal(dados.conta.inicio, "2024-03-01"); assert.deepEqual(dados.feitos, [1, 3]);
  assert.equal(dados.papel, "tp"); assert.equal((await consultarOnboarding({ email: mentor })).papel, "upline");
  assert.equal((await consultarOnboarding({ admin: true })).papel, "admin");
  assert.equal(memoria.size, 2, "As leituras não iniciam percursos nem gravam dados");
  const tarefa = { acao: "tarefa", idPedido: randomUUID(), tarefa: "operadores", concluido: true };
  await guardarOnboarding({ email: demo }, tarefa); const eventosDepois = eventos().length;
  const dataOriginal = eventos()[0]!.em;
  await guardarOnboarding({ email: demo }, tarefa); assert.equal(eventos().length, eventosDepois); assert.equal(eventos()[0]!.em, dataOriginal);
  assert.deepEqual((await consultarOnboarding({ email: demo })).tarefas, ["operadores"]);
  await assert.rejects(guardarOnboarding({ email: demo }, { ...tarefa, concluido: false }), (e: unknown) => e instanceof ErroOnboarding && e.status === 409);
  for (const ator of [{ email: mentor }, { admin: true } as const]) await assert.rejects(guardarOnboarding(ator, { ...tarefa, idPedido: randomUUID() }), (e: unknown) => e instanceof ErroOnboarding && e.status === 403);
  await guardarOnboarding({ email: demo }, base);
  const corrigir = { ...base, idPedido: randomUUID(), versao: 2, ponto: { ...ponto, duvidas: "Dúvida corrigida" } };
  await guardarOnboarding({ email: demo }, corrigir);
  await guardarOnboarding({ email: demo }, corrigir);
  assert.equal(eventos().filter(e => e.pedido.acao === "registo" && e.pedido.registoId === id).length, 2);
  await assert.rejects(guardarOnboarding({ email: mentor }, { ...corrigir, idPedido: randomUUID(), versao: 3 }), (e: unknown) => e instanceof ErroOnboarding && e.status === 403);
  await assert.rejects(guardarOnboarding({ email: demo }, { ...corrigir, idPedido: randomUUID() }), (e: unknown) => e instanceof ErroOnboarding && e.status === 409);
  const segundoId = randomUUID();
  await guardarOnboarding({ email: demo }, { ...base, idPedido: segundoId, registoId: segundoId, ponto: { ...ponto, pedirApoio: true } });
  await guardarOnboarding({ email: demo }, { ...corrigir, idPedido: randomUUID(), versao: 3 });
  const ultimo = (await consultarOnboarding({ email: demo })).ultimoPontoTP;
  assert(ultimo?.pedido.acao === "registo");
  assert.equal(ultimo.pedido.registoId, segundoId, "Corrigir um registo antigo não substitui o ponto de situação mais recente");
  const orientacaoId = randomUUID();
  await guardarOnboarding({ email: mentor }, { ...base, idPedido: orientacaoId, registoId: orientacaoId, ponto: { ...ponto, proximosPassos: "Rever o orçamento em conjunto" } });
  assert.equal((await consultarOnboarding({ email: mentor })).conta.faturacao, 9000, "Notas e atividade não alteram faturação");
  assert.deepEqual(memoria.get(`consultor:primeiros-passos:${demo}:v2`), [1, 3], "Preserva os cinco passos e as chaves existentes");
  assert.deepEqual(memoria.get("preservar:outra-conta"), { naoAlterar: true });
  await q("update equipa_afiliados set vendas = $1 where email = $2", [15000, demo]);
  assert(progressoOnboarding((await consultarOnboarding({ email: demo })).conta.faturacao).metaAtingida);
  await q("update equipa_afiliados set vendas = $1 where email = $2", [null, demo]);
  assert.equal((await consultarOnboarding({ email: demo })).conta.faturacao, null, "Dados ausentes nunca são zero");
  await q("update equipa_afiliados set upline_email = $1 where email = $2", [novoMentor, demo]);
  assert.equal((await consultar(mentor)).status, 403); assert.equal((await consultar(novoMentor)).status, 200);
  await assert.rejects(guardarOnboarding({ email: mentor }, { ...base, idPedido: randomUUID(), registoId: randomUUID() }), (e: unknown) => e instanceof ErroOnboarding && e.status === 403);
  assert.equal((await admin(request({ acao: "consultar" }))).status, 200);
  assert.equal((await POST(request({ email: demo, ...base, idPedido: randomUUID(), faturacao: 999999 }))).status, 400);
  for (let i = 0; i < 35; i++) await guardarOnboarding({ email: demo }, { ...tarefa, idPedido: randomUUID(), concluido: i % 2 === 0 });
  const pagina1 = await consultarOnboarding({ email: demo }); assert.equal(pagina1.eventos.length, 30); assert(pagina1.proximoCursor);
  const pagina2 = await consultarOnboarding({ email: demo }, pagina1.proximoCursor); assert(pagina2.eventos.length > 0);
  assert(pagina2.eventos.every(e => e.ordem < pagina1.proximoCursor!));
  assert.equal(new Set([...pagina1.eventos, ...pagina2.eventos].map(e => e.id)).size, eventos().length, "Paginação sem duplicar nem perder eventos");
  const r = await consultar(demo); assert.equal(r.headers.get("Cache-Control"), "private, no-store");
  falha = true; assert.equal((await consultar(demo)).status, 503); falha = false;
  console.log("OK: metas próprias desde a entrada, valores ausentes, passos preservados, tarefas, histórico, correções, idempotência após JSONB, conflitos de versão, apoio atual, paginação, upline atual e admin; sem comunicações ou dados reais alterados.");
} finally { pool.query = queryOriginal; pool.connect = connectOriginal; globalThis.fetch = fetchOriginal; await fecharDb(); }

if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL!);
  const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  function normalizar(v: unknown): unknown {
    if (v instanceof Date) return v.toISOString();
    if (Array.isArray(v)) return v.map(normalizar);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, valor]) => [k, normalizar(valor)]));
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(v) && Number.isFinite(Date.parse(v))) return new Date(v).toISOString();
    return v;
  }
  planos.forEach((p, i) => { if (p.sql.startsWith("select")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `SQL real diferente no passo ${i}: ${p.sql.slice(0, 90)}`); });
  console.log(`OK DB: ${planos.length} consultas executadas em tabelas temporárias isoladas; autorizações, hierarquia alterada, valores próprios, versões e histórico confirmados. Dados reais intactos.`);
}
