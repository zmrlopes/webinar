import "./_piloto";
import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO } from "../src/lib/demo";
import { classificarPesquisa, distanciaPesquisa, normalizarPesquisa, resumoPesquisa, urlRecursoPesquisa, type ItemPesquisa, type RespostaPesquisaGlobal } from "../src/lib/pesquisa-global";
import { pesquisarDashboard, itensNavegacaoPesquisa, fragmentosPesquisaDocumentos } from "../src/lib/pesquisa-global-servidor";
import { obterAcontecimentosFuturos } from "../src/lib/calendario-consultor-servidor";
import { obterComunicadoPublicado } from "../src/lib/comunicados-servidor";
import { POST } from "../app/api/consultor/nova-area/pesquisa/route";

if (process.argv.includes("--db")) await import("./_env");
const demo = EMAIL_PAINEL_DEMONSTRACAO;
const item = (id: string, titulo: string, extra: Partial<ItemPesquisa> = {}): ItemPesquisa => ({
  id, titulo, categoria: "formacoes", caminho: "Academia → Curso", descricao: "", destino: { tipo: "recurso", url: "https://example.test/aula" }, ...extra,
});
assert.equal(normalizarPesquisa("  COMISSÕES · Integração "), "comissoes integracao");
assert.equal(distanciaPesquisa("instagarm", "instagram"), 1);
const exemplos = [
  item("exato", "Comissões"), item("titulo", "Formação de comissões"), item("resumo", "Plano de vendas", { texto: "As comissões das vendas próprias." }),
  item("sinonimo", "Comissão de vendas", { categoria: "ferramentas" }), item("longe", "Praias de Cabo Verde"),
];
const lista = classificarPesquisa(exemplos, "COMISSÕES");
assert.equal(lista.resultados[0]?.id, "exato");
assert(lista.resultados.findIndex(r => r.id === "titulo") < lista.resultados.findIndex(r => r.id === "resumo"), "Título tem prioridade sobre o texto");
assert.deepEqual(new Set(lista.resultados.map(r => r.id)), new Set(["exato", "titulo", "resumo", "sinonimo"]));
const filtro = classificarPesquisa(exemplos, "Comissões", "ferramentas");
assert.equal(filtro.total, 1); assert.equal(filtro.contagens.formacoes, 3);
assert.equal(classificarPesquisa([item("a", "Instagram")], "instagarm").total, 1, "Reconhece uma troca de letras");
assert.equal(classificarPesquisa([item("a", "Transfer aeroporto")], "translado").total, 1, "Sinónimos levam só a conteúdo existente");
assert.equal(classificarPesquisa([item("a", "Comissões")], "comissões instagram").total, 0, "Todos os termos significativos têm de corresponder");
assert.equal(classificarPesquisa([item("a", "Instagram")], "zqxwv").total, 0);
assert.equal(classificarPesquisa(exemplos, "de a o").total, 0);
assert.equal(classificarPesquisa(Array.from({ length: 45 }, (_, i) => item(String(i), `Formação ${i}`)), "Formação").resultados.length, 30);
assert(!("texto" in lista.resultados[0]!) && !("palavras" in lista.resultados[0]!), "O índice e os textos integrais ficam no servidor");
assert.equal(resumoPesquisa("<p>Olá</p> mundo", "ola"), "Olá mundo");
assert(resumoPesquisa("a".repeat(300) + " comissão de vendas " + "b".repeat(300), "comissão").includes("comissão"));
for (const url of ["javascript:alert(1)", "data:text/html,x", "//example.test", "https://user:pass@example.test/a"]) assert.equal(urlRecursoPesquisa(url), null);
assert.equal(urlRecursoPesquisa("https://example.test/a"), "https://example.test/a");
assert(itensNavegacaoPesquisa().some(i => i.destino.tipo === "seccao" && i.destino.vista === "patamar"));
assert(itensNavegacaoPesquisa().every(i => i.destino.tipo !== "seccao" || i.destino.seccao !== "admin"));

