import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { eventosEquipa2027, eventosPresenciais2027 } from "../src/lib/eventos-equipa-2027";
import { aplicarAjustesCalendario, atividadesDaSerie, atividadesParaAdmin, comDetalhesCalendario, idDetalhesCalendario, validarPedidoDetalhesCalendario, ErroDetalhesCalendario, type DetalhesCalendario } from "../src/lib/calendario-detalhes";
import type { AcontecimentoCalendario } from "../src/lib/calendario-consultor";
import { atividadesCalendarioSara2027 } from "../src/lib/calendario-sara-2027";
import { informacaoCalendario } from "../src/lib/informacoes-piloto-fontes";
import { aplicarDetalhesCalendario, guardarDetalhesCalendario, historicoDetalhesCalendario, lerAjustesCalendario, mudarRetiradaCalendario } from "../src/lib/calendario-detalhes-servidor";
import { ficheiroCalendario, formatoAcontecimento } from "../src/lib/calendario-dashboard";
import { POST } from "../app/api/admin/calendario-detalhes/route";

const id = "sessao-teste", pedido = { id, idPedido: randomUUID(), descricao: "Formação prática\nLeva as tuas dúvidas.", responsavel: "Equipa de formação", local: "Sala; Norte", formato: "hibrido", revisao: 0 };
assert.deepEqual(validarPedidoDetalhesCalendario(pedido), pedido);
for (const v of [{ ...pedido, id: "../outro" }, { ...pedido, formato: "inventado" }, { ...pedido, revisao: 1.2 }, { ...pedido, idPedido: "x" }, { ...pedido, descricao: "x".repeat(4001) },
  ...["inicio", "fim", "comecaEm", "terminaEm", "url", "webinarId", "destinatarios", "inscrito", "retirada", "equivalentes", "original"].map(k => ({ ...pedido, [k]: "inventado" }))]) assert.throws(() => validarPedidoDetalhesCalendario(v), ErroDetalhesCalendario);
assert.deepEqual(validarPedidoDetalhesCalendario({ ...pedido, titulo: " Novo ", dia: "2027-02-03", hora: "19:30" }), { ...pedido, titulo: "Novo", dia: "2027-02-03", hora: "19:30" });
for (const v of [{ dia: "2027-02-30" }, { dia: "2027-99-99" }, { dia: "", hora: "19:30" }, { dia: "2027-02-03", hora: "25:00" }, { titulo: "x".repeat(201) }]) assert.throws(() => validarPedidoDetalhesCalendario({ ...pedido, ...v }), ErroDetalhesCalendario);

