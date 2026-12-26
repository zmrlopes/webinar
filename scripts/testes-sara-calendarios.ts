import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { CALENDARIO_CRIATIVO_SARA, DIAS_CRIATIVOS_SARA, TOTAL_CRIATIVO_SARA, filtrarCriativoSara, publicacaoSaraValida, publicadosSara } from "../src/lib/calendario-criativo-sara";
import { consultarCriativoSara, chaveCriativoSara } from "../src/lib/calendario-criativo-sara-servidor";
import { atividadesCalendarioSara2027, complementarCalendarioSara, instanteLisboaSara } from "../src/lib/calendario-sara-2027";
import { retiradasCalendarioSara } from "../src/lib/calendario-sara-servidor";
import { diaDoAcontecimento, type AcontecimentoCalendario } from "../src/lib/calendario-consultor";
import { ficheiroCalendario } from "../src/lib/calendario-dashboard";
import { idDetalhesCalendario } from "../src/lib/calendario-detalhes";
import { POST } from "../app/api/consultor/nova-area/calendario-criativo/route";
import { itensNavegacaoPesquisa } from "../src/lib/pesquisa-global-servidor";

assert.equal(DIAS_CRIATIVOS_SARA.length, 31); assert.equal(TOTAL_CRIATIVO_SARA, 155);
assert.equal(new Set(DIAS_CRIATIVOS_SARA.flatMap(d => d.conteudos.map(c => c.id))).size, 155);
for (const [i, d] of DIAS_CRIATIVOS_SARA.entries()) {
  assert.equal(d.data, `2027-01-${String(i + 1).padStart(2, "0")}`); assert.equal(d.conteudos.length, 5);
  assert.deepEqual(d.conteudos.map(c => c.hora), ["09:00", "12:00", "15:00", "18:00", "21:00"]);
  assert.deepEqual(d.conteudos.map(c => c.formato), ["story", "carrossel", "story", "reel", "story"]);
  assert(d.conteudos.every(c => c.titulo && c.instrucao));
}
if (existsSync("docs/Calendario criativo.pdf")) assert.equal(createHash("sha256").update(readFileSync("docs/Calendario criativo.pdf")).digest("hex"), CALENDARIO_CRIATIVO_SARA.origem.sha256, "Transcrição corresponde ao PDF fornecido");
assert(filtrarCriativoSara("inspiração", "story").length > 0); assert.equal(filtrarCriativoSara("", "story").length, 93);
assert.equal(filtrarCriativoSara("", "reel").length, 31); assert(!publicacaoSaraValida("2026-11-01:reel"));
assert.deepEqual(publicadosSara(["2027-01-01:0900", "2027-01-01:0900", "fora"]), ["2027-01-01:0900"]);
const pesquisaCriativo = itensNavegacaoPesquisa().filter(i => i.id.startsWith("criativo-sara:"));
assert.equal(pesquisaCriativo.length, 155); assert(pesquisaCriativo.every(i => i.destino.tipo === "seccao" && i.destino.seccao === "calendario-criativo" && i.destino.consulta === i.titulo));
assert.equal(instanteLisboaSara("2027-03-21", "21:25"), "2027-03-21T21:25:00.000Z");
assert.equal(instanteLisboaSara("2027-03-28", "21:25"), "2027-03-28T20:25:00.000Z");
const agenda = atividadesCalendarioSara2027();
assert.equal(agenda.filter(a => a.titulo.includes("Blue Monday")).length, 15);
assert.equal(agenda.filter(a => a.titulo.includes("BTL")).length, 16, "BTL nos dias assinalados, sem inferir fins de semana");
assert(!agenda.some(a => a.titulo === "Consultório" && diaDoAcontecimento(a) === "2027-02-12"));
assert(agenda.filter(a => a.titulo === "Formadores" || a.titulo === "Onboarding").every(a => !a.diaInteiro && a.comecaEm.endsWith("T21:00:00.000Z") && a.descricao?.includes("serão disponibilizados") && a.url === null));
assert(agenda.filter(a => a.titulo.includes("BTL")).every(a => !a.diaInteiro && a.comecaEm.endsWith("T19:00:00.000Z") && a.responsavel === "Vários responsáveis" && a.url === null));
assert.deepEqual(agenda.filter(a => a.local === "Portugal").map(a => [a.comecaEm, a.titulo]), [["2027-03-26", "Sexta-feira Santa · Portugal"], ["2027-03-28", "Domingo de Páscoa · Portugal"]]);
assert(agenda.some(a => a.titulo.includes("Webinar") && diaDoAcontecimento(a) === "2027-03-28"), "Identificar o feriado não cancela o webinar existente");
assert(!agenda.some(a => /sess[aã]o top/i.test(a.titulo)), "Sessão TOP sem data não recebe uma data inventada");
const oficiais: AcontecimentoCalendario[] = [{ id: "oficial", titulo: "Be Expert", categoria: "icligo", comecaEm: "2027-01-19T21:00:00Z", terminaEm: null, diaInteiro: false, local: "Online", url: "https://example.test/oficial", webinarId: "real", inscrito: true }];
assert.equal(complementarCalendarioSara("fora@example.test", oficiais), oficiais, "Outras contas recebem a mesma lista e nenhuma mudança visual");
const combinado = complementarCalendarioSara(demo, oficiais, { mes: "2027-01" });
assert.equal(combinado.filter(a => diaDoAcontecimento(a) === "2027-01-19" && /be expert|reservas na pr[aá]tica/i.test(a.titulo)).length, 1);
assert.equal(combinado.find(a => a.id === "oficial")!.webinarId, "real"); assert.equal(combinado.find(a => a.id === "oficial")!.inscrito, true);
assert(!complementarCalendarioSara(demo, [], { mes: "2027-01", retiradas: oficiais }).some(a => diaDoAcontecimento(a) === "2027-01-19" && /be expert|reservas na pr[aá]tica/i.test(a.titulo)), "Sessão cancelada não reaparece do PDF");
const diasPioneer = combinado.filter(a => a.titulo === "Pioneer Suíça"), presencial = complementarCalendarioSara(demo, [], { presenciais: true }).find(a => a.titulo === "Pioneer Suíça")!;
assert.equal(diasPioneer.length, 3); assert.equal(new Set([...diasPioneer, presencial].map(idDetalhesCalendario)).size, 1);
assert(ficheiroCalendario(diasPioneer[1]!).includes("DTSTART;VALUE=DATE:20270129\r\nDTEND;VALUE=DATE:20270201"));

