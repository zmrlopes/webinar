import "./_piloto";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { db, fecharDb } from "../src/lib/db";
import { assinaturaZoomValida, chaveEventoZoom, LIMITE_WEBHOOK_ZOOM, referenciaEventoZoom, respostaValidacaoZoom, segredoZoomValido } from "../src/lib/zoom-webhook";
import { GET, POST } from "../app/api/webhooks/zoom/route";
import { POST as administrar } from "../app/api/admin/zoom/route";
import { proxy, config as configProxy } from "../proxy";

if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const segredoAnterior = process.env.ZOOM_WEBHOOK_SECRET_TOKEN, senhaAnterior = process.env.ADMIN_PASSWORD;
delete process.env.ZOOM_WEBHOOK_SECRET_TOKEN;
const segredo = "segredo-Zoom-apenas-para-ensaio", agora = Date.now(), tempo = String(Math.floor(agora / 1000));
const evento = { event: "meeting.created", event_ts: agora, payload: { account_id: "conta-teste", object: { id: "12345678901", topic: "Título privado", start_url: "https://example.test/host-privado", join_url: "https://zoom.us/j/12345678901", participant: { name: "Não guardar" } } } };
function assinar(texto: string, timestamp = tempo, chave = segredo) {
  return { "Content-Type": "application/json", "x-zm-request-timestamp": timestamp, "x-zm-signature": `v0=${createHmac("sha256", chave).update(`v0:${timestamp}:${texto}`).digest("hex")}` };
}
function pedido(corpo: unknown, assinado = true, timestamp = tempo, chave = segredo) {
  const texto = JSON.stringify(corpo);
  return new Request("https://example.test/api/webhooks/zoom", { method: "POST", headers: assinado ? assinar(texto, timestamp, chave) : { "Content-Type": "application/json" }, body: texto });
}
function admin(corpo: unknown, origin = "https://example.test") {
  return new Request("https://example.test/api/admin/zoom", { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify(corpo) });
}

assert(segredoZoomValido(segredo));
for (const v of [null, "", "curto", "segredo com espaços", "\n" + segredo, "x".repeat(513)]) assert(!segredoZoomValido(v));
assert.equal(respostaValidacaoZoom("desafio-zoom", segredo)!.encryptedToken, createHmac("sha256", segredo).update("desafio-zoom").digest("hex"));
assert(respostaValidacaoZoom("token+com/base64=", segredo));
assert.equal(respostaValidacaoZoom("", segredo), null);
assert.equal(respostaValidacaoZoom({ token: "x" }, segredo), null);
assert(assinaturaZoomValida(JSON.stringify(evento), new Headers(assinar(JSON.stringify(evento))), segredo, agora));
assert(!assinaturaZoomValida(JSON.stringify({ ...evento, event: "meeting.deleted" }), new Headers(assinar(JSON.stringify(evento))), segredo, agora));
assert(!assinaturaZoomValida(JSON.stringify(evento), new Headers(assinar(JSON.stringify(evento), String(Number(tempo) - 301))), segredo, agora));
assert(!assinaturaZoomValida(JSON.stringify(evento), new Headers(assinar(JSON.stringify(evento), String(Number(tempo) + 301))), segredo, agora));
assert(!assinaturaZoomValida(JSON.stringify(evento), new Headers({ "x-zm-signature": "v0=x" }), segredo, agora));
const referencia = referenciaEventoZoom(evento)!;
assert.equal(referencia.reuniaoId, "12345678901");
assert.equal(chaveEventoZoom(referencia), chaveEventoZoom({ ...referencia, recebidoEm: "2090-01-01T00:00:00Z" }));
assert(!JSON.stringify(referencia).includes("privado") && !JSON.stringify(referencia).includes("zoom.us") && !JSON.stringify(referencia).includes("participant"));
assert.equal(referenciaEventoZoom({ ...evento, payload: { ...evento.payload, object: { id: "../outro" } } }), null);

