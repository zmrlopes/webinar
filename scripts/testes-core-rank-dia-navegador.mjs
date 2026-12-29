// Build local, Chrome e APIs simuladas: nunca acede à BD, ao MyOffice ou a serviços externos.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo.ts";
import { atividadeVaziaCore } from "../src/lib/core-rank-acompanhamento.ts";
import { configuracaoInicialPercursos, diaAtividadeVazio, totaisDeclarados, validarPedidoIndividual } from "../src/lib/percursos-individuais.ts";

const base = "http://127.0.0.1:3061", depuracao = "http://127.0.0.1:9452", perfil = await mkdtemp(join(tmpdir(), "codex-core-dia-"));
const hoje = "2026-12-29", em = hoje + "T12:00:00Z", atualId = crypto.randomUUID(), anteriorId = crypto.randomUUID();
let inicio = hoje, ativo = true, semResultados = false, falharEnvio = false, recusar = false, indisponivel = false;
let numero = 0, ws, chrome, servidor; const pendentes = new Map(), erros = [], pedidos = [], guardados = new Map();
const dia = diaAtividadeVazio(hoje), dias = [dia], eventos = [];
Object.assign(dia, { revisao: 4, stories: true, resultadosInformados: true, proximoPasso: "Continuar os contactos combinados", referencias: [{ tipo: "reserva", referencia: "REF-ORIGINAL", valor: 300, cancelada: false }], formacoes: [{ id: "aula:teste", estado: "participacao" }] });
Object.assign(dia.numeros, { convites: 6, contactos: 9, followups: 2, propostas: 0, sessoes: 2 });
function fichaCore(id) {
  const historico = id === anteriorId, de = historico ? "2026-09-01" : ativo ? inicio : null, fim = de ? new Date(Date.parse(de) + 59 * 86400000).toISOString().slice(0, 10) : null;
  return { conta: { email: demo, nome: "TP de teste" }, papel: "tp", atorEmail: demo, hoje, inicio: de, iniciadoEm: de ? de + "T12:00:00Z" : null, fim,
    resultados: de && !semResultados ? { inicio: de, fim: hoje < fim ? hoje : fim, vendas: historico ? 800 : 1600, novosTPs: 1, atualizadoEm: em } : null,
    ultimoCheckin: null, atividade: atividadeVaziaCore(), eventos: [], proximoCursor: null, tarefasFeitas: 0, tarefasAvaliadas: 0, percursoId: de ? historico ? anteriorId : atualId : null, atualId: ativo ? atualId : null,
    podeIniciar: !ativo || fim < hoje, percursos: ativo ? [{ id: atualId, inicio, fim: new Date(Date.parse(inicio) + 59 * 86400000).toISOString().slice(0, 10), estado: "Em curso" }, { id: anteriorId, inicio: "2026-09-01", fim: "2026-10-30", estado: "Prazo terminado" }] : [] };
}
function fichaIndividual() {
  const c = fichaCore(), reportado = totaisDeclarados(dias);
  return { conta: c.conta, atorEmail: demo, papel: "tp", permissoes: { onboarding: true, gerir: false, admin: false }, hoje,
    configuracao: configuracaoInicialPercursos(), revisaoConfig: 0, pushConfigurado: null, entrada: null, revisaoEntrada: 0, sugestao: null, mentor: "mentor@example.test", missao: null,
    core: { inicio: c.inicio, fim: c.fim, vendas: c.resultados?.vendas ?? null, tps: c.resultados?.novosTPs ?? null, atualizadoEm: em, concluido: false, foraPrazo: false, resultadosTardios: null, reportado, acompanhamento: { cor: "verde", estado: "Em dia", motivo: "Check-ins livres", prioridade: 3, falhas: 0, avisarMentor: false, execucao: null } },
    tarefas: [], ultimaAtualizacao: eventos[0]?.em ?? em, dias, notas: [], eventos, legadoCore: { atividade: atividadeVaziaCore(), ultimo: null },
    resumoSemanal: { inicio: "2026-12-28", fim: hoje, diasAtualizados: dias.length, ...reportado, bloqueios: dias.filter(d => d.bloqueio).length },
    formacoes: [{ id: "aula:teste", titulo: "Formação de teste", url: null, dia: null, origem: "gravacao", inscricaoConfirmada: false }], fontesIndisponiveis: [] };
}
function cdp(method, params = {}) {
  const id = ++numero; return new Promise((resolve, reject) => { const timer = setTimeout(() => { pendentes.delete(id); reject(Error(`Demora em ${method}`)); }, 15000); pendentes.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params })); });
}
async function avaliar(expression) { const r = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; }
async function esperar(consulta, mensagem) { const fim = Date.now() + 20000; while (Date.now() < fim) { if (await consulta()) return; await new Promise(r => setTimeout(r, 100)); } throw Error(mensagem); }
async function clicar(texto, raiz = "document.querySelector('[data-core-rank-dia]')") { await avaliar(`(() => {const b=[...${raiz}.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(texto)});if(!b||b.disabled)throw Error('Botão indisponível: '+${JSON.stringify(texto)});b.click();})()`); }
async function preencher(seletor, valor) { await avaliar(`(() => {const e=document.querySelector(${JSON.stringify(seletor)});if(!e)throw Error('Campo em falta');Object.getOwnPropertyDescriptor(e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(valor)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`); }
const contador = id => `[data-indicador-core="${id}"] button[aria-label^="Aumentar"]`;
async function carregar() { await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=core-rank" }); await esperar(() => avaliar("!!document.querySelector('[data-core-rank-dia]')"), "O visual diário não abriu."); }
async function guardarDialogo() { await avaliar("document.querySelector('dialog[open] form').requestSubmit()"); await esperar(() => avaliar("!document.querySelector('dialog[open]')"), "O formulário não confirmou a gravação."); }
async function responder({ requestId, request }) {
  try {
    if (!request.url.startsWith(base + "/")) { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); return; }
    const caminho = new URL(request.url).pathname;
    if (!caminho.startsWith("/api/")) { await cdp("Fetch.continueRequest", { requestId }); return; }
    const corpo = JSON.parse(request.postData ?? "{}"); let dados = {}, status = 200;
    if (caminho === "/api/consultor/nova-area") dados = { nome: "TP de teste", jornada: null, linkGrupoWelcomeAboard: "", linkPartilha: null, upline: null, welcomeAboard: null, proximoWebinar: null, proximasFormacoes: [], primeirosPassos: { feitos: [], guardado: true }, avisos: [], erroAvisos: false, acessoBlackfriday: false };
    else if (caminho.endsWith("/acoes-obrigatorias")) dados = { pendentes: [] };
    else if (caminho.endsWith("/informacoes")) dados = { ativo: true, onboardingConcluido: false, acessoCore: false, avisos: [], naoLidos: 0, pendentes: 0, fontesIndisponiveis: [] };
    else if (caminho.endsWith("/core-rank-acompanhamento")) {
      if (corpo.acao === "iniciar") { pedidos.push(corpo); assert(!ativo); ativo = true; inicio = hoje; }
      dados = fichaCore(corpo.percursoId);
    } else if (caminho.endsWith("/acompanhamento")) {
      if (recusar || indisponivel) { status = recusar ? 403 : 503; dados = { erro: recusar ? "Acesso retirado neste ensaio" : "Fonte temporariamente indisponível" }; }
      else {
        if (corpo.acao === "atividade") {
          pedidos.push(structuredClone(corpo)); const p = validarPedidoIndividual(corpo, hoje), anterior = guardados.get(p.idPedido);
          if (anterior) assert.deepEqual(p, anterior, "Um pedido repetido conserva o conteúdo e a referência");
          else { for (const d of p.dias) { const i = dias.findIndex(x => x.dia === d.dia); assert.equal(d.revisao, i < 0 ? 0 : dias[i].revisao); const novo = { ...d, revisao: d.revisao + 1 }; if (i < 0) dias.push(novo); else dias[i] = novo; } guardados.set(p.idPedido, p); eventos.unshift({ id: p.idPedido, ordem: eventos.length + 1, em, autor: { email: demo, nome: "TP de teste", papel: "tp" }, pedido: p }); }
          if (falharEnvio) { falharEnvio = false; status = 503; dados = { erro: "Resposta perdida neste ensaio. Repete o mesmo pedido." }; }
        }
        if (status === 200) dados = fichaIndividual();
      }
    } else { status = 503; dados = { erro: "Fonte fora deste ensaio isolado" }; }
    await cdp("Fetch.fulfillRequest", { requestId, responseCode: status, responseHeaders: [{ name: "Content-Type", value: "application/json" }], body: Buffer.from(JSON.stringify(dados)).toString("base64") });
  } catch (e) { if (!/Invalid InterceptionId|WebSocket/.test(String(e))) erros.push(String(e)); try { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); } catch {} }
}
try {
  for (const porta of [3061, 9452]) await new Promise((resolve, reject) => { const s = createServer(); s.once("error", reject); s.listen(porta, "127.0.0.1", () => s.close(resolve)); });
  servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", "3061"], { windowsHide: true, stdio: "ignore", env: { ...process.env, ADMIN_USER: "teste-isolado", ADMIN_PASSWORD: "teste-local-sem-acesso-real" } });
  await esperar(async () => { try { return (await fetch(base + "/consultor/nova-area")).ok; } catch { return false; } }, "O build não arrancou.");
  chrome = spawn(process.env.CHROME_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=9452", `--user-data-dir=${perfil}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { windowsHide: true, stdio: "ignore" });
  let paginas; await esperar(async () => { try { paginas = await (await fetch(depuracao + "/json/list")).json(); return paginas.some(p => p.type === "page"); } catch { return false; } }, "Chrome não arrancou.");
  ws = new WebSocket(paginas.find(p => p.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
  ws.addEventListener("message", e => { const m = JSON.parse(e.data), pedido = pendentes.get(m.id); if (pedido) { clearTimeout(pedido.timer); pendentes.delete(m.id); m.error ? pedido.reject(Error(m.error.message)) : pedido.resolve(m.result); } else if (m.method === "Fetch.requestPaused") void responder(m.params); else if (m.method === "Runtime.exceptionThrown") erros.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
  await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Network.enable");
  await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `if(location.origin===${JSON.stringify(base)})localStorage.setItem('backoffice-consultor-email',${JSON.stringify(demo)});` });
  await carregar(); assert.equal(pedidos.length, 0, "Abrir não inicia percursos nem grava atividade");
  assert.equal(await avaliar("document.querySelectorAll('[data-indicador-core]').length"), 6);
  assert.equal(await avaliar("document.querySelector('[data-valor-core=qualificados]').textContent"), "—");
  assert.equal(await avaliar("document.querySelector('[data-valor-core=propostas]').textContent"), "0");
  assert.equal(await avaliar("[...document.querySelectorAll('[data-core-rank-dia] details')].filter(e=>e.open).length"), 0);
  assert.equal(await avaliar("document.querySelector('progress[aria-label=\"Vendas próprias confirmadas\"]').value"), 1600);
  assert.equal(await avaliar("document.querySelector('[data-indicador-core=stories]').dataset.feita"), "true");
  const original = structuredClone(dias[0]);
  await avaliar(`document.querySelector(${JSON.stringify(contador("contactos"))}).click()`);
  await esperar(() => avaliar("document.querySelector('[data-valor-core=contactos]').textContent==='10'"), "O contador não guardou na atividade partilhada.");
  assert.deepEqual(dias[0], { ...original, revisao: 5, numeros: { ...original.numeros, contactos: 10 } });
  falharEnvio = true;
  await avaliar(`document.querySelector(${JSON.stringify(contador("followups"))}).click()`);
  await esperar(() => avaliar("document.querySelector('[role=alert]')?.textContent.includes('Resposta perdida')"), "O erro não foi apresentado.");
  assert.equal(await avaliar("document.querySelector('[data-valor-core=followups]').textContent"), "2");
  await avaliar(`document.querySelector(${JSON.stringify(contador("followups"))}).click()`);
  await esperar(() => avaliar("document.querySelector('[data-valor-core=followups]').textContent==='3'"), "A repetição não confirmou o mesmo pedido.");
  assert.equal(pedidos.at(-1).idPedido, pedidos.at(-2).idPedido); assert.equal(dias[0].revisao, 6);
  await clicar("Nova reserva"); await esperar(() => avaliar("!!document.querySelector('dialog[open]')"), "O resultado não abriu o formulário.");
  assert.equal(await avaliar("document.querySelectorAll('dialog[open] form').length"), 1);
  assert.equal(await avaliar("document.querySelectorAll('dialog [data-referencia-atividade]').length"), 2);
  assert.equal(await avaliar("document.activeElement.matches('[data-referencia-atividade]')"), true);
  await preencher('dialog [data-referencia-atividade]:not([value="REF-ORIGINAL"])', "REF-NOVA");
  await guardarDialogo(); assert.equal(dias[0].referencias.length, 2); assert.equal(dias[0].referencias.at(-1).referencia, "REF-NOVA");
  assert.equal(await avaliar("document.querySelector('progress[aria-label=\"Vendas próprias confirmadas\"]').value"), 1600, "Declarar não altera as vendas confirmadas");
  await clicar("Novo TP"); await esperar(() => avaliar("document.querySelectorAll('dialog [data-referencia-atividade]').length===3"), "O formulário de TP não preservou as referências.");
  await preencher('dialog [data-referencia-atividade][value=""]', "TP-NOVO"); await guardarDialogo();
  assert.equal(dias[0].referencias.at(-1).tipo, "adesao"); assert.equal(dias[0].referencias.at(-1).valor, null);
  await clicar("Preciso de ajuda"); await esperar(() => avaliar("!!document.querySelector('dialog [data-problema-atividade]')"), "O pedido de apoio não abriu.");
  assert(await avaliar("document.activeElement.matches('[data-problema-atividade]')"));
  await preencher("dialog [data-problema-atividade]", "Preciso de esclarecer a proposta");
  await avaliar("(() => {const e=[...document.querySelectorAll('dialog label')].find(e=>e.textContent.startsWith('Apoio necessário')).querySelector('textarea');e.dataset.apoioCoreTeste='';})()");
  await preencher("dialog [data-apoio-core-teste]", "Rever as condições com o mentor"); await guardarDialogo();
  assert.equal(dias[0].bloqueio, true); assert.equal(dias[0].problema, "Preciso de esclarecer a proposta");
  assert(await avaliar("document.querySelector('[data-core-pedido-apoio]')?.textContent.includes('esclarecer')"));
  assert.deepEqual(dias[0].formacoes, original.formacoes); assert.equal(dias[0].numeros.sessoes, 2);
  await avaliar("document.querySelector('[data-core-rank-dia]').scrollIntoView()");
  const desktop = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "core-rank-dia-desktop.png"), Buffer.from(desktop.data, "base64"));
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert(await avaliar("document.documentElement.scrollWidth<=innerWidth+1"), "O visual não cabe no telemóvel");
  await clicar("Nova reserva"); await esperar(() => avaliar("!!document.querySelector('dialog[open]')"), "Não abriu no telemóvel.");
  assert(await avaliar("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1"), "O formulário excede a largura do telemóvel");
  await clicar("Fechar", "document.querySelector('dialog[open]')");
  await avaliar("document.querySelector('[data-core-rank-dia]').scrollIntoView()");
  const mobile = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "core-rank-dia-mobile.png"), Buffer.from(mobile.data, "base64"));
  indisponivel = true; await avaliar("window.dispatchEvent(new Event('focus'))");
  await esperar(() => avaliar("document.querySelector('[role=alert]')?.textContent.includes('temporariamente')"), "A falha de consulta não apareceu.");
  assert.equal(await avaliar("document.querySelector('[data-valor-core=contactos]').textContent"), "10", "Falhas preservam os últimos dados");
  indisponivel = false; await clicar("Atualizar dados"); await esperar(() => avaliar("!document.querySelector('[data-core-rank-dia] [role=alert]')"), "Não recuperou a consulta.");
  await avaliar("document.querySelector('[data-core-rank-dia] details > summary').click()");
  await esperar(() => avaliar("!![...document.querySelectorAll('summary')].find(e=>e.textContent==='Percursos, resultados e arquivo Core Rank')"), "O histórico não apareceu.");
  await avaliar("[...document.querySelectorAll('summary')].find(e=>e.textContent==='Percursos, resultados e arquivo Core Rank').click()");
  await avaliar(`(() => {const e=[...document.querySelectorAll('[data-core-rank-dia] select')].find(e=>[...e.options].some(o=>o.value===${JSON.stringify(anteriorId)}));e.value=${JSON.stringify(anteriorId)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await esperar(() => avaliar("document.querySelector('[data-core-rank-dia]')?.textContent.includes('percurso anterior')"), "Não consultou o percurso histórico.");
  assert(await avaliar("[...document.querySelectorAll('[data-indicador-core] button[aria-label^=Aumentar]')].every(b=>b.disabled)"));
  assert(await avaliar("[...document.querySelectorAll('[data-core-rank-dia] button')].find(b=>b.textContent==='Nova reserva').disabled"));
  ativo = false; semResultados = true; await carregar(); const antes = pedidos.length;
  assert(await avaliar("document.querySelector('[data-core-rank-dia]').textContent.includes('Por atualizar')"));
  assert(await avaliar("[...document.querySelectorAll('[data-indicador-core] button[aria-label^=Aumentar]')].every(b=>b.disabled)"));
  assert.equal(pedidos.length, antes); await clicar("Iniciar Core Rank");
  await esperar(() => avaliar("!!document.querySelector('[data-indicador-core=contactos] button[aria-label^=Aumentar]:not(:disabled)')"), "O início explícito não ativou o plano.");
  assert.equal(pedidos.at(-1).acao, "iniciar"); assert.equal(pedidos.at(-1).anteriorId, null);
  inicio = "2026-10-01"; await carregar();
  assert(await avaliar("[...document.querySelectorAll('[data-indicador-core] button[aria-label^=Aumentar]')].every(b=>b.disabled)"));
  assert(await avaliar("![...document.querySelectorAll('[data-core-rank-dia] button')].find(b=>b.textContent==='Corrigir ou completar atividade').disabled"), "Após o prazo continua possível corrigir o registo partilhado");
  recusar = true; await avaliar("window.dispatchEvent(new Event('focus'))");
  await esperar(() => avaliar("!document.querySelector('[data-core-rank-dia]') && document.body.textContent.includes('Acesso retirado')"), "A recusa não retirou os dados privados.");
  assert.deepEqual(erros, []);
  console.log("OK Chrome: referência visual em PC/telemóvel, seis contadores, nulos/zero, registo partilhado, resposta perdida idempotente, reservas/TPs/apoio no formulário existente, metas MyOffice preservadas, histórico, início só explícito, prazo e recusa de acesso. APIs simuladas, sem BD ou envios.");
} catch (e) {
  console.error({ erros, pedidos: pedidos.length, detalhe: ws?.readyState === WebSocket.OPEN ? await avaliar("document.querySelector('[data-core-rank-dia]')?.innerText ?? document.body.innerText").catch(() => "") : "" });
  throw e;
} finally {
  if (ws?.readyState === WebSocket.OPEN) { try { await cdp("Browser.close"); } catch {} ws.close(); }
  for (const p of pendentes.values()) { clearTimeout(p.timer); p.resolve({}); } pendentes.clear(); servidor?.kill(); chrome?.kill();
  const alvo = resolve(perfil); if (dirname(alvo) === resolve(tmpdir()) && basename(alvo).startsWith("codex-core-dia-")) await rm(alvo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
