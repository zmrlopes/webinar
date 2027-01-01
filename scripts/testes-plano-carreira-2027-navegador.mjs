// Chrome e APIs simuladas. Sem consultas reais, alterações de contas ou serviços externos.
import { dashboard2027ParaTodos } from "../src/lib/dashboard-tp-2027.ts";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo.ts";
import { analisarJornadaEquipa } from "../src/lib/consultor-jornada-equipa.ts";
const raiz = { id: "raiz", pai: null, nome: "TP de teste", nivel: "COORDENADOR", pontos: 1739.36, estado: "ACTIVE", atualizadoEm: "2026-12-29T12:00:00Z" };
const detalheJornada = analisarJornadaEquipa(raiz, [raiz]);
const base = "http://127.0.0.1:3064", depuracao = "http://127.0.0.1:9456", perfil = await mkdtemp(join(tmpdir(), "codex-plano-2027-"));
const dadosMapa = { ate: "2026-12-29", atualizadoEm: "2026-12-29T12:00:00Z", origemEmail: demo, versao: 6, meses: { "2025-01": { faturacao: 5000, comissoes: 50, pontos: 10, consultores: 12 }, "2026-01": { faturacao: 12000, comissoes: 123.45, pontos: 20, consultores: 20 }, "2026-12": { faturacao: 18000, comissoes: 50, pontos: 30, consultores: 24 } }, homologo: { faturacao: 2000, comissoes: 20, pontos: 2, consultores: 18 } };
const snapshot = JSON.stringify(dadosMapa);
let perfilConta = { patamar: "Coordenador", pontosCarreira: 1739.36, ativo: true, atualizadoEm: "2026-12-29T12:00:00Z", inicioCiclo: null, pontosPropriosCiclo: null, categoriaComercialVigente: null };
let indisponivel = false, recusar = false, leiturasPlano = 0, numero = 0, ws, chrome, servidor; const pendentes = new Map(), erros = [], chamadas = [];
function cdp(method, params = {}) { const id = ++numero; return new Promise((resolve, reject) => { const timer = setTimeout(() => { pendentes.delete(id); reject(Error(`Demora em ${method}`)); }, 15000); pendentes.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params })); }); }
async function avaliar(expression) { const r = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; }
async function esperar(consulta, mensagem) { const fim = Date.now() + 20000; while (Date.now() < fim) { if (await consulta()) return; await new Promise(r => setTimeout(r, 100)); } throw Error(mensagem); }
async function clicar(texto) { await avaliar(`(() => {const botoes=[...document.querySelectorAll('[aria-label="Vista do negócio"] button'),...document.querySelectorAll('button')];const b=botoes.find(b=>b.textContent.trim()===${JSON.stringify(texto)});if(!b||b.disabled)throw Error('Botão indisponível: '+${JSON.stringify(texto)});b.click();})()`); }
async function preencher(seletor, valor) { await avaliar(`(() => {const e=document.querySelector(${JSON.stringify(seletor)});if(!e)throw Error('Campo em falta: '+${JSON.stringify(seletor)});Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(valor)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`); }
async function detalhe(texto) { await avaliar(`(() => {const s=[...document.querySelectorAll('[data-plano-carreira-2027] summary')].find(s=>s.textContent===${JSON.stringify(texto)});if(!s)throw Error('Detalhe em falta');if(!s.parentElement.open)s.click();})()`); }
async function responder({ requestId, request }) {
  try {
    if (!request.url.startsWith(base + "/")) { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); return; }
    const caminho = new URL(request.url).pathname;
    if (!caminho.startsWith("/api/")) { await cdp("Fetch.continueRequest", { requestId }); return; }
    const corpo = JSON.parse(request.postData ?? "{}"); chamadas.push({ caminho, corpo }); let dados = {}, status = 200;
    if (caminho === "/api/consultor/nova-area") dados = { nome: "TP de teste", jornada: null, linkGrupoWelcomeAboard: "", linkPartilha: null, upline: null, welcomeAboard: null, proximoWebinar: null, proximasFormacoes: [], primeirosPassos: { feitos: [], guardado: true }, avisos: [], erroAvisos: false, acessoBlackfriday: false };
    else if (caminho.endsWith("/acoes-obrigatorias")) dados = { pendentes: [] };
    else if (caminho.endsWith("/informacoes")) dados = { ativo: true, onboardingConcluido: false, acessoCore: false, avisos: [], naoLidos: 0, pendentes: 0, fontesIndisponiveis: [] };
    else if (caminho.endsWith("/jornada")) dados = { jornada: detalheJornada.jornada, detalhe: detalheJornada };
    else if (caminho.endsWith("/calendario")) dados = { mes: corpo.mes, acontecimentos: [], presenciais: [], forum: {} };
    else if (caminho.endsWith("/negocio")) { assert.equal(corpo.acao, "ler", "Uma simulação nunca grava nos mapas"); if (recusar) { status = 403; dados = { erro: "Acesso retirado neste ensaio" }; } else dados = { dados: { ...dadosMapa, origemEmail: corpo.email } }; }
    else if (caminho.endsWith("/plano-carreira")) { leiturasPlano++; assert.equal(corpo.email, demo); assert.equal(corpo.acao, "consultar"); if (recusar || indisponivel) { status = recusar ? 403 : 503; dados = { erro: recusar ? "Acesso retirado neste ensaio" : "Fonte temporariamente indisponível" }; } else dados = perfilConta; }
    else { status = 503; dados = { erro: "Fonte fora deste ensaio isolado" }; }
    await cdp("Fetch.fulfillRequest", { requestId, responseCode: status, responseHeaders: [{ name: "Content-Type", value: "application/json" }], body: Buffer.from(JSON.stringify(dados)).toString("base64") });
  } catch (e) { if (!/Invalid InterceptionId|WebSocket/.test(String(e))) erros.push(String(e)); try { await cdp("Fetch.failRequest", { requestId, errorReason: "Aborted" }); } catch {} }
}
try {
  for (const porta of [3064, 9456]) await new Promise((resolve, reject) => { const s = createServer(); s.once("error", reject); s.listen(porta, "127.0.0.1", () => s.close(resolve)); });
  servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", "3064"], { windowsHide: true, stdio: "ignore" });
  await esperar(async () => { try { return (await fetch(base + "/consultor/nova-area")).ok; } catch { return false; } }, "O build não arrancou.");
  chrome = spawn(process.env.CHROME_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=9456", `--user-data-dir=${perfil}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { windowsHide: true, stdio: "ignore" });
  let paginas; await esperar(async () => { try { paginas = await (await fetch(depuracao + "/json/list")).json(); return paginas.some(p => p.type === "page"); } catch { return false; } }, "Chrome não arrancou.");
  ws = new WebSocket(paginas.find(p => p.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener("open", resolve, { once: true }); ws.addEventListener("error", reject, { once: true }); });
  ws.addEventListener("message", e => { const m = JSON.parse(e.data), p = pendentes.get(m.id); if (p) { clearTimeout(p.timer); pendentes.delete(m.id); m.error ? p.reject(Error(m.error.message)) : p.resolve(m.result); } else if (m.method === "Fetch.requestPaused") void responder(m.params); else if (m.method === "Runtime.exceptionThrown") erros.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
  await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `if(location.origin===${JSON.stringify(base)}&&!localStorage.getItem('backoffice-consultor-email'))localStorage.setItem('backoffice-consultor-email',${JSON.stringify(demo)});` });
  await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=inicio" });
  await esperar(() => avaliar("!!document.querySelector('[data-calendario-simplificado]')"), "O calendário do Início não apareceu.");
  assert(await avaliar("(() => {const c=document.querySelector('[data-calendario-simplificado]'),m=document.querySelector('#menu-nova-area').closest('aside'),a=m.getBoundingClientRect(),b=c.getBoundingClientRect();return !!c.closest('#conteudo-nova-area')&&a.right<=b.left&&a.top<=b.top+1&&document.querySelectorAll('[data-calendario-simplificado]').length===1})()"), "O menu deve ficar ao lado do calendário no computador");
  assert.equal(chamadas.some(c => c.caminho.endsWith('/core-rank')), false, "O Início do piloto não carrega o relatório antigo");
  assert.equal(await avaliar("document.querySelector('#menu-nova-area').textContent.includes('Destino do dia')"), false);
  const inicioPC = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "dashboard-inicio-menu-calendario.png"), Buffer.from(inicioPC.data, "base64"));
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert(await avaliar("document.documentElement.scrollWidth<=innerWidth+1"), "O Início excede a largura do telemóvel");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=negocio" });
  await esperar(() => avaliar("!![...document.querySelectorAll('button')].find(b=>b.textContent==='Via comercial')"), "Não apareceu o separador do piloto.");
  assert.deepEqual(await avaliar("[...document.querySelectorAll('[aria-label=\"Vista do negócio\"] button')].map(b=>b.textContent)"), ["Maps", "Projeções", "Via comercial", "Via liderança"]);
  assert.equal(leiturasPlano, 0, "Os dados adicionais só são pedidos ao abrir o plano");
  await clicar("Via comercial"); await esperar(() => avaliar("document.querySelector('[data-plano-patamar]')?.textContent==='Coordenador'"), "O plano não mostrou o patamar confirmado.");
  assert(await avaliar("document.querySelector('[data-via-comercial]').textContent.includes('Especialista, Pro e Elite')&&!document.querySelector('[data-via-comercial] table')"));
  await clicar("Via liderança");
  await esperar(() => avaliar("document.querySelector('#titulo-detalhe-jornada')?.textContent.includes('Diretor')"), "A liderança não mostrou o próximo patamar.");
  assert(await avaliar("!!document.querySelector('[data-via-lideranca] table')&&document.querySelector('[data-via-lideranca]').textContent.includes('Master')"), "A liderança deve mostrar requisitos de equipa e referência de carreira");
  await clicar("Via comercial");
  assert(await avaliar("document.querySelector('[data-plano-carreira-2027]').textContent.includes('Por confirmar')"));
  await clicar("Projeções"); assert.equal(await avaliar("document.querySelector('[data-plano-campo=inicio]').value"), "", "Não inventa a renovação real da conta");
  await preencher('[data-plano-campo=inicio]', "2027-07-01");
  assert(await avaliar("document.querySelector('[data-plano-ciclo=\"2\"]').textContent.includes('01/07/2028')"), "O cenário segue o calendário anual da renovação, incluindo o ano bissexto");
  await preencher('[data-plano-campo=vendas]', "10000");
  for (const [i, valor] of [1250, 399, 750, 400, 0].entries()) await preencher(`[data-plano-pontos="${i}"]`, String(valor));
  assert.deepEqual(await avaliar("[...document.querySelectorAll('[data-plano-percentagem]')].map(e=>e.textContent)"), ["67%", "75%", "67%", "72%", "70%"]);
  assert(await avaliar("document.querySelector('[data-plano-ciclo=\"1\"] [data-plano-comissao]').textContent.includes('804')"));
  await preencher('[data-plano-campo=custos]', "renovacao"); assert(await avaliar("document.querySelector('[data-plano-ciclo=\"1\"] td:last-child').textContent.includes('504')"));
  await clicar("Via comercial"); await clicar("Via liderança"); await clicar("Projeções"); assert.equal(await avaliar("document.querySelector('[data-plano-pontos=\"0\"]').value"), "1250", "Mudar de separador preserva o cenário");
  await preencher('[data-plano-campo=patamar]', "Diretor");
  await detalhe("Comparar uma reserva antes e depois de janeiro");
  await preencher('[data-reserva-plano=vendas]', "10000"); await preencher('[data-reserva-plano=categoria]', "elite"); await preencher('[data-reserva-plano=data]', "2026-12-31");
  assert(await avaliar("document.querySelector('[data-reserva-plano-resultado]').textContent.includes('504') && document.querySelector('[data-reserva-plano-resultado]').textContent.includes('42%')"));
  await preencher('[data-reserva-plano=data]', "2027-01-01"); assert(await avaliar("document.querySelector('[data-reserva-plano-resultado]').textContent.includes('900') && document.querySelector('[data-reserva-plano-resultado]').textContent.includes('75%')"));
  await detalhe("Simular o diferencial de um canal"); await preencher('[data-diferencial-plano=vendas]', "10000");
  assert(await avaliar("document.querySelector('[data-diferencial-plano-resultado]').textContent.includes('5%') && document.querySelector('[data-diferencial-plano-resultado]').textContent.includes('60')"), "A categoria Elite não altera o diferencial do Diretor");
  await detalhe("Simular as condições do bónus de 50 €");
  for (const [id, valor] of Object.entries({ adesao: "2027-01-01", reservasTP30: "5000", reservasProprias365: "10000", checkoutsTP: "4999", checkoutsProprios: "10000" })) await preencher(`[data-bonus-plano="${id}"]`, valor);
  assert(await avaliar("document.querySelector('[data-bonus-plano-resultado]').textContent.includes('faltam')"));
  await preencher('[data-bonus-plano=checkoutsTP]', "5000"); assert(await avaliar("document.querySelector('[data-bonus-plano-resultado]').textContent.includes('50 €')"));
  await preencher('[data-plano-campo=patamar]', "Coordenador"); await preencher('[data-plano-campo=fator]', "2");
  await cdp("Emulation.setFocusEmulationEnabled", { enabled: true });
  await avaliar("document.querySelector('[data-plano-grafico=\"1\"]').scrollIntoView({block:'center'});document.querySelector('[data-plano-grafico=\"1\"]').focus({preventScroll:true})");
  await esperar(() => avaliar("document.querySelector('[data-plano-carreira-2027] [role=tooltip]')?.textContent.includes('1800')"), "O gráfico não mostrou o valor ao focar o ciclo.");
  await preencher('[data-plano-campo=margem]', "10");
  await esperar(() => avaliar("document.querySelector('[data-plano-carreira-2027] [role=tooltip]')?.textContent.includes('1500')"), "O valor exato não acompanhou os ajustes.");
  await preencher('[data-plano-campo=fator]', "-1"); assert(await avaliar("!!document.querySelector('[data-plano-carreira-2027] [role=alert]')"));
  await preencher('[data-plano-campo=fator]', "1"); assert.equal(await avaliar("document.querySelector('[data-plano-pontos=\"0\"]').value"), "1250");
  await avaliar("document.querySelector('[data-plano-carreira-2027]').scrollIntoView({block:'start'})");
  const pc = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "plano-carreira-2027-pc.png"), Buffer.from(pc.data, "base64"));
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert(await avaliar("document.documentElement.scrollWidth<=innerWidth+1"), "O plano excede a largura do telemóvel");
  const movel = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "plano-carreira-2027-mobile.png"), Buffer.from(movel.data, "base64"));
  indisponivel = true; await avaliar("window.dispatchEvent(new Event('focus'))");
  await esperar(() => avaliar("document.querySelector('[data-plano-carreira-2027] [role=alert]')?.textContent.includes('temporariamente')"), "A falha de consulta não apareceu.");
  assert.equal(await avaliar("document.querySelector('[data-plano-pontos=\"0\"]').value"), "1250", "Erros preservam os dados e o cenário");
  indisponivel = false; await clicar("Atualizar plano"); await esperar(() => avaliar("!document.querySelector('[data-plano-carreira-2027] [role=alert]')"), "Não recuperou a consulta.");
  recusar = true; await avaliar("window.dispatchEvent(new Event('focus'))");
  await esperar(() => avaliar("!document.querySelector('[data-plano-carreira-2027]')"), "A recusa não retirou os dados privados."); recusar = false;
  await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=negocio&vista=patamar" });
  await esperar(() => avaliar("document.querySelector('#titulo-detalhe-jornada')?.textContent.includes('Diretor')"), "O acesso direto ao próximo patamar deixou de funcionar.");
  assert.equal(await avaliar("document.querySelector('[aria-label=\"Vista do negócio\"] [aria-pressed=true]').textContent"), "Via liderança");
  await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=incentivos" });
  await esperar(() => avaliar("!!document.querySelector('[data-incentivos]')"), "A secção Incentivos não abriu.");
  assert.equal(await avaliar("document.querySelector('#conteudo-nova-area').innerText.replace(/\\s*Nova área (de consultor|em construção[^]*)$/,'').trim()"), "Os novos incentivos serão anunciados em breve.", "Os TPs só veem a frase");
  const incentivosPC = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "incentivos-pc.png"), Buffer.from(incentivosPC.data, "base64"));
  const leiturasAntesCalculadoras = leiturasPlano;
  await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=calculadoras" });
  await esperar(() => avaliar("!!document.querySelector('#calculadora-pontos-virtuais')&&!!document.querySelector('#calculadora-objetivo')"), "As três calculadoras anteriores não foram recuperadas.");
  assert.equal(leiturasPlano, leiturasAntesCalculadoras, "As calculadoras manuais não precisam do perfil privado");
  assert.equal(await avaliar("!!document.querySelector('#objetivo-patamar')"), false, "A calculadora de 80 € e um ponto por TP foi retirada do piloto");
  await preencher('#virtual-faturacao', "15400"); await preencher('#virtual-atuais', "777"); await preencher('#virtual-patamar', "20");
  await avaliar("document.querySelector('#calculadora-pontos-virtuais button[type=submit]').click()"); await preencher('#virtual-meses', "2");
  assert(await avaliar("document.querySelector('#calculadora-pontos-virtuais').textContent.replace(/\\s/g,'').includes('7700,00')"), "A conversão aproximada e o planeamento mensal mantêm a regra anterior");
  await preencher('#venda-faturacao', "10000");
  assert(await avaliar("document.querySelector('#calculadora-venda [role=status]').textContent.includes('720')"));
  await avaliar("document.querySelector('#calculadora-venda details').open=true");
  await preencher('#venda-plano-patamar', "Coordenador");
  assert.equal(await avaliar("document.querySelector('#venda-percentagem').value"), "67");
  assert(await avaliar("document.querySelector('#calculadora-venda [role=status]').textContent.includes('804')"));
  await preencher('#venda-plano-categoria', "elite");
  assert(await avaliar("document.querySelector('#calculadora-venda [role=status]').textContent.includes('900')"));
  assert(await avaliar("document.querySelector('#calculadora-venda [role=status]').textContent.includes('6,00')"), "A taxa de comissão não altera os pontos estimados");
  await preencher('#venda-plano-data', "2026-12-31");
  assert.equal(await avaliar("document.querySelector('#venda-percentagem').value"), "37", "A reserva anterior mantém a taxa antiga");
  await preencher('#venda-percentagem', "40,5");
  assert(await avaliar("document.querySelector('#calculadora-venda [role=status]').textContent.includes('486')"), "A percentagem continua editável, com vírgula");
  await preencher('#venda-faturacao', ""); assert(await avaliar("document.querySelector('#calculadora-venda [role=status]').textContent.includes('—')"));
  await preencher('#venda-faturacao', "10000");
  const objetivoTexto = "document.querySelector('#calculadora-objetivo [role=status]').textContent.replace(/\\s/g,'')";
  assert((await avaliar(objetivoTexto)).includes('6944,45'));
  assert.equal(await avaliar("document.querySelector('#objetivo-incluir-bonus').checked"), false);
  await avaliar("document.querySelector('#objetivo-incluir-bonus').click()");
  assert((await avaliar(objetivoTexto)).includes('6250,00'));
  assert.equal(await avaliar("document.querySelector('#calculadora-objetivo [role=status] > div:nth-child(2) strong').textContent"), "1");
  assert.equal(await avaliar("document.querySelector('#calculadora-objetivo').textContent.includes('Valor dos pontos dos TPs')"), false);
  await preencher('#objetivo-tps', "50"); assert.equal(await avaliar("document.querySelector('#objetivo-vendas').value"), "50");
  assert.equal(await avaliar("document.querySelector('#calculadora-objetivo [role=status] > div:nth-child(2) strong').textContent"), "5");
  assert((await avaliar(objetivoTexto)).includes('3472,23'));
  await preencher('#objetivo-vendas', "80"); assert.equal(await avaliar("document.querySelector('#objetivo-tps').value"), "20");
  assert((await avaliar(objetivoTexto)).includes('5555,56'));
  await preencher('#objetivo-margem', "0"); assert(await avaliar("!!document.querySelector('#calculadora-objetivo [role=alert]')"));
  await preencher('#objetivo-margem', "12");
  await avaliar("document.querySelector('#objetivo-incluir-bonus').click()");
  assert.equal(await avaliar("document.querySelector('#objetivo-tps').value"), "0");
  assert((await avaliar(objetivoTexto)).includes('6944,45'));
  await avaliar("document.querySelector('#calculadora-objetivo details').open=true");
  await preencher('#objetivo-plano-data', "2026-12-31");
  assert.equal(await avaliar("document.querySelector('#objetivo-percentagem').value"), "30");
  assert((await avaliar(objetivoTexto)).includes('13888,89'));
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await avaliar("document.querySelector('#calculadora-venda').scrollIntoView({block:'start'})");
  const calculadorasPC = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "calculadoras-restauradas-pc.png"), Buffer.from(calculadorasPC.data, "base64"));
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert(await avaliar("document.documentElement.scrollWidth<=innerWidth+1"), "As calculadoras excedem a largura do telemóvel");
  const calculadorasMovel = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); await writeFile(join(tmpdir(), "calculadoras-restauradas-mobile.png"), Buffer.from(calculadorasMovel.data, "base64"));
  // Com o dashboard aberto a todos, já não há uma vista anterior a preservar.
  if (!dashboard2027ParaTodos()) {
  const leiturasAntes = leiturasPlano;
  await avaliar("localStorage.setItem('backoffice-consultor-email','outra@example.test')"); await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=negocio" });
  await esperar(() => avaliar("!![...document.querySelectorAll('button')].find(b=>b.textContent==='Projeções')"), "A vista da outra conta não abriu.");
  assert.equal(await avaliar("!![...document.querySelectorAll('button')].find(b=>b.textContent==='Via comercial')"), false);
  assert.deepEqual(await avaliar("[...document.querySelectorAll('[aria-label=\"Vista do negócio\"] button')].map(b=>b.textContent)"), ["Mapas", "Projeções", "Próximo patamar"]);
  await clicar("Projeções"); await esperar(() => avaliar("[...document.querySelectorAll('h3')].some(h=>h.textContent==='Comissões totais')"), "A vista anterior das restantes contas não foi preservada.");
  assert.equal(leiturasPlano, leiturasAntes); assert.equal(JSON.stringify(dadosMapa), snapshot);
  assert.equal(await avaliar("document.querySelector('#menu-nova-area').textContent.includes('Incentivos')"), false, "A versão atual não muda");
  await cdp("Page.navigate", { url: base + "/consultor/nova-area?seccao=calculadoras" });
  await esperar(() => avaliar("!!document.querySelector('#objetivo-patamar')"), "As calculadoras anteriores das outras contas foram alteradas.");
  }
  assert(chamadas.every(c => !["guardar", "iniciar", "periodo", "concluir"].includes(c.corpo.acao)), "Nenhuma simulação escreve ou inicia percursos"); assert.deepEqual(erros, []);
  console.log("OK Chrome: Plano 2027 só no piloto, patamar real, ciclos e descida, margem/fator/custos, reserva antiga preservada, diferencial sem categoria comercial, bónus com quatro condições, valores interativos, rascunhos, PC/telemóvel, falhas e recusa, outras contas preservadas. Sem BD ou envios.");
} catch (e) { console.error({ erros, foco: ws?.readyState === WebSocket.OPEN ? await avaliar("({ativo:document.activeElement?.outerHTML.slice(0,400),focado:document.hasFocus(),grafico:document.querySelector('[data-plano-grafico=\"1\"]')?.getBoundingClientRect().toJSON(),tooltip:document.querySelector('[role=tooltip]')?.textContent})").catch(() => null) : null }); throw e; }
finally {
  if (ws?.readyState === WebSocket.OPEN) { try { await cdp("Browser.close"); } catch {} ws.close(); }
  for (const p of pendentes.values()) { clearTimeout(p.timer); p.resolve({}); } pendentes.clear(); servidor?.kill(); chrome?.kill();
  const alvo = resolve(perfil); if (dirname(alvo) === resolve(tmpdir()) && basename(alvo).startsWith("codex-plano-2027-")) await rm(alvo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
