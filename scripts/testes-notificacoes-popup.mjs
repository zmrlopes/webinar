// Requer npm run build e Chrome. Dados e APIs simulados; sem BD ou envios.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import { basename, dirname, join, resolve } from "node:path";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo.ts";
const email = process.argv.includes("--equipa") ? "tp-popup@example.test" : demo;
const testarFormacoes = process.argv.includes("--formacao");
const testarComunidades = process.argv.includes("--comunidades");
const testarSlides = process.argv.includes("--slides");
const testarZoom = process.argv.includes("--zoom-proprio");
const testarInformativas = process.argv.includes("--informativas") || testarZoom;
if (testarComunidades) assert.equal(email, demo, "A nova organização dos grupos mantém o âmbito do piloto");
if (testarSlides) assert.equal(email, demo, "O carrossel mantém o âmbito do piloto");
let comunidadesConcluidas = false, falharComunidades = false, recusarComunidades = false;
const consultasComunidades = [];
const nomesComunidades = { onboarding: "Onboarding", marketing: "Promoções e Marketing", "core-rank": "Core Rank", "travel-partner": "Travel Partner" };

const base = "http://127.0.0.1:3048", depuracao = "http://127.0.0.1:9438";
const perfil = await mkdtemp(join(tmpdir(), "codex-notificacoes-"));
const comunicados = [801, 802].map(id => ({ id, titulo: `Comunicado ${id}`, texto: `Conteúdo exclusivo do comunicado ${id}.`, criadoEm: "2026-12-27T12:00:00Z", link: "", temImagem: false }));
const formacoes = [901, 902].map(id => ({ id: `webinar-${id}`, webinarId: String(id), titulo: `Formação ${id}`, categoria: "formacao", comecaEm: "2027-01-12T21:00:00Z", terminaEm: "2027-01-12T22:00:00Z", diaInteiro: false, local: `Sala ${id}`, url: null, inscrito: false, descricao: `Detalhes exclusivos da formação ${id}.`, responsavel: "Equipa de formação", formato: "online" }));
if (testarZoom) formacoes.push({ ...formacoes[0], id: "webinar-903", webinarId: "903", titulo: "Formação do nosso Zoom", zoomProprio: true, criadaPeloAdmin: false });
const avisos = testarComunidades ? [] : testarFormacoes ? [...formacoes].reverse().map(f => ({ id: f.webinarId.padStart(64, "0"), fonte: "calendario", itemId: f.id, titulo: f.titulo,
  descricao: "Resumo que não deve duplicar o detalhe.", destino: { tipo: "calendario", mes: "2027-01", dia: "2027-01-12", acontecimentoId: f.id }, em: f.comecaEm, lidoEm: null })) : [...comunicados].reverse().map(c => ({ id: String(c.id).padStart(64, "0"), fonte: "comunicados", itemId: String(c.id), titulo: c.titulo,
  descricao: c.texto, destino: { tipo: "seccao", seccao: "comunicados", comunicadoId: c.id }, em: c.criadoEm, lidoEm: null }));
