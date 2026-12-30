// Requer npm run build. Chrome, APIs e contas fictícias; sem BD, envios ou navegação externa.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo.ts";
import { aplicarPedidoIntegracao, COMPETENCIAS_INTEGRACAO, estadoInicialIntegracao, MODELO_INTEGRACAO, resumoIntegracao } from "../src/lib/integracao-tp.ts";
import { acoesIntervencao, proximasAcoesIntegracao } from "../src/lib/integracao-orientada.ts";
const testarOrientacao = process.argv.includes("--orientado");
const base = "http://127.0.0.1:3054", depuracao = "http://127.0.0.1:9444", perfil = await mkdtemp(join(tmpdir(), "codex-integracao-"));
const hoje = "2026-12-28", autor = { email: demo, nome: "Mentor de teste", papel: "mentor" };
const contas = new Map([["tp-a@example.test", { nome: "TP A", estado: estadoInicialIntegracao(), eventos: [] }], ["tp-b@example.test", { nome: "TP B", estado: estadoInicialIntegracao(), eventos: [] }], [demo, { nome: "TP próprio", estado: estadoInicialIntegracao(), eventos: [] }]]);
let numero = 0, ws, chrome, servidor; const pendentes = new Map(), erros = [];
function aplicar(email, acao, dados, papel = "mentor", pedido) {
  const conta = contas.get(email), resultado = aplicarPedidoIntegracao(conta.estado, pedido ?? { acao, dados, revisao: conta.estado.revisao, idPedido: crypto.randomUUID() }, { ...autor, papel }, new Date(hoje + "T12:00:00Z"), { tp: email, mentor: email === demo ? "mentor@example.test" : demo, primeiroTP: "tp-a@example.test" });
  conta.estado = resultado.estado; conta.eventos.unshift(resultado.evento);
}
for (const email of contas.keys()) aplicar(email, "iniciar", { inicio: hoje });
aplicar(demo, "nota", { texto: "Nota reservada da administração", privada: true }, "admin");
const lista = admin => ({ ativo: true, hoje, admin, percursosIndisponiveis: false, membros: [...contas].filter(([email]) => admin || email !== demo).map(([email, c]) => ({ email, nome: c.nome, dataRegisto: hoje, mentor: demo, atualizadoEm: c.estado.atualizadoEm, resumo: resumoIntegracao(c.estado, hoje), ativo: true, historico: false, missaoAtiva: email !== demo, coreAtivo: email !== demo, missaoValor: null, missaoAtualizadaEm: null })) });
function ficha(email, admin = false) {
  const c = contas.get(email), papel = admin ? "admin" : email === demo ? "tp" : "mentor", estado = structuredClone(c.estado);
  estado.notas = estado.notas.filter(n => !n.privada || admin);
  return { conta: { email, nome: c.nome, dataRegisto: hoje }, papel, mentor: demo, hoje, estado, resumo: resumoIntegracao(estado, hoje), historicoAnterior: false, acessoOnboardingAnterior: false,
    orientacaoAutorizada: testarOrientacao, opcaoPlano: estado.orientacao?.escolha?.opcao ?? "vendas", proximasAcoes: proximasAcoesIntegracao(estado, papel), acoesIntervencao: acoesIntervencao(estado), entradaPlano: { motivacao: "Aprender", objetivo: "Ganhar autonomia", disponibilidade: 5, dificuldades: "Pesquisa", blocos: "Tarde", apoio: "Exercício" },
    legado: { feitos: [], feitosMentor: [], automaticos: [], atualizadoEm: null, progressoTP: { feitos: [], sessao1Concluida: false, sessao2Concluida: false, atualizadoEm: null } }, eventos: c.eventos.filter(e => !e.privada || admin), percursos: null };
}
function cdp(method, params = {}) {
  const id = ++numero; return new Promise((resolve, reject) => { const timer = setTimeout(() => { pendentes.delete(id); reject(Error(`Demora em ${method}`)); }, 15000); pendentes.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params })); });
}
async function avaliar(expression) { const r = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; }
async function esperar(consulta, mensagem) { const fim = Date.now() + 20000; while (Date.now() < fim) { if (await consulta()) return; await new Promise(r => setTimeout(r, 100)); } throw Error(mensagem); }
async function clicar(texto, raiz = "document") { await avaliar(`(() => {const b=[...${raiz}.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(texto)});if(!b)throw Error('Botão em falta: '+${JSON.stringify(texto)});b.click();})()`); }
async function preencher(seletor, valor) { await avaliar(`(() => {const e=document.querySelector(${JSON.stringify(seletor)});if(!e)throw Error('Campo em falta');Object.getOwnPropertyDescriptor(e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(valor)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`); }
async function abrir(email) { await esperar(() => avaliar(`!!document.querySelector('button[aria-label="Abrir ficha de ${contas.get(email).nome}"]')`), "Não apareceu o cartão do TP."); await avaliar(`document.querySelector('button[aria-label="Abrir ficha de ${contas.get(email).nome}"]').click()`); await esperar(() => avaliar(`!!document.querySelector('[data-ficha-integracao="${email}"]')`), "Não abriu a ficha individual."); }
async function navegar(caminho) { await cdp("Page.navigate", { url: base + caminho }); }
async function responder({ requestId, request }) {
  try {
    if (!request.url.startsWith(base + "/")) { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); return; }
    const caminho = new URL(request.url).pathname;
    if (!caminho.startsWith("/api/")) { await cdp("Fetch.continueRequest", { requestId }); return; }
    const corpo = JSON.parse(request.postData ?? "{}"), admin = caminho.startsWith("/api/admin/"); let dados = {}, status = 200;
    if (caminho === "/api/consultor/nova-area") dados = { nome: "Mentor de teste", jornada: null, linkGrupoWelcomeAboard: "", linkPartilha: null, upline: null, welcomeAboard: null, proximoWebinar: null, proximasFormacoes: [], primeirosPassos: { feitos: [], guardado: true }, avisos: [], erroAvisos: false, acessoBlackfriday: false };
    else if (caminho.endsWith("/acoes-obrigatorias")) dados = { pendentes: [] };
    else if (caminho.endsWith("/informacoes")) dados = { ativo: true, onboardingConcluido: false, acessoCore: false, avisos: [], naoLidos: 0, pendentes: 0, fontesIndisponiveis: [] };
    else if (caminho.endsWith("/calendario")) dados = { mes: corpo.mes, acontecimentos: [], presenciais: [], proximos: [], forum: {} };
    else if (caminho.endsWith("/integracao")) {
      if (!corpo.tpEmail) dados = lista(admin);
      else {
        if (corpo.acao === "guardar") {
          try { aplicar(corpo.tpEmail, "", {}, admin ? "admin" : corpo.tpEmail === demo ? "tp" : "mentor", corpo.pedido); }
          catch (e) { status = e.status ?? 400; dados = { erro: e.message }; }
        }
        if (status === 200) dados = corpo.acao === "resumo" ? { iniciado: true, alertas: false, resumo: resumoIntegracao(contas.get(corpo.tpEmail).estado, hoje), proximasAcoes: proximasAcoesIntegracao(contas.get(corpo.tpEmail).estado, "tp"), opcaoPlano: contas.get(corpo.tpEmail).estado.orientacao?.escolha?.opcao ?? "vendas", escolhaDefinida: true } : ficha(corpo.tpEmail, admin);
      }
    } else { status = 503; dados = { erro: "Fonte fora deste ensaio isolado." }; }
    await cdp("Fetch.fulfillRequest", { requestId, responseCode: status, responseHeaders: [{ name: "Content-Type", value: "application/json" }], body: Buffer.from(JSON.stringify(dados)).toString("base64") });
  } catch (e) { if (!/Invalid InterceptionId|WebSocket/.test(String(e))) erros.push(String(e)); try { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); } catch {} }
}
try {
  for (const porta of [3054, 9444]) await new Promise((resolve, reject) => { const s = createServer(); s.once("error", reject); s.listen(porta, "127.0.0.1", () => s.close(resolve)); });
  servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", "3054"], { windowsHide: true, stdio: "ignore", env: { ...process.env, ADMIN_USER: "teste-isolado", ADMIN_PASSWORD: "teste-local-sem-acesso-real" } });
  await esperar(async () => { try { return (await fetch(base + "/consultor/nova-area")).ok; } catch { return false; } }, "O build não arrancou.");
  chrome = spawn(process.env.CHROME_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=9444", `--user-data-dir=${perfil}`, "--no-first-run", "about:blank"], { windowsHide: true, stdio: "ignore" });
  let paginas; await esperar(async () => { try { paginas = await (await fetch(depuracao + "/json/list")).json(); return paginas.some(p => p.type === "page"); } catch { return false; } }, "Chrome não arrancou.");
  ws = new WebSocket(paginas.find(p => p.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
  ws.addEventListener("message", e => { const m = JSON.parse(e.data), pedido = pendentes.get(m.id); if (pedido) { clearTimeout(pedido.timer); pendentes.delete(m.id); m.error ? pedido.reject(Error(m.error.message)) : pedido.resolve(m.result); } else if (m.method === "Fetch.requestPaused") void responder(m.params); else if (m.method === "Runtime.exceptionThrown") erros.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
  await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Network.enable"); await cdp("Network.setExtraHTTPHeaders", { headers: { Authorization: "Basic " + Buffer.from("teste-isolado:teste-local-sem-acesso-real").toString("base64") } });
  await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `if(location.origin===${JSON.stringify(base)})localStorage.setItem('backoffice-consultor-email',${JSON.stringify(demo)});` });
  await navegar("/consultor/nova-area?seccao=mentor-checklist");
  if (testarOrientacao) {
    const propria = "/consultor/nova-area?seccao=mentor-checklist&tp=" + encodeURIComponent(demo);
    async function formulario(botao) { await esperar(() => avaliar(`[...document.querySelectorAll('[data-plano-orientado] form button')].some(b=>b.textContent.trim()===${JSON.stringify(botao)}&&!b.disabled)`), "O pedido anterior ainda nao terminou ou o formulario nao esta disponivel."); await avaliar(`(() => {const b=[...document.querySelectorAll('[data-plano-orientado] form button')].find(b=>b.textContent.trim()===${JSON.stringify(botao)});if(!b)throw Error('Formulário em falta: '+${JSON.stringify(botao)});window.formPlano=b.closest('form');let p=b.parentElement;while(p){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement;}window.formPlano.scrollIntoView({block:'center'});})()`); }
    async function campoPlano(nome, valor) { await avaliar(`window.formPlano.querySelector('[name="${nome}"]').setAttribute('data-campo-plano','ativo')`); await preencher('[data-campo-plano=ativo]', valor); await avaliar("document.querySelector('[data-campo-plano=ativo]').removeAttribute('data-campo-plano')"); }
    async function guardarPlano() { await avaliar("window.formPlano.requestSubmit()"); }
    await navegar(propria); await esperar(() => avaliar("!!document.querySelector('[data-plano-orientado]')"), "O novo plano não apareceu.");
    await formulario("Confirmar o meu percurso"); await campoPlano("opcao", "ambos"); await campoPlano("motivo", "Escolhi vendas e liderança com o mentor"); await guardarPlano();
    await esperar(() => contas.get(demo).estado.orientacao?.escolha?.opcao === "ambos", "Não guardou a opção de liderança.");
    await formulario("Confirmar o meu compromisso"); assert.equal(await avaliar("window.formPlano.querySelector('[name=objetivo]').value"), "Ganhar autonomia", "Reutiliza o questionário, sem pedir tudo de novo");
    await campoPlano("prazo", "2027-02-20"); await guardarPlano(); await esperar(() => !!contas.get(demo).estado.orientacao?.compromisso?.confirmado, "Não confirmou o compromisso.");
    await formulario("Partilhar disponibilidades"); await campoPlano("opcao1", "2027-01-05T10:00"); await campoPlano("opcao2", "2027-01-06T11:00"); await guardarPlano();
    await esperar(() => contas.get(demo).estado.orientacao?.agenda["reuniao-1"]?.opcoes.length === 2, "Não partilhou duas disponibilidades.");
    const idReuniao = contas.get(demo).estado.orientacao.agenda["reuniao-1"].id;
    await navegar("/admin/acompanhamento"); await abrir(demo); await esperar(() => avaliar("!!document.querySelector('[data-plano-orientado]')"), "A vista admin perdeu o plano.");
    await formulario("Propor horário à outra parte"); await campoPlano("proposta", "2027-01-05T10:00"); await campoPlano("motivo", "Escolhi o primeiro horário proposto"); await guardarPlano();
    await esperar(() => contas.get(demo).estado.orientacao.agenda["reuniao-1"].estado === "proposta", "Não guardou a proposta do mentor.");
    await navegar(propria); await esperar(() => avaliar("!![...document.querySelectorAll('button')].find(b=>b.textContent.includes('Concordo com este horário'))"), "O TP não recebeu a proposta.");
    await clicar("Concordo com este horário · confirmar reunião"); await esperar(() => contas.get(demo).estado.orientacao.agenda["reuniao-1"].estado === "confirmada", "Não confirmou pela outra parte.");
    assert.equal(contas.get(demo).estado.orientacao.agenda["reuniao-1"].id, idReuniao); assert.equal(contas.get(demo).estado.inicio, hoje);
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    assert(await avaliar("document.documentElement.scrollWidth<=innerWidth+1"), "O plano não cabe no telemóvel.");
    await navegar("/consultor/nova-area?seccao=inicio"); await esperar(() => avaliar("!!document.querySelector('[data-proxima-acao=movel]')&&!!document.querySelector('[data-calendario-simplificado]')"), "A próxima ação não apareceu no Início.");
    assert(await avaliar("(() => {const c=document.querySelector('[data-calendario-simplificado]').getBoundingClientRect(),a=document.querySelector('[data-proxima-acao=movel]').getBoundingClientRect();return a.top>=c.bottom-1&&getComputedStyle(document.querySelector('[data-proxima-acao=pc]')).display==='none'})()"), "No telemóvel a ação deve ficar após o calendário.");
    const movel = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }); await writeFile(join(tmpdir(), "orientacao-proxima-acao-mobile.png"), Buffer.from(movel.data, "base64"));
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    assert(await avaliar("(() => {const a=document.querySelector('[data-proxima-acao=pc]'),j=a.previousElementSibling;return a.getBoundingClientRect().left>=j.getBoundingClientRect().right&&getComputedStyle(document.querySelector('[data-proxima-acao=movel]')).display==='none'})()"), "No computador a ação deve ficar junto à Jornada.");
    assert.equal(contas.get("tp-b@example.test").estado.orientacao, undefined, "O trabalho de um TP não altera outro"); assert.deepEqual(erros, []);
    console.log("OK Chrome orientação: escolha dinâmica, compromisso preenchido pelo questionário, disponibilidade e concordância bilateral, ID e início preservados, ações após calendário no telemóvel/junto à Jornada no PC, isolamento entre fichas. APIs fictícias, sem BD ou envios.");
  } else {
  await esperar(() => avaliar("document.querySelectorAll('button[aria-label^=\"Abrir ficha de\"]').length === 2"), "A lista do mentor não apareceu.");
  await preencher('input[placeholder="Nome ou email"]', "TP"); await abrir("tp-a@example.test");
  const raizA = `document.querySelector('[data-ficha-integracao="tp-a@example.test"]')`;
  await esperar(() => avaliar("document.querySelector('[data-etapa=preparacao]')?.open"), "Não abriu só a primeira etapa.");
  assert.equal(await avaliar("document.querySelectorAll('[data-etapa][open]').length"), 1);
  for (let i = 0; i < MODELO_INTEGRACAO[0].tarefas.length; i++) {
    await avaliar(`document.querySelector('[data-etapa=preparacao] ul').children[${i}].querySelector('input[type=checkbox]').click()`);
    await esperar(() => avaliar(`document.querySelector('[data-etapa=preparacao] ul').children[${i}].querySelector('input[type=checkbox]').checked && !document.querySelector('[data-etapa=preparacao] ul').children[${i}].querySelector('input[type=checkbox]').disabled`), "Não guardou a tarefa.");
  }
  await clicar("Guardar e concluir etapa", "document.querySelector('[data-etapa=preparacao]')");
  await esperar(() => avaliar("document.querySelector('[data-etapa=\"reuniao-1\"]')?.open && !document.querySelector('[data-etapa=preparacao]')?.open"), "Não recolheu a etapa e abriu a seguinte.");
  assert.equal(contas.get("tp-a@example.test").estado.etapas.preparacao.concluidaEm !== null, true);
  assert.equal(contas.get("tp-b@example.test").estado.etapas.preparacao.concluidaEm, null);
  await clicar("← Voltar aos meus TPs"); await esperar(() => avaliar("!!document.querySelector('input[placeholder=\"Nome ou email\"]')"), "Não voltou à lista.");
  assert.equal(await avaliar("document.querySelector('input[placeholder=\"Nome ou email\"]').value"), "TP", "Preserva a pesquisa");
  await abrir("tp-b@example.test"); assert.equal(await avaliar("document.querySelectorAll('[data-etapa=preparacao] ul input:checked').length"), 0);
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert(await avaliar("document.documentElement.scrollWidth <= innerWidth + 1"), "A ficha não cabe no telemóvel");
  const screenshot = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "integracao-tp-mobile.png"), Buffer.from(screenshot.data, "base64"));
  await clicar("← Voltar aos meus TPs");
  // Conclusão persistida no servidor simulado: os percursos ativos são independentes da integração.
  for (const etapa of MODELO_INTEGRACAO) {
    for (const tarefa of contas.get("tp-a@example.test").estado.tarefas.filter(t => t.etapa === etapa.id)) if (tarefa.estado !== "validada") aplicar("tp-a@example.test", "tarefa", { id: tarefa.id, estado: "validada", motivo: "Observado" });
    if (etapa.id !== "preparacao") aplicar("tp-a@example.test", "reuniao", { etapa: etapa.id, prevista: hoje + "T19:30", realizada: hoje, estado: "realizada", resumo: "Exercício", feedback: "Autónomo", bloqueios: "", acao: "Continuar", prazo: hoje, revisaoEm: hoje, observada: true, decisao: etapa.id === "reuniao-4" ? "domina" : "" });
    if (!contas.get("tp-a@example.test").estado.etapas[etapa.id].concluidaEm) aplicar("tp-a@example.test", "concluir-etapa", { etapa: etapa.id });
  }
  for (const [id] of COMPETENCIAS_INTEGRACAO) aplicar("tp-a@example.test", "competencia", { id, nivel: "autonomo", evidencia: "Demonstrado", reforco: "" }); aplicar("tp-a@example.test", "concluir", {});
  await clicar("Atualizar lista"); await esperar(() => avaliar("!document.querySelector('button[aria-label=\"Abrir ficha de TP A\"]')"), "A integração concluída não saiu de ativos.");
  await clicar("Missão / Core Rank ativos"); await esperar(() => avaliar("!!document.querySelector('button[aria-label=\"Abrir ficha de TP A\"]')"), "A conclusão da integração ocultou os percursos ainda ativos.");
  await clicar("Concluídos"); await abrir("tp-a@example.test");
  assert.equal(await avaliar("document.querySelectorAll('[data-etapa][open]').length"), 0);
  await avaliar("document.querySelector('[data-etapa=preparacao] summary').click()");
  await preencher('[data-etapa=preparacao] form textarea[name=motivo]', "Rever acessos com o TP");
  await avaliar("document.querySelector('[data-etapa=preparacao] form').requestSubmit()");
  await esperar(() => avaliar("document.querySelector('[data-etapa=preparacao]')?.open && document.querySelector('[data-etapa=preparacao]')?.dataset.concluida === 'false'"), "A reabertura não recalculou a etapa.");
  assert.equal(resumoIntegracao(contas.get("tp-a@example.test").estado, hoje).concluidas, 6);
  await navegar("/consultor/nova-area?seccao=mentor-checklist&tp=" + encodeURIComponent(demo));
  await esperar(() => avaliar(`!!document.querySelector('[data-ficha-integracao="${demo}"]')`), "A sessão do próprio TP não abriu a ficha.");
  assert.equal(await avaliar("document.body.textContent.includes('Nota reservada da administração')"), false);
  assert.equal(await avaliar("!![...document.querySelectorAll('[data-ficha-integracao] button')].find(b=>b.textContent==='Guardar e concluir etapa')"), false, "O TP não valida etapas");
  await navegar("/admin/acompanhamento"); await abrir(demo);
  await esperar(() => avaliar("document.body.textContent.includes('Nota reservada da administração')"), "O admin não consultou a nota restrita.");
  await clicar("Competências"); assert(await avaliar("[...document.querySelectorAll('button')].some(b=>b.textContent==='Guardar avaliação')"));
  assert.deepEqual(erros, []);
  console.log("OK Chrome: duas fichas independentes, sete etapas, fecho automático/próxima etapa, pesquisa preservada, conclusão fora de ativos, percursos separados, reabertura e recálculo, sessão TP e admin, notas privadas e telemóvel sem deslocação horizontal. APIs simuladas; sem BD ou envios.");
  }
} finally {
  if (ws?.readyState === WebSocket.OPEN) { try { await cdp("Browser.close"); } catch {} ws.close(); }
  for (const p of pendentes.values()) { clearTimeout(p.timer); p.resolve({}); } pendentes.clear(); servidor?.kill(); chrome?.kill();
  const alvo = resolve(perfil); if (dirname(alvo) === resolve(tmpdir()) && basename(alvo).startsWith("codex-integracao-")) await rm(alvo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