async function main() {
  process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
  const pool = db(), originalQuery = pool.query, originalFetch = globalThis.fetch;
  const consultas: { sql: string; args: unknown[] }[] = [];
  const documentoId = "00000000-0000-4000-8000-000000000001";
  let semMembro = false, fonteEmErro = "";
  pool.query = (async (sql: string, args: unknown[] = []) => {
    assert(/^(select|with)\b/.test(sql.trim()), "A pesquisa é só de leitura e não altera dados ou quotas de IA");
    consultas.push({ sql, args });
    if (sql.startsWith("with configuracao as")) return { rows: [] };
    if (fonteEmErro && sql.includes(fonteEmErro)) throw Error("Falha simulada");
    if (sql.includes("from equipa_afiliados")) return { rows: semMembro ? [] : [{ nome: "TP teste" }] };
    if (sql.includes("starts_with(chave")) return { rows: [
      { valor: { id: "publica", titulo: "Técnica ZXV de comissões", categoria: "equipa", origem: "tropa-elite", curso: "Teste", modulo: "Teste", link: "https://example.test/publica", data: "2026-12-01", min: 10, formador: "Equipa", visivel: true } },
      { valor: { id: "oculta", titulo: "Técnica ZXV retirada", categoria: "equipa", origem: "tropa-elite", curso: "Teste", modulo: "Teste", link: "https://example.test/oculta", data: "2026-12-01", min: 10, formador: "Equipa", visivel: false } },
    ] };
    if (sql.includes("from formacoes_conhecimento")) return { rows: [
      { id: "gravada-publica", resumo: "Técnica ZXV para ganhar comissões.", temas: ["comissoes"] },
      { id: "gravada-oculta", resumo: "Segredo RETIRADOXYZ", temas: ["RETIRADOXYZ"] },
      { id: "inexistente", resumo: "Segredo RETIRADOXYZ", temas: ["RETIRADOXYZ"] },
    ] };
    if (sql.includes("from documentos d cross")) return { rows: args.flat().some(t => String(t).includes("comiss")) ? [{ id: documentoId, conteudo: "O plano descreve as comissões por venda." }] : [] };
    if (sql.includes("from documentos where")) return { rows: [{ id: documentoId, titulo: "Plano de vendas e incentivos", nome: "plano.pdf", categoria: "Negócio", descricao: "Plano publicado", pasta_id: null, link_externo: null }] };
    if (sql.includes("from documentos_pastas")) return { rows: [] };
    if (sql.includes("from webinars w")) {
      if (sql.includes("w.cancelada_em is not null")) return { rows: [] };
      assert(sql.includes("w.destinatarios_emails") && sql.includes("w.cancelada_em is null"));
      assert.equal(args[0], demo);
      return { rows: Array.from({ length: 12 }, (_, i) => ({ id: `w${i}`, titulo: `Sessão ZXV ${i}`, tipo: "formacao", publico_para_leads: false, sessao_externa_em: new Date(`2090-01-${String(i + 1).padStart(2, "0")}T20:00:00Z`), duracao_minutos: 60, inscrito: false })) };
    }
    if (sql.includes("from formacoes_externas") || sql.includes("from dashboard_config")) return { rows: [] };
    if (sql.includes("from comunicados")) return { rows: sql.includes("id = $1")
      ? args[0] === 41 ? [{ id: "41", criado_em: new Date("2025-01-01Z"), titulo: "Comunicado antigo ZXV", texto: "Conteúdo publicado", link: "", imagem_nome: null, visivel: true }] : []
      : [{ id: "41", titulo: "Comunicado antigo ZXV", texto: "Comissões e encontros" }] };
    throw Error(`Consulta inesperada: ${sql}`);
  }) as typeof pool.query;
  globalThis.fetch = (async () => { throw Error("Não são permitidos serviços externos ou envios neste teste"); }) as typeof fetch;
  const pedido = (corpo: unknown) => new Request("http://localhost/api", { method: "POST", body: JSON.stringify(corpo), headers: { "Content-Type": "application/json" } });
  let sqlFragmentos: typeof consultas[number] | undefined, sqlEventos: typeof consultas[number] | undefined, sqlComunicado: typeof consultas[number] | undefined;
  try {
    for (const email of ["", "tp@example.test", "apensarnaproxima@gmail.com", `${demo}.example.com`]) assert.equal((await POST(pedido({ email, consulta: "comissões" }))).status, 403);
    assert.equal(consultas.length, 0, "Outras contas são rejeitadas antes de qualquer leitura");
    for (const corpo of [{ consulta: "x" }, { consulta: "a o de" }, { consulta: "x".repeat(121) }, { consulta: "comissões", categoria: "admin" }, { consulta: "comissões", categoria: "__proto__" }]) assert.equal((await POST(pedido({ email: demo, ...corpo }))).status, 400);
    semMembro = true;
    assert.equal((await POST(pedido({ email: demo, consulta: "comissões" }))).status, 403);
    assert.equal(consultas.length, 1);
    semMembro = false;
    const resposta = await POST(pedido({ email: ` ${demo.toUpperCase()} `, consulta: "comissões" }));
    assert.equal(resposta.status, 200); assert.equal(resposta.headers.get("Cache-Control"), "private, no-store");
    const dados: RespostaPesquisaGlobal = await resposta.json();
    assert.deepEqual(dados.fontesIndisponiveis, []);
    const doc = dados.resultados.find(r => r.id === `documento:${documentoId}`)!;
    assert(doc && doc.descricao.includes("comissões"), "Pesquisa também o texto publicado do PDF");
    assert(doc.destino.tipo === "recurso" && doc.destino.url.startsWith(`/api/documentos/${documentoId}?exp=`));
    assert(dados.resultados.some(r => r.id === "calculadora:comissao"));
    assert(dados.resultados.some(r => r.id === "formacao:gravada-publica"), "A gravação publicada no admin entra no índice atual");
    sqlFragmentos = consultas.find(c => c.sql.includes("from documentos d cross"));
    const particulares = await pesquisarDashboard(demo, "RETIRADOXYZ");
    assert.equal(particulares.total, 0, "Resumos de aulas ocultas e órfãs não entram na pesquisa");
    const sessoes = await pesquisarDashboard(demo, "Sessão ZXV", "eventos");
    assert.equal(sessoes.total, 12, "A pesquisa inclui as sessões para além dos quatro destaques e das primeiras oito");
    assert(sessoes.resultados.every(r => r.destino.tipo === "calendario" && r.destino.mes === "2090-01"));
    const todos = await obterAcontecimentosFuturos(demo, new Date("2089-12-31T00:00:00Z"));
    assert.equal(todos.length, 12);
    sqlEventos = consultas.find(c => c.sql.includes("from webinars w"));
    const comunicados = await pesquisarDashboard(demo, "Comunicado antigo ZXV", "comunicados");
    assert.equal(comunicados.resultados[0]?.destino.tipo, "seccao");
    assert.equal((await obterComunicadoPublicado(41))?.id, 41);
    assert.equal(await obterComunicadoPublicado(42), null, "Um comunicado retirado deixa de abrir");
    sqlComunicado = consultas.find(c => c.sql.includes("from comunicados where id = $1"));
    const totalAntes = consultas.length;
    await assert.rejects(pesquisarDashboard("tp@example.test", "comissões"));
    assert.equal(consultas.length, totalAntes);
    const originalError = console.error;
    console.error = () => {};
    try {
      fonteEmErro = "from documentos where";
      const parcial = await pesquisarDashboard(demo, "comissões");
      assert(parcial.fontesIndisponiveis.includes("Documentos e tutoriais"));
      assert(parcial.resultados.some(r => r.id === "calculadora:comissao"), "Uma falha de fonte não impede os resultados das outras");
      fonteEmErro = "from formacoes_conhecimento";
      const semResumo = await pesquisarDashboard(demo, "comissões");
      assert(semResumo.fontesIndisponiveis.includes("Resumos das formações"));
      fonteEmErro = "from equipa_afiliados";
      assert.equal((await POST(pedido({ email: demo, consulta: "comissões" }))).status, 503);
    } finally { console.error = originalError; fonteEmErro = ""; }
    await fragmentosPesquisaDocumentos("comissões'); select 1 --");
    assert(consultas.every(c => !c.sql.includes("comissões")), "Os termos são parâmetros e nunca são interpolados no SQL");
  } finally { pool.query = originalQuery; globalThis.fetch = originalFetch; await fecharDb(); }
  console.log("OK: relevância, acentos, sinónimos, gralhas, filtros, texto de PDFs, links, catálogo publicado, sessões sem limite, comunicados antigos, acesso piloto e falhas parciais; sem escritas ou envios.");

  if (process.argv.includes("--db")) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(process.env.DATABASE_URL!);
    const resultados = await sql.transaction([
      sql.query(`create temp table documentos (id uuid primary key, estado text, publicado boolean) on commit drop`),
      sql.query(`create temp table documentos_conhecimento (documento_id uuid, indice int, conteudo text) on commit drop`),
      sql.query(`create temp table webinars (id text, titulo text, tipo text, publico_para_leads boolean, sessao_externa_em timestamptz, duracao_minutos int, cancelada_em timestamptz, destinatarios_emails text[], sessao_externa_id text, link_zoom text) on commit drop`),
      sql.query(`create temp table registrations (webinar_id text, email text, cancelada_em timestamptz, link_pessoal text) on commit drop`),
      sql.query(`create temp table comunicados (id bigint, criado_em timestamptz, titulo text, texto text, link text, imagem_nome text, visivel boolean) on commit drop`),
      sql.query(`insert into documentos values ($1,'pronto',true), ('00000000-0000-4000-8000-000000000002','pronto',false), ('00000000-0000-4000-8000-000000000003','upload',true)`, [documentoId]),
      sql.query(`insert into documentos_conhecimento values ($1,0,'As COMISSÕES das vendas.'), ('00000000-0000-4000-8000-000000000002',0,'Comissões secretas.'), ('00000000-0000-4000-8000-000000000003',0,'Comissões incompletas.')`, [documentoId]),
      sql.query(`insert into webinars (id,titulo,tipo,publico_para_leads,sessao_externa_em,duracao_minutos,cancelada_em,destinatarios_emails) values ('aberta','Aberta','formacao',false,'2090-01-01T20:00:00Z',60,null,null), ('restrita','Restrita','formacao',false,'2090-01-02T20:00:00Z',60,null,array[$1]), ('alheia','Alheia','formacao',false,'2090-01-03T20:00:00Z',60,null,array['tp@example.test']), ('cancelada','Cancelada','formacao',false,'2090-01-04T20:00:00Z',60,now(),null), ('passada','Passada','formacao',false,'2020-01-01T20:00:00Z',60,null,null)`, [demo]),
      sql.query(`insert into registrations values ('aberta',$1,null,'https://example.test/pessoal'), ('restrita','tp@example.test',null,'https://example.test/alheio')`, [demo]),
      sql.query(`insert into comunicados values (41,'2025-01-01Z','Publicado','Texto','',null,true),(42,'2025-01-01Z','Retirado','Texto','',null,false)`),
      sql.query(sqlFragmentos!.sql, sqlFragmentos!.args),
      sql.query(sqlEventos!.sql, [demo, "2089-12-31T00:00:00Z"]),
      sql.query(sqlEventos!.sql, ["tp@example.test", "2089-12-31T00:00:00Z"]),
      sql.query(sqlComunicado!.sql, [41]), sql.query(sqlComunicado!.sql, [42]),
    ]);
    assert.deepEqual(resultados[10], [{ id: documentoId, conteudo: "As COMISSÕES das vendas." }], "Só os fragmentos publicados e prontos são pesquisáveis, sem depender de acentos ou maiúsculas");
    assert.deepEqual(resultados[11]!.map(r => r.id), ["aberta", "restrita"]);
    assert.deepEqual(resultados[12]!.map(r => r.id), ["aberta", "alheia"]);
    assert.equal(resultados[11]![0]!.inscrito, true); assert.equal(resultados[12]![0]!.inscrito, false);
    assert.equal(resultados[13]!.length, 1); assert.equal(resultados[14]!.length, 0);
    console.log("OK DB: SQL executado em tabelas temporárias isoladas; PDFs publicados, destinatários, inscrições privadas, datas e retirada de comunicados verificados. Dados reais intactos.");
  }
}
main().catch(erro => { console.error(erro); process.exitCode = 1; });
