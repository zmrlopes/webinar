import "./_piloto";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { dataLisboa, somarDias } from "../src/lib/core-rank";
import { atividadeVaziaCore, ErroPercursoCore, estadoPercursoCore, prazoPercursoCore, validarPedidoPercursoCore, type EventoPercursoCore } from "../src/lib/core-rank-acompanhamento";
import { atualizarResultadosPercursoCore, consultarPercursoCore, guardarPercursoCore, periodosRecolhaPercursoCore, prepararResultadosPercursoCore, type BrutoPercursoCore } from "../src/lib/core-rank-acompanhamento-servidor";
import { POST } from "../app/api/consultor/nova-area/core-rank-acompanhamento/route";
import { POST as admin } from "../app/api/admin/core-rank-acompanhamento/route";
import { diaAtividadeVazio } from "../src/lib/percursos-individuais";

assert.equal(prazoPercursoCore("2026-12-25", "2027-02-22").fim, "2027-02-22");
assert.equal(prazoPercursoCore("2026-12-25", "2027-02-22").diasDecorridos, 60);
assert(!prazoPercursoCore("2026-12-25", "2027-02-22").expirado);
assert(prazoPercursoCore("2026-12-25", "2027-02-23").expirado);
assert.equal(prazoPercursoCore("2027-03-01", "2027-03-29").diasDecorridos, 29, "Dias de calendário, também na mudança de hora");
const request = (v: unknown, origin?: string) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(v) });
assert.equal((await POST(request({ email: demo }, "invalido"))).status, 403);
assert.equal((await admin(request({}, "https://outro.test"))).status, 403);
assert.equal((await POST(request({ email: demo, tpEmail: "outro@example.test" }))).status, 403);
const primeiro = randomUUID();
const ponto = { dia: dataLisboa(), atividade: { ...atividadeVaziaCore(), contactos: 3, vendas: 99_999, novosTPs: 100 }, duvidas: "", bloqueios: "", proximosPassos: "Dar seguimento", pedirApoio: false };
const pedido = { acao: "registo", idPedido: randomUUID(), registoId: randomUUID(), percursoId: primeiro, versao: 1, ponto };
for (const v of [null, [], {}, { ...pedido, versao: 0 }, { ...pedido, percursoId: "fora" }, { ...pedido, ponto: { ...ponto, dia: "2027-02-30" } },
  { ...pedido, ponto: { ...ponto, atividade: { ...ponto.atividade, contactos: 1.1 } } }, { ...pedido, ponto: { ...ponto, atividade: { ...ponto.atividade, vendas: -1 } } },
  ...["inicio", "fim", "autor", "papel", "resultados", "faturacao"].map(k => ({ ...pedido, [k]: "inventado" }))]) assert.throws(() => validarPedidoPercursoCore(v), ErroPercursoCore);
