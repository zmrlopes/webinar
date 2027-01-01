/**
 * Ensaio da abertura do dashboard 2027 a toda a equipa: cada conta usa a sua própria ficha,
 * o upline acompanha só os seus diretos e uma pessoa sem relação não vê nada.
 * Com `--db`, corre o SQL real numa transação com tabelas temporárias, sempre desfeita no fim.
 */
process.env.NEXT_PUBLIC_DASHBOARD_2027 = "todos";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { dashboard2027ParaTodos, temDashboard2027, tpDoPedido } from "../src/lib/dashboard-tp-2027";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { atividadeVaziaCore } from "../src/lib/core-rank-acompanhamento";
import { dataLisboa } from "../src/lib/core-rank";
import { diaAtividadeVazio } from "../src/lib/percursos-individuais";

const tpA = "tp-a-aberto@example.test", tpB = "tp-b-aberto@example.test", mentor = "mentor-aberto@example.test", avo = "avo-aberto@example.test", fora = "fora-aberto@example.test";
process.env.NEXT_PUBLIC_DASHBOARD_2027 = "";
assert(!dashboard2027ParaTodos(Date.parse("2027-01-01T06:59:59Z")), "Fechado até às 07:00 de Lisboa"); assert(dashboard2027ParaTodos(Date.parse("2027-01-01T07:00:00Z")), "Abre sozinho às 07:00 de Lisboa");
process.env.NEXT_PUBLIC_DASHBOARD_2027 = "todos";
assert(dashboard2027ParaTodos() && temDashboard2027(tpA)); assert(!temDashboard2027("sem-arroba"));
assert.equal(tpDoPedido(undefined, tpA), tpA, "Sem ficha indicada, é sempre a própria conta");
assert.equal(tpDoPedido(tpB, tpA), tpB); assert.equal(tpDoPedido(undefined, "", true), demo);
for (const v of [null, 3, {}, "", "a:b@example.test"]) assert.equal(tpDoPedido(v, tpA), null);

