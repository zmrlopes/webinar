import "./_piloto";
import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { CHAVE_CONCLUSAO_ONBOARDING, sincronizarConclusaoOnboarding } from "../src/lib/onboarding-conclusao";
import { GRUPOS_PILOTO, grupoComunidadeVisivel, normalizarComunidades, validarLinkComunidade, ErroComunidades, type DadosComunidades } from "../src/lib/comunidades-piloto";
import { lerComunidadesAdmin, guardarComunidades, consultarComunidadesPiloto } from "../src/lib/comunidades-piloto-servidor";
import { CHAVE_LANCAMENTO_NOTIFICACOES, consultarInformacoesPiloto, planearAvisosFonte, type EstadoFontePiloto } from "../src/lib/informacoes-piloto-servidor";
import type { FonteInformacoesPiloto } from "../src/lib/informacoes-piloto-fontes";
import { informacaoCalendario } from "../src/lib/informacoes-piloto-fontes";
import { exigePopupInformacao, type InformacaoPiloto } from "../src/lib/informacoes-piloto";
import { POST as gruposAdmin } from "../app/api/admin/comunidades/route";
import { POST as gruposTP } from "../app/api/consultor/nova-area/comunidades/route";
import { POST as informacoesAPI } from "../app/api/consultor/nova-area/informacoes/route";
import { podeVerAreaEquipa } from "../src/lib/lideres-equipa";
import { QUESTIONARIOS } from "../src/lib/questionarios-lista";

assert.equal(exigePopupInformacao({ fonte: "noticia" }), false);
assert.equal(exigePopupInformacao({ fonte: "frase" }), false);
for (const fonte of ["comunicados", "calendario", "academia", "questionarios-sondagens", "onboarding", "core"]) assert.equal(exigePopupInformacao({ fonte }), true);
assert.equal(exigePopupInformacao({ fonte: "calendario", popup: false }), false, "Reuniões Zoom importadas não bloqueiam o dashboard");
const reuniao = informacaoCalendario({ id: "zoom-importado", titulo: "Formação já anunciada", categoria: "formacao", comecaEm: "2027-01-04T21:00:00Z", terminaEm: null, diaInteiro: false, local: "Online", url: null, zoomProprio: true });
assert.equal(reuniao.popup, false);
const reuniaoNova = informacaoCalendario({ id: "zoom-novo", titulo: "Nova formação da Sara", categoria: "formacao", comecaEm: "2027-01-05T21:00:00Z", terminaEm: null, diaInteiro: false, local: "Online", url: null, zoomProprio: true }, new Set([reuniao.id]));
assert.equal(reuniaoNova.popup, true, "Uma formação posterior à importação inicial exige leitura");
assert.equal(informacaoCalendario({ id: reuniao.id, titulo: "Formação antiga reprogramada", categoria: "formacao", comecaEm: "2027-01-06T21:00:00Z", terminaEm: null, diaInteiro: false, local: "Online", url: null, zoomProprio: true }, new Set([reuniao.id])).popup, false, "Atualizar uma formação inicial não a transforma numa reunião nova");
const fila = [{ fonte: "noticia", lidoEm: null }, { fonte: "frase", lidoEm: null }, { fonte: "comunicados", lidoEm: null }];
assert.deepEqual(fila.filter(exigePopupInformacao).map(a => a.fonte), ["comunicados"]);
assert(fila.every(a => a.lidoEm === null), "A exclusão do pop-up não marca leituras nem apaga avisos existentes");

