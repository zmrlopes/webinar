import "./_piloto";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { dataLisboa, somarDias } from "../src/lib/core-rank";
import { avaliarAcompanhamento, configuracaoInicialPercursos, diaAtividadeVazio, diaPercurso, ErroIndividual, estadoIndividual, sugestaoPercurso, tarefasDoPercurso, totaisDeclarados, validarPedidoIndividual,
  type EventoIndividual } from "../src/lib/percursos-individuais";
import { consultarIndividual, guardarIndividual, listarGestaoIndividual, PREFIXO_INDIVIDUAL } from "../src/lib/percursos-individuais-servidor";
import { POST } from "../app/api/consultor/nova-area/acompanhamento/route";
import { POST as adminAPI } from "../app/api/admin/acompanhamento/route";

const hoje = dataLisboa(), ontem = somarDias(hoje, -1), config = configuracaoInicialPercursos();
assert.deepEqual(config.metas, { contactos: 16, convites: 6, followups: 5, qualificados: 2, propostas: 1, stories: 1 });
assert.equal(config.diasTrabalho.length, 5); assert.equal(config.frequencia, 0, "Decisão anterior de check-ins livres preservada até configurar");
assert.equal(diaPercurso("2027-03-01", "2027-03-29"), 29, "Sem efeito da mudança de hora de Lisboa");
const vazio = diaAtividadeVazio(hoje), atividade = { ...vazio, proximoPasso: "Preparar proposta", resultadosInformados: true, numeros: { ...vazio.numeros, contactos: 0 }, referencias: [{ tipo: "reserva" as const, referencia: "res-001", valor: 500, cancelada: false }] };
const pedido = { acao: "atividade", idPedido: randomUUID(), dias: [atividade] };
assert.equal((validarPedidoIndividual(pedido) as typeof pedido).dias[0]!.referencias[0]!.referencia, "RES-001");
assert.equal(totaisDeclarados([vazio]).informado, false); assert.equal(totaisDeclarados([{ ...vazio, resultadosInformados: true }]).informado, true);
for (const p of [null, {}, { ...pedido, dias: [atividade, atividade] }, { ...pedido, dias: [atividade, atividade, atividade] }, { ...pedido, dias: [{ ...atividade, dia: somarDias(hoje, 1) }] },
  { ...pedido, dias: [{ ...atividade, dia: "2027-02-30" }] }, { ...pedido, dias: [{ ...atividade, numeros: { ...atividade.numeros, contactos: 1.5 } }] },
  { ...pedido, dias: [{ ...atividade, resultadosInformados: false }] }, { ...pedido, dias: [{ ...atividade, referencias: [{ ...atividade.referencias[0], cliente: "Nome proibido" }] }] },
  { ...pedido, dias: [{ ...atividade, bloqueio: true }] }, { ...pedido, dias: [{ ...atividade, urgente: true }] }, { ...pedido, dias: [{ ...atividade, proximoPasso: "" }] },
  { ...pedido, dias: [{ ...atividade, numeros: { ...atividade.numeros, vendasAcumuladas: 5000 } }] },
  ...["autor", "papel", "vendasValidadas", "tpsValidados", "cliente"].map(k => ({ ...pedido, [k]: "inventado" }))]) assert.throws(() => validarPedidoIndividual(p), ErroIndividual);
