import "./_piloto";
import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { diaEmPortugal, mudarMes, type AcontecimentoCalendario } from "../src/lib/calendario-consultor";
import { acontecimentoPorTerminar, estadoInscricao, ficheiroCalendario, proximosCompromissos } from "../src/lib/calendario-dashboard";
import { comIntervaloCompleto, obterCalendarioAdmin, obterProximosCompromissos } from "../src/lib/calendario-consultor-servidor";
import { eventosEquipa2027, eventosPresenciais2027 } from "../src/lib/eventos-equipa-2027";
import { POST } from "../app/api/consultor/nova-area/calendario/route";
import { EMAIL_PAINEL_DEMONSTRACAO } from "../src/lib/demo";
import { informacoesCalendario } from "../src/lib/informacoes-piloto-fontes";
import { CHAVE_SESSOES_INICIAIS_ZOOM } from "../src/lib/zoom-conta";

if (process.argv.includes("--db")) await import("./_env");

const atividade = (id: string, comecaEm: string, extra: Partial<AcontecimentoCalendario> = {}): AcontecimentoCalendario => ({
  id, titulo: id, categoria: "formacao", comecaEm, terminaEm: null, diaInteiro: false, local: "Online", url: null, ...extra,
});
const agora = new Date("2027-01-10T23:59:59Z");
const encontro = atividade("encontro", "2027-01-08", { diaInteiro: true, diaFim: "2027-01-10", categoria: "evento" });
assert(acontecimentoPorTerminar(encontro, agora));
assert(!acontecimentoPorTerminar(encontro, new Date("2027-01-11T00:00:00Z")));
assert(acontecimentoPorTerminar(atividade("verao", "2027-04-29", { diaInteiro: true }), new Date("2027-04-29T22:59:59Z")));
assert(!acontecimentoPorTerminar(atividade("verao", "2027-04-29", { diaInteiro: true }), new Date("2027-04-29T23:00:00Z")));
const curso = atividade("curso", "2027-01-10T23:30:00Z", { terminaEm: "2027-01-11T00:30:00Z", inscrito: false });
const inscrito = atividade("inscrito", "2027-02-01T20:00:00Z", { webinarId: "w2", inscrito: true });
assert.deepEqual(proximosCompromissos([inscrito, curso, encontro, curso, atividade("passado", "2027-01-01T10:00:00Z")], agora).map(a => a.id), ["encontro", "curso", "inscrito"]);
assert.equal(proximosCompromissos([curso, inscrito], agora, 1)[0]!.id, "curso", "A inscrição não é um filtro");
assert.equal(estadoInscricao(inscrito), "Inscrito");
assert.deepEqual(proximosCompromissos([
  atividade("online", "2027-03-28T23:30:00Z"), atividade("dia", "2027-03-29", { diaInteiro: true }),
], new Date("2027-03-28T22:00:00Z")).map(a => a.id), ["dia", "online"], "Ordena os dias na hora de Lisboa, incluindo o verão");

const diaMeio = eventosEquipa2027("2027-01").find(a => a.titulo === "Be a Rock" && a.comecaEm === "2027-01-09")!;
const completo = comIntervaloCompleto(diaMeio);
assert.equal(completo.diaInicio, "2027-01-08"); assert.equal(completo.diaFim, "2027-01-10");
const ics = ficheiroCalendario(completo, agora);
assert(ics.includes("DTSTART;VALUE=DATE:20270108\r\nDTEND;VALUE=DATE:20270111"));
const icsLista = ficheiroCalendario(eventosPresenciais2027("2027-01-01").find(a => a.titulo === "Be a Rock")!, agora);
assert.equal(ics.match(/UID:([^\r]+)/)?.[1], icsLista.match(/UID:([^\r]+)/)?.[1], "O mesmo encontro tem a mesma identidade na exportação da grelha e da lista");
const titulo = "Formação, reservas; dúvidas \\ equipa\n" + "á✈️".repeat(50);
const exportado = ficheiroCalendario({ ...curso, titulo }, agora);
const desdobrado = exportado.replace(/\r\n /g, "");
assert(desdobrado.includes("SUMMARY:Formação\\, reservas\\; dúvidas \\\\ equipa\\n"));
assert(desdobrado.includes("DTSTART:20270110T233000Z"));
assert(desdobrado.includes("DTEND:20270111T003000Z"));
for (const linha of exportado.split("\r\n")) assert(Buffer.byteLength(linha, "utf8") <= 75, "Linhas UTF-8 compatíveis com iCalendar");
assert(!exportado.includes("ATTENDEE") && !exportado.includes("ORGANIZER"), "Exportar um ficheiro não inscreve nem envia convites");