for (const v of ["javascript:alert(1)", "http://chat.whatsapp.com/123456789012345678901234", "https://example.test/123456789012345678901234", "https://chat.whatsapp.com@fora.test/123456789012345678901234", "https://chat.whatsapp.com/x"]) assert.throws(() => validarLinkComunidade(v), ErroComunidades);
assert.equal(validarLinkComunidade(""), "");
const convite = "https://chat.whatsapp.com/123456789012345678901234";
assert.equal(validarLinkComunidade(convite), convite);
assert.deepEqual(GRUPOS_PILOTO.filter(g => grupoComunidadeVisivel(g.id, false, false)).map(g => g.id), ["onboarding", "marketing"]);
assert.deepEqual(GRUPOS_PILOTO.filter(g => grupoComunidadeVisivel(g.id, true, false)).map(g => g.id), ["onboarding", "marketing", "travel-partner"]);
assert(!grupoComunidadeVisivel("core-rank", false, true)); assert(!grupoComunidadeVisivel("core-rank", true, true));
assert(grupoComunidadeVisivel("leaders", false, true)); assert(!grupoComunidadeVisivel("leaders", true, false));
const grupoAnterior = { ...GRUPOS_PILOTO[0]!, link: convite, atualizadoEm: null, versao: 1 };
const normalizados = normalizarComunidades({ revisao: 3, atualizadoEm: null, grupos: [grupoAnterior, { ...grupoAnterior, titulo: "Nome antigo", versao: 2, link: convite + "?versao=2" }] });
assert.equal(normalizados.grupos.filter(g => g.id === "onboarding").length, 1, "Um cartão por grupo, mesmo perante uma configuração antiga repetida");
assert.equal(normalizados.grupos[0]!.link, convite + "?versao=2"); assert.equal(normalizados.grupos[0]!.versao, 2); assert.equal(normalizados.revisao, 3);
const destino = { tipo: "seccao" as const, seccao: "comunicados" as const };
const info = (id: string, revisao = "v1"): InformacaoPiloto => ({ id, titulo: `Conteúdo ${id}`, descricao: "Informação publicada", destino, revisao });
const fonte = (itens: InformacaoPiloto[]): FonteInformacoesPiloto => ({ id: "comunicados", titulo: "Comunicados", destino, itens });
const em = "2026-12-25T12:00:00Z";
assert.equal(planearAvisosFonte(undefined, fonte([info("um"), info("dois")]), em).length, 1, "Primeira visita resume conteúdos existentes");
assert.equal(planearAvisosFonte(undefined, fonte(Array.from({ length: 150 }, (_, i) => info(String(i)))), em, true).length, 0, "O lançamento do piloto não transforma o catálogo histórico em novidades");
const estado: EstadoFontePiloto = { itens: [info("um")] };
assert.equal(planearAvisosFonte(estado, fonte([info("um")]), em).length, 0);
assert.equal(planearAvisosFonte(estado, fonte([info("um", "v2"), info("dois")]), em).length, 2);
assert.equal(planearAvisosFonte({ itens: [{ ...info("sessao"), expiraEm: "2027-01-01T20:00:00Z" }] }, { ...fonte([]), id: "calendario" }, em).length, 1, "Retirada futura gera aviso");
assert.equal(planearAvisosFonte({ itens: [{ ...info("sessao"), expiraEm: "2026-01-01T20:00:00Z" }] }, { ...fonte([]), id: "calendario" }, em).length, 0, "Fim natural não é cancelamento");
const novosZoom = planearAvisosFonte({ itens: [] }, { ...fonte([reuniao]), id: "calendario" }, em);
assert.equal(novosZoom.length, 1); assert.equal(novosZoom[0]!.popup, false); assert.equal(novosZoom[0]!.lidoEm, null, "O aviso fica no sino sem leitura automática");
assert.equal(planearAvisosFonte({ itens: [] }, { ...fonte([{ ...reuniao, visivel: false }]), id: "calendario" }, em).length, 0, "As sessões iniciais não geram avisos no sino");
assert.equal(planearAvisosFonte({ itens: [{ ...reuniao, visivel: false }] }, { ...fonte([]), id: "calendario" }, em).length, 0, "Retirar uma sessão inicial não recria o aviso ocultado");
assert.equal(planearAvisosFonte({ itens: [{ ...info("previsao"), expiraEm: "2027-01-01T20:00:00Z" }] }, { ...fonte([]), id: "calendario" }, em)[0]!.popup, false, "Retirar uma previsão não impede a navegação");
const request = (c: unknown, origin?: string) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(c) });
for (const rota of [gruposAdmin, gruposTP, informacoesAPI]) assert.equal((await rota(request({}, "https://fora.test"))).status, 403);
assert.equal((await gruposTP(request({ email: "fora@example.test" }))).status, 403);
if (process.argv.includes("--db") || process.argv.includes("--db-ws")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), queryOriginal = pool.query, connectOriginal = pool.connect, fetchOriginal = globalThis.fetch;
const mentor = "mentor@example.test", avo = "avo@example.test", novo = "novo@example.test", outro = "outro@example.test";
const membros = new Map([[demo, { nome: "TP de teste", upline: mentor as string | null, vendas: null as number | null }], [mentor, { nome: "Mentor", upline: avo as string | null, vendas: 999999 as number | null }],
  [avo, { nome: "Ascendente", upline: null as string | null, vendas: 999999 as number | null }], [novo, { nome: "Novo upline", upline: null as string | null, vendas: null as number | null }], [outro, { nome: "Outra equipa", upline: null as string | null, vendas: null as number | null }]]);
