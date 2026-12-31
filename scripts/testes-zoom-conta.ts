import "./_piloto";
import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { CHAVE_SESSOES_INICIAIS_ZOOM, credenciaisContaZoomValidas, ErroContaZoom, prefixoContaZoom, sessoesDaContaZoom } from "../src/lib/zoom-conta";
import { informacaoCalendario } from "../src/lib/informacoes-piloto-fontes";
import { estadoContaZoom, sincronizarContaZoom } from "../src/lib/zoom-conta-servidor";
import { chaveEventoZoom } from "../src/lib/zoom-webhook";
import { GET as cron } from "../app/api/cron/zoom/route";

if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const c = { accountId: "conta-ensaio", clientId: "cliente-ensaio", clientSecret: "segredo-cliente-apenas-ensaio" }, agora = new Date("2090-01-01T00:00:00Z");
const prefixo = prefixoContaZoom(c.accountId), secretCron = process.env.CRON_SECRET;
assert(credenciaisContaZoomValidas(c)); assert(!credenciaisContaZoomValidas({ ...c, clientSecret: "" }));
const simples = { id: 11111111111, topic: "Formação da Sara", type: 2, start_time: "2090-01-05T21:00:00Z", duration: 60, join_url: "https://us02web.zoom.us/j/11111111111?pwd=original", start_url: "https://example.test/segredo-anfitriao" };
const recorrente = { id: 22222222222, topic: "Formação recorrente", type: 8, duration: 60, join_url: "https://zoom.us/j/22222222222", occurrences: [
  { occurrence_id: "1", start_time: "2090-01-06T21:00:00Z", duration: 60, status: "available" },
  { occurrence_id: "2", start_time: "2090-01-07T21:00:00Z", duration: 90, status: "available" },
  { occurrence_id: "3", start_time: "2090-01-08T21:00:00Z", duration: 60, status: "deleted" },
] };
const normal = sessoesDaContaZoom(c.accountId, simples, agora).sessoes[0]!;
assert.equal(normal.comecaEm, "2090-01-05T21:00:00.000Z");
assert(!JSON.stringify(normal).includes("segredo-anfitriao"));
assert.equal(sessoesDaContaZoom(c.accountId, recorrente, agora).sessoes.length, 2);
assert.equal(sessoesDaContaZoom(c.accountId, { id: 44444444444, type: 3 }, agora).semData, true);
assert.throws(() => sessoesDaContaZoom(c.accountId, { ...simples, start_time: "2090-01-05T21:00:00" }, agora), ErroContaZoom);
assert.throws(() => sessoesDaContaZoom(c.accountId, { ...simples, join_url: simples.start_url }, agora), ErroContaZoom);
assert.throws(() => sessoesDaContaZoom(c.accountId, { ...recorrente, occurrences: undefined }, agora), ErroContaZoom);
assert.throws(() => sessoesDaContaZoom(c.accountId, { ...recorrente, occurrences: [recorrente.occurrences[0], recorrente.occurrences[0]] }, agora), ErroContaZoom);