const pedido = (c: unknown, origin?: string) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(c) });
assert.equal((await POST(pedido({}, "https://fora.test"))).status, 403);
assert.equal((await POST(pedido({ email: "fora@example.test", acao: "consultar" }))).status, 403);
if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), originalQuery = pool.query, memoria = new Map<string, unknown>(), planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
let membro = true;
async function q(sql: string, args: unknown[] = []) {
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table") || sql.startsWith("insert into equipa_afiliados") || sql.startsWith("insert into webinars")) { /* fixture */ }
  else if (sql.startsWith("delete from equipa_afiliados")) membro = false;
  else if (sql.includes("from equipa_afiliados")) rows = membro && args[0] === demo ? [{ email: demo }] : [];
  else if (sql.includes("from webinars w")) rows = [];
  else if (sql.startsWith("select valor")) rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else if (sql.startsWith("insert into dashboard_config") && sql.includes("jsonb_build_array")) { const atual = memoria.get(String(args[0])) as string[] ?? []; const ids = atual.filter(id => id !== args[1]); if (args[2]) ids.push(String(args[1])); ids.sort(); memoria.set(String(args[0]), ids); rows = [{ valor: ids }]; }
  else if (sql.startsWith("insert into dashboard_config")) memoria.set(String(args[0]), JSON.parse(String(args[1])));
  else throw Error(`SQL inesperado: ${sql}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) }); return { rows, rowCount: rows.length };
}
try {
  await q("create temp table equipa_afiliados (email text primary key)"); await q("create temp table dashboard_config (chave text primary key, valor jsonb, atualizado_em timestamptz default now())");
  await q("create temp table webinars (id text, titulo text, tipo text, publico_para_leads boolean, sessao_externa_em timestamptz, duracao_minutos int, cancelada_em timestamptz, destinatarios_emails text[])");
  await q("insert into equipa_afiliados (email) values ($1)", [demo]);
  const legado = `consultor:calendario-criativo:${demo}:v1`; await q("insert into dashboard_config (chave, valor) values ($1,$2::jsonb)", [legado, '["2026-11-01:reel"]']);
  pool.query = q as unknown as typeof pool.query;
  const antes = planos.length; assert.deepEqual(await retiradasCalendarioSara("outro@example.test"), []); assert.equal(planos.length, antes);
  assert.deepEqual(await retiradasCalendarioSara(demo), []);
  assert.deepEqual((await consultarCriativoSara(demo)).publicados, []);
  const a = { id: "2027-01-01:0900", publicado: true }; await consultarCriativoSara(demo, a); await consultarCriativoSara(demo, a);
  await consultarCriativoSara(demo, { id: "2027-01-01:1200", publicado: true }); assert.equal((await consultarCriativoSara(demo)).publicados.length, 2);
  await consultarCriativoSara(demo, { ...a, publicado: false }); assert.deepEqual((await consultarCriativoSara(demo)).publicados, ["2027-01-01:1200"]);
  assert.deepEqual(memoria.get(legado), ["2026-11-01:reel"]); assert(memoria.has(chaveCriativoSara(demo)));
  await assert.rejects(consultarCriativoSara(demo, { id: "2026-11-01:reel", publicado: true }));
  const resposta = await POST(pedido({ email: demo, acao: "consultar" })); assert.equal(resposta.status, 200); assert.equal(resposta.headers.get("Cache-Control"), "private, no-store");
  await q("delete from equipa_afiliados where email = $1", [demo]); assert.equal((await POST(pedido({ email: demo, acao: "consultar" }))).status, 403);
  console.log("OK: 155 conteúdos transcritos, 31 datas/horários, três stories distintos, progresso privado/idempotente e arquivo preservado; Elite-Pioneer com datas, alternativas únicas, cancelamentos, destinatários, identidade entre vistas e mudança de hora de Lisboa.");
} finally { pool.query = originalQuery; await fecharDb(); }
if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  for (const [i, p] of planos.entries()) if (p.sql.startsWith("select") || p.sql.includes("returning valor")) assert.deepEqual(resultados[i], p.rows, `SQL diferente no passo ${i}`);
  console.log(`OK DB: ${planos.length} consultas em tabelas temporárias, sem alterar dados reais ou publicar nas redes.`);
}