const memoria = new Map<string, unknown>(), planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
let falha = false, copia: Map<string, unknown> | null = null, inicioPlano = 0;
function jsonb(v: unknown): unknown { if (Array.isArray(v)) return v.map(jsonb); if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).reverse().map(([k, v]) => [k, jsonb(v)])); return v; }
async function q(sql: string, args: unknown[] = []) {
  if (sql.startsWith("begin")) { copia = structuredClone(memoria); inicioPlano = planos.length; return { rows: [], rowCount: 0 }; }
  if (sql === "rollback") { if (copia) { memoria.clear(); for (const [k, v] of copia) memoria.set(k, v); planos.splice(inicioPlano); } copia = null; return { rows: [], rowCount: 0 }; }
  if (sql === "commit") { copia = null; return { rows: [], rowCount: 0 }; }
  if (sql.includes("pg_advisory_xact_lock")) return { rows: [], rowCount: 0 };
  if (falha) throw Error("Falha simulada");
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table") || sql.startsWith("insert into equipa_afiliados")) { /* fixtures */ }
  else if (sql.startsWith("update equipa_afiliados set vendas")) membros.get(String(args[1]))!.vendas = args[0] as number | null;
  else if (sql.startsWith("update equipa_afiliados set upline_email")) membros.get(String(args[1]))!.upline = args[0] as string | null;
  else if (sql.startsWith("with nova as")) {
    const m = membros.get(demo)!;
    if (!memoria.has(String(args[0])) && m.vendas !== null && m.vendas >= Number(args[2])) memoria.set(String(args[0]), { em: new Date().toISOString(), faturacao: m.vendas, fichaAtualizadaEm: "2026-12-25T10:00:00+00:00", nome: m.nome });
    rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  } else if (sql.startsWith("with recursive linha")) {
    const vistos = new Set<string>(); let atual: string | null = demo;
    while (atual && membros.has(atual) && !vistos.has(atual)) { vistos.add(atual); atual = membros.get(atual)!.upline; }
    if (args[2] || vistos.has(String(args[1]))) rows = [{ email: demo, nome: membros.get(demo)!.nome, nome_ator: membros.get(String(args[1]))?.nome ?? null }];
  } else if (sql.startsWith("select nome, upline_email")) { const m = membros.get(String(args[0])); if (m) rows = [{ nome: m.nome, upline_email: m.upline }]; }
  else if (sql.startsWith("select nome from equipa_afiliados")) { const m = membros.get(String(args[0])); if (m) rows = [{ nome: m.nome }]; }
  else if (sql.startsWith("select email from equipa_afiliados")) { const m = membros.get(String(args[0])); if (m && (args.length === 1 || m.upline === args[1])) rows = [{ email: args[0] }]; }
  else if (sql.startsWith("select chave from dashboard_config")) rows = [...memoria.entries()].filter(([k, v]) => k.startsWith(String(args[0])) && (v as { pedido?: { acao?: string } }).pedido?.acao === "iniciar").slice(0, 1).map(([chave]) => ({ chave }));
  else if (sql.startsWith("select valor from dashboard_config where chave =")) rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else if (sql.startsWith("select chave, valor from dashboard_config")) rows = [...memoria.entries()].filter(([k]) => k.startsWith(String(args[0]))).map(([chave, valor]) => ({ chave, valor }));
  else if (sql.startsWith("select valor from dashboard_config where starts_with")) rows = [...memoria.entries()].filter(([k]) => k.startsWith(String(args[0]))).sort(([ka, va], [kb, vb]) => String((vb as { em: string }).em).localeCompare(String((va as { em: string }).em)) || kb.localeCompare(ka)).map(([, valor]) => ({ valor }));
  else if (sql.startsWith("insert into dashboard_config")) {
    if (sql.includes("do update") || !memoria.has(String(args[0]))) memoria.set(String(args[0]), jsonb(JSON.parse(String(args[1]))));
    else if (!sql.includes("do nothing")) throw Error("Tentativa de substituir histórico");
  } else if (sql.startsWith("update dashboard_config")) memoria.set(String(args[0]), jsonb(JSON.parse(String(args[1]))));
  else if (sql.startsWith("delete from dashboard_config where chave =")) memoria.delete(String(args[0]));
  else throw Error(`SQL inesperado: ${sql}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) });
  return { rows, rowCount: rows.length };
}
try {
  await q("create temp table equipa_afiliados (like public.equipa_afiliados including all)");
  await q("create temp table dashboard_config (like public.dashboard_config including all)");
  for (const [email, m] of membros) await q("insert into equipa_afiliados (email, nome, upline_email, vendas, atualizado_em) values ($1, $2, $3, $4, '2026-12-25T10:00:00Z')", [email, m.nome, m.upline, m.vendas]);
  pool.query = q as unknown as typeof pool.query; pool.connect = (async () => ({ query: q, release() {} })) as unknown as typeof pool.connect;
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [CHAVE_LANCAMENTO_NOTIFICACOES, '{"em":"2026-12-27T00:00:00Z"}']);
  globalThis.fetch = (async () => { throw Error("Sem serviços externos ou envios."); }) as typeof fetch;
  assert.equal(await sincronizarConclusaoOnboarding(), null, "Dados ausentes não concluem");
  await q("update equipa_afiliados set vendas = $1 where email = $2", [14999.99, demo]); assert.equal(await sincronizarConclusaoOnboarding(), null);
  assert.equal((await lerComunidadesAdmin()).grupos.length, 5);
  const grupos: DadosComunidades = { revisao: 0, atualizadoEm: null, grupos: GRUPOS_PILOTO.map(g => ({ ...g, link: convite, atualizadoEm: null, versao: 0 })) };
  const guardados = await guardarComunidades(grupos); assert.equal(guardados.revisao, 1); assert(guardados.grupos.every(g => g.versao === 1));
  await assert.rejects(guardarComunidades(grupos), (e: unknown) => e instanceof ErroComunidades && e.status === 409);
  let visiveis = await consultarComunidadesPiloto(demo);
  assert.deepEqual(visiveis.grupos.filter(g => g.id !== "leaders").map(g => g.id), ["onboarding", "marketing"]);
  assert(![...memoria.keys()].some(k => k.startsWith(`dashboard2027:core-rank:${demo}:evento:`)), "Mostrar o convite Core Rank não inicia um percurso");
  assert.equal(visiveis.grupos.some(g => g.id === "leaders"), podeVerAreaEquipa(demo));
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [`dashboard2027:core-rank:${demo}:evento:fixture`, '{"pedido":{"acao":"iniciar"}}']);
  assert(!(await consultarComunidadesPiloto(demo)).grupos.some(g => g.id === "core-rank"), "O convite Core Rank não aparece mesmo com um percurso iniciado");
  const versao2 = await guardarComunidades({ ...guardados, grupos: guardados.grupos.map(g => g.id === "marketing" ? { ...g, link: convite + "?nova=1" } : g) });
  assert.equal(versao2.grupos.find(g => g.id === "marketing")!.versao, 2); assert.equal(versao2.grupos.find(g => g.id === "onboarding")!.versao, 1);
  assert(memoria.has("dashboard2027:comunidades:config:versao:1")); assert(memoria.has("dashboard2027:comunidades:config:versao:2"));
  const legado = `dashboard2027:sino:${demo}:aviso:${"a".repeat(64)}`;
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [legado, JSON.stringify({ id: "a".repeat(64), fonte: "comunicados", itemId: "primeiro", titulo: "Aviso anterior", descricao: "Histórico", destino, em, lidoEm: null })]);
  let lista = [info("primeiro"), ...Array.from({ length: 150 }, (_, i) => info(`antigo-${i}`))], fonteFalha = false, chamadas = 0;
  let respostas: InformacaoPiloto[] = [];
  let calendario: InformacaoPiloto[] = [];
  let calendarioFalha = false;
  const carregar = async (email: string, contexto: { acessoCore: boolean }) => {
    chamadas++;
    const fontes: FonteInformacoesPiloto[] = [];
    if (!fonteFalha) fontes.push(fonte(lista));
    fontes.push({ ...fonte(respostas), id: "questionarios-sondagens" });
    if (!calendarioFalha) fontes.push({ ...fonte(calendario), id: "calendario" });
    if (contexto.acessoCore) fontes.push({ ...fonte([info("core-privado")]), id: "core", titulo: "Core Rank", destino: { tipo: "seccao", seccao: "core-rank" } });
    return { fontes, falhas: [...(fonteFalha ? ["comunicados"] : []), ...(calendarioFalha ? ["calendario"] : [])], pendentes: email === demo ? 2 : 0 };
  };
  await q("delete from dashboard_config where chave = $1", [CHAVE_LANCAMENTO_NOTIFICACOES]);
  assert(!(await consultarInformacoesPiloto(novo, undefined, carregar)).ativo, "A equipa aguarda a preparação do lançamento");
  lista.unshift(info("durante-preparacao"));
  let preparacao = await consultarInformacoesPiloto(novo, undefined, carregar);
  assert(!preparacao.ativo); assert.equal(preparacao.naoLidos, 0, "A preparação não transforma conteúdos atuais em pendentes");
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [CHAVE_LANCAMENTO_NOTIFICACOES, '{"em":"2026-12-27T00:00:00Z"}']);
  preparacao = await consultarInformacoesPiloto(novo, undefined, carregar);
  assert(preparacao.ativo); assert.equal(preparacao.naoLidos, 0, "A ativação preserva o início sem avisos históricos");
  let dados = await consultarInformacoesPiloto(demo, undefined, carregar); assert(dados.ativo); assert.equal(dados.pendentes, 2);
  assert.equal(dados.naoLidos, 0); assert.equal(dados.avisos.length, 0, "O sino começa vazio mesmo com pendentes e mais de 99 conteúdos antigos");
  assert(memoria.has(legado), "O lançamento preserva o histórico anterior");
  const tamanho = memoria.size; await consultarInformacoesPiloto(demo, undefined, carregar); assert.equal(memoria.size, tamanho, "Consultas não repetem avisos");
  lista = [info("primeiro"), info("segundo")]; dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  const aviso = dados.avisos.find(a => a.itemId === "segundo")!; assert(aviso && !aviso.lidoEm);
  assert.equal(dados.naoLidos, 1, "Pendentes antigos não duplicam a contagem");
  lista.unshift(info("mais-recente")); dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  assert.equal(dados.avisos[0]!.itemId, "mais-recente", "A novidade mais recente fica primeiro, mesmo no mesmo milissegundo");
  await consultarInformacoesPiloto(demo, aviso.id, carregar); dados = await consultarInformacoesPiloto(demo, undefined, carregar); assert(dados.avisos.find(a => a.id === aviso.id)!.lidoEm);
  assert.equal(dados.naoLidos, 1, "Confirmar um comunicado retira só a sua notificação");
  assert.equal(dados.avisos.find(a => a.itemId === "mais-recente")!.lidoEm, null, "O outro comunicado exige uma leitura independente");
  calendario = [{ ...reuniao, popup: undefined }];
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  const avisoZoom = dados.avisos.find(a => a.itemId === reuniao.id)!; assert(avisoZoom && exigePopupInformacao(avisoZoom));
  calendario = [reuniao];
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  const atualizadoZoom = dados.avisos.find(a => a.id === avisoZoom.id)!;
  assert.equal(atualizadoZoom.popup, false, "A regra atual aplica-se aos avisos Zoom já guardados, sem criar uma nova versão");
  assert.equal(atualizadoZoom.lidoEm, null); assert(!exigePopupInformacao(atualizadoZoom));
  assert.equal(dados.avisos.filter(a => a.itemId === reuniao.id).length, 1);
  calendarioFalha = true;
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  assert(dados.fontesIndisponiveis.includes("calendario"));
  assert.equal(dados.avisos.find(a => a.id === avisoZoom.id)!.popup, false, "Uma falha posterior preserva a política sem pop-up confirmada na última consulta");
  calendarioFalha = false;
  const retiradaAntiga = { id: "f".repeat(64), fonte: "calendario", itemId: null, titulo: "Atividade retirada do calendário", descricao: "Previsão antiga substituída", destino, em, lidoEm: null };
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [`dashboard2027:sino:${demo}:v2:aviso:${retiradaAntiga.id}`, JSON.stringify(retiradaAntiga)]);
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  assert.equal(dados.avisos.find(a => a.id === retiradaAntiga.id)!.popup, false, "As retiradas já guardadas deixam de abrir pop-up");
  assert.equal(dados.avisos.find(a => a.id === retiradaAntiga.id)!.lidoEm, null);
  calendario.push(reuniaoNova);
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  const avisoNova = dados.avisos.find(a => a.itemId === reuniaoNova.id)!;
  assert(avisoNova && exigePopupInformacao(avisoNova)); assert.equal(avisoNova.lidoEm, null);
  dados = await consultarInformacoesPiloto(demo, avisoNova.id, carregar);
  assert(dados.avisos.find(a => a.id === avisoNova.id)!.lidoEm, "Confirmar a novidade conclui apenas a notificação da nova formação");
  assert.equal(dados.avisos.find(a => a.id === avisoZoom.id)!.lidoEm, null, "A formação histórica continua com leitura opcional independente");
  calendario = calendario.map(a => a.id === reuniao.id ? { ...a, visivel: false } : a);
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  assert(!dados.avisos.some(a => a.id === avisoZoom.id), "Os avisos já guardados das sessões iniciais saem do sino e da contagem");
  assert.equal((memoria.get(`dashboard2027:sino:${demo}:v2:aviso:${avisoZoom.id}`) as { lidoEm: string | null }).lidoEm, null, "Ocultar preserva o histórico sem confirmar leitura");
  calendarioFalha = true;
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  assert(!dados.avisos.some(a => a.id === avisoZoom.id), "Uma falha posterior não recupera o aviso já retirado do sino"); calendarioFalha = false;
  const chaveRetirada = `dashboard2027:sino:${demo}:v2:aviso:${retiradaAntiga.id}`;
  await q("update dashboard_config set valor = $2::jsonb, atualizado_em = now() where chave = $1", [chaveRetirada, JSON.stringify({ ...retiradaAntiga, visivel: false })]);
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  assert(!dados.avisos.some(a => a.id === retiradaAntiga.id), "O aviso de substituição retirado não volta ao sino");
  assert(memoria.has(chaveRetirada)); assert.equal((memoria.get(chaveRetirada) as { lidoEm: null }).lidoEm, null);
  const slug = QUESTIONARIOS[0]!.slug;
  respostas = [{ ...info(slug), destino: { tipo: "recurso", url: `/consultor/questionario/${slug}` }, resposta: { referencia: slug, url: `/consultor/questionario/${slug}` } }];
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  const questionario = dados.avisos.find(a => a.itemId === slug)!; assert(questionario && !questionario.lidoEm);
  await assert.rejects(consultarInformacoesPiloto(demo, questionario.id, carregar), /Responde primeiro/);
  await assert.rejects(consultarInformacoesPiloto(demo, undefined, carregar, { id: questionario.id, slug: "outro-questionario" }), /não corresponde/);
  dados = await consultarInformacoesPiloto(demo, undefined, carregar, { id: questionario.id, slug });
  assert(dados.avisos.find(a => a.id === questionario.id)!.lidoEm, "Uma resposta validada conclui só a notificação certa");
  dados = await consultarInformacoesPiloto(demo, undefined, carregar, { id: questionario.id, slug });
  assert(dados.avisos.find(a => a.id === questionario.id)!.lidoEm, "Repetir após uma resposta perdida é idempotente");
  respostas.push({ ...info("sondagem-nova"), resposta: { referencia: "sondagem-nova", url: "/consultor/nova-area?seccao=eventos-presenciais" } });
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  const sondagem = dados.avisos.find(a => a.itemId === "sondagem-nova")!;
  await assert.rejects(consultarInformacoesPiloto(demo, sondagem.id, carregar), /Responde primeiro/);
  respostas = respostas.filter(a => a.id !== "sondagem-nova");
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  assert(!dados.avisos.some(a => a.id === sondagem.id), "Resposta confirmada na fonte retira a sondagem sem exigir leitura");
  lista = lista.map(a => a.id === "segundo" ? info("segundo", "v2") : a);
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  assert.equal(dados.avisos.filter(a => a.itemId === "segundo").length, 1, "Só a versão atual bloqueia e conta");
  assert(!dados.avisos.find(a => a.itemId === "segundo")!.lidoEm, "Uma leitura antiga não conclui uma nova versão");
  // Retoma o aviso original para as regressões de falha e retirada abaixo.
  lista = lista.map(a => a.id === "segundo" ? info("segundo") : a);
  dados = await consultarInformacoesPiloto(demo, undefined, carregar);
  const avisoAtual = dados.avisos.find(a => a.itemId === "segundo" && !a.lidoEm)!;
  const antes = chamadas; const membro = await consultarInformacoesPiloto(outro, undefined, carregar);
  assert(membro.ativo); assert.equal(membro.naoLidos, 0); assert.equal(chamadas, antes + 1, "Toda a equipa recebe as fontes comuns com início silencioso");
  assert(!membro.acessoCore); assert(!membro.avisos.some(a => ["core", "onboarding"].includes(a.fonte)));
  const chamadasAntesRecusa = chamadas;
  await assert.rejects(consultarInformacoesPiloto("fora-da-equipa@example.test", undefined, carregar), /Conta não encontrada/);
  assert.equal(chamadas, chamadasAntesRecusa, "Fora da equipa não lê nenhuma fonte");
  lista.unshift(info("novidade-equipa"));
  const novidadeOutro = (await consultarInformacoesPiloto(outro, undefined, carregar)).avisos.find(a => a.itemId === "novidade-equipa")!;
  assert(novidadeOutro && !novidadeOutro.lidoEm);
  await consultarInformacoesPiloto(outro, novidadeOutro.id, carregar);
  const novidadeDemo = (await consultarInformacoesPiloto(demo, undefined, carregar)).avisos.find(a => a.itemId === "novidade-equipa")!;
  assert(novidadeDemo && !novidadeDemo.lidoEm, "A leitura de outro TP nunca conclui o aviso do próprio");
  await assert.rejects(consultarInformacoesPiloto(mentor, aviso.id, carregar), "Leituras privadas por conta");
  const ascendente = await consultarInformacoesPiloto(avo, undefined, carregar); assert(ascendente.acessoCore); assert(!ascendente.avisos.some(a => a.fonte === "comunicados"));
  fonteFalha = true; dados = await consultarInformacoesPiloto(demo, undefined, carregar); assert(dados.fontesIndisponiveis.includes("comunicados")); assert(dados.avisos.some(a => a.id === avisoAtual.id), "Falha preserva última consulta");
  await assert.rejects(consultarInformacoesPiloto(demo, avisoAtual.id, carregar), /Não foi possível verificar/); fonteFalha = false;
  lista = [info("primeiro")]; dados = await consultarInformacoesPiloto(demo, undefined, carregar); assert(!dados.avisos.some(a => a.id === aviso.id), "Conteúdo retirado deixa de ser exposto");
  await q("update equipa_afiliados set vendas = $1 where email = $2", [15000, demo]);
  const conclusao = await sincronizarConclusaoOnboarding(); assert(conclusao); assert.equal(conclusao.faturacao, 15000);
  const instante = conclusao.em; assert.equal((await sincronizarConclusaoOnboarding())?.em, instante, "Conclusão idempotente");
  assert(memoria.has(CHAVE_CONCLUSAO_ONBOARDING));
  dados = await consultarInformacoesPiloto(demo, undefined, carregar); assert(dados.onboardingConcluido);
  const avisosMentor = await consultarInformacoesPiloto(mentor, undefined, carregar); assert(avisosMentor.avisos.some(a => a.fonte === "conclusao-onboarding"));
  assert(!(await consultarInformacoesPiloto(avo, undefined, carregar)).avisos.some(a => a.fonte === "conclusao-onboarding"), "Aviso da conclusão só ao upline direto");
  visiveis = await consultarComunidadesPiloto(demo);
  assert.deepEqual(visiveis.grupos.filter(g => g.id !== "leaders").map(g => g.id), ["onboarding", "marketing", "travel-partner"], "Aos 15.000 € confirmados, Travel Partner junta-se aos dois convites iniciais");
  await q("update equipa_afiliados set upline_email = $1 where email = $2", [novo, demo]);
  const anterior = await consultarInformacoesPiloto(mentor, undefined, carregar); assert(anterior.ativo);
  assert(!anterior.acessoCore); assert(!anterior.avisos.some(a => ["core", "onboarding", "conclusao-onboarding"].includes(a.fonte)), "Mudança retira apenas os acompanhamentos do upline anterior; o sino comum continua disponível");
  assert((await consultarInformacoesPiloto(novo, undefined, carregar)).avisos.some(a => a.fonte === "conclusao-onboarding"));
  await q("update equipa_afiliados set vendas = $1 where email = $2", [null, demo]); assert.equal((await sincronizarConclusaoOnboarding())?.em, instante, "Conclusão e histórico já confirmados persistem");
  assert.deepEqual((await consultarComunidadesPiloto(demo)).grupos.filter(g => g.id !== "leaders").map(g => g.id), ["onboarding", "marketing", "travel-partner"], "Uma consulta posterior sem vendas mantém os três convites já desbloqueados");
  falha = true; assert.equal((await informacoesAPI(request({ email: demo, acao: "consultar" }))).status, 503); falha = false;
  console.log("OK: conclusão aos 15.000 € próprios, aviso privado ao upline atual, comunidades por percurso e acesso Leaders existente, links validados/atualizados com versões, sino sem duplicações, leitura por conta, conteúdos retirados e falhas; sem envios externos.");
} finally { pool.query = queryOriginal; pool.connect = connectOriginal; globalThis.fetch = fetchOriginal; await fecharDb(); }
if (process.argv.includes("--db") || process.argv.includes("--db-ws")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = process.argv.includes("--db-ws") ? await (await import("./_sql-temporario-neon")).executarPlanosTemporariosNeon(planos)
    : await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  function normalizar(v: unknown, chave = ""): unknown {
    if (chave === "em") return "<instante>";
    if (v instanceof Date) return v.toISOString();
    if (Array.isArray(v)) { const a = v.map(x => normalizar(x)); return a.every(x => x && typeof x === "object" && "chave" in x) ? a.sort((a, b) => String((a as { chave: string }).chave).localeCompare(String((b as { chave: string }).chave))) : a; }
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, normalizar(v, k)]));
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && Number.isFinite(Date.parse(v))) return new Date(v).toISOString();
    return v;
  }
  planos.forEach((p, i) => { if (p.sql.startsWith("select") || p.sql.startsWith("with ")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `SQL real diferente no passo ${i}: ${p.sql.slice(0, 90)}`); });
  console.log(`OK DB: ${planos.length} consultas em tabelas temporárias isoladas; dados reais intactos e sem envios.`);
}