type Webinar = { id: string; titulo: string; sessao_externa_id: string; sessao_externa_em: string; duracao_minutos: number; tipo: string; link_zoom: string; publico_para_leads: boolean; destinatarios_emails: string[] | null; presencas_fechadas: boolean; cancelada_em: string | null };
type Inscricao = { id: string; webinar_id: string; email: string; link_pessoal: string; cancelada_em: string | null; clique: string };
const pool = db(), originalQuery = pool.query, originalConnect = pool.connect;
let webinars = new Map<string, Webinar>(), configs = new Map<string, unknown>(), inscricoes: Inscricao[] = [], copia: { webinars: typeof webinars; configs: typeof configs; inscricoes: Inscricao[] } | null = null;
let sequencia = 0, gravacoes = 0, falharGravacao = false, trava = true, guardarPlano = true, etapa = 0;
const planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
const gravar = (sql: string, args: unknown[] = [], rows: unknown[] = []) => { if (guardarPlano) planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) }); };
async function q(sql: string, args: unknown[] = []) {
  let rows: unknown[] = [];
  if (sql === "begin") { copia = structuredClone({ webinars, configs, inscricoes }); gravar(`savepoint caso_zoom_${++etapa}`); }
  else if (sql === "rollback") { if (copia) { ({ webinars, configs, inscricoes } = copia); copia = null; } gravar(`rollback to savepoint caso_zoom_${etapa}`); gravar(`release savepoint caso_zoom_${etapa}`); }
  else if (sql === "commit") { copia = null; gravar(`release savepoint caso_zoom_${etapa}`); }
  else if (sql.includes("pg_try_advisory_xact_lock")) rows = [{ bloqueado: trava }];
  else if (sql.startsWith("select valor")) rows = configs.has(String(args[0])) ? [{ valor: configs.get(String(args[0])) }] : [];
  else if (sql.startsWith("select chave")) rows = [...configs].filter(([k, v]) => k.startsWith("zoom:webhook:entrada:v1:") && (v as { contaId: string }).contaId === args[0] && !(v as { processadoEm?: string }).processadoEm).map(([chave]) => ({ chave }));
  else if (sql.startsWith("select id, sessao_externa_id")) rows = [...webinars.values()].filter(w => w.tipo === "formacao" && w.sessao_externa_id.startsWith(String(args[0])) && (w.destinatarios_emails === null || JSON.stringify(w.destinatarios_emails) === JSON.stringify(args[1])) && !w.publico_para_leads).map(w => ({ id: w.id, sessao_externa_id: w.sessao_externa_id, link_zoom: w.link_zoom }));
  else if (sql.startsWith("insert into webinars")) {
    if (falharGravacao && ++gravacoes === 2) throw Error("Falha de escrita simulada");
    const novoId = "w" + ++sequencia, atual = webinars.get(String(args[0]));
    if (!atual || atual.tipo === "formacao" && (atual.destinatarios_emails === null || JSON.stringify(atual.destinatarios_emails) === JSON.stringify(args[6])) && !atual.publico_para_leads) {
      const w: Webinar = { id: atual?.id ?? novoId, sessao_externa_id: String(args[0]), titulo: String(args[1]), sessao_externa_em: new Date(String(args[2])).toISOString(), duracao_minutos: Number(args[3]), tipo: "formacao", link_zoom: String(args[4]), destinatarios_emails: args[5] as string[], publico_para_leads: false, presencas_fechadas: true, cancelada_em: null };
      webinars.set(w.sessao_externa_id, w); rows = [{ id: w.id }];
    }
  } else if (sql.startsWith("update registrations")) {
    for (const r of inscricoes) if (r.webinar_id === args[0] && r.link_pessoal === args[2] && !r.cancelada_em) r.link_pessoal = String(args[1]);
  } else if (sql.startsWith("update webinars")) {
    for (const w of webinars.values()) if (w.tipo === "formacao" && w.sessao_externa_id.startsWith(String(args[0])) && (w.destinatarios_emails === null || JSON.stringify(w.destinatarios_emails) === JSON.stringify(args[1])) && !w.publico_para_leads && !w.cancelada_em && Date.parse(w.sessao_externa_em) + w.duracao_minutos * 60000 >= Date.parse(String(args[2])) && !(args[3] as string[]).includes(w.sessao_externa_id)) { w.cancelada_em = "cancelada"; rows.push({ id: w.id }); }
  } else if (sql.startsWith("insert into dashboard_config")) {
    const valor = JSON.parse(String(args[1]));
    if (!sql.includes("do nothing") || !configs.has(String(args[0]))) configs.set(String(args[0]), sql.includes("dashboard_config.valor ||") ? { ...configs.get(String(args[0])) as object, ...valor } : valor);
  } else if (sql.startsWith("update dashboard_config")) {
    for (const k of args[0] as string[]) if (configs.has(k)) configs.set(k, { ...configs.get(k) as object, ...JSON.parse(String(args[1])) });
  } else throw Error("SQL não previsto no ensaio Zoom");
  if (!["begin", "commit", "rollback"].includes(sql)) gravar(sql, args, rows);
  return { rows, rowCount: rows.length };
}

