import "./_piloto";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { dataLisboa } from "../src/lib/core-rank";
import { aplicarPedidoIntegracao, COMPETENCIAS_INTEGRACAO, diaIntegracaoValido, ErroIntegracao, estadoInicialIntegracao, MODELO_INTEGRACAO, resumoIntegracao, sincronizarTarefasIntegracao, validarPedidoIntegracao,
  type AutorIntegracao, type EstadoIntegracao, type PedidoIntegracao } from "../src/lib/integracao-tp";
import { consultarIntegracao, guardarIntegracao, listarIntegracoes, responderIntegracao } from "../src/lib/integracao-tp-servidor";
import { alertasDaIntegracao, fonteAlertasIntegracao } from "../src/lib/integracao-tp-alertas";
import { configuracaoInicialPercursos, validarPedidoIndividual } from "../src/lib/percursos-individuais";
import { PREFIXO_INDIVIDUAL } from "../src/lib/percursos-individuais-servidor";

const agora = new Date("2026-12-28T12:00:00Z"), hoje = dataLisboa(), mentor: AutorIntegracao = { email: demo, nome: "Mentor", papel: "mentor" };
let estado = estadoInicialIntegracao();
const criar = (acao: string, dados: Record<string, unknown>, revisao = estado.revisao): PedidoIntegracao => ({ acao, dados, revisao, idPedido: randomUUID() });
const aplicar = (acao: string, dados: Record<string, unknown>, autor = mentor) => { estado = aplicarPedidoIntegracao(estado, criar(acao, dados), autor, agora).estado; };
assert.equal(MODELO_INTEGRACAO.length, 7);
assert(!diaIntegracaoValido("2027-02-30")); assert(!diaIntegracaoValido("2027-99-99"));
assert.throws(() => validarPedidoIntegracao({ ...criar("nota", {}), admin: true }), ErroIntegracao);
aplicar("iniciar", { inicio: "2026-12-01" });
const independente = estadoInicialIntegracao(); assert.equal(independente.inicio, null); assert.equal(independente.tarefas.length, 0);
const legado = { feitos: ["email-onboarding"], feitosMentor: [], atualizadoEm: null, progressoTP: { atualizadoEm: "2026-12-28T10:00:00Z" } };
const sincronizado = sincronizarTarefasIntegracao(estado, legado);
assert.equal(sincronizado.tarefas.find(t => t.id === "preparacao:email")?.estado, "reportada");
assert.equal(sincronizarTarefasIntegracao(sincronizado, { ...legado, feitos: [] }).tarefas.find(t => t.id === "preparacao:email")?.estado, "por-fazer", "Desmarcar na fonte retira só o reporte automático");
assert.throws(() => aplicar("concluir-etapa", { etapa: "preparacao" }), /Valida/);
const tarefaTP = estado.tarefas.find(t => t.responsavel === "tp")!;
assert.throws(() => aplicar("tarefa", { id: tarefaTP.id, estado: "validada", motivo: "" }, { ...mentor, papel: "tp" }), /mentor valida/);
aplicar("tarefa", { id: tarefaTP.id, estado: "reportada", motivo: "Exercício realizado" }, { ...mentor, papel: "tp" });
assert.throws(() => aplicar("tarefa", { id: tarefaTP.id, estado: "na", motivo: "" }), /motivo/);
for (const e of MODELO_INTEGRACAO) {
  for (const tarefa of estado.tarefas.filter(t => t.etapa === e.id)) aplicar("tarefa", { id: tarefa.id, estado: "validada", motivo: "Execução observada" });
  if (e.id !== "preparacao") {
    assert.throws(() => aplicar("concluir-etapa", { etapa: e.id }), /reunião ou check-in/);
    aplicar("reuniao", { etapa: e.id, prevista: "2026-12-28T19:30", realizada: "2026-12-28", estado: "realizada", resumo: "Exercício sem dados de clientes", feedback: "Repetiu sem ajuda", bloqueios: "", acao: "Continuar o plano", prazo: "2027-01-02", revisaoEm: "2027-01-03", observada: true, decisao: e.id === "reuniao-4" ? "domina" : "" });
  }
  aplicar("concluir-etapa", { etapa: e.id });
  assert.equal(resumoIntegracao(estado, "2026-12-28").seguinte, MODELO_INTEGRACAO[MODELO_INTEGRACAO.indexOf(e) + 1]?.id ?? null);
}
assert.throws(() => aplicar("concluir", {}), /autonomia/);
for (const [id] of COMPETENCIAS_INTEGRACAO) aplicar("competencia", { id, nivel: id === "oportunidade" ? "na" : "autonomo", evidencia: "Execução demonstrada sem ajuda", reforco: "" });
aplicar("rever-acao", { etapa: "reuniao-1", nota: "Ação revista e próximo passo acordado" });
assert.equal(estado.reunioes["reuniao-1"]?.revisaoNota, "Ação revista e próximo passo acordado");
const bloqueio = randomUUID(); aplicar("bloqueio", { id: bloqueio, texto: "Rever uma condição", urgente: true, resolvido: false, acao: "", revisaoEm: "2026-12-28" });
assert.throws(() => aplicar("concluir", {}), /bloqueios/);
aplicar("configurar", { mentor: null, alertas: true }, { ...mentor, papel: "admin" });
const avisos = alertasDaIntegracao("tp-a@example.test", "TP A", estado, agora); assert(avisos.some(a => a.id.includes(bloqueio)));
assert.deepEqual(alertasDaIntegracao("tp-a@example.test", "TP A", { ...estado, alertas: false }, agora), []);
aplicar("bloqueio", { id: bloqueio, texto: "Rever uma condição", urgente: true, resolvido: true, acao: "Condição esclarecida em fonte oficial", revisaoEm: "2026-12-28" });
aplicar("concluir", {}); assert.equal(resumoIntegracao(estado, "2026-12-28").cor, "concluido");
assert.throws(() => aplicar("reabrir-etapa", { etapa: "reuniao-2", motivo: "" }), /motivo/);
aplicar("reabrir-etapa", { etapa: "reuniao-2", motivo: "Novo exercício acordado" });
assert.equal(estado.concluidaEm, null); assert.equal(resumoIntegracao(estado, "2026-12-28").concluidas, 6);
assert.equal(estado.tarefas.filter(t => t.estado === "validada").length, MODELO_INTEGRACAO.reduce((n, e) => n + e.tarefas.length, 0));
assert.throws(() => aplicarPedidoIntegracao(estado, criar("nota", { texto: "Antiga" }, 0), mentor, agora), /outra pessoa/);
const semCadencia = resumoIntegracao({ ...estadoInicialIntegracao(), inicio: "2026-01-01" }, "2026-12-28");
assert.equal(semCadencia.cor, "ativo", "A ausência de check-ins livres não cria atraso");
const qEntrada = validarPedidoIndividual({ acao: "entrada", idPedido: randomUUID(), revisao: 0, entrada: { experiencia: "Sem experiência", disponibilidade: 4, objetivo: "Aprender até ao dia 60", dificuldades: "", construirEquipa: false, motivacao: "Autonomia", blocos: "Terça à tarde", receios: "Pesquisa", apoio: "Treino", percurso: "vendas" } });
assert.equal(qEntrada.acao === "entrada" && qEntrada.entrada.motivacao, "Autonomia");

