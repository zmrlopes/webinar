import "./_piloto";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {db, fecharDb} from "../src/lib/db";
import {EMAIL_PAINEL_DEMONSTRACAO} from "../src/lib/demo";
import {EMAIL_PILOTO_NOVA_AREA, destinoEntradaNovaArea, ehContaPilotoNovaArea, linkAreaAtual, podeVerNovaArea} from "../src/lib/consultor-nova-area";
import {chaveProgressoLocalPrimeirosPassos, lerProgressoLocalPrimeirosPassos} from "../src/lib/primeiros-passos";
import {CONFIG_BF, hojeBF, periodoBF, type InscricaoBF} from "../src/lib/blackfriday";
import {POST as entrada} from "../app/api/consultor/nova-area/route";
import {POST as bingo} from "../app/api/consultor/nova-area/blackfriday/route";
import {POST as adminBingo} from "../app/api/consultor/blackfriday-equipa/route";
import {POST as importar, PATCH as marcar} from "../app/api/consultor/nova-area/progresso/route";
import {acessoReservas} from "../src/lib/reservas-servidor";

const ana = EMAIL_PILOTO_NOVA_AREA, demo = EMAIL_PAINEL_DEMONSTRACAO, tp = "tp-da-ana@example.com", outro = "outra-equipa@example.com", semEquipa = "sem-equipa@example.com";
const pedido = (corpo: unknown) => new Request("http://localhost/api", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(corpo)});
const normalizado = ` ${ana.toUpperCase()} `;
assert(podeVerNovaArea(ana)); assert(podeVerNovaArea(normalizado)); assert(podeVerNovaArea(demo));
// Publicação geral: qualquer email passa a verificação rápida; o servidor confirma a equipa.
for (const email of [tp, outro]) { assert(podeVerNovaArea(email)); assert(!ehContaPilotoNovaArea(email)); }
for (const email of ["", "__proto__"]) assert(!podeVerNovaArea(email));
assert(ehContaPilotoNovaArea(normalizado)); assert(ehContaPilotoNovaArea(demo));
assert.equal(destinoEntradaNovaArea(normalizado,""),"/consultor/nova-area");
assert.equal(destinoEntradaNovaArea(ana,"?area=atual"),"/consultor/nova-area","A versão antiga já não pode ser aberta");
for (const email of [demo,tp]) {
  assert.equal(destinoEntradaNovaArea(email,"",true),"/consultor/nova-area","Os consultores da equipa entram na nova área por defeito");
  assert.equal(destinoEntradaNovaArea(email,"?area=atual",true),"/consultor/nova-area");
}
assert.equal(destinoEntradaNovaArea(outro,"",false),null,"Quem não é da equipa não recebe acesso");
for (const email of [ana,demo,tp]) assert.equal(linkAreaAtual(email),"/consultor/nova-area");
const local = new Map<string,string>([["consultor-nova-area:primeiros-passos:v2","[1,3,4]"]]);
const armazenamento = {getItem:(chave:string)=>local.get(chave)??null};
assert.deepEqual(lerProgressoLocalPrimeirosPassos(ana,armazenamento),[],"Não importa marcas de demonstração para a Ana");
assert.deepEqual(lerProgressoLocalPrimeirosPassos(demo,armazenamento),[1,3,4]);
local.set(chaveProgressoLocalPrimeirosPassos(ana),"[2,4]");
assert.deepEqual(lerProgressoLocalPrimeirosPassos(normalizado,armazenamento),[2,4]);
assert.deepEqual(lerProgressoLocalPrimeirosPassos(demo,armazenamento),[1,3,4]);
local.set(chaveProgressoLocalPrimeirosPassos(demo),"[]");
assert.deepEqual(lerProgressoLocalPrimeirosPassos(demo,armazenamento),[],"Não recupera marcas antigas que já foram desmarcadas");
assert.deepEqual(lerProgressoLocalPrimeirosPassos(ana,{getItem:()=>{throw Error("bloqueado");}}),[]);