let modo = "normal", dataSimples = simples.start_time, linkSimples = simples.join_url, retirarPrimeira = false, semSimples = false, vazio = false, novaReuniao = false, chamadas = 0;
const transporte = (async (entrada: URL | RequestInfo, opcoes?: RequestInit) => {
  const url = new URL(String(entrada)); chamadas++;
  assert(["zoom.us", "api.zoom.us"].includes(url.hostname));
  if (url.pathname === "/oauth/token") {
    assert.equal(opcoes?.method, "POST"); assert(String(opcoes?.body).includes("grant_type=account_credentials"));
    if (modo === "auth") return Response.json({ erro: "não devolver este detalhe secreto" }, { status: 401 });
    return Response.json({ access_token: "token-apenas-ensaio", expires_in: 3600 });
  }
  assert.equal(opcoes?.method ?? "GET", "GET", "A integração só consulta o Zoom");
  if (modo === "scope") return Response.json({}, { status: 403 });
  if (modo === "rede") throw Error("Falha com detalhe que não deve ser exposto");
  if (url.pathname === "/v2/users") {
    if (url.searchParams.get("status") === "inactive") return Response.json({ users: [], total_records: 0 });
    if (modo === "paginas") return Response.json({ users: [{ id: "host1" }], next_page_token: "repetida" });
    return Response.json(url.searchParams.has("next_page_token") ? { users: [{ id: "host2" }], total_records: 2 } : { users: [{ id: "host1" }], next_page_token: "segunda", total_records: 2 });
  }
  if (url.pathname.endsWith("/meetings") && url.pathname.startsWith("/v2/users/")) {
    assert.equal(url.searchParams.get("type"), "scheduled");
    return Response.json({ meetings: vazio ? [] : url.pathname.includes("host1") ? [{ id: simples.id }, { id: recorrente.id }, { id: 44444444444 }] : [{ id: simples.id }, { id: 33333333333 }, ...(novaReuniao ? [{ id: 55555555555 }] : [])] });
  }
  assert.equal(url.searchParams.get("show_previous_occurrences"), "true");
  if (url.pathname.endsWith(String(simples.id))) return semSimples ? Response.json({ code: 3001 }, { status: 404 }) : Response.json({ ...simples, start_time: modo === "incompleto" ? undefined : dataSimples, join_url: linkSimples });
  if (url.pathname.endsWith(String(recorrente.id))) return Response.json({ ...recorrente, occurrences: retirarPrimeira ? recorrente.occurrences.slice(1) : recorrente.occurrences });
  if (url.pathname.endsWith("44444444444")) return Response.json({ id: 44444444444, type: 3 });
  if (url.pathname.endsWith("33333333333")) return Response.json({ ...simples, id: 33333333333, topic: "Formação do outro anfitrião", join_url: "https://zoom.us/j/33333333333" });
  if (url.pathname.endsWith("55555555555")) return Response.json({ ...simples, id: 55555555555, topic: "Nova formação criada pela Sara", join_url: "https://zoom.us/j/55555555555" });
  throw Error("Pedido externo inesperado");
}) as typeof fetch;

