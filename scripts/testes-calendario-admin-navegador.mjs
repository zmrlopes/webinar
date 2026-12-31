// Requer npm run build. Chrome e API simulada com o modelo real; sem BD, envios ou navegação externa.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { atividadesCalendarioSara2027 } from "../src/lib/calendario-sara-2027.ts";
import { atividadesDaSerie, atividadesParaAdmin, validarPedidoDetalhesCalendario } from "../src/lib/calendario-detalhes.ts";
const base = "http://127.0.0.1:3091", depuracao = "http://127.0.0.1:9491", perfil = await mkdtemp(join(tmpdir(), "codex-calendario-admin-"));
const zoom = { id: "sessao-z1", webinarId: "z1", titulo: "SALA DE DÚVIDAS C/ SARA", categoria: "formacao", comecaEm: "2027-02-10T19:00:00Z", terminaEm: null, diaInteiro: false, local: "Online", url: null, zoomProprio: true, temAcessoZoom: true };
const fontes = [...atividadesCalendarioSara2027().filter(a => !a.diaFim), zoom], ajustes = new Map(), pedidos = [];
let falhar = false, ws, chrome, servidor, numero = 0; const pendentes = new Map(), erros = [];
const lista = () => atividadesParaAdmin(fontes, [], [...ajustes.values()]);
function responderApi(c) {
  pedidos.push(c); if (falhar && c.acao !== "consultar") { falhar = false; return [503, { erro: "Falha simulada." }]; }
  let alteradas = [];
  const mudar = (a, extra) => { const d = ajustes.get(a.referencia); ajustes.set(a.referencia, { descricao: "", responsavel: "", local: "", formato: "", ...d, id: a.referencia, original: a.original, equivalentes: [], atualizadoEm: "2026-12-31T12:00:00Z", ...extra, revisao: (d?.revisao ?? 0) + 1 }); alteradas.push(a.referencia); };
  const alvo = lista().find(a => a.referencia === c.id);
  if (c.acao === "retirar") (c.serie ? atividadesDaSerie(lista(), alvo) : [alvo]).forEach(a => mudar(a, { retirada: true }));
  if (c.acao === "repor") for (const id of c.ids) { ajustes.get(id).retirada = false; alteradas.push(id); }
  if (c.acao === "guardar") mudar(alvo, validarPedidoDetalhesCalendario(c));
  return [200, { mes: c.mes, hoje: "2026-12-31", atividades: lista(), retiradas: [...ajustes.values()].filter(d => d.retirada).map(d => ({ id: d.id, titulo: d.titulo || d.original.titulo, comecaEm: d.original.comecaEm, diaInteiro: d.original.diaInteiro })), alteradas, aviso: null }];
}
function cdp(method, params = {}) { const id = ++numero; return new Promise((ok, falha) => { const t = setTimeout(() => { pendentes.delete(id); falha(Error("Demora em " + method)); }, 15000); pendentes.set(id, { ok, falha, t }); ws.send(JSON.stringify({ id, method, params })); }); }
// A página pode cancelar um pedido antes da resposta (por exemplo, ao mudar de mês).
const pausado = (metodo, dados) => cdp(metodo, dados).catch(e => { if (!/InterceptionId/.test(e.message)) erros.push(e.message); });
async function avaliar(expression) { const r = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; }
async function esperar(f, m) { const fim = Date.now() + 15000; while (Date.now() < fim) { if (await f()) return; await new Promise(r => setTimeout(r, 80)); } throw Error(m); }
const existe = (sel, m) => esperar(() => avaliar(`!!document.querySelector(${JSON.stringify(sel)})`), m);
const clicar = async texto => { await esperar(() => avaliar(`[...document.querySelectorAll('main button')].some(b=>b.textContent.trim()===${JSON.stringify(texto)}&&!b.disabled)`), "Botão em falta: " + texto); await avaliar(`[...document.querySelectorAll('main button')].find(b=>b.textContent.trim()===${JSON.stringify(texto)}&&!b.disabled).click()`); };
const atividade = id => `[data-atividade="${id}"]`;
const abrir = async id => { await existe(atividade(id), "Não aparece " + id); await avaliar(`document.querySelector(${JSON.stringify(atividade(id))}).click()`); await esperar(() => avaliar("document.querySelector('dialog').open"), "Não abriu."); };
const preencher = (nome, valor) => avaliar(`(()=>{const e=document.querySelector('dialog [name=${nome}]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(valor)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const fechado = () => esperar(() => avaliar("!document.querySelector('dialog').open"), "Não fechou.");
const foto = async nome => writeFile(join(tmpdir(), nome), Buffer.from((await cdp("Page.captureScreenshot", { captureBeyondViewport: true })).data, "base64"));
try {
  servidor = spawn(process.execPath, [resolve("node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", "3091"], { env: { ...process.env, ADMIN_USER: "admin", ADMIN_PASSWORD: "teste-local", DATABASE_URL: "postgres://x:x@127.0.0.1:1/x" }, stdio: "ignore", windowsHide: true });
  await esperar(async () => { try { return (await fetch(base + "/admin/calendario")).status === 401; } catch { return false; } }, "O servidor não arrancou ou o admin está aberto sem senha.");
  assert.equal((await fetch(base + "/api/admin/calendario-detalhes", { method: "POST", body: "{}" })).status, 401);
  chrome = spawn(process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=9491", "--user-data-dir=" + perfil, "--no-first-run", "--window-size=1300,1000", "about:blank"], { stdio: "ignore", windowsHide: true });
  let alvo; await esperar(async () => { try { alvo = (await (await fetch(depuracao + "/json")).json()).find(t => t.type === "page"); return !!alvo; } catch { return false; } }, "O Chrome não arrancou.");
  ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((ok, falha) => { ws.onopen = ok; ws.onerror = falha; });
  ws.onmessage = ({ data }) => { const m = JSON.parse(data);
    if (m.id) { const p = pendentes.get(m.id); if (p) { clearTimeout(p.t); pendentes.delete(m.id); m.error ? p.falha(Error(m.error.message)) : p.ok(m.result); } return; }
    if (m.method === "Runtime.exceptionThrown") erros.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === "Fetch.requestPaused") { const { requestId, request } = m.params, u = new URL(request.url);
      if (u.origin !== base) void pausado("Fetch.failRequest", { requestId, errorReason: "Aborted" });
      else if (u.pathname.startsWith("/api/")) { const [responseCode, dados] = u.pathname === "/api/admin/calendario-detalhes" ? responderApi(JSON.parse(request.postData)) : [503, {}]; void pausado("Fetch.fulfillRequest", { requestId, responseCode, responseHeaders: [{ name: "Content-Type", value: "application/json" }], body: Buffer.from(JSON.stringify(dados)).toString("base64") }); }
      else void pausado("Fetch.continueRequest", { requestId, headers: [...Object.entries(request.headers).map(([name, value]) => ({ name, value })), { name: "Authorization", value: "Basic " + Buffer.from("admin:teste-local").toString("base64") }] }); } };
  await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await cdp("Page.navigate", { url: base + "/admin/calendario" });
  const seguinte = () => avaliar("document.querySelector('button[aria-label=\"Mês seguinte\"]').click()");
  await existe("[aria-label='Mês seguinte']", "Não abriu o calendário.");
  while (!/fevereiro.*2027/i.test(await avaliar("document.querySelector('#mes-admin').textContent"))) { await seguinte(); await new Promise(r => setTimeout(r, 150)); }
  const segunda = d => `sara-2027-comunidade-2027-02-${d}`;
  await existe(atividade(segunda("01")), "O mês não mostra as atividades."); await foto("calendario-admin.png");

  // Uma data, com falha, repetição e anular.
  falhar = true; await abrir(segunda("01")); await clicar("Retirar do calendário"); await foto("calendario-admin-retirar.png"); await clicar("Retirar só esta data");
  await esperar(() => avaliar("document.querySelector('dialog [role=alert]')?.textContent.includes('Falha simulada')"), "A falha não aparece."); assert.equal(ajustes.size, 0);
  await clicar("Retirar só esta data"); await fechado(); await esperar(() => avaliar(`!document.querySelector('${atividade(segunda("01"))}')`), "Não saiu da grelha.");
  assert(await avaliar(`!!document.querySelector('${atividade(segunda("08"))}')`)); await clicar("Anular"); await existe(atividade(segunda("01")), "Anular não repôs.");
  // A série: esta e as seguintes, nunca as anteriores; repor uma a uma.
  await abrir(segunda("15")); await clicar("Retirar do calendário"); await avaliar("[...document.querySelectorAll('dialog button')].find(b=>/^Retirar esta e as \\d+ seguintes$/.test(b.textContent)).click()"); await fechado();
  await esperar(() => avaliar(`!document.querySelector('${atividade(segunda("22"))}')`), "A série não saiu."); assert(await avaliar(`!!document.querySelector('${atividade(segunda("08"))}')`));
  await avaliar("document.querySelector('[data-retiradas] summary').click()"); await avaliar("document.querySelector('[data-retiradas] li button').click()"); await existe(atividade(segunda("15")), "Repor não funcionou.");
  // Editar título e data; só segue o que mudou.
  await abrir(segunda("08")); await clicar("Editar"); await preencher("titulo", "Comunidade · edição especial"); await preencher("dia", "2027-03-02"); await preencher("hora", "20:00"); await foto("calendario-admin-editar.png"); await clicar("Guardar"); await fechado();
  const g = pedidos.findLast(p => p.acao === "guardar"); assert.deepEqual([g.titulo, g.dia, g.hora, g.descricao, g.local, g.formato], ["Comunidade · edição especial", "2027-03-02", "20:00", "", "", ""]);
  await esperar(() => avaliar(`document.querySelector('[data-dia="2027-03-02"] ${atividade(segunda("08"))}')?.textContent.includes('20:00')`), "Não mudou para o novo dia.");
  // Voltar aos valores da fonte limpa o ajuste.
  await abrir(segunda("08")); await clicar("Editar"); await preencher("titulo", "Comunidade InTravel"); await preencher("dia", "2027-02-08"); await preencher("hora", "21:00"); await clicar("Guardar"); await fechado();
  const limpo = pedidos.findLast(p => p.acao === "guardar"); assert.deepEqual([limpo.titulo, limpo.dia, limpo.hora, limpo.revisao], ["", "", "", 1]);
  // Zoom: sem data editável e com aviso sobre inscrições.
  await abrir("sessao-z1"); await clicar("Editar"); assert.equal(await avaliar("!!document.querySelector('dialog [name=dia]')"), false); await clicar("Voltar"); await clicar("Retirar do calendário");
  assert(await avaliar("document.querySelector('dialog').textContent.includes('Não cancela a sessão no Zoom')")); await clicar("Retirar"); await fechado();
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await new Promise(r => setTimeout(r, 400));
  await avaliar("document.querySelector('[data-dia=\"2027-02-10\"] button').click()"); await foto("calendario-admin-mobile.png");
  assert(await avaliar("document.documentElement.scrollWidth <= innerWidth"), "Corte lateral no telemóvel"); assert.deepEqual(erros, []);
  console.log("OK Chrome calendário admin: retirar uma data ou a série, falha e repetição, anular e repor, editar título/data só com o que mudou, Zoom sem data editável e telemóvel.");
} finally {
  try { if (ws) await cdp("Browser.close"); } catch {} ws?.close(); chrome?.kill(); servidor?.kill(); await new Promise(r => setTimeout(r, 600));
  await rm(perfil, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