const lista = eventosPresenciais2027("2027-01-01").find(a => a.titulo === "Be a Rock")!;
// Vista do admin: uma linha por atividade, com as cópias que só os outros TPs veem.
const base = (id: string, titulo: string, comecaEm: string, extra: Partial<AcontecimentoCalendario> = {}): AcontecimentoCalendario => ({ id, titulo, categoria: "formacao", comecaEm, terminaEm: null, diaInteiro: false, local: "Online", url: null, ...extra });
const previsao = atividadesCalendarioSara2027().find(a => a.id === "sara-2027-comunidade-2027-02-01")!, seguinte = atividadesCalendarioSara2027().find(a => a.id === "sara-2027-comunidade-2027-02-08")!;
const zoom = base("sessao-z", "Core Rank · Sala", "2027-02-03T21:00:00Z", { webinarId: "z", zoomProprio: true, temAcessoZoom: true }), copia = base("forum-icligo-9", "CORE RANK", "2027-02-03T21:00:00Z", { categoria: "icligo" }), soOutros = base("forum-icligo-10", "Só no fórum", "2027-02-04T15:00:00Z", { categoria: "icligo" });
const reuniao = base("acompanhamento-1", "Reunião privada", "2027-02-02T10:00:00Z");
const admin = atividadesParaAdmin([previsao, seguinte, zoom, lista, reuniao], [copia, soOutros, ...eventosEquipa2027("2027-01").filter(a => a.titulo === "Be a Rock")], []);
assert.deepEqual(admin.map(a => a.referencia), [idDetalhesCalendario(lista), previsao.id, zoom.id, soOutros.id, seguinte.id], "Tudo o que alguém vê, sem repetir nem expor reuniões privadas");
const linhaZoom = admin.find(a => a.id === zoom.id)!; assert.deepEqual(linhaZoom.equivalentes, [copia.id]);
assert.deepEqual(admin.map(a => a.dataEditavel), [false, true, false, false, true], "Datas de sessões, Zoom, fórum e encontros mudam-se na origem");
assert.deepEqual(atividadesDaSerie(admin, admin[1]!).map(a => a.id), [previsao.id, seguinte.id]); assert.deepEqual(atividadesDaSerie(admin, admin[4]!).map(a => a.id), [seguinte.id], "A série nunca inclui datas anteriores");
const registo = (id: string, extra: Partial<DetalhesCalendario>): DetalhesCalendario => ({ id, descricao: "", responsavel: "", local: "", formato: "", revisao: 1, atualizadoEm: "2026-12-31T12:00:00Z", idPedido: "", ...extra });
const retirar = [registo(zoom.id, { retirada: true, equivalentes: [copia.id] })];
assert.deepEqual(aplicarAjustesCalendario([zoom, previsao], retirar), [previsao]); assert.deepEqual(aplicarAjustesCalendario([copia, soOutros], retirar), [soOutros], "A cópia sai também para os restantes TPs");
const mudada = comDetalhesCalendario(previsao, registo(previsao.id, { titulo: "Nova", dia: "2027-04-05", hora: "19:30" }));
assert.equal(mudada.comecaEm, "2027-04-05T18:30:00.000Z", "Hora de Lisboa no verão"); assert.equal(mudada.titulo, "Nova"); assert(!/Horário/.test(mudada.descricao!), "A descrição não contradiz a nova hora");
assert.equal(comDetalhesCalendario(previsao, registo(previsao.id, { dia: "2027-02-02", hora: "" })).diaInteiro, true); assert.equal(comDetalhesCalendario(zoom, registo(zoom.id, { dia: "2027-02-20", hora: "10:00" })).comecaEm, zoom.comecaEm);
assert.equal(informacaoCalendario(mudada).popup, false, "Editar no admin não abre pop-ups à equipa"); assert.equal(informacaoCalendario(previsao).popup, undefined);
const dias = eventosEquipa2027("2027-01").filter(a => a.titulo === "Be a Rock");
assert.equal(new Set([...dias, lista].map(idDetalhesCalendario)).size, 1, "Mesmos detalhes em todos os dias e vistas");
const request = (v: unknown, origin?: string) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(v) });
assert.equal((await POST(request({}, "https://fora.test"))).status, 403);
assert.equal((await POST(request({ acao: "apagar" }))).status, 400);
if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), originalQuery = pool.query, originalConnect = pool.connect, originalFetch = globalThis.fetch;
const memoria = new Map<string, DetalhesCalendario | { intacto: boolean }>(), planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
let falha = false;
async function q(sql: string, args: unknown[] = []) {
  if (/^(begin|commit|rollback)/.test(sql) || sql.includes("pg_advisory_xact_lock")) return { rows: [], rowCount: 0 };
  if (falha) throw Error("Indisponível");
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table")) { /* fixture */ }
  else if (sql.startsWith("select valor") && sql.includes("not like '%:versao:%'")) rows = [...memoria.entries()].filter(([k]) => k.startsWith(String(args[0])) && !/:(versao|pedido):/.test(k)).sort(([a], [b]) => a < b ? -1 : 1).map(([, valor]) => ({ valor }));
  else if (sql.startsWith("select valor") && sql.includes("starts_with")) rows = [...memoria.entries()].filter(([k]) => k.startsWith(String(args[0]))).map(([, valor]) => ({ valor })).sort((a, b) => (b.valor as DetalhesCalendario).revisao - (a.valor as DetalhesCalendario).revisao);
  else if (sql.startsWith("select valor")) rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else if (sql.startsWith("insert into dashboard_config")) {
    if (!sql.includes("do update")) assert(!memoria.has(String(args[0])), "Não substitui versões nem pedidos existentes");
    memoria.set(String(args[0]), JSON.parse(String(args[1])));
  } else throw Error(`SQL inesperado: ${sql}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) });
  return { rows, rowCount: rows.length };
}
try {
  await q("create temp table dashboard_config (chave text primary key, valor jsonb not null, atualizado_em timestamptz default now())");
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", ["preservar:inscricoes", '{"intacto":true}']);
  pool.query = q as unknown as typeof pool.query; pool.connect = (async () => ({ query: q, release() {} })) as unknown as typeof pool.connect;
  globalThis.fetch = (async () => { throw Error("Não são permitidas comunicações ou fontes externas."); }) as typeof fetch;
  const a = { ...lista, id, webinarId: "webinar-original", inscrito: true, url: "https://example.test/acesso-original" };
  assert.deepEqual(await aplicarDetalhesCalendario([a]), [a], "Sem ajustes o calendário fica igual");
  const guardado = await guardarDetalhesCalendario(pedido), quantidade = memoria.size;
  assert.equal(guardado.revisao, 1); await guardarDetalhesCalendario(pedido); assert.equal(memoria.size, quantidade);
  const atualizados = await aplicarDetalhesCalendario([a]);
  assert.equal(atualizados[0]!.descricao, pedido.descricao); assert.equal(formatoAcontecimento(atualizados[0]!), "Presencial / online");
  assert.equal(atualizados[0]!.url, a.url); assert.equal(atualizados[0]!.webinarId, a.webinarId); assert.equal(atualizados[0]!.comecaEm, a.comecaEm); assert.equal(atualizados[0]!.inscrito, true);
  const ics = ficheiroCalendario(atualizados[0]!).replace(/\r\n /g, "");
  assert(ics.includes("Formação prática\\nLeva as tuas dúvidas.")); assert(ics.includes("Formador / responsável: Equipa de formação")); assert(ics.includes("LOCATION:Sala\\; Norte"));
  await assert.rejects(guardarDetalhesCalendario({ ...pedido, idPedido: randomUUID() }), (e: unknown) => e instanceof ErroDetalhesCalendario && e.status === 409);
  await assert.rejects(guardarDetalhesCalendario({ ...pedido, descricao: "Não reutilizar pedido" }), (e: unknown) => e instanceof ErroDetalhesCalendario && e.status === 409);
  await guardarDetalhesCalendario({ ...pedido, idPedido: randomUUID(), revisao: 1, descricao: "Atualizada" });
  await guardarDetalhesCalendario(pedido); assert.equal((await aplicarDetalhesCalendario([a]))[0]!.descricao, "Atualizada", "Repetir um pedido antigo não repõe a versão antiga");
  assert.equal((await historicoDetalhesCalendario(id)).length, 2);
  const semExtras = comDetalhesCalendario(a, { ...guardado, descricao: "", responsavel: "", local: "", formato: "" }); assert.equal(semExtras.local, a.local);
  assert.deepEqual(memoria.get("preservar:inscricoes"), { intacto: true });
  // Retirar preserva a edição e as fontes; repetir não cria versões; repor devolve tudo.
  const alvo = { ...admin[1]!, referencia: id, original: a, equivalentes: ["forum-icligo-9"] };
  assert.deepEqual(await mudarRetiradaCalendario([{ id, atividade: alvo }, { id: "sara-2027-outra", atividade: { ...alvo, referencia: "sara-2027-outra", equivalentes: [] } }], true), ["sara-2027-outra", id]);
  assert.deepEqual(await aplicarDetalhesCalendario([a, copia]), []); const antesRepetir = memoria.size;
  assert.deepEqual(await mudarRetiradaCalendario([{ id, atividade: alvo }], true), []); assert.equal(memoria.size, antesRepetir);
  assert.equal((await lerAjustesCalendario()).length, 2, "Versões e pedidos não contam como ajustes");
  await mudarRetiradaCalendario([{ id }], false); assert.equal((await aplicarDetalhesCalendario([a]))[0]!.descricao, "Atualizada");
  assert.equal((await historicoDetalhesCalendario(id)).length, 4); assert.equal((await lerAjustesCalendario()).find(d => d.id === id)!.original!.titulo, a.titulo);
  falha = true; await assert.rejects(aplicarDetalhesCalendario([a])); falha = false;
  console.log("OK: retirar/repor/editar para toda a equipa, séries, cópias entre fontes, datas só onde a origem o permite, identidade entre vistas, versão/histórico, idempotência, conflitos, iCalendar e fontes/inscrições originais preservadas; sem envios.");
} finally { pool.query = originalQuery; pool.connect = originalConnect; globalThis.fetch = originalFetch; await fecharDb(); }
if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  function normalizar(v: unknown): unknown { if (Array.isArray(v)) return v.map(normalizar); if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, normalizar(v)])); return v; }
  planos.forEach((p, i) => { if (p.sql.startsWith("select")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `SQL diferente no passo ${i}`); });
  console.log(`OK DB: ${planos.length} consultas em tabelas temporárias isoladas, sem dados reais alterados.`);
}