async function inserirFixture(w: Webinar) {
  webinars.set(w.sessao_externa_id, structuredClone(w));
  gravar("insert into webinars (id,titulo,sessao_externa_id,sessao_externa_em,duracao_minutos,tipo,link_zoom,publico_para_leads,destinatarios_emails,presencas_fechadas,cancelada_em) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)", [w.id, w.titulo, w.sessao_externa_id, w.sessao_externa_em, w.duracao_minutos, w.tipo, w.link_zoom, w.publico_para_leads, w.destinatarios_emails, w.presencas_fechadas, w.cancelada_em]);
}
try {
  gravar("create temp sequence zoom_ensaio_ids");
  gravar("create temp table webinars (id text primary key default ('w'||nextval('pg_temp.zoom_ensaio_ids')), titulo text, sessao_externa_id text unique, sessao_externa_em timestamptz, duracao_minutos int, tipo text, link_zoom text, publico_para_leads boolean, destinatarios_emails text[], presencas_fechadas boolean, cancelada_em timestamptz)");
  gravar("create temp table registrations (id text primary key, webinar_id text, email text, link_pessoal text, cancelada_em timestamptz, clique text)");
  gravar("create temp table dashboard_config (chave text primary key, valor jsonb, atualizado_em timestamptz default now())");
  const base: Webinar = { id: "manual", titulo: "Formação manual existente", sessao_externa_id: "formacao-original", sessao_externa_em: "2090-01-10T21:00:00Z", duracao_minutos: 60, tipo: "formacao", link_zoom: simples.join_url, publico_para_leads: false, destinatarios_emails: null, presencas_fechadas: false, cancelada_em: null };
  await inserirFixture(base); await inserirFixture({ ...base, id: "patrick", sessao_externa_id: "patrick-original", tipo: "sincronizado" });
  await inserirFixture({ ...base, id: "retirada", sessao_externa_id: prefixo + "99999999999:unica", destinatarios_emails: [demo] });
  await inserirFixture({ ...base, id: "historico", sessao_externa_id: prefixo + "88888888888:unica", sessao_externa_em: "2080-01-01T21:00:00Z", destinatarios_emails: [demo] });
  pool.query = q as typeof pool.query; pool.connect = (async () => ({ query: q, release() {} })) as unknown as typeof pool.connect;
  const sincronizar = (extra: Parameters<typeof sincronizarContaZoom>[0] = {}) => sincronizarContaZoom({ transporte, agora, ...extra });
  assert.deepEqual(await sincronizar(), { ativo: false });
  const inicial = await sincronizar({ credenciais: c });
  assert.equal(inicial.sessoes, 4); assert.equal(inicial.reunioes, 4); assert.equal(inicial.semData, 1);
  const referenciaInicial = structuredClone(configs.get(CHAVE_SESSOES_INICIAIS_ZOOM)) as { sessoes: string[] };
  assert(referenciaInicial.sessoes.includes(`sessao-${webinars.get(normal.referencia)!.id}`), "A primeira importação guarda as sessões históricas na mesma transação");
  const idsAntes = [...webinars.values()].map(w => w.id); await sincronizar(); assert.deepEqual([...webinars.values()].map(w => w.id), idsAntes);
  novaReuniao = true;
  const criado = { evento: "meeting.created" as const, emZoom: agora.getTime(), recebidoEm: agora.toISOString(), contaId: c.accountId, reuniaoId: "55555555555" };
  await sincronizar({ aviso: criado }); await sincronizar();
  assert.deepEqual(configs.get(CHAVE_SESSOES_INICIAIS_ZOOM), referenciaInicial, "Nem o webhook nem uma nova consulta completa alargam a referência silenciosa");
  const idNovo = `sessao-${webinars.get(prefixo + "55555555555:unica")!.id}`;
  assert(!referenciaInicial.sessoes.includes(idNovo));
  assert.equal(informacaoCalendario({ id: idNovo, titulo: "Nova formação", categoria: "formacao", comecaEm: simples.start_time, terminaEm: null, diaInteiro: false, local: "Online", url: null, zoomProprio: true }, new Set(referenciaInicial.sessoes)).popup, true, "A nova sessão importada gera pop-up");
  assert.equal(webinars.get(prefixo + "99999999999:unica")!.cancelada_em, "cancelada");
  assert.equal(webinars.get(prefixo + "88888888888:unica")!.cancelada_em, null, "Preserva o histórico anterior");
  for (const w of [...webinars.values()].filter(w => w.sessao_externa_id.startsWith(prefixo) && !w.cancelada_em && w.id !== "historico")) { assert.deepEqual(w.destinatarios_emails, [demo]); assert(w.presencas_fechadas); assert(!w.publico_para_leads); }
  assert.deepEqual(webinars.get("formacao-original"), base); assert.equal(webinars.get("patrick-original")!.cancelada_em, null);
  const idSimples = webinars.get(normal.referencia)!.id;
  const r = { id: "inscricao", webinar_id: idSimples, email: demo, link_pessoal: simples.join_url, cancelada_em: null, clique: "hora-original" };
  inscricoes.push(r); gravar("insert into registrations (id,webinar_id,email,link_pessoal,cancelada_em,clique) values ($1,$2,$3,$4,$5,$6)", [r.id, r.webinar_id, r.email, r.link_pessoal, r.cancelada_em, r.clique]);
  dataSimples = "2090-01-15T21:00:00Z"; linkSimples = simples.join_url.replace("original", "novo");
  const aviso = { evento: "meeting.updated" as const, emZoom: agora.getTime(), recebidoEm: agora.toISOString(), contaId: c.accountId, reuniaoId: String(simples.id) };
  configs.set(chaveEventoZoom(aviso), aviso); gravar("insert into dashboard_config (chave,valor) values ($1,$2::jsonb)", [chaveEventoZoom(aviso), JSON.stringify(aviso)]);
  await sincronizar({ aviso }); assert.equal(webinars.get(normal.referencia)!.id, idSimples); assert.equal(webinars.get(normal.referencia)!.sessao_externa_em, "2090-01-15T21:00:00.000Z");
  assert((configs.get(chaveEventoZoom(aviso)) as { processadoEm?: string }).processadoEm);
  assert.equal(inscricoes[0]!.link_pessoal, linkSimples); assert.equal(inscricoes[0]!.clique, "hora-original");
  retirarPrimeira = true; await sincronizar({ aviso: { ...aviso, reuniaoId: String(recorrente.id), evento: "meeting.deleted" } });
  assert(webinars.get(prefixo + recorrente.id + ":1")!.cancelada_em); assert.equal(webinars.get(prefixo + recorrente.id + ":2")!.cancelada_em, null);
  semSimples = true; await sincronizar({ aviso: { ...aviso, evento: "meeting.deleted" } }); assert(webinars.get(normal.referencia)!.cancelada_em);
  semSimples = false; await sincronizar({ aviso }); assert.equal(webinars.get(normal.referencia)!.cancelada_em, null); assert.equal(webinars.get(normal.referencia)!.id, idSimples);
  const antes = structuredClone(webinars), credAntes = structuredClone(configs.get("zoom:conta:credenciais:v1"));
  for (modo of ["auth", "scope", "rede", "paginas", "incompleto"]) { await assert.rejects(sincronizar(), ErroContaZoom); assert.deepEqual(webinars, antes); assert.deepEqual(configs.get("zoom:conta:credenciais:v1"), credAntes); }
  modo = "normal"; falharGravacao = true; gravacoes = 0; await assert.rejects(sincronizar(), ErroContaZoom); assert.deepEqual(webinars, antes, "Uma falha a meio desfaz todas as escritas"); falharGravacao = false;
  const chamadasAntes = chamadas; await assert.rejects(sincronizar({ credenciais: { ...c, accountId: "outra-conta" } }), ErroContaZoom); assert.equal(chamadas, chamadasAntes);
  await sincronizar({ aviso: { ...aviso, contaId: "outra-conta" } }); assert.equal(chamadas, chamadasAntes, "Eventos de outra conta não consultam nem importam reuniões");
  guardarPlano = false; trava = false; assert.equal((await sincronizar()).ocupado, true); trava = true; guardarPlano = true;
  const estado = await estadoContaZoom(); assert(estado.sincronizacaoCalendarioAtiva); assert(!JSON.stringify(estado).includes(c.clientSecret) && !JSON.stringify(estado).includes(c.clientId));
  vazio = true; await sincronizar(); assert([...webinars.values()].filter(w => w.sessao_externa_id.startsWith(prefixo) && w.id !== "historico").every(w => w.cancelada_em));
  assert.equal(webinars.get("formacao-original")!.cancelada_em, null); assert.equal(webinars.get("patrick-original")!.cancelada_em, null);
  process.env.CRON_SECRET = "cron-ensaio"; assert.equal((await cron(new Request("https://example.test/api/cron/zoom"))).status, 401);
  assert(planos.every(p => !p.sql.includes("delete from") && !/(?:insert into|update)\s+emails\b/.test(p.sql)), "Não elimina históricos nem envia comunicações");
  assert(!JSON.stringify([...webinars.values()]).includes("segredo-anfitriao"));
  console.log("OK Zoom conta: OAuth só no servidor, todos os anfitriões/páginas, recorrências/datas reais, IDs estáveis, piloto, inscrições/links preservados, alterações/cancelamentos, proteção do Patrick, falhas atómicas, conta errada, cron protegido e segredos ausentes do estado.");
} finally {
  pool.query = originalQuery; pool.connect = originalConnect; await fecharDb();
  if (secretCron === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = secretCron;
}
if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.sql.includes("pg_try_advisory_xact_lock") ? ["ensaio-isolado:" + p.args[0]] : p.args)));
  const normalizar = (v: unknown): unknown => v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.map(normalizar) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normalizar(x)])) : v;
  planos.forEach((p, i) => { if (p.sql.startsWith("select") || p.sql.includes("returning id")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `SQL Zoom diferente no passo ${i}`); });
  console.log(`OK DB Zoom conta: ${planos.length} operações, savepoints e tabelas temporárias isoladas, sem reuniões ou dados reais alterados.`);
}