if (process.argv.includes("--db") || process.argv.includes("--db-ws")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), queryOriginal = pool.query, connectOriginal = pool.connect, fetchOriginal = globalThis.fetch;
const a = "tp-a-integracao@example.test", b = "tp-b-integracao@example.test", direto = "mentor-integracao@example.test", outro = "outro-integracao@example.test";
const membros = new Map([demo, a, b, direto, outro].map(email => [email, { email, nome: email === a ? "TP A" : email === b ? "TP B" : email, upline_email: email === a || email === b ? demo : email === demo ? direto : null, data_registo: hoje, estado: "ACTIVE", vendas: email === a ? "2500.00" : null, atualizado_em: new Date() }]));
let memoria = new Map<string, unknown>(), copia: Map<string, unknown> | null = null, inicio = 0;
const planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
async function q(sql: string, args: unknown[] = []): Promise<{ rows: any[] }> {
  if (sql.startsWith("begin")) { copia = structuredClone(memoria); inicio = planos.length; return { rows: [] }; }
  if (sql === "commit") { copia = null; return { rows: [] }; }
  if (sql === "rollback") { if (copia) { memoria = copia; planos.splice(inicio); } copia = null; return { rows: [] }; }
  if (sql.includes("pg_advisory_xact_lock")) return { rows: [] };
  let rows: unknown[] = [];
  if (sql.startsWith("create temp") || sql.startsWith("insert into equipa_afiliados")) { /* fixtures */ }
  else if (sql.startsWith("insert into dashboard_config")) memoria.set(String(args[0]), JSON.parse(String(args[1])));
  else if (sql.startsWith("update equipa_afiliados")) membros.get(String(args[1]))!.upline_email = String(args[0]);
  else if (sql.startsWith("select valor from dashboard_config where chave =")) rows = memoria.has(String(args[0])) ? [{ valor: memoria.get(String(args[0])) }] : [];
  else if (sql.startsWith("select valor from dashboard_config where starts_with")) rows = [...memoria].filter(([k]) => k.startsWith(String(args[0]))).map(([, valor]) => ({ valor })).sort((a: any, b: any) => (b.valor.pedido?.revisao ?? b.valor.ordem ?? 0) - (a.valor.pedido?.revisao ?? a.valor.ordem ?? 0));
  else if (sql.startsWith("select chave, valor, atualizado_em")) rows = [...memoria].filter(([k]) => (args[0] as string[]).includes(k)).map(([chave, valor]) => ({ chave, valor, atualizado_em: new Date() }));
  else if (sql.startsWith("select (coalesce")) rows = membros.has(String(args[0])) ? [{ sessao1: false, sessao2: false, simulacao: null }] : [];
  else if (sql.startsWith("select email from equipa_afiliados")) rows = membros.has(String(args[0])) && (!sql.includes("upline_email = $2") || membros.get(String(args[0]))!.upline_email === args[1]) ? [{ email: args[0] }] : [];
  else if (sql.startsWith("select exists(select 1 from equipa_afiliados")) rows = [{ tem: [...membros.values()].some(m => m.upline_email === args[0] && m.email !== args[0]) }];
  else if (sql.startsWith("select tp.email") && sql.includes("ficha.valor->>'alertas'")) {
    const config = [...memoria].filter(([k]) => k.startsWith(PREFIXO_INDIVIDUAL + "evento:")).map(([, v]) => v as any).filter(v => v.pedido.acao === "configurar").sort((a, b) => b.ordem - a.ordem)[0]?.pedido.configuracao;
    rows = [...membros.values()].filter(m => {
      const s = memoria.get(`dashboard2027:integracao:${m.email}:estado:v1`) as EstadoIntegracao | undefined;
      return (s?.alertas || Object.values(s?.orientacao?.agenda ?? {}).some(a => a.lembreteMinutos > 0)) && membros.has(String(args[0])) && ((args[0] === demo && (m.email === demo || m.upline_email === demo || s?.mentorAtribuido === demo)) || m.email === demo && (m.upline_email === args[0] || config?.mentor === args[0]));
    }).map(m => ({ email: m.email, nome: m.nome, valor: memoria.get(`dashboard2027:integracao:${m.email}:estado:v1`) }));
  } else if (sql.startsWith("select tp.email") && sql.includes("left join dashboard_config ficha")) {
    rows = [...membros.values()].filter(m => (args[0] || membros.has(String(args[1]))) && (args[0] || args[2] && m.email !== args[1] && (m.upline_email === args[1] || (memoria.get(`dashboard2027:integracao:${m.email}:estado:v1`) as EstadoIntegracao)?.mentorAtribuido === args[1]) || !args[2] && m.email === demo))
      .sort((a, b) => b.data_registo.localeCompare(a.data_registo) || a.nome.toLowerCase().localeCompare(b.nome.toLowerCase()) || a.email.localeCompare(b.email))
      .map(m => ({ ...m, simulacao: null, valor: memoria.get(`dashboard2027:integracao:${m.email}:estado:v1`) ?? null, legado: memoria.has(`consultor:mentor-checklist:${m.upline_email ?? ""}:${m.email}:v1`) }));
  } else if (sql.startsWith("select tp.email")) {
    const m = membros.get(String(args[0])); if (m && (args[2] || membros.has(String(args[1])))) rows = [{ ...m, simulacao: null, nome_ator: membros.get(String(args[1]))?.nome ?? null }];
  } else throw Error(`SQL não coberto: ${sql}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) }); return { rows: rows as any[] };
}
try {
  pool.query = q as typeof pool.query; pool.connect = (async () => ({ query: q, release() {} })) as unknown as typeof pool.connect;
  globalThis.fetch = (async () => { throw Error("Sem serviços externos ou envios neste ensaio."); }) as typeof fetch;
  await q("create temp table equipa_afiliados (email text primary key, nome text, upline_email text, data_registo date, estado text, vendas numeric(12,2), atualizado_em timestamptz default now(), welcome_aboard_sessao1 boolean default false, welcome_aboard_sessao2 boolean default false)");
  await q("create temp table dashboard_config (chave text primary key, valor jsonb, atualizado_em timestamptz default now())");
  await q("create temp table registrations (email text, webinar_id text, cancelada_em timestamptz, presenca text)");
  await q("create temp table webinars (id text, tipo text, titulo text)");
  for (const m of membros.values()) await q("insert into equipa_afiliados (email,nome,upline_email,data_registo,estado,vendas) values ($1,$2,$3,$4,$5,$6)", [m.email, m.nome, m.upline_email, m.data_registo, m.estado, m.vendas]);
  await q("insert into dashboard_config (chave,valor) values ($1,$2::jsonb)", [`consultor:mentor-checklist:${demo}:${a}:v1`, '["mensagem-boas-vindas"]']);
  const ler = (tp = a, ator: { email: string } | { admin: true } = { email: demo }) => consultarIntegracao(ator, tp, false);
  const guardar = (tp: string, acao: string, dados: Record<string, unknown>, revisao: number, ator: { email: string } | { admin: true } = { email: demo }, idPedido = randomUUID()) => guardarIntegracao(ator, tp, { acao, dados, revisao, idPedido });
  const cartoes = (await listarIntegracoes({ email: demo })).membros; assert.equal(cartoes.length, 2);
  assert.equal(cartoes.find(m => m.email === a)!.missaoValor, 2500); assert.equal(cartoes.find(m => m.email === b)!.missaoValor, null, "Sem importação não é zero");
  assert.equal((await ler()).jornada.vendas, 2500);
  await assert.rejects(guardar(a, "iniciar", { inicio: hoje }, 0), /histórico/i);
  await guardar(a, "iniciar", { inicio: hoje, historico: true, motivo: "Reativação acordada" }, 0);
  await guardar(b, "iniciar", { inicio: hoje }, 0);
  let fichaA = await ler(), fichaB = await ler(b);
  assert.equal(fichaA.estado.tarefas[0]!.estado, "validada", "Equivalência manual confirmada do arquivo");
  assert.equal(fichaB.estado.tarefas[0]!.estado, "por-fazer", "Fichas independentes");
  for (const tarefa of fichaA.estado.tarefas.filter(t => t.etapa === "preparacao" && t.estado !== "validada")) {
    await guardar(a, "tarefa", { id: tarefa.id, estado: "validada", motivo: "Confirmado" }, fichaA.estado.revisao); fichaA = await ler();
  }
  const idPedido = randomUUID(), versao = fichaA.estado.revisao;
  await guardar(a, "concluir-etapa", { etapa: "preparacao" }, versao, { email: demo }, idPedido);
  await guardar(a, "concluir-etapa", { etapa: "preparacao" }, versao, { email: demo }, idPedido);
  fichaA = await ler(); assert.equal(fichaA.estado.revisao, versao + 1); assert.equal(fichaA.resumo.seguinte, "reuniao-1"); assert.equal((await ler(b)).resumo.concluidas, 0);
  await guardar(a, "reabrir-etapa", { etapa: "preparacao", motivo: "Rever acessos" }, fichaA.estado.revisao); assert.equal((await ler()).resumo.concluidas, 0);
  await assert.rejects(guardar(a, "nota", { texto: "Outro pedido", privada: false }, versao, { email: demo }, idPedido), /identificador/);
  await assert.rejects(ler(a, { email: outro }), (e: unknown) => e instanceof ErroIntegracao && e.status === 403);
  // Reuniões: ficha por TP, repetição do mesmo pedido, concorrência e acesso atual.
  fichaA = await ler(); assert.equal(fichaA.acompanhamento?.seguinte, 1); assert.equal(fichaA.proximaReuniao, null);
  const ponto = randomUUID(), rev = fichaA.estado.revisao, marca = { reuniao: 1, ponto: "sonho", feito: true };
  await guardar(a, "reuniao-ponto", marca, rev, { email: demo }, ponto); await guardar(a, "reuniao-ponto", marca, rev, { email: demo }, ponto);
  await assert.rejects(guardar(a, "reuniao-ponto", { ...marca, feito: false }, rev), (e: unknown) => e instanceof ErroIntegracao && e.status === 409);
  await assert.rejects(guardar(a, "reuniao-ponto", marca, rev + 1, { email: outro }), (e: unknown) => e instanceof ErroIntegracao && e.status === 403);
  await guardar(a, "reuniao-concluir", { reuniao: 1, campos: { realizada: hoje, bem: "Escutou", melhorar: "Datas", acao: "Falar com três pessoas", observacoes: "Observação do mentor", proxima: "2099-01-18T21:00" } }, rev + 1);
  fichaA = await ler(); assert.equal(fichaA.estado.guioes15k?.["1"]?.itens.sonho?.feito, true); assert.equal(fichaA.proximaReuniao, "2099-01-18T21:00"); assert(fichaA.eventos.some(e => e.pedido.acao === "reuniao-concluir")); assert(!fichaA.eventos.some(e => e.pedido.acao === "reuniao-ponto"));
  assert.equal((await ler(b)).estado.guioes15k, undefined); assert.equal((await ler(a, { admin: true })).acompanhamento?.concluidas, 1);
  assert.equal((await listarIntegracoes({ email: demo })).membros.find(m => m.email === a)!.acompanhamento?.concluidas, 1);
  await guardar(demo, "jornada", { tarefa: "acessos", concluido: true }, 0, { email: demo });
  await guardar(demo, "iniciar", { inicio: hoje }, 1, { admin: true });
  let propria = await ler(demo, { email: demo });
  await guardar(demo, "nota", { texto: "Gestão reservada", privada: true }, propria.estado.revisao, { admin: true });
  propria = await ler(demo, { email: demo }); assert.equal(propria.estado.notas.length, 0); assert(!JSON.stringify(propria.eventos).includes("Gestão reservada"));
  assert.equal((await ler(demo, { admin: true })).estado.notas.length, 1);
  assert.equal(propria.estado.tarefas.find(t => t.id === "preparacao:app")?.estado, "reportada", "O que o TP já fez chega ao mentor quando a integração começa");
  await assert.rejects(guardar(demo, "concluir", {}, propria.estado.revisao, { email: demo }), /mentor ou/);
  await guardar(demo, "tarefa", { id: "preparacao:myoffice", estado: "reportada", motivo: "Encontrei o site" }, propria.estado.revisao, { email: demo });
  propria = await ler(demo, { email: demo });
  await guardar(demo, "configurar", { mentor: null, alertas: true }, propria.estado.revisao, { admin: true });
  propria = await ler(demo, { email: demo });
  await guardar(demo, "bloqueio", { id: randomUUID(), texto: "Preciso de apoio na pesquisa", urgente: true, resolvido: false, acao: "", revisaoEm: hoje }, propria.estado.revisao, { email: demo });
  assert((await fonteAlertasIntegracao(direto, pool, true)).itens.some(i => i.descricao === "Preciso de apoio na pesquisa"));
  assert.equal((await ler(demo, { email: direto })).papel, "mentor");
  await q("update equipa_afiliados set upline_email = $1 where email = $2", [outro, demo]);
  await assert.rejects(ler(demo, { email: direto }), (e: unknown) => e instanceof ErroIntegracao && e.status === 403);
  assert.deepEqual((await fonteAlertasIntegracao(direto, pool)).itens, [], "Os avisos privados são retirados com a relação anterior");
  await assert.rejects(guardar(demo, "nota", { texto: "Não autorizado", privada: false }, 3, { email: direto }), /acesso/);
  assert.equal((await ler(demo, { email: outro })).papel, "mentor");
  const configuracao = { ...configuracaoInicialPercursos(), mentor: direto };
  const eventoConfig = { id: randomUUID(), ordem: 1, em: new Date().toISOString(), autor: { email: "admin", nome: "Admin", papel: "admin" }, pedido: { acao: "configurar", idPedido: randomUUID(), revisao: 0, configuracao } };
  await q("insert into dashboard_config (chave,valor) values ($1,$2::jsonb)", [PREFIXO_INDIVIDUAL + "evento:" + eventoConfig.id, JSON.stringify(eventoConfig)]);
  assert.equal((await ler(demo, { email: direto })).papel, "mentor", "Mentor atribuído usa a configuração já existente");
  let planoAtual = await ler(demo, { email: demo });
  const compromisso = { porque: "Autonomia", objetivo: "Dominar a pesquisa", prazo: "2027-02-20", horas: 5, dias: "Segunda", blocos: "Tarde", desafio: "Proposta", apoio: "Exercício" };
  await guardar(demo, "compromisso", compromisso, planoAtual.estado.revisao, { email: demo });
  planoAtual = await ler(demo, { email: direto });
  assert.equal(planoAtual.estado.orientacao?.compromisso?.horas, 5);
  await assert.rejects(guardar(demo, "compromisso", { ...compromisso, horas: 7 }, planoAtual.estado.revisao, { email: outro }), /responsável/);
  const uplineSemAtribuicao = await ler(demo, { email: outro });
  assert.equal(uplineSemAtribuicao.orientacaoAutorizada, false); assert.equal(uplineSemAtribuicao.estado.orientacao, undefined); assert.equal(uplineSemAtribuicao.entradaPlano, null, "O upline fora da responsabilidade atual não recebe a nova ficha pessoal");
  assert.equal(uplineSemAtribuicao.opcaoPlano, undefined); assert.deepEqual(uplineSemAtribuicao.proximasAcoes, []);
  assert.equal(uplineSemAtribuicao.guioesAutorizados, false); await assert.rejects(guardar(demo, "reuniao-ponto", { reuniao: 1, ponto: "sonho", feito: true }, planoAtual.estado.revisao, { email: outro }), /responsável/);
  await assert.rejects(guardar(demo, "reuniao-ponto", { reuniao: 1, ponto: "sonho", feito: true }, planoAtual.estado.revisao, { email: demo }), /mentor/);
  const idCompromisso = randomUUID();
  await guardar(demo, "compromisso", { ...compromisso, horas: 6 }, planoAtual.estado.revisao, { email: direto }, idCompromisso);
  await guardar(demo, "compromisso", { ...compromisso, horas: 6 }, planoAtual.estado.revisao, { email: direto }, idCompromisso);
  assert.equal((await ler(demo, { email: demo })).estado.orientacao?.propostaCompromisso?.horas, 6, "A proposta do mentor sincroniza, sem substituir a confirmação do TP e sem duplicar o pedido");
  assert((await fonteAlertasIntegracao(direto, pool)).itens.length > 0, "O mentor atribuído atual recebe os avisos autorizados");
  let atual = await ler(demo, { email: direto });
  await guardar(demo, "reuniao-concluir", { reuniao: 1, campos: { realizada: hoje, bem: "Escutou", melhorar: "Datas", acao: "Preparar proposta", observacoes: "Observação reservada" } }, atual.estado.revisao, { email: direto });
  const doProprio = await ler(demo, { email: demo }); assert.equal(doProprio.estado.guioes15k?.["1"]?.acao, "Preparar proposta"); assert.equal(doProprio.acompanhamento, null); assert(!JSON.stringify(doProprio).includes("Observação reservada"), "As observações não chegam ao TP, nem pelo histórico");
  assert(!JSON.stringify(await ler(demo, { email: outro })).includes("Observação reservada")); atual = await ler(demo, { email: direto });
  await guardar(demo, "nota", { texto: "Nota privada do mentor atribuído", privada: true }, atual.estado.revisao, { email: direto });
  const novaConfig = { ...eventoConfig, id: randomUUID(), ordem: 2, pedido: { ...eventoConfig.pedido, revisao: 1, configuracao: { ...configuracao, mentor: outro } } };
  await q("insert into dashboard_config (chave,valor) values ($1,$2::jsonb)", [PREFIXO_INDIVIDUAL + "evento:" + novaConfig.id, JSON.stringify(novaConfig)]);
  await assert.rejects(ler(demo, { email: direto }), /acesso/);
  assert.deepEqual((await fonteAlertasIntegracao(direto, pool)).itens, [], "Uma nova atribuição retira também os avisos do mentor anterior");
  assert.equal((await ler(demo, { email: outro })).estado.notas.length, 0, "O novo mentor não recebe notas de gestão privadas dos anteriores");
  await q("update equipa_afiliados set upline_email = $1 where email = $2", [outro, a]); await assert.rejects(ler(), /acesso/);
  assert.equal((await listarIntegracoes({ email: demo })).membros.length, 1);
  assert((await ler(a, { admin: true })).legado.feitosMentor.includes("mensagem-boas-vindas") === false, "Não expõe as marcas privadas da relação anterior ao novo mentor");
  assert(memoria.has(`consultor:mentor-checklist:${demo}:${a}:v1`), "Arquivo anterior não é apagado");
  let revisaoPlano = (await ler(demo, { admin: true })).estado.revisao;
  await guardar(demo, "rever-dependencias", { motivo: "Revisão de migração sem reiniciar os dados" }, revisaoPlano, { admin: true });
  const orientado = await ler(demo, { email: outro });
  assert(orientado.estado.orientacao?.dependenciasAtivas); assert(orientado.acoesIntervencao.some(a => a.tipo === "duplicacao"), "O primeiro direto real gera uma ação de preparação");
  revisaoPlano = orientado.estado.revisao;
  await assert.rejects(guardar(demo, "atribuir-duplicacao", { tp: a, minimoObservacoes: 1 }, revisaoPlano, { admin: true }), /real/);
  await guardar(demo, "atribuir-duplicacao", { tp: b, minimoObservacoes: 1 }, revisaoPlano, { admin: true });
  await assert.rejects(ler(b, { email: outro }), /piloto|acesso/i, "A atribuição de aprendizagem não dá ao mentor original acesso à ficha do terceiro");
  const resposta = await responderIntegracao(new Request("http://localhost/api", { method: "POST", headers: { origin: "https://fora.test" }, body: JSON.stringify({ email: demo, acao: "listar" }) })); assert.equal(resposta.status, 403);
  assert([...memoria.keys()].filter(k => k.startsWith("dashboard2027:integracao:")).every(k => k.includes(a) || k.includes(b) || k.includes(demo)));
  console.log("OK: sete etapas, conclusão e próxima etapa, competências/autonomia, bloqueios, reabertura com motivo, duas fichas independentes, arquivo, validação só pelo mentor, questionário partilhado, versões/idempotência, notas privadas, relação atual e revogação, alertas opt-in e check-ins livres; sem envios.");
} finally { pool.query = queryOriginal; pool.connect = connectOriginal; globalThis.fetch = fetchOriginal; await fecharDb(); }
if (process.argv.includes("--db") || process.argv.includes("--db-ws")) {
  const resultados = process.argv.includes("--db-ws") ? await (await import("./_sql-temporario-neon")).executarPlanosTemporariosNeon(planos) : await (async () => {
    const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!); return sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  })();
  const normalizar = (v: any): any => v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.map(normalizar) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, valor]) => [k, k === "atualizado_em" ? "<instante>" : normalizar(valor)])) : v;
  planos.forEach((p, i) => { if (p.sql.startsWith("select")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `Consulta SQL diferente no passo ${i}: ${p.sql.slice(0, 100)}`); });
  console.log(`OK DB: ${planos.length} consultas reais em tabelas temporárias isoladas; dados reais intactos, sem envios.`);
}