const avaliar = (extra: Partial<Parameters<typeof avaliarAcompanhamento>[0]> = {}) => avaliarAcompanhamento({ config, dias: [], inicio: somarDias(hoje, -10), concluido: false, vendas: null, tps: null, core: true, hoje, ...extra });
assert.equal(avaliar().cor, "verde", "Ausência de registos não é atraso na frequência livre");
assert.equal(avaliar({ dias: [{ ...atividade, numeros: { ...atividade.numeros, contactos: null } }] }).execucao, null);
assert.equal(avaliar({ dias: [atividade] }).execucao, new Date(`${hoje}T12:00:00Z`).getUTCDay() % 6 ? 0 : null, "Zero é execução zero apenas em dia de trabalho");
assert.equal(avaliar({ dias: [{ ...atividade, bloqueio: true, urgente: true, problema: "Preciso de apoio" }] }).cor, "vermelho");
assert.equal(avaliar({ inicio: somarDias(hoje, -60) }).cor, "vermelho");
assert.equal(avaliar({ concluido: true }).cor, "rosa");
const diario = { ...config, frequencia: 1 as const, diasTrabalho: [0, 1, 2, 3, 4, 5, 6] };
assert.equal(avaliar({ config: diario, inicio: ontem }).cor, "laranja");
assert.equal(avaliar({ config: diario, inicio: somarDias(hoje, -2) }).avisarMentor, true);
assert.equal(avaliar({ config: diario, inicio: somarDias(hoje, -7) }).cor, "vermelho");
assert.equal(avaliar({ config: { ...diario, frequencia: 2 }, inicio: ontem }).cor, "verde");
assert.equal(sugestaoPercurso({ experiencia: "", objetivo: "", dificuldades: "", disponibilidade: 5, construirEquipa: true }, ""), "ambos");
assert.equal(sugestaoPercurso(null, "core"), "core");
const request = (corpo: unknown, origin?: string) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(corpo) });
assert.equal((await POST(request({ email: demo, acao: "consultar", tpEmail: "outro@example.test" }))).status, 403);
assert.equal((await adminAPI(request({}, "https://fora.test"))).status, 403);
const senha = process.env.ADMIN_PASSWORD; delete process.env.ADMIN_PASSWORD; assert.equal(proxy(new NextRequest("http://localhost/api/admin/acompanhamento")).status, 401); if (senha !== undefined) process.env.ADMIN_PASSWORD = senha;