const pool = db(), queryOriginal = pool.query, memoria = new Map<string, unknown>();
const planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
let falhar = false;
async function q(sql: string, args: unknown[] = []) {
  if (falhar) throw Error("Fonte indisponível");
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table")) { /* fixture */ }
  else if (sql.startsWith("select valor")) rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else if (sql.startsWith("insert into dashboard_config")) {
    if (sql.includes("do update") || !memoria.has(String(args[0]))) memoria.set(String(args[0]), JSON.parse(String(args[1])));
  } else throw Error("SQL inesperado no ensaio Zoom");
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) });
  return { rows, rowCount: rows.length };
}
try {
  await q("create temp table dashboard_config (chave text primary key, valor jsonb not null, atualizado_em timestamptz default now())");
  pool.query = q as typeof pool.query;
  assert.equal(GET().status, 200);
  assert.equal((await POST(pedido({ event: "endpoint.url_validation", payload: { plainToken: "desafio" } }, false))).status, 503, "Sem segredo não confirma a validação");
  assert.equal((await administrar(admin({ acao: "guardar", secretToken: segredo }, "https://fora.test"))).status, 403);
  assert.equal((await administrar(admin({ acao: "guardar", secretToken: "curto" }))).status, 400);
  assert.equal((await administrar(admin({ acao: "ligar", credenciais: {} }))).status, 400);
  assert.equal((await administrar(admin({ acao: "ligar", credenciais: {} }, "https://fora.test"))).status, 403);
  const guardado = await administrar(admin({ acao: "guardar", secretToken: segredo }));
  assert.equal(guardado.status, 200);
  assert.deepEqual(await guardado.json(), { configurado: true, geridoNoAlojamento: false, sincronizacaoCalendarioAtiva: false, ultimaSincronizacao: null, contaTeste: "zmrlopes@gmail.com" });
  const tamanho = memoria.size;
  const crc = await POST(pedido({ event: "endpoint.url_validation", payload: { plainToken: "desafio" } }, false));
  assert.equal(crc.status, 200); assert.equal(crc.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await crc.json(), respostaValidacaoZoom("desafio", segredo));
  assert.equal(memoria.size, tamanho, "A validação não altera configurações ou sessões");
  assert.equal((await POST(pedido({ event: "endpoint.url_validation", payload: {} }, false))).status, 400);
  assert.equal((await POST(pedido(evento, false))).status, 401);
  assert.equal((await POST(pedido(evento, true, String(Number(tempo) - 600)))).status, 401);
  assert.equal((await POST(pedido(evento, true, tempo, "outro-segredo-para-ensaio"))).status, 401);
  assert.equal((await POST(new Request("https://example.test/api/webhooks/zoom", { method: "POST", body: "{" }))).status, 400);
  assert.equal((await POST(new Request("https://example.test/api/webhooks/zoom", { method: "POST", body: "x".repeat(LIMITE_WEBHOOK_ZOOM + 1) }))).status, 413);
  assert.equal((await POST(pedido(evento))).status, 204);
  const primeiro = memoria.get(chaveEventoZoom(referencia));
  assert.equal((await POST(pedido(evento))).status, 204);
  assert.deepEqual(memoria.get(chaveEventoZoom(referencia)), primeiro, "Reentregas não alteram a primeira receção");
  assert.equal(memoria.size, tamanho + 1);
  for (const event of ["meeting.updated", "meeting.deleted"]) assert.equal((await POST(pedido({ ...evento, event }))).status, 204);
  assert.equal(memoria.size, tamanho + 3);
  assert.equal((await POST(pedido({ ...evento, event: "meeting.started" }))).status, 204);
  assert.equal(memoria.size, tamanho + 3);
  assert.equal((await POST(pedido({ ...evento, payload: { ...evento.payload, object: {} } }))).status, 400);
  const estado = await administrar(admin({ acao: "consultar" })); assert(!JSON.stringify(await estado.json()).includes(segredo));
  process.env.ZOOM_WEBHOOK_SECRET_TOKEN = segredo;
  assert.equal((await administrar(admin({ acao: "guardar", secretToken: segredo }))).status, 409);
  falhar = true;
  assert.equal((await POST(pedido(evento))).status, 503, "Falhas de persistência pedem reentrega ao Zoom");
  falhar = false;
  process.env.ADMIN_PASSWORD = "senha-admin-ensaio";
  assert(configProxy.matcher.includes("/admin/:path*") && configProxy.matcher.includes("/api/admin/:path*"));
  for (const caminho of ["/admin/zoom", "/api/admin/zoom"]) assert.equal(proxy(new NextRequest("https://example.test" + caminho)).status, 401);
  assert(planos.every(p => p.sql.startsWith("select") || p.sql.startsWith("create temp table") || p.sql.startsWith("insert into dashboard_config")), "Não altera sessões/inscrições nem envia comunicações");
  console.log("OK Zoom: CRC, assinaturas, integridade do corpo, timestamps, configuração protegida, segredo não devolvido, fila durável/idempotente só com referências, erros recuperáveis e calendário inalterado.");
} finally {
  pool.query = queryOriginal; await fecharDb();
  if (segredoAnterior === undefined) delete process.env.ZOOM_WEBHOOK_SECRET_TOKEN; else process.env.ZOOM_WEBHOOK_SECRET_TOKEN = segredoAnterior;
  if (senhaAnterior === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = senhaAnterior;
}
if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  planos.forEach((p, i) => { if (p.sql.startsWith("select")) assert.deepEqual(resultados[i], p.rows, `SQL diferente no passo ${i}`); });
  console.log(`OK DB Zoom: ${planos.length} consultas em tabela temporária isolada, sem segredos ou sessões reais alterados.`);
}
