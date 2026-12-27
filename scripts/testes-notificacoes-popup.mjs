// Requer npm run build e Chrome. Dados e APIs simulados; sem BD ou envios.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import { basename, dirname, join, resolve } from "node:path";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo.ts";
const email = process.argv.includes("--equipa") ? "tp-popup@example.test" : demo;

const base = "http://127.0.0.1:3048", depuracao = "http://127.0.0.1:9438";
const perfil = await mkdtemp(join(tmpdir(), "codex-notificacoes-"));
const comunicados = [801, 802].map(id => ({ id, titulo: `Comunicado ${id}`, texto: `Conteúdo exclusivo do comunicado ${id}.`, criadoEm: "2026-12-27T12:00:00Z", link: "", temImagem: false }));
const avisos = [...comunicados].reverse().map(c => ({ id: String(c.id).padStart(64, "0"), fonte: "comunicados", itemId: String(c.id), titulo: c.titulo,
  descricao: c.texto, destino: { tipo: "seccao", seccao: "comunicados", comunicadoId: c.id }, em: c.criadoEm, lidoEm: null }));
const leituras = [], pedidos = new Map();
let ws, servidor, chrome, numero = 0;
function cdp(method, params = {}) {
  const id = ++numero;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pedidos.delete(id); reject(Error(`Demora em ${method}`)); }, 15000);
    pedidos.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function avaliar(expression) {
  const r = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function esperar(consulta, mensagem) {
  const ate = Date.now() + 20000;
  while (Date.now() < ate) { if (await consulta()) return; await new Promise(r => setTimeout(r, 100)); }
  throw Error(mensagem);
}
async function responder({ requestId, request }) {
  try {
    if (!request.url.startsWith(base + "/")) { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); return; }
    const caminho = new URL(request.url).pathname;
    if (!caminho.startsWith("/api/")) { await cdp("Fetch.continueRequest", { requestId }); return; }
    const corpo = JSON.parse(request.postData ?? "{}"), resposta = { status: 200, dados: {} };
    if (caminho === "/api/consultor/nova-area") resposta.dados = { nome: "Conta de teste", jornada: null, linkGrupoWelcomeAboard: "", linkPartilha: null, upline: null,
      welcomeAboard: null, proximoWebinar: null, proximasFormacoes: [], primeirosPassos: { feitos: [], guardado: true }, avisos: [], erroAvisos: false, acessoBlackfriday: false };
    else if (caminho.endsWith("/acoes-obrigatorias")) resposta.dados = { pendentes: [] };
    else if (caminho.endsWith("/informacoes")) {
      if (corpo.acao === "ler") { const aviso = avisos.find(a => a.id === corpo.id); assert(aviso); aviso.lidoEm = new Date().toISOString(); leituras.push(corpo.id); }
      resposta.dados = { ativo: true, onboardingConcluido: false, acessoCore: false, avisos, naoLidos: avisos.filter(a => !a.lidoEm).length, pendentes: 0, fontesIndisponiveis: [] };
    } else if (caminho.endsWith("/comunicados")) resposta.dados = { comunicados };
    else { resposta.status = 503; resposta.dados = { erro: "Fonte fora deste ensaio isolado." }; }
    await cdp("Fetch.fulfillRequest", { requestId, responseCode: resposta.status, responseHeaders: [{ name: "Content-Type", value: "application/json" }], body: Buffer.from(JSON.stringify(resposta.dados)).toString("base64") });
  } catch (e) {
    if (!/Invalid InterceptionId|WebSocket/.test(String(e))) console.error(e);
    try { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); } catch { /* Navegação cancelada. */ }
  }
}
try {
  for (const porta of [3048, 9438]) await new Promise((resolve, reject) => {
    const teste = createServer();
    teste.once("error", () => reject(Error(`A porta ${porta} já está ocupada; não foi usado nenhum processo existente.`)));
    teste.listen(porta, "127.0.0.1", () => teste.close(resolve));
  });
  servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", "3048"], { windowsHide: true, stdio: "ignore" });
  await esperar(async () => { try { return (await fetch(base + "/consultor/nova-area")).ok; } catch { return false; } }, "O build local não arrancou.");
  chrome = spawn(process.env.CHROME_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=9438", `--user-data-dir=${perfil}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { windowsHide: true, stdio: "ignore" });
  let paginas;
  await esperar(async () => { try { paginas = await (await fetch(depuracao + "/json/list")).json(); return paginas.some(p => p.type === "page"); } catch { return false; } }, "O Chrome não arrancou.");
  ws = new WebSocket(paginas.find(p => p.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
  ws.addEventListener("message", e => {
    const m = JSON.parse(e.data), pedido = pedidos.get(m.id);
    if (pedido) { clearTimeout(pedido.timer); pedidos.delete(m.id); if (m.error) pedido.reject(Error(m.error.message)); else pedido.resolve(m.result); }
    else if (m.method === "Fetch.requestPaused") void responder(m.params);
  });
  await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `if(location.origin===${JSON.stringify(base)})localStorage.setItem("backoffice-consultor-email",${JSON.stringify(email)});` });
  await cdp("Page.navigate", { url: base + "/consultor/nova-area" });
  const seletor = 'dialog[aria-labelledby="titulo-notificacao"]';
  async function verificarIndividual(id) {
    await esperar(() => avaliar(`!!document.querySelector(${JSON.stringify(seletor + " #comunicado-" + id)})`), `Não apareceu o comunicado ${id}.`);
    const estado = await avaliar(`(() => {const d=document.querySelector(${JSON.stringify(seletor)});return {modal:d.matches(":modal"),cartoes:d.querySelectorAll('article[id^="comunicado-"]').length,checks:d.querySelectorAll('input[type="checkbox"]').length,assinalado:d.querySelector('input[type="checkbox"]').checked,desativado:[...d.querySelectorAll("button")].find(b=>b.textContent.includes("Confirmar leitura")).disabled};})()`);
    assert.deepEqual(estado, { modal: true, cartoes: 1, checks: 1, assinalado: false, desativado: true });
    await avaliar(`document.querySelector(${JSON.stringify(seletor + ' input[type="checkbox"]')}).click()`);
    await avaliar(`[...document.querySelector(${JSON.stringify(seletor)}).querySelectorAll("button")].find(b=>b.textContent.includes("Confirmar leitura")).click()`);
  }
  await verificarIndividual(802);
  await esperar(() => avaliar(`!!document.querySelector(${JSON.stringify(seletor + " #comunicado-801")})`), "Não passou para o segundo comunicado.");
  assert.deepEqual(leituras, [avisos[0].id]); assert.equal(avisos[1].lidoEm, null);
  await verificarIndividual(801);
  await esperar(() => avaliar(`!document.querySelector(${JSON.stringify(seletor)})?.matches(":modal")`), "O dashboard não foi libertado após as duas leituras.");
  assert.deepEqual(leituras, avisos.map(a => a.id));
  await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=comunicados" });
  await esperar(() => avaliar('document.querySelectorAll("#comunicados article").length === 2'), "A secção completa perdeu comunicados.");
  if (email !== demo) assert.equal(await avaliar('document.querySelector("[data-dashboard-2027]")?.getAttribute("data-dashboard-2027")'), "false", "O pop-up não publica o dashboard da Sara");
  console.log(`OK Chrome (${email === demo ? "piloto" : "TP da equipa"}): um comunicado por pop-up, check independente e desmarcado no seguinte, leitura só do ID certo, bloqueio até concluir ambos e lista completa preservada. APIs simuladas, sem BD ou envios.`);
} finally {
  if (ws?.readyState === WebSocket.OPEN) { try { await cdp("Browser.close"); } catch {} ws.close(); }
  for (const pedido of pedidos.values()) { clearTimeout(pedido.timer); pedido.resolve({}); } pedidos.clear();
  servidor?.kill(); chrome?.kill();
  const alvo = resolve(perfil);
  if (dirname(alvo) === resolve(tmpdir()) && basename(alvo).startsWith("codex-notificacoes-")) await rm(alvo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