if (process.argv.includes("--db") || process.argv.includes("--db-ws")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), originalQuery = pool.query, originalConnect = pool.connect, originalFetch = globalThis.fetch;
const direto = "direto@example.test", avo = "avo@example.test", atribuido = "atribuido@example.test", novo = "novo@example.test";
const membros = new Map([[demo, { nome: "TP piloto", upline: direto, vendas: "3500" as string | null }], [direto, { nome: "Upline", upline: avo, vendas: null }], [avo, { nome: "Ascendente", upline: null as string | null, vendas: null }], [atribuido, { nome: "Mentor atribuído", upline: null, vendas: null }], [novo, { nome: "Novo mentor", upline: null, vendas: null }]]);
const memoria = new Map<string, unknown>(), planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
let falhar = false;
const jsonb = (v: unknown): unknown => Array.isArray(v) ? v.map(jsonb) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).reverse().map(([k, valor]) => [k, jsonb(valor)])) : v;
async function q(sql: string, args: unknown[] = []) {
  if (/^(begin|commit|rollback)/.test(sql) || sql.includes("pg_advisory_xact_lock")) return { rows: [], rowCount: 0 };
  if (falhar) throw Error("Ligação indisponível");
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table") || sql.startsWith("insert into equipa_afiliados")) { /* fixture */ }
  else if (sql.startsWith("update equipa_afiliados set upline_email")) membros.get(String(args[1]))!.upline = args[0] as string | null;
  else if (sql.startsWith("update equipa_afiliados set vendas")) membros.get(String(args[1]))!.vendas = args[0] as string | null;
  else if (sql.startsWith("with recursive linha")) {
    const tp = membros.get(demo)!, email = String(args[1]), vistos = new Set<string>(); let atual: string | null = demo;
    while (atual && membros.has(atual) && !vistos.has(atual)) { vistos.add(atual); atual = membros.get(atual)!.upline; }
    if (args[2] || membros.has(email)) rows = [{ email: demo, nome: tp.nome, upline_email: tp.upline, inicio: "2026-01-01", vendas: tp.vendas, atualizado_em: null, simulacao: null, nome_ator: membros.get(email)?.nome ?? null, ascendente: vistos.has(email) }];
  } else if (sql.startsWith("select email from equipa_afiliados")) rows = membros.has(String(args[0])) ? [{ email: args[0] }] : [];
  else if (sql.startsWith("select chave, valor from dashboard_config where chave = any")) rows = [...memoria.entries()].filter(([k]) => (args[0] as string[]).includes(k)).map(([chave, valor]) => ({ chave, valor }));
  else if (sql.startsWith("select valor from dashboard_config where chave =")) rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else if (sql.startsWith("select valor from dashboard_config where starts_with")) rows = [...memoria.entries()].filter(([k]) => k.startsWith(String(args[0]))).map(([, valor]) => ({ valor })).sort((a, b) => ((b.valor as { ordem?: number }).ordem ?? 0) - ((a.valor as { ordem?: number }).ordem ?? 0));
  else if (sql.startsWith("insert into dashboard_config")) { assert(!memoria.has(String(args[0]))); memoria.set(String(args[0]), jsonb(JSON.parse(String(args[1])))); }
  else throw Error(`Fonte externa não usada no teste: ${sql.slice(0, 80)}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) }); return { rows, rowCount: rows.length };
}
try {
  await q("create temp table equipa_afiliados (email text primary key, nome text, upline_email text, data_registo date, vendas numeric, atualizado_em timestamptz)");
  await q("create temp table dashboard_config (chave text primary key, valor jsonb not null, atualizado_em timestamptz default now())");
  for (const [email, m] of membros) await q("insert into equipa_afiliados (email, nome, upline_email, data_registo, vendas) values ($1, $2, $3, '2026-01-01', $4)", [email, m.nome, m.upline, m.vendas]);
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", ["preservar:jornada", '{"pontos":12500,"nivel":"Prata"}']);
  const coreId = randomUUID(); await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [`dashboard2027:core-rank:${demo}:evento:${coreId}`, JSON.stringify({ id: coreId, percursoId: coreId, ordem: 1, ordemInicial: 1, em: `${ontem}T12:00:00Z`, autor: { email: demo, nome: "TP piloto", papel: "tp" }, pedido: { acao: "iniciar", idPedido: coreId, anteriorId: null } })]);
  pool.query = q as unknown as typeof pool.query; pool.connect = (async () => ({ query: q, release() {} })) as unknown as typeof pool.connect;
  globalThis.fetch = (async () => { throw Error("Sem mensagens, push, email ou serviços externos."); }) as typeof fetch;
  const ler = (email = demo) => consultarIndividual({ email }, false);
  assert.equal((await ler()).missao?.vendas, 3500); assert.equal((await ler()).core.vendas, null);
  assert.equal((await ler(avo)).missao, null, "Linha indireta não lê dados exclusivos do Onboarding");
  await assert.rejects(ler(atribuido), (e: unknown) => e instanceof ErroIndividual && e.status === 403);
  assert.equal((await listarGestaoIndividual({ email: atribuido })).participantes.length, 0);
  const conf = { acao: "configurar", idPedido: randomUUID(), revisao: 0, configuracao: { ...config, mentor: atribuido, inicioMissao: ontem } };
  await assert.rejects(guardarIndividual({ email: demo }, conf)); await assert.rejects(guardarIndividual({ email: avo }, conf));
  await guardarIndividual({ admin: true }, conf); await guardarIndividual({ admin: true }, conf);
  assert.equal((await ler(atribuido)).permissoes.gerir, true); assert.equal((await ler(atribuido)).missao?.vendas, 3500);
  const iniciar = { acao: "iniciar-missao", idPedido: randomUUID(), revisao: 1 };
  await assert.rejects(guardarIndividual({ email: atribuido }, iniciar), (e: unknown) => e instanceof ErroIndividual && e.status === 403);
  await guardarIndividual({ admin: true }, iniciar); await guardarIndividual({ admin: true }, iniciar);
  assert.equal((await ler()).missao?.inicio, ontem);
  assert.equal((await ler()).eventos.find(e => e.pedido.acao === "iniciar-missao")?.autor.papel, "admin", "Início administrativo não é atribuído ao TP");
  await assert.rejects(guardarIndividual({ admin: true }, { ...conf, idPedido: randomUUID(), revisao: 1, configuracao: { ...conf.configuracao, inicioMissao: hoje } }), (e: unknown) => e instanceof ErroIndividual && e.status === 409);
  const entrada = { acao: "entrada", idPedido: randomUUID(), revisao: 0, entrada: { experiencia: "Sem experiência", disponibilidade: 5, objetivo: "Aprender a reservar", dificuldades: "Primeira proposta", construirEquipa: true } };
  await guardarIndividual({ email: demo }, entrada); assert.equal((await ler()).sugestao, "ambos"); assert.equal((await ler(avo)).entrada, null);
  await assert.rejects(guardarIndividual({ email: atribuido }, pedido), (e: unknown) => e instanceof ErroIndividual && e.status === 403);
  const diaOntem = { ...diaAtividadeVazio(ontem), resultadosInformados: true, proximoPasso: "Rever reserva", referencias: [{ tipo: "adesao" as const, referencia: "TP-001", valor: null, cancelada: false }] };
  const doisDias = { ...pedido, dias: [atividade, diaOntem] };
  await guardarIndividual({ email: demo }, doisDias); await guardarIndividual({ email: demo }, doisDias);
  let ficha = await ler(); assert.equal(ficha.dias.length, 2); assert.equal(ficha.core.reportado.vendas, 500); assert.equal(ficha.core.reportado.tps, 1); assert.equal(ficha.missao?.reportado.vendas, 500); assert.equal(ficha.core.concluido, false, "Declarações não confirmam resultados");
  const stale = { ...doisDias, idPedido: randomUUID(), dias: [{ ...atividade, revisao: 1 }, diaOntem] }; await assert.rejects(guardarIndividual({ email: demo }, stale)); assert.equal((await ler()).dias[0]!.revisao, 1, "Falha no segundo dia não altera o primeiro");
  const cancelar = { ...pedido, idPedido: randomUUID(), dias: [{ ...atividade, revisao: 1, referencias: [{ ...atividade.referencias[0]!, valor: 750, cancelada: true }] }] };
  await guardarIndividual({ email: demo }, cancelar); assert.equal((await ler()).core.reportado.vendas, 0); assert.equal((await ler()).dias.length, 2);
  await assert.rejects(guardarIndividual({ email: demo }, { ...pedido, idPedido: randomUUID(), dias: [{ ...diaOntem, revisao: 1, referencias: atividade.referencias }] }), (e: unknown) => e instanceof ErroIndividual && e.status === 409, "Referência cancelada não pode ser reutilizada noutro dia");
  const corrigir = { ...pedido, idPedido: randomUUID(), dias: [{ ...atividade, revisao: 2, tarefas: { "missao-app": "done" }, referencias: [{ ...atividade.referencias[0]!, valor: 900 }] }] };
  await guardarIndividual({ email: demo }, corrigir); ficha = await ler(); assert.equal(ficha.core.reportado.vendas, 900); assert.equal(ficha.missao?.reportado.vendas, 900); assert.equal(ficha.tarefas.find(t => t.id === "missao-app")?.estado, "done");
  assert.equal((await ler(avo)).tarefas.length, 0); assert(!JSON.stringify((await ler(avo)).eventos).includes("missao-app"));
  const notaId = randomUUID(), nota = { acao: "nota-mentor", idPedido: randomUUID(), registoId: notaId, revisao: 0, nota: { dia: hoje, tarefaId: "missao-app", decisao: "correcao", nota: "Rever o procedimento", acao: "Voltar a praticar", prazo: somarDias(hoje, 2), proximaReuniao: somarDias(hoje, 3) } };
  await guardarIndividual({ email: atribuido }, nota); assert.equal((await ler()).notas.length, 1); assert.equal((await ler(avo)).notas.length, 0);
  await assert.rejects(guardarIndividual({ admin: true }, { ...nota, idPedido: randomUUID(), revisao: 1 }), (e: unknown) => e instanceof ErroIndividual && e.status === 403);
  await guardarIndividual({ email: atribuido }, { ...nota, idPedido: randomUUID(), revisao: 1, nota: { ...nota.nota, decisao: "validada" } }); assert.equal((await ler()).notas.length, 1);
  const tarefa = { id: randomUUID(), percurso: "core", titulo: "Praticar convite", instrucao: "Rever convite com o mentor", de: 1, ate: 7, prazo: somarDias(hoje, 3), destino: "formacoes-gravadas", cancelada: false };
  await guardarIndividual({ email: atribuido }, { acao: "atribuir-tarefa", idPedido: randomUUID(), revisao: 0, tarefa }); assert.equal((await ler(avo)).tarefas.length, 1);
  const novosConfig = { ...conf, idPedido: randomUUID(), revisao: 1, configuracao: { ...conf.configuracao, mentor: novo } }; await guardarIndividual({ admin: true }, novosConfig);
  await assert.rejects(ler(atribuido), (e: unknown) => e instanceof ErroIndividual && e.status === 403); await assert.rejects(guardarIndividual({ email: atribuido }, { ...nota, idPedido: randomUUID(), revisao: 2 }));
  await q("update equipa_afiliados set upline_email = $1 where email = $2", [novo, demo]); await assert.rejects(ler(direto)); await assert.rejects(ler(avo)); assert.equal((await ler(novo)).permissoes.gerir, true);
  await q("update equipa_afiliados set vendas = $1 where email = $2", ["10000", demo]); ficha = await ler(); assert.equal(ficha.missao?.concluida, false); assert.equal(ficha.missao?.grupoConcluido, false);
  await q("update equipa_afiliados set vendas = $1 where email = $2", ["15000", demo]); assert.equal((await ler()).missao?.grupoConcluido, true); assert.equal((await ler()).missao?.concluida, true);
  await q("update equipa_afiliados set vendas = $1 where email = $2", [null, demo]); assert.equal((await ler()).missao?.vendas, null);
  assert.deepEqual(memoria.get("preservar:jornada"), { pontos: 12500, nivel: "Prata" });
  await q("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [`consultor:primeiros-passos:${demo}:v2`, '[1]']);
  assert.equal((await ler()).tarefas.find(t => t.id === "missao-notificacoes")?.estado, "done", "Primeiros passos já confirmados não se pedem novamente");
  const estado = estadoIndividual([...memoria.entries()].filter(([k]) => k.startsWith(PREFIXO_INDIVIDUAL + "evento:")).map(([, v]) => v as EventoIndividual));
  assert(tarefasDoPercurso(estado, "onboarding", ontem).some(t => t.estado === "done"));
  assert.equal(estado.dias.length, 2); assert(estado.dias[0]!.numeros.contactos === 0 && estado.dias[0]!.numeros.convites === null);
  falhar = true; await assert.rejects(ler()); falhar = false;
  assert(planos.filter(p => p.sql.startsWith("insert into dashboard_config") && String(p.args[0]).startsWith(PREFIXO_INDIVIDUAL)).every(p => !String(p.args[1]).includes("documentosClientes")));
  console.log("OK: entrada/sugestão, Missão 15K sem reiniciar datas, tarefas/fases, mentor atual e revogação, atividade única partilhada, dois dias atómicos, referências únicas, ajustes/cancelamentos, zeros, versões, autoria, idempotência JSONB, estados, resumo semanal, sem alterar Jornada ou validar declarações; sem envios.");
} finally { pool.query = originalQuery; pool.connect = originalConnect; globalThis.fetch = originalFetch; await fecharDb(); }
if (process.argv.includes("--db") || process.argv.includes("--db-ws")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = process.argv.includes("--db-ws") ? await (await import("./_sql-temporario-neon")).executarPlanosTemporariosNeon(planos)
    : await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  const normalizar = (v: unknown): unknown => v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.map(normalizar) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, valor]) => [k, normalizar(valor)])) : v;
  planos.forEach((p, i) => { if (p.sql.startsWith("select") || p.sql.startsWith("with recursive")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `SQL diferente no passo ${i}`); });
  console.log(`OK DB: ${planos.length} consultas reais com tabelas temporárias isoladas, sem alterações aos dados reais ou envios.`);
}