if (process.argv.includes("--db")) {
  await import("./_env");
  const { Pool, neonConfig } = await import("@neondatabase/serverless"); neonConfig.webSocketConstructor = globalThis.WebSocket;
  const { db } = await import("../src/lib/db");
  const real = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 20000 }), ligacao = await real.connect();
  // Tudo passa por uma única transação; os begin/commit das funções tornam-se pontos de retorno.
  let nivel = 0, fila = Promise.resolve();
  const correr = (sql: string, args?: unknown[]) => { const r = fila.then(() => ligacao.query(sql, args as never[])); fila = r.then(() => {}, () => {}); return r; };
  const protegido = async (sql: string, args?: unknown[]) => {
    const s = sql.trim().toLowerCase();
    if (s.startsWith("begin")) return correr(`savepoint s${++nivel}`);
    if (s === "commit") return correr(`release savepoint s${nivel--}`);
    if (s === "rollback") return nivel ? correr(`rollback to savepoint s${nivel--}`) : { rows: [] };
    return correr(sql, args);
  };
  const pool = db(); pool.query = protegido as unknown as typeof pool.query; pool.connect = (async () => ({ query: protegido, release() {} })) as unknown as typeof pool.connect;
  const fetchOriginal = globalThis.fetch; globalThis.fetch = (async () => { throw Error("Sem serviços externos neste teste."); }) as typeof fetch;
  try {
    await ligacao.query("begin");
    for (const t of ["equipa_afiliados", "dashboard_config", "webinars", "registrations"]) await ligacao.query(`create temp table ${t} (like public.${t} including defaults including indexes) on commit drop`);
    const contas: [string, string, string | null, number | null][] = [[avo, "Avó", null, 90000], [mentor, "Mentor", avo, 20000], [tpA, "TP A", mentor, 2500], [tpB, "TP B", mentor, 16000], [fora, "Outra equipa", null, 100], [demo, "Conta de teste", null, 0]];
    for (const [email, nome, upline, vendas] of contas) await ligacao.query("insert into equipa_afiliados (email, nome, upline_email, vendas, estado, data_registo, atualizado_em) values ($1,$2,$3,$4,'ACTIVE',current_date - 20,now())", [email, nome, upline, vendas]);

    const core = await import("../src/lib/core-rank-acompanhamento-servidor"), individual = await import("../src/lib/percursos-individuais-servidor");
    const onboarding = await import("../src/lib/onboarding-tp-servidor"), integracao = await import("../src/lib/integracao-tp-servidor");
    const { consultarInformacoesPiloto } = await import("../src/lib/informacoes-piloto-servidor"), fontesPiloto = await import("../src/lib/informacoes-piloto-fontes");
    const { POST: rotaCore } = await import("../app/api/consultor/nova-area/core-rank-acompanhamento/route"), { POST: rotaIndividual } = await import("../app/api/consultor/nova-area/acompanhamento/route");
    const { POST: rotaOnboarding } = await import("../app/api/consultor/nova-area/onboarding/route"), { POST: rotaIntegracao } = await import("../app/api/consultor/nova-area/integracao/route");
    const pedir = async (rota: (r: Request) => Promise<Response>, corpo: unknown) => { const r = await rota(new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) })); return { status: r.status, corpo: await r.json() }; };
    const recusa = (e: unknown) => (e as { status?: number }).status === 403;

    // Core Rank: cada TP inicia o seu, sem tocar no dos outros.
    const inicioA = randomUUID();
    assert.equal((await pedir(rotaCore, { email: tpA, acao: "iniciar", idPedido: inicioA, anteriorId: null })).status, 200);
    const proprio = (await pedir(rotaCore, { email: tpA, acao: "consultar" })).corpo; assert.equal(proprio.conta.email, tpA); assert.equal(proprio.papel, "tp"); assert.equal(proprio.percursoId, inicioA);
    assert.equal((await pedir(rotaCore, { email: tpB, acao: "consultar" })).corpo.inicio, null); assert.equal((await core.consultarPercursoCore({ email: demo })).inicio, null);
    for (const email of [mentor, avo]) assert.equal((await pedir(rotaCore, { email, acao: "consultar", tpEmail: tpA })).corpo.papel, "upline");
    for (const email of [fora, tpB, demo]) assert.equal((await pedir(rotaCore, { email, acao: "consultar", tpEmail: tpA })).status, 403, email);
    await assert.rejects(core.guardarPercursoCore({ email: mentor }, { acao: "iniciar", idPedido: randomUUID(), anteriorId: null }, tpB), recusa, "O mentor não inicia o percurso de outra pessoa");
    const orientacao = randomUUID(), ponto = { dia: dataLisboa(), atividade: atividadeVaziaCore(), duvidas: "", bloqueios: "", proximosPassos: "Rever a lista de contactos", pedirApoio: false };
    assert.equal((await pedir(rotaCore, { email: mentor, tpEmail: tpA, acao: "registo", idPedido: orientacao, registoId: orientacao, percursoId: inicioA, versao: 1, ponto })).status, 200);
    await core.guardarPercursoCore({ email: tpB }, { acao: "iniciar", idPedido: randomUUID(), anteriorId: null }, tpB);
    assert.deepEqual((await core.listarEquipaCore({ email: mentor })).membros.map(x => x.email).sort(), [tpA, tpB]); assert.deepEqual((await core.listarEquipaCore({ email: avo })).membros.map(x => x.email).sort(), [tpA, tpB]);
    for (const email of [fora, tpA, demo]) assert.deepEqual((await core.listarEquipaCore({ email })).membros, []);
    assert.equal((await core.listarEquipaCore({ admin: true })).membros.length, 2);
    // Um só pedido ao MyOffice para quem começou no mesmo dia, com resultados separados por conta.
    const periodos = await core.periodosRecolhaPercursoCore(); assert.equal(periodos.length, 1);
    const afiliado = (username: string, email: string, upline: string, entrada: string, sales: number) => ({ user: { username, name: username, email, creationDate: entrada }, upline: { username: upline }, stats: { sales } });
    const recolha = [afiliado("a", tpA, "mentor", "2020-01-01", 1200), afiliado("b", tpB, "mentor", "2020-01-01", 7000), afiliado("novo", "novo@example.test", "b", dataLisboa(), 50)];
    const recebidoEm = new Date(Date.now() + 1000).toISOString();
    await core.atualizarResultadosPercursoCore({ plano: { corpo: { periodos }, recebidoEm }, [`equipa-${periodos[0]!.chave}:p0`]: { corpo: { list: { content: recolha, totalElements: recolha.length } }, recebidoEm } }, true);
    const resultadosA = (await core.consultarPercursoCore({ email: tpA }, undefined, undefined, tpA)).resultados, resultadosB = (await core.consultarPercursoCore({ email: tpB }, undefined, undefined, tpB)).resultados;
    assert.deepEqual([resultadosA?.vendas, resultadosA?.novosTPs, resultadosB?.vendas, resultadosB?.novosTPs], [1200, 0, 7000, 1]);

    // Atividade e pedido de ajuda.
    const dia = { ...diaAtividadeVazio(dataLisboa()), bloqueio: true, problema: "Preciso de rever uma proposta", apoio: "Falar com o mentor", proximoPasso: "Combinar uma conversa" };
    const r = await pedir(rotaIndividual, { email: tpA, acao: "atividade", idPedido: randomUUID(), dias: [dia] }); assert.equal(r.status, 200, r.corpo.erro); assert.equal(r.corpo.conta.email, tpA); assert.equal(r.corpo.dias.length, 1);
    assert.equal((await individual.consultarIndividual({ email: tpB }, false, tpB)).dias.length, 0); assert.equal((await individual.consultarIndividual({ email: demo }, false)).dias.length, 0);
    assert.equal((await pedir(rotaIndividual, { email: mentor, tpEmail: tpA, acao: "consultar" })).corpo.papel, "mentor"); assert.equal((await pedir(rotaIndividual, { email: fora, tpEmail: tpA, acao: "consultar" })).status, 403);
    await assert.rejects(individual.guardarIndividual({ email: mentor }, { acao: "atividade", idPedido: randomUUID(), dias: [dia] }, tpA), recusa);
    const equipa = (await core.listarEquipaCore({ email: mentor })).membros; assert(equipa.find(x => x.email === tpA)!.pedeAjuda); assert(!equipa.find(x => x.email === tpB)!.pedeAjuda);
    const avisosMentor = (await fontesPiloto.fonteCorePiloto(mentor)).itens; assert(avisosMentor.some(i => i.id.startsWith(`ajuda:${tpA}`)) && avisosMentor.every(i => i.popup === false));
    for (const email of [avo, fora]) assert(!(await fontesPiloto.fonteCorePiloto(email)).itens.length, "O pedido de ajuda chega só ao upline direto");
    assert((await fontesPiloto.fonteCorePiloto(tpA)).itens.some(i => i.id === `registo:${orientacao}`), "O TP recebe a orientação do mentor");

    // Onboarding: próprio, upline direto e admin.
    for (const email of [tpA, mentor]) assert.equal((await pedir(rotaOnboarding, { email, tpEmail: tpA, acao: "consultar" })).corpo.conta.email, tpA);
    for (const email of [avo, fora, tpB]) assert.equal((await pedir(rotaOnboarding, { email, tpEmail: tpA, acao: "consultar" })).status, 403);
    assert.equal((await onboarding.consultarOnboarding({ email: tpB }, undefined, tpB)).conta.faturacao, 16000);

    // Missão 15K e ficha do mentor.
    const ficha = await pedir(rotaIntegracao, { email: tpA, tpEmail: tpA, acao: "consultar" }); assert.equal(ficha.status, 200, ficha.corpo.erro); assert.equal(ficha.corpo.papel, "tp"); assert.equal(ficha.corpo.jornada.vendas, 2500); assert.equal(ficha.corpo.percursos.conta.email, tpA);
    const tarefa = ficha.corpo.jornada.etapas.flatMap((e: { tarefas: { id: string; feita: boolean }[] }) => e.tarefas).find((t: { feita: boolean }) => !t.feita).id;
    const marcada = await pedir(rotaIntegracao, { email: tpA, tpEmail: tpA, acao: "guardar", pedido: { acao: "jornada", idPedido: randomUUID(), revisao: ficha.corpo.estado.revisao, dados: { tarefa, concluido: true } } }); assert.equal(marcada.status, 200, `${tarefa}: ${marcada.corpo.erro}`);
    assert.equal((await integracao.consultarIntegracao({ email: tpB }, tpB)).estado.jornada?.[tarefa as never], undefined, "A marca de um TP não aparece noutro");
    assert.equal((await pedir(rotaIntegracao, { email: mentor, tpEmail: tpA, acao: "consultar" })).corpo.papel, "mentor");
    for (const email of [avo, fora, tpB]) assert.equal((await pedir(rotaIntegracao, { email, tpEmail: tpA, acao: "consultar" })).status, 403, email);
    const lista = await integracao.listarIntegracoes({ email: mentor }); assert.deepEqual(lista.membros.map(x => x.email).sort(), [tpA, tpB]); assert(lista.membros.every(x => x.coreAtivo)); assert(!lista.percursosIndisponiveis);
    assert.deepEqual((await integracao.listarIntegracoes({ email: fora })).membros, []); assert.equal((await integracao.listarIntegracoes({ admin: true })).membros.length, contas.length);

    // Mudança de upline: o anterior perde o acesso, também para escrever.
    await ligacao.query("update equipa_afiliados set upline_email = $1 where email = $2", [fora, tpA]);
    assert.equal((await pedir(rotaIntegracao, { email: mentor, tpEmail: tpA, acao: "consultar" })).status, 403); assert.equal((await pedir(rotaCore, { email: mentor, tpEmail: tpA, acao: "consultar" })).status, 403); assert.equal((await pedir(rotaIntegracao, { email: fora, tpEmail: tpA, acao: "consultar" })).status, 200);
    await ligacao.query("update equipa_afiliados set upline_email = $1 where email = $2", [mentor, tpA]);

    // Sino: a primeira visita não cria pop-ups com o que já existia.
    await ligacao.query("insert into dashboard_config (chave, valor) values ('notificacoes:equipa:lancamento:v1', '{}'::jsonb)");
    const prefixo = `dashboard2027:sino:${tpB}:v2:fonte:`;
    await ligacao.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb), ($3, $2::jsonb)", [prefixo + "calendario", JSON.stringify({ itens: [] }), prefixo + "conclusao-onboarding"]);
    const item = (id: string, extra = {}) => ({ id, titulo: id, descricao: "", destino: { tipo: "seccao" as const, seccao: "calendario" as const }, revisao: "1", ...extra });
    const itens = [item("sara-previsao"), item("sessao-nova"), item("sessao-zoom", { popup: true })];
    const carregar = async () => ({ fontes: [{ id: "calendario", titulo: "Calendário", destino: { tipo: "seccao" as const, seccao: "calendario" as const }, itens }], falhas: [], pendentes: 0 });
    const primeira = await consultarInformacoesPiloto(tpB, undefined, carregar as never); assert.deepEqual(primeira.avisos.map(a => a.itemId), ["sessao-nova"]); assert(primeira.onboardingConcluido);
    itens.push(item("sessao-seguinte", { popup: true }));
    assert.deepEqual((await consultarInformacoesPiloto(tpB, undefined, carregar as never)).avisos.map(a => a.itemId).sort(), ["sessao-nova", "sessao-seguinte"], "Depois da primeira visita, as novidades voltam a aparecer");
    assert(!(await consultarInformacoesPiloto(tpA, undefined, carregar as never)).onboardingConcluido);
    await assert.rejects(consultarInformacoesPiloto("nao-existe@example.test", undefined, carregar as never), recusa);

    // Ações obrigatórias: a conclusão é de cada conta.
    const acoes = await import("../src/lib/acoes-obrigatorias-servidor"), id = randomUUID();
    await acoes.guardarAcaoObrigatoria({ id, revisao: 0, novaVersao: false, dados: { tipo: "leitura", titulo: "Ler", descricao: "Texto", referencia: "", link: "", inicio: dataLisboa(), fim: dataLisboa(), prioridade: 5, ativa: true, cancelada: false, formacaoOpcional: false, responsavel: "" } });
    await acoes.confirmarAcaoObrigatoria(tpA, { id, versao: 1, confirmado: true });
    assert.equal((await acoes.obterAcoesPendentes(tpA)).length, 0); assert.equal((await acoes.obterAcoesPendentes(tpB)).length, 1); await assert.rejects(acoes.obterAcoesPendentes("nao-existe@example.test"), recusa);

    // Sem ativação pelo admin, não há resumo semanal para ninguém.
    const { processarResumoPushPercursos } = await import("../src/lib/percursos-push"), enviar = async () => { throw Error("Envio indevido"); };
    assert.equal((await processarResumoPushPercursos({ agora: new Date("2027-01-03T10:05:00Z"), enviar })).estado, "desativado");
    console.log("Abertura a toda a equipa: isolamento, permissões e sino verificados no PostgreSQL temporário.");
  } finally { globalThis.fetch = fetchOriginal; await ligacao.query("rollback").catch(() => {}); ligacao.release(); await real.end(); }
}
console.log("Testes da abertura do dashboard a todos: OK");
