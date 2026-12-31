// Requer npm run build. Chrome, APIs e contas fictícias; sem BD, envios ou navegação externa.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo.ts";
import { aplicarPedidoIntegracao, estadoInicialIntegracao, resumoIntegracao, sincronizarJornada } from "../src/lib/integracao-tp.ts";
import { acoesIntervencao, proximasAcoesIntegracao } from "../src/lib/integracao-orientada.ts";
import { partilhaGuioes, resumoAcompanhamento } from "../src/lib/guioes-reunioes.ts";
import { ETAPAS_JORNADA, jornadaMissao } from "../src/lib/jornada-15k.ts";
const testarPublicado = process.argv.includes("--publicado");
const testarVisibilidade = process.argv.includes("--visibilidade");
const testarOrientacao = testarVisibilidade || process.argv.includes("--orientado");
// Cada modo usa as suas portas, para os três poderem correr ao mesmo tempo.
const desvio = testarVisibilidade ? 20 : testarOrientacao ? 10 : 0, portaApp = 3054 + desvio, portaChrome = 9444 + desvio;
const base = testarPublicado ? "https://webinar.viajareviver.net" : "http://127.0.0.1:" + portaApp, depuracao = "http://127.0.0.1:" + portaChrome, perfil = await mkdtemp(join(tmpdir(), "codex-integracao-"));
const hoje = "2026-12-28", autor = { email: demo, nome: "Mentor de teste", papel: "mentor" };
const contas = new Map([["tp-a@example.test", { nome: "TP A", estado: estadoInicialIntegracao(), eventos: [] }], ["tp-b@example.test", { nome: "TP B", estado: estadoInicialIntegracao(), eventos: [] }], [demo, { nome: "TP próprio", estado: estadoInicialIntegracao(), eventos: [] }]]);
const vendas = new Map([["tp-a@example.test", 2500], ["tp-b@example.test", null], [demo, 0]]);
let falharProxima = false, numero = 0, ws, chrome, servidor; const pendentes = new Map(), erros = [];
function aplicar(email, acao, dados, papel = "mentor", pedido) {
  const conta = contas.get(email), resultado = aplicarPedidoIntegracao(conta.estado, pedido ?? { acao, dados, revisao: conta.estado.revisao, idPedido: crypto.randomUUID() }, { ...autor, papel }, new Date(Math.max(Date.now(), Date.parse(hoje + "T12:00:00Z"))), { tp: email, mentor: email === demo ? "mentor@example.test" : demo, primeiroTP: "tp-a@example.test" });
  conta.estado = resultado.estado; conta.eventos.unshift(resultado.evento);
}
for (const email of contas.keys()) if (!testarVisibilidade || email !== demo) aplicar(email, "iniciar", { inicio: hoje });
if (!testarVisibilidade) aplicar(demo, "nota", { texto: "Nota reservada da administração", privada: true }, "admin");
const lista = admin => ({ ativo: true, hoje, admin, percursosIndisponiveis: false, membros: [...contas].filter(([email]) => admin || email !== demo).map(([email, c]) => ({ email, nome: c.nome, dataRegisto: hoje, mentor: demo, acompanhamento: resumoAcompanhamento(c.estado, vendas.get(email)), atualizadoEm: c.estado.atualizadoEm, resumo: resumoIntegracao(sincronizarJornada(c.estado), hoje), intervencoes: acoesIntervencao(sincronizarJornada(c.estado)), etapaMissao: jornadaMissao(c.estado, vendas.get(email)).atual?.titulo ?? "Missão 15K concluída", ativo: true, historico: false, missaoAtiva: email !== demo, coreAtivo: email !== demo, missaoValor: vendas.get(email), missaoAtualizadaEm: null })) });
function ficha(email, admin = false) {
  const c = contas.get(email), papel = admin ? "admin" : email === demo ? "tp" : "mentor", estado = sincronizarJornada(c.estado);
  estado.notas = estado.notas.filter(n => !n.privada || admin);
  const guioesAutorizados = papel !== "tp", acompanhamento = resumoAcompanhamento(estado, vendas.get(email)); if (!guioesAutorizados && estado.guioes15k) estado.guioes15k = partilhaGuioes(estado.guioes15k);
  return { guioesAutorizados, acompanhamento: guioesAutorizados ? acompanhamento : null, proximaReuniao: acompanhamento.proximaReuniao, conta: { email, nome: c.nome, dataRegisto: hoje }, papel, mentor: demo, hoje, estado, jornada: jornadaMissao(estado, vendas.get(email)), resumo: resumoIntegracao(estado, hoje), historicoAnterior: false, acessoOnboardingAnterior: false,
    orientacaoAutorizada: testarOrientacao, opcaoPlano: estado.orientacao?.escolha?.opcao ?? "vendas", proximasAcoes: proximasAcoesIntegracao(estado, papel), acoesIntervencao: acoesIntervencao(estado), entradaPlano: { motivacao: "Aprender", objetivo: "Ganhar autonomia", disponibilidade: 5, dificuldades: "Pesquisa", blocos: "Tarde", apoio: "Exercício" },
    legado: { feitos: [], feitosMentor: [], automaticos: [], atualizadoEm: null, progressoTP: { feitos: [], sessao1Concluida: false, sessao2Concluida: false, atualizadoEm: null } }, eventos: c.eventos.filter(e => (!e.privada || admin) && !["reuniao-ponto", "reuniao-campos"].includes(e.pedido.acao)), percursos: null };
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
    if (testarPublicado) {
      const corpo = JSON.parse(request.postData ?? "{}");
      if (caminho.startsWith("/api/") && (!['GET','HEAD','POST'].includes(request.method) || request.method==='POST' && ((corpo.acao && !['consultar','resumo','listar'].includes(corpo.acao)) || /\/(progresso|push|inscricoes)(\/|$)/.test(caminho)))) {
        throw Error('Tentativa de escrita bloqueada no ensaio publicado: '+caminho);
      }
      await cdp("Fetch.continueRequest", { requestId }); return;
    }
    if (!caminho.startsWith("/api/")) { await cdp("Fetch.continueRequest", { requestId }); return; }
    const corpo = JSON.parse(request.postData ?? "{}"), admin = caminho.startsWith("/api/admin/"); let dados = {}, status = 200;
    if (caminho === "/api/consultor/nova-area") dados = { nome: "Mentor de teste", jornada: null, linkGrupoWelcomeAboard: "", linkPartilha: null, upline: null, welcomeAboard: null, proximoWebinar: null, proximasFormacoes: [], primeirosPassos: { feitos: [], guardado: true }, avisos: [], erroAvisos: false, acessoBlackfriday: false };
    else if (caminho.endsWith("/acoes-obrigatorias")) dados = { pendentes: [] };
    else if (caminho.endsWith("/informacoes")) dados = { ativo: true, onboardingConcluido: testarVisibilidade, acessoCore: false, avisos: [], naoLidos: 0, pendentes: 0, fontesIndisponiveis: [] };
    else if (caminho.endsWith("/calendario")) dados = { mes: corpo.mes, acontecimentos: [], presenciais: [], proximos: [], forum: {} };
    else if (caminho.endsWith("/integracao")) {
      if (!corpo.tpEmail) dados = lista(admin);
      else {
        if (corpo.acao === "guardar" && falharProxima) { falharProxima = false; status = 503; dados = { erro: "Falha simulada." }; }
        else if (corpo.acao === "guardar") {
          try { aplicar(corpo.tpEmail, "", {}, admin ? "admin" : corpo.tpEmail === demo ? "tp" : "mentor", corpo.pedido); }
          catch (e) { status = e.status ?? 400; dados = { erro: e.message }; }
        }
        if (status === 200) dados = corpo.acao === "resumo" ? { jornada: jornadaMissao(contas.get(corpo.tpEmail).estado, vendas.get(corpo.tpEmail)), iniciado: true, alertas: false, resumo: resumoIntegracao(contas.get(corpo.tpEmail).estado, hoje), proximasAcoes: proximasAcoesIntegracao(contas.get(corpo.tpEmail).estado, "tp"), opcaoPlano: contas.get(corpo.tpEmail).estado.orientacao?.escolha?.opcao ?? "vendas", escolhaDefinida: true } : ficha(corpo.tpEmail, admin);
      }
    } else { status = 503; dados = { erro: "Fonte fora deste ensaio isolado." }; }
    await cdp("Fetch.fulfillRequest", { requestId, responseCode: status, responseHeaders: [{ name: "Content-Type", value: "application/json" }], body: Buffer.from(JSON.stringify(dados)).toString("base64") });
  } catch (e) { if (!/Invalid InterceptionId|WebSocket/.test(String(e))) erros.push(String(e)); try { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); } catch {} }
}
const repouso = () => esperar(() => avaliar("document.querySelector('[data-jornada-15k] > [role=status]').textContent!=='A guardar…'"), "Ficou a guardar.");
const situacoes = () => avaliar("[...document.querySelectorAll('[data-etapa-jornada]')].map(e=>e.dataset.situacao)");
async function captura(nome, tudo = false) { const c = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: tudo }); await writeFile(join(tmpdir(), nome), Buffer.from(c.data, "base64")); }
async function verificarPublicado() {
  await navegar("/consultor/nova-area?seccao=comeca-aqui");
  await esperar(() => avaliar("document.querySelectorAll('[data-etapa-jornada]').length===8"), "A versão publicada ainda não mostra as oito etapas.");
  assert(await avaliar("[...document.querySelectorAll('#menu-nova-area button')].some(b=>b.getAttribute('aria-current')==='page'&&b.textContent.includes('Onboarding'))"), 'A página publicada desviou do Onboarding.');
  assert(await avaliar("!document.querySelector('[data-ficha-integracao]')&&document.querySelectorAll('[data-etapa-jornada] details[open]').length<=1"));
  await captura("jornada-15k-publicada.png", true);
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert(await avaliar("document.documentElement.scrollWidth<=innerWidth+1"));
  const concluida = !(await situacoes()).includes("atual"); // Com a Missão concluída não há próximo passo.
  await navegar("/consultor/nova-area?seccao=inicio");
  await esperar(() => avaliar(`!!document.querySelector('[data-calendario-simplificado]')&&(${concluida}||!!document.querySelector('[data-proxima-acao=movel]'))`), "O próximo passo não aparece no Início.");
  assert.equal(await avaliar("document.querySelectorAll('[data-acessos-plano]').length"), 0);
  assert.deepEqual(erros, []);
  console.log('OK publicado: oito etapas da Missão 15K com dados reais autorizados, uma só aberta, próximo passo no Início e telemóvel sem corte. Apenas consultas; sem submissões, leituras marcadas ou envios.');
}
async function verificarVisibilidade() {
  const marcar = async id => { await avaliar(`document.querySelector('[data-tarefa-jornada="${id}"] [role=checkbox]').click()`); await esperar(() => !!contas.get(demo).estado.jornada?.[id], "Não guardou a tarefa: " + id); await esperar(() => avaliar("![...document.querySelectorAll('[data-jornada-15k] form fieldset')].some(f=>f.disabled)"), "Ficou a guardar."); };
  await navegar("/consultor/nova-area?seccao=inicio");
  await esperar(() => avaliar("document.querySelector('[data-proxima-acao=pc]')?.textContent.includes('Instalar a app')"), "O Início não mostra o próximo passo.");
  assert.equal(await avaliar("document.querySelectorAll('[data-acessos-plano]').length"), 0, "Os antigos atalhos saíram do Início");
  await avaliar("document.querySelector('[data-proxima-acao=pc] button').click()");
  await esperar(() => avaliar("document.querySelectorAll('[data-etapa-jornada]').length===8"), "Não abriram as oito etapas.");
  assert(await avaliar("[...document.querySelectorAll('#menu-nova-area button')].some(b=>b.getAttribute('aria-current')==='page'&&b.textContent.includes('Onboarding'))"), "A conclusão desviou a página para o Início.");
  assert.deepEqual(await situacoes(), ["atual", ...Array(7).fill("seguinte")]);
  assert.equal(await avaliar("document.querySelectorAll('[data-tarefa-jornada]').length"), 3, "Só aparecem as tarefas da etapa atual");
  assert(await avaliar("(() => {const t=document.querySelector('[data-jornada-15k]').textContent;return t.includes('0 €')&&t.includes('Objetivo: 15.000 €')&&t.includes('Começa aqui')&&!/Core Rank|liderança|duplica/i.test(t)})()"), "Topo da Missão ou conteúdos fora do percurso");
  assert(await avaliar("!document.querySelector('[data-ficha-integracao],[data-plano-orientado],#comeca-aqui')"), "A gestão do mentor não aparece ao novo TP");
  assert.equal(contas.get(demo).estado.inicio, null, "Consultar não inicia etapas"); assert.equal(contas.get(demo).estado.revisao, 0);
  await captura("jornada-15k-pc.png", true);
  assert.equal(await avaliar("document.querySelectorAll('[data-etapa-jornada] form').length"), 0, "Só a tarefa seguinte está aberta");
  await marcar("acessos");
  assert.equal(await avaliar("document.querySelector('[data-tarefa-jornada=compromisso] [name=objetivo]').value"), "Ganhar autonomia", "Reutiliza o questionário existente");
  await preencher('[data-tarefa-jornada=compromisso] [name=prazo]', "2027-02-20");
  await avaliar("document.querySelector('[data-tarefa-jornada=compromisso] form').requestSubmit()");
  await esperar(() => avaliar("document.querySelector('[data-tarefa-jornada=compromisso]').dataset.feita==='true'"), "O objetivo não ficou concluído.");
  await preencher('[data-tarefa-jornada=reuniao] [name=opcao1]', "2027-01-05T10:00"); await preencher('[data-tarefa-jornada=reuniao] [name=opcao2]', "2027-01-06T11:00");
  await avaliar("document.querySelector('[data-tarefa-jornada=reuniao] form').requestSubmit()");
  await esperar(() => contas.get(demo).estado.orientacao?.agenda["reuniao-1"]?.opcoes.length === 2, "Não enviou os horários.");
  await esperar(async () => (await situacoes())[1] === "atual", "O TP ficou parado à espera do mentor.");
  // O mentor escolhe na sua ficha; o TP confirma no topo da jornada.
  await navegar("/admin/acompanhamento"); await abrir(demo); await esperar(() => avaliar("document.querySelectorAll('[data-horarios=reuniao-1] button').length===2"), "O mentor não vê os horários do TP.");
  await avaliar("document.querySelector('[data-horarios=reuniao-1] button').click()"); await esperar(() => contas.get(demo).estado.orientacao.agenda["reuniao-1"].estado === "proposta", "Não propôs o horário.");
  aplicar(demo, "iniciar", { inicio: hoje });
  await navegar("/consultor/nova-area?seccao=comeca-aqui");
  await esperar(() => avaliar("!!document.querySelector('[data-proposta-reuniao=reuniao-1]')"), "O TP não recebeu a proposta."); await clicar("Confirmar horário");
  await esperar(async () => (await situacoes())[1] === "atual", "A segunda etapa não abriu.");
  assert.deepEqual((await situacoes()).slice(0, 3), ["concluida", "atual", "seguinte"]);
  assert.equal(await avaliar("document.querySelector('[data-etapa-jornada=primeiros-passos] details').open"), false, "A concluída recolhe");
  await avaliar("document.querySelector('[data-etapa-jornada=primeiros-passos] summary').click()");
  await esperar(() => avaliar("document.querySelector('[data-etapa-jornada=primeiros-passos] details').open"), "Não permite consultar a etapa concluída.");
  await avaliar("document.querySelector('[data-etapa-jornada=ferramentas] summary').click()");
  // Marcar no percurso chega ao mentor como reporte; a correção volta ao TP.
  await marcar("myoffice"); assert.equal(sincronizarJornada(contas.get(demo).estado).tarefas.find(t => t.id === "preparacao:myoffice").estado, "reportada");
  aplicar(demo, "tarefa", { id: "preparacao:myoffice", estado: "a-corrigir", motivo: "Mostra-me o teu site" });
  await avaliar("window.dispatchEvent(new Event('focus'))");
  await esperar(() => avaliar("document.querySelector('[data-tarefa-jornada=myoffice]').textContent.includes('Mostra-me o teu site')"), "A correção não chegou ao TP.");
  await avaliar("document.querySelector('[data-tarefa-jornada=myoffice] [role=checkbox]').click()");
  await esperar(() => contas.get(demo).estado.tarefas.find(t => t.id === "preparacao:myoffice").estado === "reportada", "Voltar a marcar não devolve a tarefa ao mentor.");
  await avaliar("document.querySelector('[data-pedir-ajuda]').open=true"); await esperar(() => avaliar("!document.querySelector('[data-pedir-ajuda] fieldset').disabled"), "A gravação anterior não terminou."); await preencher("[data-pedir-ajuda] textarea", "Não encontro o meu site");
  await avaliar("document.querySelector('[data-pedir-ajuda] form').requestSubmit()"); await esperar(() => contas.get(demo).estado.bloqueios.length === 1, "Não pediu ajuda.");
  // Só o MyOffice conclui os marcos; uma venda confirmada não prende o TP em etapas anteriores.
  vendas.set(demo, 5200); await repouso(); await avaliar("window.dispatchEvent(new Event('focus'))");
  await esperar(async () => (await situacoes())[6] === "atual", "Os 5.000 € não abriram a etapa seguinte.");
  assert(await avaliar("document.querySelector('[data-etapa-jornada=\"10k\"]').textContent.includes('Faltam 4.800 €')"));
  vendas.set(demo, 15000); await repouso(); await avaliar("window.dispatchEvent(new Event('focus'))");
  await esperar(() => avaliar("document.querySelector('[data-jornada-15k]').textContent.includes('Missão 15K concluída')"), "Não concluiu a Missão.");
  vendas.set(demo, 0);
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await navegar("/consultor/nova-area?seccao=comeca-aqui&painel=reunioes");
  await esperar(() => avaliar("!!document.querySelector('[data-jornada-15k] [data-agenda-bilateral]')"), "As ligações para reuniões deixaram de abrir.");
  assert(await avaliar("document.documentElement.scrollWidth<=innerWidth+1"), "A jornada não cabe no telemóvel.");
  await navegar("/consultor/nova-area?seccao=comeca-aqui"); await esperar(() => avaliar("document.querySelectorAll('[data-etapa-jornada]').length===8"), "Não reabriu."); await captura("jornada-15k-mobile.png", true);
  await navegar("/admin/acompanhamento"); await esperar(() => avaliar(`document.querySelector('button[aria-label="Abrir ficha de TP próprio"]')?.textContent.includes('Requer atenção')`), "O pedido de ajuda não chama a atenção do mentor.");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false }); await captura("mentor-lista.png", true);
  await abrir(demo); await esperar(() => avaliar("document.querySelector('[data-pedidos-tp]')?.textContent.includes('Não encontro o meu site')"), "O mentor não vê o bloqueio."); await captura("mentor-ficha.png", true);
  assert.deepEqual(erros, []);
  console.log("OK Chrome jornada: oito etapas, só a atual com tarefas, objetivo e reunião no próprio percurso, concluídas consultáveis, reporte/correção com o mentor, ajuda, marcos só pelas vendas, resumo do mentor e telemóvel. APIs simuladas; sem BD ou envios.");
}
try {
  for (const porta of (testarPublicado ? [portaChrome] : [portaApp, portaChrome])) await new Promise((resolve, reject) => { const s = createServer(); s.once("error", reject); s.listen(porta, "127.0.0.1", () => s.close(resolve)); });
  if (!testarPublicado) servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(portaApp)], { windowsHide: true, stdio: "ignore", env: { ...process.env, ADMIN_USER: "teste-isolado", ADMIN_PASSWORD: "teste-local-sem-acesso-real" } });
  await esperar(async () => { try { return (await fetch(base + "/consultor/nova-area")).ok; } catch { return false; } }, "O build não arrancou.");
  chrome = spawn(process.env.CHROME_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=" + portaChrome, `--user-data-dir=${perfil}`, "--no-first-run", "about:blank"], { windowsHide: true, stdio: "ignore" });
  let paginas; await esperar(async () => { try { paginas = await (await fetch(depuracao + "/json/list")).json(); return paginas.some(p => p.type === "page"); } catch { return false; } }, "Chrome não arrancou.");
  ws = new WebSocket(paginas.find(p => p.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
  ws.addEventListener("message", e => { const m = JSON.parse(e.data), pedido = pendentes.get(m.id); if (pedido) { clearTimeout(pedido.timer); pendentes.delete(m.id); m.error ? pedido.reject(Error(m.error.message)) : pedido.resolve(m.result); } else if (m.method === "Fetch.requestPaused") void responder(m.params); else if (m.method === "Runtime.exceptionThrown") erros.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
  await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Network.enable"); if (!testarPublicado) await cdp("Network.setExtraHTTPHeaders", { headers: { Authorization: "Basic " + Buffer.from("teste-isolado:teste-local-sem-acesso-real").toString("base64") } });
  await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `if(location.origin===${JSON.stringify(base)})localStorage.setItem('backoffice-consultor-email',${JSON.stringify(demo)});` });
  await navegar("/consultor/nova-area?seccao=mentor-checklist");
  if (testarPublicado) {
    await verificarPublicado();
  } else if (testarVisibilidade) {
    await verificarVisibilidade();
  } else if (testarOrientacao) {
    const propria = "/consultor/nova-area?seccao=mentor-checklist&tp=" + encodeURIComponent(demo);
    async function formulario(botao) { await esperar(() => avaliar(`[...document.querySelectorAll('[data-plano-orientado] form button')].some(b=>b.textContent.trim()===${JSON.stringify(botao)}&&!b.disabled)`), "O pedido anterior ainda nao terminou ou o formulario nao esta disponivel."); await avaliar(`(() => {const b=[...document.querySelectorAll('[data-plano-orientado] form button')].find(b=>b.textContent.trim()===${JSON.stringify(botao)});if(!b)throw Error('Formulário em falta: '+${JSON.stringify(botao)});window.formPlano=b.closest('form');let p=b.parentElement;while(p){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement;}window.formPlano.scrollIntoView({block:'center'});})()`); }
    async function campoPlano(nome, valor) { await avaliar(`window.formPlano.querySelector('[name="${nome}"]').setAttribute('data-campo-plano','ativo')`); await preencher('[data-campo-plano=ativo]', valor); await avaliar("document.querySelector('[data-campo-plano=ativo]').removeAttribute('data-campo-plano')"); }
    async function guardarPlano() { await avaliar("window.formPlano.requestSubmit()"); }
    const abrirEquipa = async () => { await navegar("/consultor/nova-area?seccao=core-rank"); await esperar(() => avaliar("!!document.querySelector('[data-equipa-core-rank]')"), "A construção de equipa não está no Core Rank."); await avaliar("document.querySelector('[data-equipa-core-rank]').open=true"); await esperar(() => avaliar("!!document.querySelector('[data-equipa-core-rank] [data-plano-orientado]')"), "Não abriu a construção de equipa."); };
    await abrirEquipa();
    await formulario("Confirmar o meu percurso"); await campoPlano("opcao", "ambos"); await campoPlano("motivo", "Escolhi vendas e liderança com o mentor"); await guardarPlano();
    await esperar(() => contas.get(demo).estado.orientacao?.escolha?.opcao === "ambos", "Não guardou a opção de liderança.");
    await navegar(propria + "&painel=reunioes"); await esperar(() => avaliar("!!document.querySelector('[data-jornada-15k] [data-agenda-bilateral]')"), "A ligação própria não abre o percurso do TP.");
    await formulario("Partilhar disponibilidades"); await campoPlano("opcao1", "2027-01-05T10:00"); await campoPlano("opcao2", "2027-01-06T11:00"); await guardarPlano();
    await esperar(() => contas.get(demo).estado.orientacao?.agenda["reuniao-1"]?.opcoes.length === 2, "Não partilhou duas disponibilidades.");
    const idReuniao = contas.get(demo).estado.orientacao.agenda["reuniao-1"].id;
    await navegar("/admin/acompanhamento"); await abrir(demo); await esperar(() => avaliar("document.querySelectorAll('[data-horarios=reuniao-1] button').length===2"), "O mentor não vê os horários do TP.");
    await avaliar("document.querySelector('[data-horarios=reuniao-1] button').click()");
    await esperar(() => contas.get(demo).estado.orientacao.agenda["reuniao-1"].estado === "proposta", "Não guardou a proposta do mentor.");
    await navegar(propria + "&painel=reunioes"); await esperar(() => avaliar("!![...document.querySelectorAll('button')].find(b=>b.textContent.includes('Concordo com este horário'))"), "O TP não recebeu a proposta.");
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
    console.log("OK Chrome orientação: escolha de equipa no Core Rank, disponibilidade e concordância bilateral, ID e início preservados, ações após calendário no telemóvel/junto à Jornada no PC, isolamento entre fichas. APIs fictícias, sem BD ou envios.");
  } else {
  await esperar(() => avaliar("document.querySelectorAll('button[aria-label^=\"Abrir ficha de\"]').length === 2"), "A lista do mentor não apareceu.");
  await preencher('input[placeholder="Nome ou email"]', "TP"); assert(await avaliar("document.querySelector('button[aria-label=\"Abrir ficha de TP A\"]').textContent.includes('2500 €') || document.querySelector('button[aria-label=\"Abrir ficha de TP A\"]').textContent.includes('2.500 €')")); assert(await avaliar("document.querySelector('button[aria-label=\"Abrir ficha de TP B\"]').textContent.includes('Por atualizar')"), "Sem dados não é zero"); await abrir("tp-a@example.test");
  const a = contas.get("tp-a@example.test"), R = n => `document.querySelector('[data-reuniao="${n}"]')`;
  const guardado = () => esperar(() => avaliar("document.querySelector('[data-gravacao]').textContent.includes('✓ Guardado')"), "Não confirmou a gravação.");
  const abrirReuniao = async n => { await avaliar(`${R(n)}.querySelector('summary').click()`); await esperar(() => avaliar(`${R(n)}.querySelector('details').open`), "Não abriu a reunião."); };
  await esperar(() => avaliar("document.querySelectorAll('[data-reuniao]').length===5"), "Faltam reuniões.");
  assert.equal(await avaliar("document.querySelectorAll('[data-reuniao] > details[open]').length"), 0, "A ficha abre recolhida");
  assert(await avaliar("(() => {const t=document.querySelector('[data-ficha-integracao]').textContent;return t.includes('2.500 € / 15.000 € · 16,7%')&&t.includes('Por agendar')&&!document.querySelector('[data-ficha-integracao] nav')})()"), "Topo da ficha");
  await captura("guioes-recolhida.png", true);
  assert.deepEqual(await avaliar("[...document.querySelectorAll('[data-reuniao]')].map(r=>r.querySelectorAll('[data-ponto]').length)"), [27, 17, 16, 15, 12]);
  await abrirReuniao(4); await abrirReuniao(1);
  // Marcações rápidas seguem todas, por ordem; uma falha não aparece como guardada.
  for (const id of ["sonho", "receios", "meta"]) await avaliar(`${R(1)}.querySelector('[data-ponto="${id}"]').click()`);
  await esperar(() => ["sonho", "receios", "meta"].every(id => a.estado.guioes15k?.["1"]?.itens[id]?.feito), "Perdeu marcações rápidas."); await guardado();
  await avaliar(`${R(1)}.querySelector('[data-ponto=receios]').click()`); await esperar(() => a.estado.guioes15k["1"].itens.receios.feito === false, "Não desmarcou."); await guardado();
  falharProxima = true; await avaliar(`${R(1)}.querySelector('[data-ponto=eventos]').click()`);
  await esperar(() => avaliar("document.querySelector('[data-gravacao] [role=alert]')?.textContent.includes('Repetir')"), "A falha não ficou visível."); assert.equal(await avaliar("document.querySelector('[data-gravacao]').textContent.includes('✓ Guardado')"), false);
  await clicar("Repetir"); await esperar(() => a.estado.guioes15k["1"].itens.eventos?.feito, "Repetir não guardou."); await guardado();
  // Outra pessoa altera a ficha: a marcação seguinte junta-se sem perder nenhuma.
  aplicar("tp-a@example.test", "reuniao-ponto", { reuniao: 2, ponto: "medos", feito: true }); await avaliar(`${R(1)}.querySelector('[data-ponto=basico]').click()`);
  await esperar(() => a.estado.guioes15k["1"].itens.basico?.feito, "Uma alteração simultânea bloqueou a gravação."); assert.equal(a.estado.guioes15k["2"].itens.medos.feito, true); await guardado();
  await avaliar(`[...${R(1)}.querySelectorAll('button')].find(b=>b.textContent==='Concluir reunião').click()`); await new Promise(r => setTimeout(r, 300)); assert.equal(a.estado.guioes15k["1"].concluidaEm, null, "Sem data e feedback não conclui");
  await preencher('[data-reuniao="1"] [data-campo=bem]', "Ouviu com atenção"); await esperar(() => a.estado.guioes15k["1"].bem === "Ouviu com atenção", "Não guardou automaticamente o texto."); await guardado();
  await preencher('[data-reuniao="1"] [data-campo=melhorar]', "Perguntar datas"); await preencher('[data-reuniao="1"] [data-campo=acao]', "Falar com três pessoas"); await preencher('[data-reuniao="1"] [data-campo=observacoes]', "Observação do mentor");
  await preencher('[data-reuniao="1"] [data-campo=realizada]', hoje); await preencher('[data-reuniao="1"] [data-campo=proxima]', "2099-01-18T21:00"); await captura("guioes-aberta.png", true);
  await avaliar(`[...${R(1)}.querySelectorAll('button')].find(b=>b.textContent==='Concluir reunião').click()`);
  await esperar(() => avaliar(`${R(1)}.dataset.estado==='concluida'&&!${R(1)}.querySelector('details').open`), "Não concluiu e recolheu.");
  assert.equal(a.estado.guioes15k["1"].itens["ler-basico"], undefined, "As tarefas pendentes não ficam feitas"); assert(await avaliar(`${R(1)}.textContent.includes('6 tarefas por confirmar')`));
  assert(await avaliar("document.querySelector('[data-proxima-reuniao]').textContent.includes('18/01/2099 · 21h00')"));
  await navegar("/consultor/nova-area?seccao=mentor-checklist&tp=tp-a%40example.test&reuniao=reuniao-1"); await esperar(() => avaliar(`${R(1)}?.querySelector('details').open`), "A ligação não abre a reunião.");
  assert.equal(await avaliar(`${R(1)}.querySelector('[data-campo=bem]').value`), "Ouviu com atenção"); assert(await avaliar(`${R(1)}.querySelector('[data-ponto=sonho]').checked&&!${R(1)}.querySelector('[data-ponto=receios]').checked`), "Persistência");
  await avaliar(`[...${R(1)}.querySelectorAll('button')].find(b=>b.textContent==='Reabrir reunião').click()`); await esperar(() => avaliar(`${R(1)}.dataset.estado==='em-curso'&&${R(1)}.querySelector('details').open`), "Não reabriu.");
  assert.equal(a.estado.guioes15k["1"].anteriores.length, 1); await avaliar("document.querySelector('[data-historico]').open=true"); await esperar(() => avaliar("(() => {const t=document.querySelector('[data-historico]').textContent;return t.includes('Reunião concluída · Reunião 1')&&t.includes('Reunião reaberta')})()"), "Histórico incompleto.");
  await clicar("← Voltar aos meus TPs"); await abrir("tp-b@example.test"); assert.equal(await avaliar("document.querySelectorAll('[data-ponto]:checked').length"), 0, "Fichas independentes");
  assert(await avaliar("document.querySelector('[data-ficha-integracao]').textContent.includes('Por atualizar')"));
  vendas.set("tp-a@example.test", 18000); await clicar("← Voltar aos meus TPs"); await abrir("tp-a@example.test");
  assert(await avaliar("(() => {const p=document.querySelector('[data-ficha-integracao] header progress');return p.value===15000&&document.querySelector('[data-ficha-integracao] header').textContent.includes('18.000 € / 15.000 € · 120%')})()"), "Acima da meta");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await abrirReuniao(5);
  assert(await avaliar("document.documentElement.scrollWidth <= innerWidth + 1"), "A ficha não cabe no telemóvel"); await captura("guioes-mobile.png", true);
  aplicar(demo, "reuniao-concluir", { reuniao: 1, campos: { realizada: hoje, bem: "Boa escuta", melhorar: "Datas", acao: "Preparar proposta", observacoes: "Só do mentor" } }, "admin");
  await navegar("/consultor/nova-area?seccao=mentor-checklist&painel=reunioes&tp=" + encodeURIComponent(demo));
  await esperar(() => avaliar("document.querySelector('[data-jornada-15k]')?.textContent.includes('Próxima ação: Preparar proposta')"), "O TP não recebeu o feedback da reunião.");
  assert.equal(await avaliar("!!document.querySelector('[data-ficha-integracao],[data-ponto]')||/Só do mentor|Nota reservada/.test(document.body.textContent)"), false, "O TP não vê a ficha de mentoria");
  await navegar("/admin/acompanhamento"); await abrir(demo); await avaliar("document.querySelector('[data-historico]').open=true");
  await esperar(() => avaliar("document.body.textContent.includes('Nota reservada da administração')"), "O admin não consultou a nota restrita.");
  assert.deepEqual(erros, []);
  console.log("OK Chrome: cinco reuniões em sequência livre, 87 pontos, gravação automática, falha e repetição, alteração simultânea, conclusão/reabertura, persistência, fichas independentes, Missão acima da meta, telemóvel e reserva perante o TP. APIs simuladas; sem BD ou envios.");
  }
} finally {
  if (ws?.readyState === WebSocket.OPEN) { try { await cdp("Browser.close"); } catch {} ws.close(); }
  for (const p of pendentes.values()) { clearTimeout(p.timer); p.resolve({}); } pendentes.clear(); servidor?.kill(); chrome?.kill();
  const alvo = resolve(perfil); if (dirname(alvo) === resolve(tmpdir()) && basename(alvo).startsWith("codex-integracao-")) await rm(alvo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
