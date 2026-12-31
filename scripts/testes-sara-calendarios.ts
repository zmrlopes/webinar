import "./_piloto";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { CALENDARIO_CRIATIVO_SARA, DIAS_CRIATIVOS_SARA, TOTAL_CRIATIVO_SARA, filtrarCriativoSara, publicacaoSaraValida, publicadosSara } from "../src/lib/calendario-criativo-sara";
import { consultarCriativoSara, chaveCriativoSara } from "../src/lib/calendario-criativo-sara-servidor";
import { atividadesCalendarioSara2027, complementarCalendarioSara, instanteLisboaSara } from "../src/lib/calendario-sara-2027";
import { retiradasCalendarioSara } from "../src/lib/calendario-sara-servidor";
import { diaDoAcontecimento, logoDoAcontecimento, logoNoDetalhe, type AcontecimentoCalendario } from "../src/lib/calendario-consultor";
import { acontecimentosSessoes } from "../src/lib/calendario-consultor-servidor";
import { eventosEquipa2027 } from "../src/lib/eventos-equipa-2027";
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

const sessoesReais = acontecimentosSessoes([
  { id: "patrick-real", titulo: "A tua oportunidade de negócio no turismo", tipo: "sincronizado", publico_para_leads: true, sessao_externa_em: new Date("2027-01-17T21:20:00Z"), duracao_minutos: 60, inscrito: false, tem_acesso_zoom: true },
  { id: "manual-real", titulo: "Core Rank - Registos e reservas", tipo: "formacao", publico_para_leads: false, sessao_externa_em: new Date("2027-01-20T21:00:00Z"), duracao_minutos: 90, inscrito: true, tem_acesso_zoom: true },
  { id: "kickoff-real", titulo: "Kick-Off Elite 2027", tipo: "formacao", publico_para_leads: false, sessao_externa_em: new Date("2027-01-15T21:00:00Z"), duracao_minutos: 90, inscrito: false, tem_acesso_zoom: true },
]);
const entradas = [...eventosEquipa2027("2027-01"), ...sessoesReais], antesCalendario = structuredClone(entradas);
const prioritario = complementarCalendarioSara(demo, entradas, { mes: "2027-01" });
for (const real of sessoesReais) {
  const noDia = prioritario.filter(a => diaDoAcontecimento(a) === diaDoAcontecimento(real) && !a.diaInteiro && a.comecaEm >= diaDoAcontecimento(real) + "T21:");
  assert.deepEqual(noDia, [real], "Só a sessão com Zoom aparece no lugar da previsão duplicada");
  assert.equal(real.url, null, "O acesso pessoal do Zoom não é exposto nem gerado pela leitura");
}
assert(prioritario.some(a => a.id === "sara-2027-reservas-bm-2027-01-17"), "Outra sessão às 19h continua na agenda");
assert(prioritario.some(a => a.id === "sara-2027-webinar-2027-01-24"), "Sem sessão real, mantém o anúncio previsto");
assert.deepEqual(entradas, antesCalendario, "A prioridade não altera registos, inscrições ou fontes");
assert.equal(complementarCalendarioSara("fora@example.test", entradas), entradas);
const sessao = (extra: Partial<AcontecimentoCalendario>): AcontecimentoCalendario => ({ ...sessoesReais[1]!, ...extra });
const janeiro4 = sessao({ id: "sessao-titulo-oficial", titulo: "Começar 2027 em equipa", comecaEm: "2027-01-04T21:00:00Z" });
assert.equal(complementarCalendarioSara(demo, [janeiro4], { mes: "2027-01" }).filter(a => diaDoAcontecimento(a) === "2027-01-04").length, 1, "O horário real substitui as previsões mesmo quando o título muda");
assert.equal(complementarCalendarioSara(demo, [{ ...janeiro4, temAcessoZoom: false }], { mes: "2027-01" }).filter(a => diaDoAcontecimento(a) === "2027-01-04").length, 3, "Sem acesso configurado não se infere um link a partir do ID");
assert.equal(complementarCalendarioSara(demo, [], { mes: "2027-01", retiradas: [janeiro4] }).filter(a => diaDoAcontecimento(a) === "2027-01-04").length, 0, "As previsões substituídas não reaparecem se a sessão real for cancelada");
assert(!complementarCalendarioSara(demo, eventosEquipa2027("2027-01"), { mes: "2027-01", retiradas: [sessoesReais[2]!] }).some(a => a.titulo === "Kick-Off Elite 2027"), "O mesmo cancelamento retira também a previsão da equipa");
const zoomDireto = { ...janeiro4, temAcessoZoom: undefined, url: "https://us02web.zoom.us/j/123456789?pwd=ensaio" };
const copiaManual = { ...zoomDireto, id: "manual-copia", zoomReuniaoId: "123456789" };
const daConta = { ...janeiro4, id: "conta-real", zoomProprio: true, zoomReuniaoId: "123456789" };
const semCopias = complementarCalendarioSara(demo, [copiaManual, daConta], { mes: "2027-01" });
assert(semCopias.some(a => a.id === daConta.id) && !semCopias.some(a => a.id === copiaManual.id), "Uma cópia manual do mesmo Zoom/horário não duplica a sessão sincronizada");
assert(complementarCalendarioSara(demo, [daConta, { ...copiaManual, comecaEm: "2027-01-04T19:00:00Z" }], { mes: "2027-01" }).some(a => a.id === copiaManual.id), "O mesmo link noutra sessão/horário não é apagado");
assert.equal(complementarCalendarioSara(demo, [zoomDireto], { mes: "2027-01" }).filter(a => diaDoAcontecimento(a) === "2027-01-04").length, 1);
const manualOutroLink = { ...copiaManual, titulo: daConta.titulo, zoomReuniaoId: "987654321" };
assert(!complementarCalendarioSara(demo, [manualOutroLink, daConta], { mes: "2027-01" }).some(a => a.id === manualOutroLink.id), "Uma sessão já anunciada com outro link não duplica a sessão real da conta");
const outraOcorrencia = { ...daConta, id: "conta-dia-seguinte", comecaEm: "2027-01-05T21:00:00Z" };
const repetida = { ...daConta, id: "conta-repetida", inscrito: false }, inscrita = { ...daConta, id: "conta-inscrita", inscrito: true };
for (const entradas of [[repetida, inscrita, outraOcorrencia], [outraOcorrencia, inscrita, repetida]]) {
  const resultado = complementarCalendarioSara(demo, entradas, { mes: "2027-01" }).filter(a => a.zoomProprio);
  assert.deepEqual(resultado.map(a => a.id), [inscrita.id, outraOcorrencia.id], "Uma ocorrência por reunião/hora; mantém a inscrição e as outras datas da série independentemente da ordem");
}
assert.equal(logoDoAcontecimento({ categoria: "formacao", zoomProprio: true, criadaPeloAdmin: false }), "/tropa-elite-logo.png");
assert.equal(logoDoAcontecimento({ categoria: "webinar", zoomProprio: true }), "/tropa-elite-logo.png", "Todas as reuniões da conta usam a marca da equipa");
assert.equal(logoDoAcontecimento({ categoria: "formacao", criadaPeloAdmin: true }), "/tropa-elite-logo.png");
assert.equal(logoDoAcontecimento({ categoria: "formacao", criadaPeloAdmin: false }), null, "Sincronizações de outras contas não recebem o nosso logótipo");
assert.equal(logoDoAcontecimento({ categoria: "icligo" }), "/icligo-logo.png");
for (const f of [{ zoomProprio: true, criadaPeloAdmin: false }, { criadaPeloAdmin: true }, atividadesCalendarioSara2027().find(a => a.categoria === "formacao")!]) assert.equal(logoNoDetalhe({ categoria: "formacao", ...f }), "/tropa-elite-logo.png", "Pop-up das formações da equipa");
assert.equal(logoNoDetalhe({ categoria: "formacao", criadaPeloAdmin: false }), null); assert.equal(logoNoDetalhe({ categoria: "icligo" }), "/icligo-logo.png"); assert.equal(logoNoDetalhe({ categoria: "evento" }), null);
assert.equal(agenda.find(a => a.id === "sara-2027-webinar-2027-01-24")!.lingua, "gb", "O calendário inglês tem uma bandeira válida ao abrir janeiro");
for (const url of ["https://zoom.us.example.test/j/123", "https://zoom.us/", "javascript:alert(1)", "https://forum.icligo.com/c/eventos-online/exemplo"]) {
  assert.equal(complementarCalendarioSara(demo, [{ ...zoomDireto, url }], { mes: "2027-01" }).filter(a => diaDoAcontecimento(a) === "2027-01-04").length, 3, "Um link genérico não é um acesso Zoom");
}
const expert = sessao({ id: "expert", titulo: "Be an Expert · Destinos", categoria: "icligo", lingua: "pt", comecaEm: "2027-01-19T20:00:00Z" });
assert(!complementarCalendarioSara(demo, [expert], { mes: "2027-01" }).some(a => a.id === "sara-2027-terca-2027-01-19"), "O nome oficial com an e a hora corrigida substituem a alternativa do PDF");
const espanhol = { ...expert, id: "espanhol", lingua: "es" as const }, portugues = { ...expert, id: "portugues", temAcessoZoom: false, url: "https://forum.icligo.com/c/eventos-online/portugues" };
const distintas = complementarCalendarioSara(demo, [espanhol, portugues, { ...expert, id: "mais-tarde", temAcessoZoom: false, comecaEm: "2027-01-19T22:00:00Z" }], { mes: "2027-01" });
assert(distintas.some(a => a.id === "espanhol") && distintas.some(a => a.id === "portugues") && distintas.some(a => a.id === "mais-tarde"), "Línguas e sessões reais em horários distintos mantêm-se");
const verao = sessao({ id: "verao-real", categoria: "webinar", titulo: "Apresentação do negócio", comecaEm: "2027-03-28T20:20:00Z" });
assert(!complementarCalendarioSara(demo, [verao], { mes: "2027-03" }).some(a => a.id === "sara-2027-webinar-2027-03-28"), "A prioridade mantém a hora de Lisboa depois da mudança de hora");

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