const leituras = [], inscricoes = [], pedidos = new Map();
const informativas = testarInformativas ? [
  { id: "991".padStart(64, "0"), fonte: "noticia", itemId: "destaque", titulo: "Notícia de turismo sem pop-up", descricao: "Novidade que não impede usar o dashboard.", destino: { tipo: "recurso", url: "https://example.test/noticia" }, em: "2026-12-30T12:00:00Z", lidoEm: null },
  { id: "992".padStart(64, "0"), fonte: "frase", itemId: "dia", titulo: "Frase do dia sem pop-up", descricao: "Uma frase que não exige confirmação para continuar.", destino: { tipo: "seccao", seccao: "inicio" }, em: "2026-12-30T11:00:00Z", lidoEm: null },
] : [];
if (testarZoom) informativas.push(
  { id: "993".padStart(64, "0"), fonte: "calendario", itemId: "webinar-903", titulo: "Formação do nosso Zoom", descricao: "Formação já anunciada no calendário.", destino: { tipo: "calendario", mes: "2027-01", dia: "2027-01-12", acontecimentoId: "webinar-903" }, em: "2026-12-30T13:00:00Z", lidoEm: null, popup: false, visivel: false },
  { id: "994".padStart(64, "0"), fonte: "calendario", itemId: null, titulo: "Atividade retirada do calendário", descricao: "Previsão substituída pela sessão real.", destino: { tipo: "seccao", seccao: "calendario" }, em: "2026-12-30T13:00:00Z", lidoEm: null, popup: false, visivel: false },
);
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
      if (corpo.acao === "ler") { const aviso = [...informativas, ...avisos].find(a => a.id === corpo.id); assert(aviso); aviso.lidoEm = new Date().toISOString(); leituras.push(corpo.id); }
      const todos = [...informativas, ...avisos].filter(a => a.visivel !== false);
      resposta.dados = { ativo: true, onboardingConcluido: false, acessoCore: false, avisos: todos, naoLidos: todos.filter(a => !a.lidoEm).length, pendentes: 0, fontesIndisponiveis: [] };
    } else if (caminho.endsWith("/comunicados")) resposta.dados = { comunicados };
    else if (testarComunidades && caminho.endsWith("/comunidades")) {
      consultasComunidades.push({ concluidas: comunidadesConcluidas, falha: falharComunidades, recusa: recusarComunidades });
      if (falharComunidades || recusarComunidades) { resposta.status = recusarComunidades ? 403 : 503; resposta.dados = { erro: "Não foi possível consultar os grupos neste ensaio." }; }
      else resposta.dados = { revisao: 1, atualizadoEm: null, grupos: (comunidadesConcluidas ? ["onboarding", "marketing", "travel-partner"] : ["onboarding", "marketing"]).map(id => ({ id, titulo: nomesComunidades[id], descricao: "Grupo da equipa", link: "https://chat.whatsapp.com/ConviteTeste" + id.replaceAll("-", ""), atualizadoEm: null, versao: 1 })) };
    }
    else if (testarComunidades && caminho.endsWith("/onboarding")) resposta.dados = { conta: { email, nome: "Conta de teste", inicio: "2026-12-29", upline: null, faturacao: 14999.99, fichaAtualizadaEm: null }, papel: "tp", atorEmail: email, feitos: [], tarefas: [], ultimoPontoTP: null, eventos: [], proximoCursor: null };
    else if ((testarFormacoes || testarZoom) && caminho.endsWith("/calendario")) resposta.dados = { mes: corpo.mes, acontecimentos: formacoes, proximos: formacoes, presenciais: [], forum: {} };
    else if (testarFormacoes && caminho === "/api/consultor/backoffice/formacao") {
      assert.equal(corpo.email, email);
      const formacao = formacoes.find(f => f.webinarId === corpo.webinarId); assert(formacao);
      formacao.inscrito = true; inscricoes.push(corpo.webinarId);
      resposta.dados = { url: "https://example.test/acesso-formacao" };
    }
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
  if (testarSlides) await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `if(location.origin===${JSON.stringify(base)})localStorage.setItem("backoffice-consultor-email",${JSON.stringify(email)});` });
  await cdp("Page.navigate", { url: base + "/consultor/nova-area" });
  const seletor = 'dialog[aria-labelledby="titulo-notificacao"]';
  async function confirmarLeitura() {
    await avaliar(`document.querySelector(${JSON.stringify(seletor + ' input[type="checkbox"]')}).click()`);
    await avaliar(`[...document.querySelector(${JSON.stringify(seletor)}).querySelectorAll("button")].find(b=>b.textContent.includes("Confirmar leitura")).click()`);
  }
  async function verificarIndividual(id) {
    await esperar(() => avaliar(`!!document.querySelector(${JSON.stringify(seletor + " #comunicado-" + id)})`), `Não apareceu o comunicado ${id}.`);
    const estado = await avaliar(`(() => {const d=document.querySelector(${JSON.stringify(seletor)});return {modal:d.matches(":modal"),cartoes:d.querySelectorAll('article[id^="comunicado-"]').length,checks:d.querySelectorAll('input[type="checkbox"]').length,assinalado:d.querySelector('input[type="checkbox"]').checked,desativado:[...d.querySelectorAll("button")].find(b=>b.textContent.includes("Confirmar leitura")).disabled};})()`);
    assert.deepEqual(estado, { modal: true, cartoes: 1, checks: 1, assinalado: false, desativado: true });
    if (testarInformativas) {
      assert.equal(await avaliar(`document.querySelector(${JSON.stringify(seletor)}).textContent.includes('sem pop-up')`), false, "As informativas mais recentes não entram no pop-up");
      assert.equal(await avaliar(`document.querySelector(${JSON.stringify(seletor)}).firstElementChild.textContent.trim()`), id === 802 ? "2 NOVAS INFORMAÇÕES" : "1 NOVA INFORMAÇÃO", "A contagem do pop-up só inclui os comunicados pendentes");
    }
    await confirmarLeitura();
  }
  if (testarComunidades) {
    async function verificarGrupos(esperados, locais = ["inicio", "menu"]) {
      try { await esperar(() => avaliar(`${JSON.stringify(locais)}.every(local=>JSON.stringify([...document.querySelectorAll('[data-comunidades-local="'+local+'"] [data-grupo-comunidade]')].map(g=>g.dataset.grupoComunidade))===${JSON.stringify(JSON.stringify(esperados))})`), "Os grupos visíveis não correspondem à fase do TP."); }
      catch (e) { console.error({ consultasComunidades, pagina: await avaliar("({visibilidade:document.visibilityState,grupos:[...document.querySelectorAll('[data-grupo-comunidade]')].map(g=>g.dataset.grupoComunidade)})") }); throw e; }
      assert.equal(await avaliar("document.querySelectorAll('[data-comunidades-whatsapp]').length"), locais.length, "Uma lista por local autorizado");
      let anteriores;
      for (const local of locais) {
        const links = await avaliar(`[...document.querySelectorAll('[data-comunidades-local="${local}"] [data-grupo-comunidade] a')].map(a=>({texto:a.textContent,href:a.href,alvo:a.target}))`);
        assert.equal(links.length, esperados.length); assert.equal(new Set(links.map(l => l.href)).size, esperados.length); assert.equal(new Set(links.map(l => l.texto)).size, esperados.length);
        assert(links.every(l => l.alvo === "_blank"));
        if (anteriores) assert.deepEqual(links.map(l => l.href), anteriores, "Menu e Início reutilizam os mesmos convites");
        anteriores = links.map(l => l.href);
      }
    }
    await verificarGrupos(["onboarding", "marketing"]);
    await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=comeca-aqui" });
    await esperar(() => avaliar("[...document.querySelectorAll('#menu-nova-area button')].some(b=>b.getAttribute('aria-current')==='page'&&b.textContent.includes('Onboarding'))"), "O novo Onboarding não abriu.");
    assert.equal(await avaliar("!!document.querySelector('#comeca-aqui')"), false, "O modelo antigo fica apenas no histórico.");
    assert.equal(await avaliar("document.querySelectorAll('#comeca-aqui a[href^=\"https://chat.whatsapp.com/\"]').length"), 0, "O Onboarding usa a lista central em vez de duplicar um convite antigo");
    await verificarGrupos(["onboarding", "marketing"], ["menu"]);
    await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=inicio" });
    await verificarGrupos(["onboarding", "marketing"]);
    await avaliar("document.querySelector('[data-comunidades-local=inicio] details').open=true");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    assert(await avaliar("document.querySelector('[data-comunidades-local=inicio]').getBoundingClientRect().right <= innerWidth + 1"), "Os grupos não cabem no telemóvel");
    comunidadesConcluidas = true; await avaliar("window.dispatchEvent(new Event('focus'))");
    await verificarGrupos(["onboarding", "marketing", "travel-partner"]);
    await avaliar("document.querySelector('button[aria-controls=menu-nova-area][aria-expanded=false]').click()");
    await avaliar("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
    await avaliar("document.querySelector('#menu-nova-area').scrollTop=document.querySelector('#menu-nova-area').scrollHeight;document.querySelector('[data-comunidades-local=menu]').scrollIntoView({block:'center',behavior:'instant'})");
    try { await esperar(() => avaliar("(() => {const g=document.querySelector('[data-comunidades-local=menu]'),n=document.querySelector('#menu-nova-area'),a=g.getBoundingClientRect(),b=n.getBoundingClientRect();return a.width>0&&a.top>=b.top-1&&a.bottom<=Math.min(b.bottom,innerHeight)+1&&document.documentElement.scrollWidth<=innerWidth+1})()"), "Os três links do menu devem estar acessíveis no telemóvel"); }
    catch (e) { console.error(await avaliar("(() => {const n=document.querySelector('#menu-nova-area'),g=document.querySelector('[data-comunidades-local=menu]');return {menu:n.getBoundingClientRect().toJSON(),grupos:g.getBoundingClientRect().toJSON(),scroll:n.scrollTop,altura:n.scrollHeight,janela:innerHeight,pagina:scrollY,largura:document.documentElement.scrollWidth}})()")); throw e; }
    const gruposMovel = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "comunidades-menu-mobile.png"), Buffer.from(gruposMovel.data, "base64"));
    await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=comunicados" });
    await verificarGrupos(["onboarding", "marketing", "travel-partner"], ["menu"]);
    await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=inicio" });
    await verificarGrupos(["onboarding", "marketing", "travel-partner"]);
    falharComunidades = true; await avaliar("window.dispatchEvent(new Event('focus'))");
    await esperar(() => avaliar("!!document.querySelector('[data-comunidades-whatsapp] [role=alert]')"), "Não identificou a falha de atualização.");
    await verificarGrupos(["onboarding", "marketing", "travel-partner"]);
    recusarComunidades = true; await avaliar("window.dispatchEvent(new Event('focus'))");
    await esperar(() => avaliar("document.querySelectorAll('[data-grupo-comunidade]').length === 0"), "Uma recusa de acesso não retirou os convites.");
    console.log("OK Chrome: mesmos convites no Início e menu, sem repetidos em cada lista, dois grupos iniciais e três após 15K, Onboarding permanece, menu noutras secções e novas visitas, telemóvel, erro preserva e recusa retira convites. APIs simuladas; sem BD ou envios.");
  } else {
  if (testarFormacoes) {
    for (const id of [902, 901]) {
      await esperar(() => avaliar(`document.querySelector(${JSON.stringify(seletor + " [data-detalhes-notificacao]")})?.textContent.includes("Sala ${id}")`), `Não apareceu o detalhe da formação ${id}.`);
      const estado = await avaliar(`(() => {const d=document.querySelector(${JSON.stringify(seletor)});return {modais:document.querySelectorAll('dialog[open]').length,aninhados:d.querySelectorAll('dialog').length,calendarios:d.querySelectorAll('#calendario, #calendario-inicio').length,fechar:!!d.querySelector('[aria-label="Fechar detalhes"]'),titulos:d.querySelectorAll('h2').length,assinalado:d.querySelector('input[type="checkbox"]').checked,desativado:[...d.querySelectorAll('button')].find(b=>b.textContent.includes('Confirmar leitura')).disabled,hora:d.textContent.includes('21:00'),resumoDuplicado:d.textContent.includes('Resumo que não deve duplicar')};})()`);
      assert.deepEqual(estado, { modais: 1, aninhados: 0, calendarios: 0, fechar: false, titulos: 1, assinalado: false, desativado: true, hora: true, resumoDuplicado: false });
      if (id === 902) {
        await avaliar(`[...document.querySelector(${JSON.stringify(seletor)}).querySelectorAll('button')].find(b=>b.textContent.includes('Inscrever-me')).click()`);
        await esperar(() => avaliar(`document.querySelector(${JSON.stringify(seletor)})?.textContent.includes('Inscrição confirmada')`), "A inscrição não confirmou pelo fluxo existente.");
        assert.deepEqual(inscricoes, ["902"]); assert.deepEqual(leituras, [], "Inscrever não confirma leitura");
      } else { assert.deepEqual(leituras, [avisos[0].id]); assert.equal(avisos[1].lidoEm, null); }
      await confirmarLeitura();
    }
  } else {
    await verificarIndividual(802);
    await esperar(() => avaliar(`!!document.querySelector(${JSON.stringify(seletor + " #comunicado-801")})`), "Não passou para o segundo comunicado.");
    assert.deepEqual(leituras, [avisos[0].id]); assert.equal(avisos[1].lidoEm, null);
    await verificarIndividual(801);
  }
  await esperar(() => avaliar(`!document.querySelector(${JSON.stringify(seletor)})?.matches(":modal")`), "O dashboard não foi libertado após as duas leituras.");
  assert.deepEqual(leituras, avisos.map(a => a.id));
  assert.equal(await avaliar("document.querySelectorAll('dialog[open]').length"), 0, "Não fica nenhuma janela aberta por trás");
  if (testarInformativas) {
    assert(informativas.every(a => a.lidoEm === null), "As notícias e a frase mantêm leitura privada sem confirmação automática");
    await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=comunicados" });
    await esperar(() => avaliar("document.querySelectorAll('#comunicados article').length===2 && !document.querySelector('dialog[open]')"), "Apenas notícias e frase não libertaram a navegação.");
    await avaliar("document.querySelector('button[aria-controls=painel-informacoes]').click()");
    const totalVisiveis = informativas.filter(a => a.visivel !== false).length;
    await esperar(() => avaliar(`document.querySelectorAll('#painel-informacoes [data-marcar-informativa]').length===${totalVisiveis}`), "As informativas não ficaram no sino.");
    assert(await avaliar(`document.querySelector('button[aria-controls=painel-informacoes]').getAttribute('aria-label').includes('${totalVisiveis} por consultar')`));
    await avaliar(`document.querySelector('[data-informacao-aviso="${informativas[0].id}"] [data-marcar-informativa]').click()`);
    await esperar(() => avaliar(`document.querySelectorAll('#painel-informacoes [data-marcar-informativa]').length===${totalVisiveis - 1}`), "Não confirmou a leitura opcional da notícia.");
    assert(informativas[0].lidoEm); assert.equal(informativas[1].lidoEm, null); assert.equal(leituras.at(-1), informativas[0].id);
    assert.equal(await avaliar("document.querySelectorAll('dialog[open]').length"), 0, "Confirmar no sino não abre um pop-up da frase");
    console.log("OK Chrome: notícias e frase, novas ou já guardadas, sem pop-ups nem bloqueio; comunicados e contagem obrigatória preservados, sino com leitura explícita opcional e navegação livre quando só restam informativas.");
  }
  if (testarZoom) {
    assert.equal(informativas[2].lidoEm, null, "As reuniões importadas não são marcadas como lidas ao libertar o dashboard");
    assert.equal(await avaliar(`!!document.querySelector('[data-informacao-aviso="${informativas[2].id}"]')`), false, "A formação inicial já não aparece no sino");
    await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=calendario" });
    await esperar(() => avaliar("!!document.querySelector('#calendario input[type=month]')"), "O calendário não apareceu.");
    await avaliar("const mes=document.querySelector('#calendario input[type=month]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(mes,'2027-01');mes.dispatchEvent(new Event('input',{bubbles:true}));mes.dispatchEvent(new Event('change',{bubbles:true}));");
    await esperar(() => avaliar("!!document.querySelector('#calendario button[data-zoom-proprio=true]')"), "A formação inicial deve continuar no calendário.");
    await avaliar("document.querySelector('#calendario button[data-zoom-proprio=true]').click()");
    await esperar(() => avaliar("!!document.querySelector('dialog[aria-labelledby=\"titulo-acontecimento\"][open] [data-zoom-proprio=true] img[src=\"/tropa-elite-logo.png\"]')"), "Abrir a reunião pelo sino deve mostrar o detalhe com o nosso logótipo.");
    await avaliar("document.querySelector('dialog[open] [aria-label=\"Fechar detalhes\"]').click()");
    await esperar(() => avaliar("!document.querySelector('dialog[open]')"), "Fechar o detalhe não deve revelar outro pop-up.");
    assert.equal(informativas[2].lidoEm, null, "Abrir o detalhe não confirma a leitura");
    const marca = "#calendario button[data-zoom-proprio=true]";
    await esperar(() => avaliar(`!!document.querySelector('${marca} img[src="/tropa-elite-logo.png"]')`), "Falta o logótipo no calendário mensal.");
    assert(await avaliar(`document.querySelector('${marca} img').complete&&document.querySelector('${marca} img').naturalWidth>0`), "A imagem do logótipo deve carregar");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    assert(await avaliar(`(() => {const b=document.querySelector('${marca}'),r=b.getBoundingClientRect(),i=b.querySelector('img').getBoundingClientRect();return r.width>=30&&r.height>=30&&i.width===24&&i.height===24&&document.documentElement.scrollWidth<=innerWidth+1;})()`), "O logótipo deve caber na caixa do telemóvel");
    await avaliar(`document.querySelector('${marca}').scrollIntoView({block:'center'})`);
    const imagem = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(join(tmpdir(), "calendario-zoom-logotipo-mobile.png"), Buffer.from(imagem.data, "base64"));
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
    await avaliar("[...document.querySelectorAll('#calendario button')].find(b=>b.textContent==='Agenda').click()");
    await esperar(() => avaliar(`!!document.querySelector('${marca} img[src="/tropa-elite-logo.png"]')`), "Falta o logótipo na agenda.");
    assert.equal(await avaliar("!!document.querySelector('dialog[open]')"), false);
    console.log("OK Chrome: sessões iniciais retiradas do sino sem leitura automática, disponíveis no calendário, navegação livre, logótipo no mês/agenda/detalhe e telemóvel; comunicados obrigatórios preservados.");
    const novaFormacao = { ...formacoes[2], id: "webinar-904", webinarId: "904", titulo: "Nova formação agendada pela Sara" };
    formacoes.push(novaFormacao);
    const avisoNovo = { ...informativas[2], id: "995".padStart(64, "0"), itemId: novaFormacao.id, titulo: novaFormacao.titulo, destino: { ...informativas[2].destino, acontecimentoId: novaFormacao.id }, em: "2026-12-30T14:00:00Z", popup: true, visivel: true };
    informativas.push(avisoNovo);
    await avaliar("window.dispatchEvent(new Event('focus'))");
    await esperar(() => avaliar("document.querySelector('dialog[aria-labelledby=\"titulo-notificacao\"][open] h2')?.textContent==='Nova formação agendada pela Sara'"), "Uma nova formação criada depois da importação inicial deve abrir pop-up.");
    assert(await avaliar("document.querySelector('dialog[aria-labelledby=\"titulo-notificacao\"][open]').matches(':modal')"));
    assert.equal(await avaliar("document.querySelector('dialog[open] input[type=checkbox]').checked"), false);
    await esperar(() => avaliar("!!document.querySelector('dialog[open] [data-zoom-proprio=true] img[src=\"/tropa-elite-logo.png\"]')"), "O pop-up da nova formação deve mostrar o detalhe e o logótipo.");
    assert.equal(await avaliar("Math.round(document.querySelector('dialog[open] [data-zoom-proprio=true] img').getBoundingClientRect().width)"), 60, "O logótipo aparece em destaque no pop-up");
    await writeFile(join(tmpdir(), "popup-formacao-logotipo.png"), Buffer.from((await cdp("Page.captureScreenshot")).data, "base64"));
    assert.equal(await avaliar("document.querySelectorAll('dialog[open]').length"), 1, "A novidade não deve abrir um calendário completo por trás");
    assert.equal(avisoNovo.lidoEm, null); assert.equal(informativas[2].lidoEm, null);
    await confirmarLeitura();
    await esperar(() => avaliar("!document.querySelector('dialog[open]')"), "Confirmar a nova formação deve libertar o dashboard.");
    assert(avisoNovo.lidoEm); assert.equal(informativas[2].lidoEm, null, "Confirmar a nova formação não lê a sessão inicial");
    await avaliar("window.dispatchEvent(new Event('focus'))");
    await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=comunicados" });
    await esperar(() => avaliar("document.querySelectorAll('#comunicados article').length===2&&!document.querySelector('dialog[open]')"), "A novidade já confirmada não deve voltar a bloquear noutra visita.");
    console.log("OK Chrome: nova formação Zoom aparece num único pop-up obrigatório, leitura individual liberta a navegação, sessões iniciais continuam fora do sino e o aviso concluído não reaparece.");
  }
  if (testarSlides) {
    const track = "document.querySelector('[data-comunicados-slides] [role=region]')";
    await esperar(() => avaliar(`!!${track} && ${track}.querySelectorAll('article').length===2`), "Os slides do Início não apareceram.");
    const disposicao = await avaliar(`(() => {const t=${track},a=[...t.querySelectorAll('article')].map(a=>a.getBoundingClientRect());return {horizontal:Math.abs(a[0].top-a[1].top)<2,largura:Math.abs(a[0].width-t.clientWidth)<2,proximoFora:a[1].left>=a[0].right,semDeslocacaoPagina:document.documentElement.scrollWidth<=innerWidth+1};})()`);
    assert.deepEqual(disposicao, { horizontal: true, largura: true, proximoFora: true, semDeslocacaoPagina: true });
    async function esperarSlide(indice) {
      try { await esperar(() => avaliar(`(() => {const t=${track},a=t.querySelectorAll('article')[${indice}];return Math.abs(a.getBoundingClientRect().left-t.getBoundingClientRect().left)<2;})()`), "O carrossel não chegou ao comunicado pretendido."); }
      catch (e) { console.error({ indice, posicao: await avaliar(`(() => {const t=${track},r=t.getBoundingClientRect();return {scroll:t.scrollLeft,largura:t.clientWidth,topo:r.top,altura:r.height,janela:innerHeight,artigos:[...t.children].map(a=>({x:a.getBoundingClientRect().left,y:a.getBoundingClientRect().top}))};})()`) }); throw e; }
    }
    await avaliar("document.querySelector('[aria-label=\"Comunicado seguinte\"]').click()"); await esperarSlide(1);
    assert.equal(await avaliar("document.querySelector('[aria-label=\"Comunicado seguinte\"]').disabled"), true);
    await avaliar("document.querySelector('[aria-label=\"Comunicado anterior\"]').click()"); await esperarSlide(0);
    await avaliar(`${track}.scrollIntoView({block:'center',behavior:'instant'})`);
    await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    const ponto = await avaliar(`(() => {const r=${track}.getBoundingClientRect();return {x:Math.round(r.left+r.width*.8),y:Math.round(r.top+Math.min(r.height/2,90)),largura:Math.round(r.width)};})()`);
    await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: ponto.x, y: ponto.y }] });
    for (let passo = 1; passo <= 8; passo++) {
      await cdp("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: ponto.x - ponto.largura * .65 * passo / 8, y: ponto.y }] });
      await avaliar("new Promise(resolve=>requestAnimationFrame(resolve))");
    }
    await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await esperarSlide(1);
    await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await avaliar("document.querySelector('[aria-label=\"Comunicado anterior\"]').click()"); await esperarSlide(0);
    await avaliar(`${track}.focus({preventScroll:true})`);
    await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
    await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 }); await esperarSlide(1);
    assert.deepEqual(leituras, avisos.map(a => a.id), "Deslizar e navegar não criam leituras");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
    await esperar(() => avaliar(`(() => {const t=${track},a=t.querySelectorAll('article');return a[1].getBoundingClientRect().top>=a[0].getBoundingClientRect().bottom;})()`), "O PC deixou de mostrar a apresentação existente.");
    assert.equal(await avaliar("getComputedStyle(document.querySelector('[aria-label=\"Comunicado seguinte\"]').parentElement.parentElement).display"), "none");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    console.log("OK Chrome: comunicados do Início em slides no telemóvel, deslize por toque, botões, teclado e movimento reduzido; apresentação do PC preservada, sem leituras por deslizar.");
  }
  if (testarFormacoes) {
    await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=calendario" });
    await esperar(() => avaliar("!!document.querySelector('#calendario')"), "O calendário completo não apareceu.");
    await avaliar("[...document.querySelectorAll('#calendario button')].find(b=>b.textContent === 'Agenda').click()");
    await esperar(() => avaliar("[...document.querySelectorAll('#calendario button')].some(b=>b.textContent.includes('Formação 902'))"), "O calendário completo perdeu as atividades.");
    await avaliar("[...document.querySelectorAll('#calendario button')].find(b=>b.textContent.includes('Formação 902')).click()");
    await esperar(() => avaliar("document.querySelector('dialog[aria-labelledby=\"titulo-acontecimento\"]')?.matches(':modal')"), "O calendário completo não abriu o detalhe.");
    await avaliar("document.querySelector('dialog[open] [aria-label=\"Fechar detalhes\"]').click()");
    await esperar(() => avaliar("document.querySelectorAll('dialog[open]').length === 0"), "O detalhe do calendário completo não fechou.");
  }
  await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=comunicados" });
  await esperar(() => avaliar('document.querySelectorAll("#comunicados article").length === 2'), "A secção completa perdeu comunicados.");
  if (testarSlides) assert.equal(await avaliar("document.querySelectorAll('#comunicados [data-comunicados-slides]').length"), 0, "A secção completa conserva a lista");
  if (email !== demo) assert.equal(await avaliar('document.querySelector("[data-dashboard-2027]")?.getAttribute("data-dashboard-2027")'), "false", "O pop-up não publica o dashboard da Sara");
  console.log(`OK Chrome (${email === demo ? "piloto" : "TP da equipa"}): ${testarFormacoes ? "formações num único pop-up, sem calendário nem diálogo aninhado, inscrição pelo fluxo existente e calendário completo preservado" : "um comunicado por pop-up e lista completa preservada"}; check independente, leitura só do ID certo e bloqueio até concluir ambos. APIs simuladas, sem BD ou envios.`);
  }
} finally {
  if (ws?.readyState === WebSocket.OPEN) { try { await cdp("Browser.close"); } catch {} ws.close(); }
  for (const pedido of pedidos.values()) { clearTimeout(pedido.timer); pedido.resolve({}); } pedidos.clear();
  servidor?.kill(); chrome?.kill();
  const alvo = resolve(perfil);
  if (dirname(alvo) === resolve(tmpdir()) && basename(alvo).startsWith("codex-notificacoes-")) await rm(alvo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