if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), queryOriginal = pool.query, connectOriginal = pool.connect, fetchOriginal = globalThis.fetch;
const mentor = "mentor@example.test", avo = "avo@example.test", novo = "novo@example.test", descendente = "filho@example.test";
const membros = new Map([[demo, { nome: "TP de teste", upline: mentor }], [mentor, { nome: "Mentor", upline: avo }], [avo, { nome: "Ascendente", upline: null as string | null }], [novo, { nome: "Novo upline", upline: null as string | null }], [descendente, { nome: "Descendente", upline: demo }]]);
const prefixo = `dashboard2027:core-rank:${demo}:evento:`, memoria = new Map<string, unknown>();
const planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
function jsonb(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(jsonb);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).reverse().map(([k, valor]) => [k, jsonb(valor)]));
  return v;
}
const eventos = () => [...memoria.entries()].filter(([k]) => k.startsWith(prefixo)).map(([, v]) => v as EventoPercursoCore).sort((a, b) => b.ordem - a.ordem);
let falha = false;
async function q(sql: string, args: unknown[] = []) {
  if (/^(begin|commit|rollback)/.test(sql) || sql.includes("pg_advisory_xact_lock")) return { rows: [], rowCount: 0 };
  if (falha) throw Error("Falha simulada");
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table") || sql.startsWith("insert into equipa_afiliados")) { /* fixtures isoladas */ }
  else if (sql.startsWith("update equipa_afiliados")) membros.get(String(args[1]))!.upline = args[0] as string | null;
  else if (sql.startsWith("with recursive linha")) {
    const vistos = new Set<string>(); let email: string | null = demo;
    while (email && membros.has(email) && !vistos.has(email)) { vistos.add(email); email = membros.get(email)!.upline; }
    const ator = String(args[1]);
    if (args[2] || vistos.has(ator)) rows = [{ email: demo, nome: membros.get(demo)!.nome, nome_ator: membros.get(ator)?.nome ?? null }];
  } else if (sql.startsWith("select valor from dashboard_config where chave =")) rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else if (sql.startsWith("select valor from dashboard_config where starts_with")) rows = [...memoria.entries()].filter(([k]) => k.startsWith(String(args[0]))).map(([, valor]) => ({ valor })).sort((a, b) => (b.valor as EventoPercursoCore).ordem - (a.valor as EventoPercursoCore).ordem);
  else if (sql.startsWith("insert into dashboard_config")) {
    assert(!memoria.has(String(args[0])), "Eventos e histórico não são substituídos"); memoria.set(String(args[0]), jsonb(JSON.parse(String(args[1]))));
  } else if (sql.startsWith("update dashboard_config")) memoria.set(String(args[0]), jsonb(JSON.parse(String(args[1]))));
  else throw Error(`SQL inesperado: ${sql}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) });
  return { rows, rowCount: rows.length };
}
try {
  await q("create temp table equipa_afiliados (like public.equipa_afiliados including all)");
  await q("create temp table dashboard_config (like public.dashboard_config including all)");
  for (const [email, m] of membros) await q("insert into equipa_afiliados (email, nome, upline_email) values ($1, $2, $3)", [email, m.nome, m.upline]);
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", ["core-rank:2026:preservar", '{"historico":true}']);
  pool.query = q as unknown as typeof pool.query; pool.connect = (async () => ({ query: q, release() {} })) as unknown as typeof pool.connect;
  globalThis.fetch = (async () => { throw Error("Não são permitidos envios ou serviços externos neste teste."); }) as typeof fetch;
  const consultar = (email: string) => POST(request({ email, acao: "consultar" }));
  for (const email of [demo, mentor, avo]) assert.equal((await consultar(email)).status, 200);
  for (const email of [novo, descendente, "fora@example.test"]) assert.equal((await consultar(email)).status, 403);
  assert.equal((await admin(request({ acao: "consultar" }))).status, 200);
  assert.equal((await consultarPercursoCore({ email: demo })).inicio, null, "Consultar não inicia o percurso");
  const iniciar = { acao: "iniciar", idPedido: primeiro, anteriorId: null };
  await assert.rejects(guardarPercursoCore({ email: avo }, iniciar), (e: unknown) => e instanceof ErroPercursoCore && e.status === 403);
  await guardarPercursoCore({ email: demo }, iniciar); const emOriginal = eventos()[0]!.em;
  await guardarPercursoCore({ email: demo }, iniciar); assert.equal(eventos().length, 1); assert.equal(eventos()[0]!.em, emOriginal);
  await assert.rejects(guardarPercursoCore({ email: demo }, { ...iniciar, idPedido: randomUUID(), anteriorId: primeiro }));
  // A fixture começou ontem: permite testar várias datas sem mudar o relógio do servidor.
  const ontem = somarDias(dataLisboa(), -1);
  await q("update dashboard_config set valor = $2::jsonb where chave = $1", [prefixo + primeiro, JSON.stringify({ ...eventos()[0], em: `${ontem}T12:00:00Z` })]);
  const id1 = randomUUID(), registo1 = { ...pedido, idPedido: id1, registoId: id1, ponto: { ...ponto, dia: ontem, tarefas: { core_time: "done", core_talk: "no", core_follow: "na" } } };
  await guardarPercursoCore({ email: demo }, registo1);
  await guardarPercursoCore({ email: demo }, registo1); assert.equal(eventos().length, 2, "Replay JSONB não duplica");
  let dados = await consultarPercursoCore({ email: demo });
  assert.equal(dados.resultados, null); assert.notEqual(estadoPercursoCore(dados), "Concluído", "Valores declarados não atingem metas");
  assert.equal(dados.atividade.contactos, 3);
  assert.equal(dados.tarefasFeitas, 1); assert.equal(dados.tarefasAvaliadas, 2, "Não se aplica fica fora da avaliação");
  await assert.rejects(guardarPercursoCore({ email: demo }, { ...registo1, idPedido: randomUUID() }));
  const id2 = randomUUID();
  await guardarPercursoCore({ email: demo }, { ...registo1, idPedido: id2, registoId: id2, ponto: { ...ponto, atividade: { ...atividadeVaziaCore(), contactos: 2 }, pedirApoio: true } });
  await guardarPercursoCore({ email: demo }, { ...registo1, idPedido: randomUUID(), versao: 2, ponto: { ...registo1.ponto, atividade: { ...atividadeVaziaCore(), contactos: 5 } } });
  dados = await consultarPercursoCore({ email: demo });
  assert.equal(dados.atividade.contactos, 7); assert.equal(dados.ultimoCheckin?.pedido.acao === "registo" && dados.ultimoCheckin.pedido.registoId, id2, "Correção antiga não substitui último check-in");
  assert.equal(dados.tarefasFeitas, 1); assert.equal(dados.tarefasAvaliadas, 2, "Uma correção não duplica tarefas avaliadas");
  await assert.rejects(guardarPercursoCore({ email: demo }, { ...registo1, idPedido: randomUUID(), versao: 2 }), (e: unknown) => e instanceof ErroPercursoCore && e.status === 409);
  await assert.rejects(guardarPercursoCore({ email: avo }, { ...registo1, idPedido: randomUUID(), versao: 3, ponto: { ...ponto, atividade: atividadeVaziaCore() } }), (e: unknown) => e instanceof ErroPercursoCore && e.status === 403);
  const nota = randomUUID();
  await guardarPercursoCore({ email: avo }, { ...registo1, idPedido: nota, registoId: nota, ponto: { ...ponto, atividade: atividadeVaziaCore(), proximosPassos: "Rever o plano em conjunto" } });
  const periodo = (await periodosRecolhaPercursoCore())[0]!;
  const afiliado = (username: string, email: string, upline: string, entrada: string, sales: number) => ({ user: { username, name: username, email, creationDate: entrada }, upline: { username: upline }, stats: { sales } });
  const lista = [afiliado("demo", demo, "mentor", "2020-01-01", 5000), afiliado("antigo", "antigo@example.test", "demo", "2020-01-01", 999999),
    afiliado("um", "um@example.test", "demo", ontem, 100), afiliado("dois", "dois@example.test", "demo", dataLisboa(), 100), afiliado("indireto", "indireto@example.test", "um", ontem, 100)];
  const bruto: BrutoPercursoCore = { plano: { corpo: { periodos: [periodo] }, recebidoEm: emOriginal },
    [`equipa-${periodo.chave}:p0`]: { corpo: { list: { content: lista, totalElements: lista.length } }, recebidoEm: new Date().toISOString() } };
  assert.equal(prepararResultadosPercursoCore(bruto, periodo)?.novosTPs, 2, "Só diretos durante o período");
  assert.equal(prepararResultadosPercursoCore(bruto, periodo)?.vendas, 5000, "Só vendas próprias, sem equipa");
  const devolucoes = structuredClone(bruto); (devolucoes[`equipa-${periodo.chave}:p0`]!.corpo as { list: { content: typeof lista } }).list.content[0]!.stats.sales = -100;
  assert.equal(prepararResultadosPercursoCore(devolucoes, periodo)?.vendas, -100, "Retificações negativas válidas do MyOffice não são ocultadas");
  assert.equal(prepararResultadosPercursoCore(bruto, { ...periodo, inicio: "2020-01-01" }), null);
  const incompleto = structuredClone(bruto); (incompleto[`equipa-${periodo.chave}:p0`]!.corpo as { list: { totalElements: number } }).list.totalElements++;
  assert.equal(prepararResultadosPercursoCore(incompleto, periodo), null);
  const semData = structuredClone(bruto); (semData[`equipa-${periodo.chave}:p0`]!.corpo as { list: { content: typeof lista } }).list.content[2]!.user.creationDate = "";
  assert.equal(prepararResultadosPercursoCore(semData, periodo)?.novosTPs, null, "Data em falta não conta como zero");
  const falhado = { ...bruto, falhas: { corpo: [`Equipa ${periodo.chave}: falha`], recebidoEm: emOriginal } };
  assert.equal(prepararResultadosPercursoCore(falhado, periodo), null);
  await atualizarResultadosPercursoCore(bruto, false); assert.equal((await consultarPercursoCore({ email: demo })).resultados, null, "Prévia não grava");
  await atualizarResultadosPercursoCore(bruto, true); dados = await consultarPercursoCore({ email: demo }); assert.equal(estadoPercursoCore(dados), "Concluído");
  const depoisResultados = eventos().length; await atualizarResultadosPercursoCore(bruto, true); assert.equal(eventos().length, depoisResultados);
  await atualizarResultadosPercursoCore(incompleto, true); assert.equal((await consultarPercursoCore({ email: demo })).resultados?.vendas, 5000, "Falha preserva última recolha");
  await assert.rejects(guardarPercursoCore({ email: demo }, { acao: "iniciar", idPedido: randomUUID(), anteriorId: primeiro }), (e: unknown) => e instanceof ErroPercursoCore && e.status === 409, "Sem sobrepor dias em dois percursos");
  const resultado = eventos().find(e => e.pedido.acao === "resultados")!;
  assert(resultado.pedido.acao === "resultados");
  await q("update dashboard_config set valor = $2::jsonb where chave = $1", [prefixo + resultado.id, JSON.stringify({ ...resultado, pedido: { acao: "resultados", resultados: { ...resultado.pedido.resultados, fim: ontem } } })]);
  const chaveIntegracao = `dashboard2027:integracao:${demo}:estado:v1`;
  await q("insert into dashboard_config (chave, valor) values ($1,$2::jsonb)", [chaveIntegracao, JSON.stringify({ orientacao: { dependenciasAtivas: true, escolha: { opcao: "vendas", estado: "ativo" } } })]);
  await assert.rejects(guardarPercursoCore({ email: demo }, { acao: "iniciar", idPedido: randomUUID(), anteriorId: primeiro }), /Vendas \+ liderança/);
  await q("update dashboard_config set valor = $2::jsonb where chave = $1", [chaveIntegracao, JSON.stringify({ orientacao: { dependenciasAtivas: true, escolha: { opcao: "ambos", estado: "ativo" } } })]);
  await assert.rejects(guardarPercursoCore({ email: demo }, { acao: "iniciar", idPedido: randomUUID(), anteriorId: primeiro }), /liderança/);
  await q("update dashboard_config set valor = $2::jsonb where chave = $1", [chaveIntegracao, JSON.stringify({ orientacao: { dependenciasAtivas: true, escolha: { opcao: "ambos", estado: "ativo" }, cicloCoreAutorizado: primeiro } })]);
  const segundo = randomUUID();
  await guardarPercursoCore({ email: demo }, { acao: "iniciar", idPedido: segundo, anteriorId: primeiro });
  dados = await consultarPercursoCore({ email: demo }); assert.equal(dados.percursoId, segundo); assert.equal(dados.resultados, null); assert.equal(dados.atividade.contactos, null);
  assert.equal((await consultarPercursoCore({ email: demo }, undefined, primeiro)).resultados?.vendas, 5000, "Histórico do percurso anterior mantido");
  const periodos = await periodosRecolhaPercursoCore(); assert.equal(periodos.length, 2); assert.equal(periodos[1]!.fim, ontem); assert.equal(periodos[0]!.inicio, dataLisboa());
  const partilhado = randomUUID();
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [`dashboard2027:individual:${demo}:evento:${partilhado}`, JSON.stringify({ id: partilhado, ordem: 1, em: new Date().toISOString(), autor: { email: demo, nome: "TP de teste", papel: "tp" }, pedido: { acao: "atividade", idPedido: partilhado,
    dias: [ontem, dataLisboa()].map((dia, i) => ({ ...diaAtividadeVazio(dia), numeros: { ...diaAtividadeVazio().numeros, contactos: i ? 4 : 8 }, proximoPasso: "Continuar" })) } })]);
  assert.equal((await consultarPercursoCore({ email: demo }, undefined, primeiro)).atividade.contactos, 8, "Percurso antigo não soma o dia do percurso seguinte");
  assert.equal((await consultarPercursoCore({ email: demo })).atividade.contactos, 4, "Percurso novo usa a mesma fonte sem somar novamente os dias antigos");
  await assert.rejects(guardarPercursoCore({ email: demo }, { ...registo1, idPedido: randomUUID(), versao: 3 }), (e: unknown) => e instanceof ErroPercursoCore && e.status === 409, "Dia partilhado não volta ao formulário anterior");
  await q("update equipa_afiliados set upline_email = $1 where email = $2", [novo, mentor]);
  assert.equal((await consultar(avo)).status, 403); assert.equal((await consultar(novo)).status, 200); assert.equal((await consultar(mentor)).status, 200);
  await assert.rejects(guardarPercursoCore({ email: avo }, { ...registo1, idPedido: randomUUID(), versao: 3, ponto: { ...ponto, atividade: atividadeVaziaCore() } }), (e: unknown) => e instanceof ErroPercursoCore && e.status === 403);
  await q("update equipa_afiliados set upline_email = $1 where email = $2", [demo, mentor]);
  assert.equal((await consultar(novo)).status, 403); assert.equal((await consultar(mentor)).status, 200, "Ciclo termina e não alarga acesso");
  assert.deepEqual(memoria.get("core-rank:2026:preservar"), { historico: true });
  assert.equal((await consultar(demo)).headers.get("Cache-Control"), "private, no-store");
  falha = true; assert.equal((await consultar(demo)).status, 503); falha = false;
  console.log("OK: 60 dias em Lisboa, metas próprias do MyOffice, check-ins livres, versões sem duplicação, percursos repetidos sem sobreposição, histórico 2026 preservado, toda a linha ascendente atual, mudança de hierarquia, ciclos, falhas e APIs privadas; sem envios.");
} finally { pool.query = queryOriginal; pool.connect = connectOriginal; globalThis.fetch = fetchOriginal; await fecharDb(); }

if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  function normalizar(v: unknown): unknown {
    if (v instanceof Date) return v.toISOString();
    if (Array.isArray(v)) return v.map(normalizar);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, valor]) => [k, normalizar(valor)]));
    return v;
  }
  planos.forEach((p, i) => { if (p.sql.startsWith("select") || p.sql.startsWith("with recursive")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `SQL real diferente no passo ${i}: ${p.sql.slice(0, 90)}`); });
  console.log(`OK DB: ${planos.length} consultas em tabelas temporárias isoladas, sem alterar dados reais.`);
}