async function main() {
  process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
  const pool=db(), originalQuery=pool.query, originalConnect=pool.connect, originalFetch=globalThis.fetch;
  const dados=new Map<string,unknown>();
  const progresso=(email:string,versao=2)=>`consultor:primeiros-passos:${email}:v${versao}`;
  const reserva=(email:string):InscricaoBF=>({id:randomUUID(),email,nome:email,casa:0,referencia:randomUUID(),valorCentimos:500000,dataReserva:hojeBF(),curinga:true,estado:"pendente",enviadoEm:new Date().toISOString(),ficheiroNome:"prova.pdf",ficheiroTipo:"application/pdf",hash:randomUUID(),revisoes:[]});
  const pessoal=reserva(ana), equipa=reserva(tp), exterior=reserva(outro);
  const periodo=periodoBF(CONFIG_BF,hojeBF());
  const faturacao={valor:345678,periodo:CONFIG_BF.periodoFaturacao,...periodo,atualizadoEm:new Date().toISOString()};
  dados.set("blackfriday:2026:config",CONFIG_BF);
  dados.set(`blackfriday:2026:faturacao:${ana}`,faturacao);
  dados.set("blackfriday:2026:faturacao",{...faturacao,valor:987654});
  for(const r of [pessoal,equipa,exterior]) {
    dados.set(`blackfriday:2026:reserva:${r.id}`,r);
    dados.set(`blackfriday:2026:ficheiro:${r.id}`,{base64:Buffer.from("%PDF-teste").toString("base64")});
  }
  dados.set("blackfriday:2026:simulacao:reserva:preservar",{teste:true});
  dados.set(progresso(ana,1),[1,3,4]); dados.set(progresso(demo),[1,2,3,4,5,6,7]);
  let escritas=0;
  pool.query=(async(sql:string,args:unknown[]=[])=>{
    const texto=sql.trim(), chave=String(args[0]);
    if (/^(begin|commit|rollback)/.test(texto)||texto.includes("pg_advisory_xact_lock")) return {rows:[]};
    if(texto.startsWith("with recursive descendentes")) return {rows:[{email:tp}]};
    if(texto.startsWith("with recursive arvore")) return {rows:[{total:"1",ativos:"1",entradas:"1"}]};
    if(texto.startsWith("with recursive ascendentes")) return {rows:[{email:ana}]};
    if(texto.includes("select membro.nome")) return {rows:chave===ana?[{nome:"Ana Custódia",upline_email:demo,upline_nome:"Mentor",nivel:"MASTER",pontos:"120",atualizado_em:new Date("2026-11-17T10:00:00Z")}]:chave===tp||chave===outro?[{nome:"TP",upline_email:ana,upline_nome:"Ana Custódia",nivel:"JUNIOR",pontos:"2",atualizado_em:new Date("2026-11-17T10:00:00Z")}]:[]};
    if(texto.startsWith("select nome from equipa_afiliados")) return {rows:[ana,demo,tp,outro].includes(chave)?[{nome:chave===ana?"Ana Custódia":"TP"}]:[]};
    if(texto.includes("select referencia from links_consultor")) return {rows:[{referencia:"ana-custodia"}]};
    if(texto.startsWith("select r.valor")) {
      const r=dados.get(chave) as InscricaoBF|undefined, ficheiro=dados.get(String(args[1])) as {base64:string}|undefined;
      return {rows:r&&ficheiro&&(!args[2]||r.email===args[2])?[{valor:structuredClone(r),base64:ficheiro.base64}]:[]};
    }
    if(texto.startsWith("select chave, valor")&&texto.includes("any")) return {rows:(args[0] as string[]).filter(k=>dados.has(k)).map(k=>({chave:k,valor:structuredClone(dados.get(k))}))};
    if(texto.startsWith("select valor from dashboard_config where starts_with")) {
      const rows=[...dados.entries()].filter(([k,v])=>k.startsWith(chave)&&(!args[1]||(v as InscricaoBF).email===args[1])&&(!args[2]||(args[2] as string[]).includes((v as InscricaoBF).email)));
      return {rows:rows.map(([,valor])=>({valor:structuredClone(valor)}))};
    }
    if(texto.startsWith("select valor from dashboard_config where chave = $1")) return {rows:dados.has(chave)?[{valor:structuredClone(dados.get(chave))}]:[]};
    if(texto.startsWith("update dashboard_config")) {escritas++;dados.set(chave,JSON.parse(String(args[1])));return {rows:[]};}
    if(texto.startsWith("insert into dashboard_config")) {
      escritas++;
      if(typeof args[2]==="boolean") {
        const atual=(dados.get(chave)??[]) as number[];
        dados.set(chave,[...atual.filter(n=>n!==args[1]),...(args[2]?[Number(args[1])]:[])].sort());
      } else if(!dados.has(chave)) dados.set(chave,JSON.parse(String(args[1])));
      return {rows:[{valor:structuredClone(dados.get(chave))}]};
    }
    if(texto.startsWith("select")||texto.startsWith("with")) return {rows:[]};
    throw Error("Consulta inesperada: "+texto.slice(0,100));
  }) as typeof pool.query;
  pool.connect=(async()=>({query:pool.query,release:()=>{}})) as unknown as typeof pool.connect;
  globalThis.fetch=(async()=>{throw Error("Os testes não podem chamar serviços externos");}) as typeof fetch;
  try {
    const antes=structuredClone(dados);
    const entradaAna=await entrada(pedido({email:normalizado})); assert.equal(entradaAna.status,200);
    const pagina=await entradaAna.json();
    assert.equal(pagina.nome,"Ana Custódia"); assert.equal(pagina.linkPartilha,"http://localhost/ana-custodia");
    assert.equal(pagina.jornada.patamarAtual,"Master"); assert.equal(pagina.jornada.pontos,120); assert.equal(pagina.jornada.faltam,130);
    assert.deepEqual(pagina.upline,{nome:"Mentor",email:demo},"Carrega o perfil completo, em vez dos dados vazios de Admin");
    assert.deepEqual(pagina.primeirosPassos,{feitos:[],guardado:true},"Começa aqui voltou a ser exclusivo da conta de teste");
    assert.equal(pagina.linkGrupoWelcomeAboard,"https://chat.whatsapp.com/CDFcyL0eYXc0kVl8Fp7XMK");
    assert.equal(pagina.acessoBlackfriday,true);
    const entradaTp=await entrada(pedido({email:tp})); assert.equal(entradaTp.status,200,"A nova área está aberta aos consultores da equipa");
    const paginaTp=await entradaTp.json(); assert.equal(paginaTp.nome,"TP"); assert.equal(paginaTp.acessoBlackfriday,true);
    assert.equal(paginaTp.jornada.pontos,2); assert.equal(paginaTp.jornada.faltam,13,"Cada conta recebe apenas a própria jornada");
    const entradaOutro=await entrada(pedido({email:outro})); assert.equal(entradaOutro.status,200);
    assert.equal((await entradaOutro.json()).acessoBlackfriday,true,"O BLACKFRIDAY aparece também fora das equipas com meta própria");
    assert.equal((await entrada(pedido({email:semEquipa}))).status,403);
    assert.equal(await acessoReservas(normalizado),ana);
    assert.equal(await acessoReservas(tp),tp);
    await assert.rejects(()=>acessoReservas(semEquipa),/equipa/);
    const real=await bingo(pedido({email:ana,acao:"consultar"})); assert.equal(real.status,200);
    const cartao=await real.json();
    assert.equal(cartao.metaEquipa.meta,1500000); assert.equal(cartao.metaEquipa.faturacao.valor,faturacao.valor);
    assert.deepEqual(cartao.inscricoes,[pessoal]); assert.equal(cartao.simulacao,false);
    const geral=await bingo(pedido({email:outro,acao:"consultar"})); assert.equal(geral.status,200,"Qualquer consultor da equipa pode abrir o bingo");
    const cartaoGeral=await geral.json();
    assert.deepEqual(cartaoGeral.inscricoes,[exterior],"O novo acesso mantém apenas as reservas da própria conta");
    assert.equal(cartaoGeral.metaEquipa,undefined,"Sem meta própria, mantém a meta geral existente");
    assert.equal(cartaoGeral.simulacao,false);
    assert.equal((await bingo(pedido({email:semEquipa,acao:"consultar"}))).status,403);
    assert.equal((await bingo(pedido(null))).status,403);
    for(const acao of ["consultar","enviar","comprovativo","limpar-simulacao"]) assert.equal((await bingo(pedido({email:outro,acao,simulacao:true,id:exterior.id}))).status,403);
    assert.equal((await bingo(pedido({email:outro,acao:"comprovativo",id:exterior.id}))).status,200);
    assert.equal((await bingo(pedido({email:outro,acao:"comprovativo",id:pessoal.id}))).status,404);
    for(const acao of ["consultar","enviar","comprovativo","limpar-simulacao"]) assert.equal((await bingo(pedido({email:ana,acao,simulacao:true,id:pessoal.id}))).status,403);
    const prova=await bingo(pedido({email:ana,acao:"comprovativo",id:pessoal.id}));
    assert.equal(prova.status,200); assert.equal(await prova.text(),"%PDF-teste");
    assert.equal((await bingo(pedido({email:ana,acao:"comprovativo",id:equipa.id}))).status,404);
    const admin=await adminBingo(pedido({email:ana,acao:"listar"})); assert.equal(admin.status,200);
    const painel=await admin.json(); assert.equal(painel.reservas.length,2); assert.equal(painel.meta,1500000);
    assert.deepEqual(painel.estatisticas,{total:1,ativos:1,entradasEsteAno:1});
    assert.equal((await adminBingo(pedido({email:tp,acao:"listar"}))).status,403);
    assert.equal((await adminBingo(pedido({email:demo,acao:"listar"}))).status,403);
    assert.equal((await adminBingo(pedido({email:ana,acao:"rever",id:exterior.id,estado:"aprovada",motivo:""}))).status,403);
    assert.equal(escritas,0); assert.deepEqual(dados,antes,"A migração e as consultas não reescrevem reservas, ficheiros ou progresso");
    const revisao=await adminBingo(pedido({email:ana,acao:"rever",id:equipa.id,estado:"aprovada",motivo:""}));
    assert.equal(revisao.status,200);
    const depois=await revisao.json(); assert.deepEqual(depois.estatisticas,painel.estatisticas,"A revisão mantém os indicadores necessários ao painel");
    const aprovada=depois.reservas.find((r:InscricaoBF)=>r.id===equipa.id);
    assert.equal(aprovada.estado,"aprovada"); assert.equal(aprovada.enviadoEm,equipa.enviadoEm); assert.equal(aprovada.revisoes.length,1);
    assert.deepEqual(dados.get(`blackfriday:2026:ficheiro:${equipa.id}`),antes.get(`blackfriday:2026:ficheiro:${equipa.id}`));
    assert.deepEqual(dados.get("blackfriday:2026:simulacao:reserva:preservar"),{teste:true});
    assert.equal((await importar(pedido({email:ana,versao:2,feitos:[1,3,4]}))).status,403,"Começa aqui ficou exclusivo da conta de teste");
    assert.equal((await marcar(pedido({email:ana,versao:2,passo:3,concluido:true}))).status,403);
    assert.equal(dados.has(progresso(ana)),false,"Sem escrita para quem já não tem acesso");
    assert.deepEqual(dados.get(progresso(ana,1)),[1,3,4],"O registo antigo da Ana mantém-se intacto");
    assert.equal((await importar(pedido({email:demo,versao:2,feitos:[1,2,3,4,5]}))).status,200,"A conta de teste mantém o acesso");
    assert.deepEqual(dados.get(progresso(demo)),[1,2,3,4,5,6,7],"Reabrir uma aba não substitui o progresso já importado");
    assert.equal((await marcar(pedido({email:demo,versao:2,passo:1,concluido:false}))).status,200);
    assert.deepEqual(dados.get(progresso(demo)),[2,3,4,5,6,7]);
    assert.equal((await importar(pedido({email:semEquipa,versao:2,feitos:[]}))).status,403);
    console.log("OK: área única e BLACKFRIDAY para toda a equipa, Começa aqui de volta exclusivo da conta de teste, fora da equipa bloqueado, reservas e comprovativos privados, metas gerais e próprias preservadas, simulação exclusiva de teste e histórico intacto. Sem rede nem dados reais alterados.");
  } finally {pool.query=originalQuery;pool.connect=originalConnect;globalThis.fetch=originalFetch;await fecharDb();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