async function main() {
  process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
  const pool = db(), originalQuery = pool.query, originalFetch = globalThis.fetch;
  const consultas: { sql: string; args: unknown[] }[] = [];
  const demo = EMAIL_PAINEL_DEMONSTRACAO, outro = "tp@example.test", fora = "fora@example.test";
  const mes = diaEmPortugal().slice(0, 7), seguinte = mudarMes(mes, 1);
  const dataSessao = new Date(`${seguinte}-02T20:00:00Z`);
  const forum = atividade("forum-icligo-1", `${seguinte}-03T20:00:00Z`, { categoria: "icligo", url: "https://forum.icligo.com/c/eventos-online/teste", lingua: "pt" });
  const ajustes: object[] = []; let emAdmin = false;
  let falhar = false, fontesZoom = false, referenciaZoom = true;
  const sessoesZoom = [
    { id: "patrick", titulo: "A tua oportunidade de negócio no turismo", tipo: "sincronizado", publico_para_leads: true, sessao_externa_em: new Date("2027-01-17T21:20:00Z"), duracao_minutos: 60, inscrito: false, tem_acesso_zoom: true },
    { id: "manual", titulo: "Core Rank - Registos", tipo: "formacao", publico_para_leads: false, sessao_externa_em: new Date("2027-01-20T21:00:00Z"), duracao_minutos: 90, inscrito: true, tem_acesso_zoom: true, zoom_proprio: true, zoom_reuniao_id: "12345678901" },
  ];
  pool.query = (async (sql: string, args: unknown[] = []) => {
    assert(/^(select|with)\b/.test(sql.trim()), "Leituras do calendário não gravam inscrições nem enviam comunicações");
    consultas.push({ sql, args });
    if (sql.startsWith("with configuracao as")) return { rows: [] };
    if (sql.includes("from equipa_afiliados")) return { rows: args[0] === fora ? [] : [{ email: args[0], nome: "TP" }] };
    if (sql.includes("not like '%:versao:%'")) return { rows: ajustes.map(valor => ({ valor })) };
    if (args[0] === CHAVE_SESSOES_INICIAIS_ZOOM) return { rows: referenciaZoom ? [{ valor: { sessoes: ["sessao-manual"] } }] : [] };
    if (sql.startsWith("select valor from dashboard_config")) return { rows: [{ valor: { mes, atualizadoEm: new Date().toISOString(), formacoes: [] } }] };
    if (sql.includes("valor->'formacoes'")) return { rows: [{ formacoes: [forum] }] };
    if (sql.includes("from webinars w")) {
      if (falhar) throw Error("Indisponível");
      if (sql.includes("w.cancelada_em is not null")) return { rows: [] };
      assert(sql.includes("w.cancelada_em is null")); assert.equal(sql.includes("w.destinatarios_emails is null"), !emAdmin, "Só a gestão do admin lê sessões de todos os destinatários");
      if (fontesZoom) return { rows: sessoesZoom };
      return { rows: [{ id: "w1", titulo: "Curso", tipo: "formacao", publico_para_leads: false, sessao_externa_em: dataSessao, duracao_minutos: 60, inscrito: args.includes(outro) }] };
    }
    if (sql.includes("from formacoes_externas")) return { rows: [{ id: "f1", titulo: "Mesmo curso", sessao_externa_em: new Date(forum.comecaEm), link: forum.url }] };
    throw Error("Consulta inesperada");
  }) as typeof pool.query;
  globalThis.fetch = (async () => { throw Error("Este teste não permite serviços externos nem envios"); }) as typeof fetch;
  const pedido = (email: string, compacto?: boolean, mesPedido = mes) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, mes: mesPedido, compacto, destinatarios: "todos" }) });
  let sqlFuturo: string | undefined, sqlMensal: string | undefined;
  try {
    assert.equal((await POST(pedido(fora, true))).status, 403);
    assert.equal((await POST(pedido(outro, true))).status, 403, "Outras contas não abrem o novo resumo");
    assert.equal((await POST(pedido(demo, true, "2027-13"))).status, 400);
    const publico = await POST(pedido(outro)); assert.equal(publico.status, 200);
    const dadosOutro = await publico.json(); assert(!("proximos" in dadosOutro));
    assert.equal(dadosOutro.acontecimentos.find((a: AcontecimentoCalendario) => a.webinarId === "w1").inscrito, true);
    const resposta = await POST(pedido(` ${demo.toUpperCase()} `, true)); assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get("Cache-Control"), "private, no-store");
    const dados = await resposta.json();
    assert(Array.isArray(dados.proximos)); assert(dados.proximos.length <= 4);
    assert.equal(dados.acontecimentos.find((a: AcontecimentoCalendario) => a.webinarId === "w1").inscrito, false, "A inscrição é privada da própria conta");
    const proximos = await obterProximosCompromissos(demo, [], new Date(`${seguinte}-01T00:00:00Z`));
    assert(proximos.some(a => a.webinarId === "w1" && !a.inscrito), "Inclui atividades sem inscrição de meses seguintes");
    assert(proximos.some(a => a.id === forum.id));
    assert(!proximos.some(a => a.id === "icligo-f1"), "A mesma formação não duplica entre fórum e registo manual");
    sqlFuturo = consultas.find(c => c.sql.includes("from webinars w") && c.sql.includes("limit 40"))!.sql;
    const cache = consultas.find(c => c.sql.includes("valor->'formacoes'"))!;
    assert.equal(cache.args[1], true, "Mantém as últimas formações importadas perante falhas de sincronização");
    sqlMensal = consultas.find(c => c.sql.includes("from webinars w") && c.sql.includes("$3 = any"))!.sql;
    fontesZoom = true;
    const comZoom = await POST(pedido(demo, true, "2027-01")); assert.equal(comZoom.status, 200);
    const janeiro = (await comZoom.json()).acontecimentos as AcontecimentoCalendario[];
    const futuros = await obterProximosCompromissos(demo, [], new Date("2027-01-17T00:00:00Z"), true);
    for (const lista of [janeiro, futuros]) {
      assert(!lista.some(a => a.id === "sara-2027-webinar-2027-01-17" || a.id === "sara-2027-core-2027-01-20"));
      assert.equal(lista.find(a => a.webinarId === "patrick")!.comecaEm, "2027-01-17T21:20:00.000Z");
      assert.equal(lista.find(a => a.webinarId === "manual")!.inscrito, true);
      assert.equal(lista.find(a => a.webinarId === "patrick")!.url, null);
      assert.equal(lista.find(a => a.webinarId === "patrick")!.temAcessoZoom, true);
      assert.equal(lista.find(a => a.webinarId === "manual")!.criadaPeloAdmin, false);
      assert(!lista.some(a => "zoomReuniaoId" in a), "A deduplicação não expõe o ID privado da reunião");
    }
    sessoesZoom.push({ ...sessoesZoom[1]!, id: "nova-sara", titulo: "Nova formação da Sara", inscrito: false, sessao_externa_em: new Date("2027-01-21T21:00:00Z"), zoom_proprio: true, zoom_reuniao_id: "98765432101" });
    const noticiasCalendario = await informacoesCalendario(demo);
    assert.equal(noticiasCalendario.find(a => a.id === "sessao-manual")!.popup, false);
    assert.equal(noticiasCalendario.find(a => a.id === "sessao-manual")!.visivel, false, "A formação inicial mantém-se no calendário mas sai do sino");
    assert.equal(noticiasCalendario.find(a => a.id === "sessao-nova-sara")!.popup, true, "A fonte real distingue os IDs iniciais da nova sessão Zoom");
    // Ajustes do admin: retiradas e datas mudadas valem no mês, nos próximos e para os outros TPs.
    const mesDe = async (conta: string, m: string) => (await (await POST(pedido(conta, false, m))).json()).acontecimentos as AcontecimentoCalendario[];
    const ajuste = (id: string, extra: object) => ({ id, descricao: "", responsavel: "", local: "", formato: "", revisao: 1, atualizadoEm: "2026-12-31T12:00:00Z", idPedido: "", ...extra });
    ajustes.push(ajuste("sessao-patrick", { retirada: true }), ajuste("encontro-2027-01-15", { dia: "2027-02-16", hora: "20:00", original: { comecaEm: "2027-01-15T21:00:00.000Z" } }));
    for (const conta of [demo, outro]) {
      const jan = await mesDe(conta, "2027-01"), fev = await mesDe(conta, "2027-02");
      assert(!jan.some(a => a.webinarId === "patrick" || a.titulo === "Kick-Off Elite 2027")); assert(jan.some(a => a.webinarId === "manual"));
      assert.equal(fev.find(a => a.titulo === "Kick-Off Elite 2027")!.comecaEm, "2027-02-16T20:00:00.000Z"); assert.equal(fev.filter(a => a.titulo === "Kick-Off Elite 2027").length, 1);
    }
    assert(!(await mesDe(demo, "2027-01")).some(a => a.id === "sara-2027-webinar-2027-01-17"), "Retirar a sessão real não faz voltar a previsão");
    const ajustados = await obterProximosCompromissos(demo, [], new Date("2027-01-10T00:00:00Z"), true);
    assert(!ajustados.some(a => a.webinarId === "patrick")); assert.equal(ajustados.find(a => a.titulo === "Kick-Off Elite 2027")!.comecaEm, "2027-02-16T20:00:00.000Z");
    emAdmin = true; const gestao = await obterCalendarioAdmin([], new Date("2027-01-10T00:00:00Z")); emAdmin = false;
    assert(!gestao.atividades.some(a => a.webinarId === "patrick")); assert(gestao.atividades.some(a => a.webinarId === "manual")); assert(!JSON.stringify(gestao).includes("zoomReuniaoId"));
    ajustes.length = 0;
    referenciaZoom = false;
    await assert.rejects(informacoesCalendario(demo), /sessões iniciais/, "Sem confirmar a referência não se publicam novidades com regras inventadas");
    referenciaZoom = true;
    falhar = true;
    const originalError = console.error; console.error = () => {};
    try { assert.equal((await POST(pedido(demo, true))).status, 500, "Falhas não são publicadas como um calendário vazio"); } finally { console.error = originalError; }
  } finally { pool.query = originalQuery; globalThis.fetch = originalFetch; await fecharDb(); }
  console.log("OK: corte por data em Lisboa, ordem, vários dias, todas as atividades, iCalendar, calendário completo, resumo piloto, privacidade, deduplicação e falhas.");

  if (process.argv.includes("--db")) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(process.env.DATABASE_URL!);
    const aberto = "00000000-0000-4000-8000-000000000001", restrito = "00000000-0000-4000-8000-000000000002", cancelado = "00000000-0000-4000-8000-000000000003";
    const data = "2090-01-01T20:00:00Z";
    const resultados = await sql.transaction([
      sql.query("create temp table webinars (like public.webinars including defaults) on commit drop"),
      sql.query("create temp table registrations (like public.registrations including defaults) on commit drop"),
      sql.query(`insert into webinars (id,titulo,tipo,sessao_externa_em,duracao_minutos,publico_para_leads,destinatarios_emails,cancelada_em,sessao_externa_id,link_zoom) values
        ($1,'Aberta','formacao',$4,60,false,null,null,'formacao-manual','https://us02web.zoom.us/j/123456789'), ($2,'Restrita','sincronizado',$4,60,false,array[$5],null,'patrick-real',null), ($3,'Cancelada','formacao',$4,60,false,null,now(),'formacao-cancelada','https://us02web.zoom.us/j/987654321')`, [aberto, restrito, cancelado, data, demo]),
      sql.query(`insert into registrations (webinar_id,nome,email,telemovel,link_pessoal) values ($1,'Demo',$2,'912345678','https://example.test/pessoal')`, [aberto, demo]),
      sql.query(sqlFuturo!, [demo, "2090-01-01T00:00:00Z"]),
      sql.query(sqlFuturo!, [outro, "2090-01-01T00:00:00Z"]),
      sql.query(sqlMensal!, ["2090-01-01", "2090-02-01", demo]),
      sql.query("update webinars set link_zoom = null where id = $1", [aberto]),
      sql.query(sqlFuturo!, [demo, "2090-01-01T00:00:00Z"]),
    ]);
    const minha = resultados[4]!, outra = resultados[5]!;
    assert.deepEqual(new Set(minha.map(r => r.titulo)), new Set(["Aberta", "Restrita"]));
    assert.deepEqual(outra.map(r => r.titulo), ["Aberta"]);
    assert.equal(minha.find(r => r.titulo === "Aberta")!.inscrito, true);
    assert.equal(outra[0]!.inscrito, false);
    for (const linhas of [minha, resultados[6]!]) {
      assert(linhas.every(r => r.tem_acesso_zoom === true), "API do Patrick e link manual confirmam acesso sem expor o endereço");
      assert(linhas.every(r => !("link_zoom" in r) && !("sessao_externa_id" in r)));
    }
    assert.equal(resultados[8]!.find(r => r.titulo === "Aberta")!.tem_acesso_zoom, false, "Um ID sintético sem link não confirma acesso");
    assert.equal(resultados[8]!.find(r => r.titulo === "Restrita")!.tem_acesso_zoom, true);
    console.log("OK DB: consulta real em tabelas temporárias, destinatários atuais, cancelamentos e inscrições privadas; dados reais intactos.");
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
