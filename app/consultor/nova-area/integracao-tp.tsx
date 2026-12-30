"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { COMPETENCIAS_INTEGRACAO, ESTADOS_TAREFA_INTEGRACAO, EXERCICIO_INTEGRACAO, MODELO_INTEGRACAO, REGRA_INTEGRACAO,
  type EstadoTarefaIntegracao, type PedidoIntegracao, type ReuniaoIntegracao, type TarefaIntegracao } from "@/lib/integracao-tp";
import type { DadosFichaIntegracao, DadosListaIntegracao } from "@/lib/integracao-tp-servidor";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "@/lib/demo";
import { LINK_CURSO_TRAVEL_PARTNER } from "@/lib/consultor-nova-area";
import type { SeccaoNovaArea } from "@/lib/consultor-navegacao";
import { CHECKS_TP_MENTOR, ETAPAS_MENTOR } from "@/lib/mentor-checklist";
import { usePainelPiloto } from "./use-painel-piloto";
import { PercursoIndividualPainel } from "./percursos-individuais";
import { AcompanhamentoOnboarding } from "./onboarding-acompanhamento";
import s from "./integracao-tp.module.css";
import { CentralIntervencao, PlanoOrientado } from "./plano-orientado";
import { tarefaOrientada } from "@/lib/integracao-orientada";

const formatar = (v: string | null | undefined) => v ? new Date(v.length === 10 ? `${v}T12:00:00Z` : v).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", ...(v.length > 10 ? { timeStyle: "short" as const } : {}) }) : "Sem registo";
const normalizar = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
type Enviar = (acao: string, dados: Record<string, unknown>, revisao?: number) => Promise<DadosFichaIntegracao | null>;
const api = (admin: boolean) => admin ? "/api/admin/integracao" : "/api/consultor/nova-area/integracao";
function Selo({ resumo }: { resumo: DadosFichaIntegracao["resumo"] }) { return <span className={s.estado} data-cor={resumo.cor}>{resumo.estado}</span>; }
function Campo({ nome, titulo, valor = "", tipo = "text", obrigatorio = true, max = 2000, children }: { nome: string; titulo: string; valor?: string; tipo?: string; obrigatorio?: boolean; max?: number; children?: ReactNode }) {
  return <label>{titulo}{children ?? (tipo === "textarea" ? <textarea name={nome} defaultValue={valor} required={obrigatorio} maxLength={max} /> : <input type={tipo} name={nome} defaultValue={valor} required={obrigatorio} maxLength={max} />)}</label>;
}
function Formulario({ dados, enviar, acao, extra = {}, children, botao = "Guardar", guardar, aoGuardar }: { dados: DadosFichaIntegracao; enviar: Enviar; acao: string; extra?: Record<string, unknown>; children: ReactNode; botao?: string; guardar: boolean; aoGuardar?: () => void }) {
  // Só prende a revisão quando se começa a editar, preservando rascunhos perante atualizações.
  const [revisao, setRevisao] = useState<number | null>(null);
  const [versaoCampos, setVersaoCampos] = useState(0);
  async function submeter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const formulario = e.currentTarget, campos = new FormData(formulario), corpo: Record<string, unknown> = { ...extra };
    campos.forEach((valor, nome) => { corpo[nome] = valor; });
    for (const nome of ["formacaoId", "mentor"]) if (corpo[nome] === "") corpo[nome] = null;
    formulario.querySelectorAll<HTMLInputElement>('input[type="checkbox"][name]').forEach(check => { corpo[check.name] = check.checked; });
    const novos = await enviar(acao, corpo, revisao ?? dados.estado.revisao);
    if (novos) { setRevisao(null); setVersaoCampos(v => v + 1); aoGuardar?.(); }
  }
  return <form className={s.formulario} onInput={() => setRevisao(v => v ?? dados.estado.revisao)} onSubmit={e => void submeter(e)}>
    {revisao !== null && revisao !== dados.estado.revisao && <p className={s.aviso}>A ficha tem informação mais recente. <button type="button" className={s.secundario} onClick={() => { setRevisao(null); setVersaoCampos(v => v + 1); }}>Recarregar campos com a última versão</button></p>}
    <fieldset disabled={guardar} key={versaoCampos}>{children}<button disabled={guardar}>{botao}</button></fieldset>
  </form>;
}

export function IntegracoesMentor({ email, admin = false }: { email?: string; admin?: boolean }) {
  const { dados, erro, aCarregar, carregar } = usePainelPiloto<DadosListaIntegracao>(api(admin), email, { acao: "listar" });
  const [selecionado, setSelecionado] = useState<string | null>(() => typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tp") : null), [pesquisa, setPesquisa] = useState("");
  const [filtro, setFiltro] = useState("ativos"), [estado, setEstado] = useState(""), [mentor, setMentor] = useState(""), [prazo, setPrazo] = useState("");
  const [vistaMentor, setVistaMentor] = useState(false);
  const posicao = useRef(0), titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (selecionado && dados && !(email === demo && selecionado === demo) && !dados.membros.some(m => m.email === selecionado)) setSelecionado(null); }, [dados, selecionado, email]);
  if (!admin && email !== demo && !dados?.ativo) return null;
  const membros = dados?.membros ?? [], visiveis = membros.filter(m => normalizar(`${m.nome} ${m.email}`).includes(normalizar(pesquisa))
    && (!estado || m.resumo.cor === estado) && (!mentor || m.mentor === mentor) && (!prazo || !!m.resumo.prazo && m.resumo.prazo <= prazo)
    && (filtro === "todos" || (filtro === "ativos" ? ["novo", "ativo", "ajuda", "atrasado"].includes(m.resumo.cor) : filtro === "novos" ? m.resumo.cor === "novo" : filtro === "concluidos" ? m.resumo.cor === "concluido" : filtro === "historico" ? m.historico || !m.ativo || m.resumo.cor === "pausado" : m.missaoAtiva || m.coreAtivo)))
    .sort((a, b) => a.resumo.prioridade - b.resumo.prioridade || (a.resumo.prazo ?? "9999").localeCompare(b.resumo.prazo ?? "9999") || (b.dataRegisto ?? "").localeCompare(a.dataRegisto ?? ""));
  if (selecionado) return <FichaIntegracao key={selecionado} email={email} admin={admin} tpEmail={selecionado} aoVoltar={() => {
    setSelecionado(null); void carregar(); requestAnimationFrame(() => { titulo.current?.focus({ preventScroll: true }); window.scrollTo(0, posicao.current); });
  }} />;
  return <section className={s.raiz} aria-labelledby="titulo-integracoes">
    <h2 id="titulo-integracoes" ref={titulo} tabIndex={-1}>{admin ? "Acompanhamento dos mentores" : "Tenho um novo TP, e agora?"}</h2>
    <p>Escolhe uma pessoa para ver o próximo passo, as reuniões e o plano de integração.</p>
    <CentralIntervencao membros={membros} abrir={tp => { posicao.current = window.scrollY; setSelecionado(tp); }} />
    <div className={s.resumo}><article><strong>{membros.filter(m => ["novo", "ativo", "ajuda", "atrasado"].includes(m.resumo.cor)).length}</strong>Em acompanhamento</article><article><strong>{membros.filter(m => m.resumo.cor === "ajuda").length}</strong>Precisa de ajuda</article><article><strong>{membros.filter(m => m.resumo.cor === "concluido").length}</strong>Integrações concluídas</article></div>
    <div className={s.tabs} aria-label="Filtrar integrações">{[["ativos", "Em acompanhamento"], ["novos", "Novos TPs"], ["concluidos", "Concluídos"], ["percursos", "Missão / Core Rank ativos"], ["historico", "Histórico"], ["todos", "Todos"]].map(([id, nome]) => <button type="button" key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id!)}>{nome}</button>)}</div>
    <div className={s.filtros}><label>Pesquisar TP<input type="search" placeholder="Nome ou email" value={pesquisa} onChange={e => setPesquisa(e.target.value)} /></label><label>Estado<select value={estado} onChange={e => setEstado(e.target.value)}><option value="">Todos</option>{[["novo", "Por começar"], ["ativo", "Em acompanhamento"], ["ajuda", "Precisa de ajuda"], ["atrasado", "Atrasado"], ["pausado", "Pausado"], ["concluido", "Integração concluída"], ["historico", "Histórico anterior"]].map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label><label>Prazo até<input type="date" value={prazo} onChange={e => setPrazo(e.target.value)} /></label>{admin && <label>Mentor<select value={mentor} onChange={e => setMentor(e.target.value)}><option value="">Todos os mentores</option>{[...new Set(membros.flatMap(m => m.mentor ? [m.mentor] : []))].map(m => <option key={m}>{m}</option>)}</select></label>}</div>
    <button type="button" className={s.secundario} onClick={() => void carregar()}>Atualizar lista</button>
    {admin && <div className={s.tabs} aria-label="Vista de gestão"><button type="button" aria-pressed={!vistaMentor} onClick={() => setVistaMentor(false)}>Por TP</button><button type="button" aria-pressed={vistaMentor} onClick={() => setVistaMentor(true)}>Por mentor</button></div>}
    {erro && <p className={s.erro} role="alert">{erro}</p>}{dados?.percursosIndisponiveis && <p className={s.aviso}>A consulta dos percursos ficou incompleta. Atualiza para confirmar a Missão e o Core Rank.</p>}
    {vistaMentor && admin ? <div className={s.lista}>{[...new Set(visiveis.map(m => m.mentor ?? "Por atribuir"))].map(nome => {
      const grupo = visiveis.filter(m => (m.mentor ?? "Por atribuir") === nome);
      return <article className={s.cartao} key={nome}><h3>{nome}</h3><p>{grupo.length} TPs nestes filtros · {grupo.filter(m => m.resumo.cor === "novo").length} por começar</p><p>{grupo.filter(m => ["preparacao", "reuniao-1"].includes(m.resumo.seguinte ?? "")).length} primeiras reuniões por concluir</p><p>{grupo.filter(m => m.resumo.cor === "ajuda").length} pedidos de ajuda · {grupo.filter(m => m.resumo.cor === "concluido").length} integrações concluídas</p><p>{grupo.reduce((n, m) => n + m.resumo.tarefasAtrasadasMentor, 0)} tarefas do mentor / conjuntas fora do prazo · {grupo.reduce((n, m) => n + m.resumo.acoesSemRevisao, 0)} revisões por confirmar</p><div className={s.acoes}>{grupo.map(m => <button type="button" key={m.email} onClick={() => { posicao.current = window.scrollY; setSelecionado(m.email); }}>Abrir ficha de {m.nome}</button>)}</div></article>;
    })}</div> : aCarregar && !dados ? <p role="status">A carregar os teus TPs…</p> : <div className={s.lista}>{visiveis.map(m => <button type="button" className={s.cartao} key={m.email} onClick={() => { posicao.current = window.scrollY; setSelecionado(m.email); }} aria-label={`Abrir ficha de ${m.nome}`}>
      <Selo resumo={m.resumo} /><h3>{m.nome}</h3><small>{m.resumo.dia ? `Dia ${m.resumo.dia} · ` : ""}{m.resumo.concluidas}/7 etapas de integração</small><progress className={s.progresso} value={m.resumo.concluidas} max={7} aria-label={`Integração de ${m.nome}`} />
      <p>{m.resumo.motivo}</p>{m.resumo.proximaReuniao && <small>Próxima reunião: {m.resumo.proximaReuniao.prevista.replace("T", " · ")} · Lisboa</small>}
      {(m.missaoAtiva || m.coreAtivo) && <small>{[m.missaoAtiva ? "Missão 15K ativa" : "", m.coreAtivo ? "Core Rank ativo" : ""].filter(Boolean).join(" · ")}</small>}
      {m.missaoValor !== null && <small>Missão 15K: {new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(m.missaoValor)} / 15.000 € · MyOffice acumulado desde a entrada</small>}
      <small>Última atualização: {formatar(m.atualizadoEm)}</small><strong>Abrir ficha →</strong>
    </button>)}</div>}
    {dados && !visiveis.length && <p>Nenhum TP para estes filtros. Podes pesquisar também em Concluídos e Histórico.</p>}
    <p className={s.nota}>As associações vêm da equipa atual. As datas das reuniões e tarefas são ajustáveis; os check-ins continuam livres.</p>
  </section>;
}

export function FichaIntegracao({ email, admin = false, tpEmail = demo, aoVoltar, abrir }: { email?: string; admin?: boolean; tpEmail?: string; aoVoltar?: () => void; abrir?: (s: SeccaoNovaArea) => void }) {
  const { dados, erro, aCarregar, aGuardar, carregar, executar } = usePainelPiloto<DadosFichaIntegracao>(api(admin), email, { tpEmail });
  const [tab, setTab] = useState("integracao"), [etapaAberta, setEtapaAberta] = useState<string | null | undefined>(undefined), [mensagem, setMensagem] = useState("");
  const pedidos = useRef(new Map<string, PedidoIntegracao>()), cabecalho = useRef<HTMLHeadingElement>(null);
  const etapasAnteriores = useRef<Record<string, { concluidaEm: string | null }>>({});
  useEffect(() => { const parametros = new URLSearchParams(location.search); cabecalho.current?.focus({ preventScroll: parametros.has("painel") || parametros.has("reuniao") }); }, [dados?.conta.email]);
  useEffect(() => {
    if (!dados) return;
    const id = new URLSearchParams(location.search).get("tarefa"), tarefa = dados.estado.tarefas.find(t => t.id === id);
    if (tarefa) { setEtapaAberta(tarefa.etapa); requestAnimationFrame(() => document.getElementById(`tarefa-${tarefa.id}`)?.scrollIntoView({ block: "center" })); }
  }, [dados?.conta.email]);
  useEffect(() => {
    if (!dados) return;
    if (etapaAberta && dados.estado.etapas[etapaAberta]?.concluidaEm && etapasAnteriores.current[etapaAberta] && !etapasAnteriores.current[etapaAberta]?.concluidaEm) setEtapaAberta(dados.resumo.seguinte);
    etapasAnteriores.current = dados.estado.etapas;
  }, [dados?.estado.revisao]);
  const enviar: Enviar = async (acao, payload, revisao = dados?.estado.revisao ?? 0) => {
    const assinatura = JSON.stringify({ acao, payload, revisao }); let pedido = pedidos.current.get(assinatura);
    if (!pedido) { pedido = { acao, dados: payload, revisao, idPedido: crypto.randomUUID() }; pedidos.current.set(assinatura, pedido); }
    const novos = await executar({ acao: "guardar", tpEmail, pedido });
    if (novos) {
      pedidos.current.delete(assinatura); setMensagem("Registo guardado.");
      if (["iniciar", "concluir-etapa", "reabrir-etapa", "reativar"].includes(acao)) setEtapaAberta(acao === "reabrir-etapa" ? String(payload.etapa) : novos.resumo.seguinte);
    }
    return novos;
  };
  if (!dados) return <section className={s.raiz}>{aoVoltar && <button type="button" className={s.secundario} onClick={aoVoltar}>← Voltar aos meus TPs</button>}{aCarregar && !erro ? <p role="status">A abrir a ficha…</p> : <div className={s.erro} role="alert"><p>{erro}</p><button type="button" onClick={() => void carregar()}>Tentar novamente</button></div>}</section>;
  const estado = dados.estado, gestor = dados.papel !== "tp", etapa = etapaAberta === undefined ? dados.resumo.seguinte : etapaAberta;
  const props = { dados, enviar, guardar: aGuardar };
  const euros = (n: number | null | undefined) => n === null || n === undefined ? "Por atualizar" : new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
  return <section className={s.raiz} data-ficha-integracao={tpEmail}>
    {aoVoltar && <button type="button" className={s.secundario} disabled={aGuardar} onClick={aoVoltar}>← Voltar aos meus TPs</button>}
    <header className={s.cabecalho}><Selo resumo={dados.resumo} /><h2 ref={cabecalho} tabIndex={-1}>{dados.conta.nome}</h2><small>{dados.resumo.dia ? `Dia ${dados.resumo.dia} de integração · ` : ""}Mentor: {dados.mentor ?? "Por atribuir"}</small><small>Último registo: {formatar(estado.atualizadoEm)}</small><progress className={s.progresso} aria-label="Etapas de integração concluídas" value={dados.resumo.concluidas} max={7} /><span>{dados.resumo.concluidas} / 7 etapas</span></header>
    {erro && <p className={s.erro} role="alert">{erro}</p>}<p role="status">{aGuardar ? "A guardar…" : mensagem}</p>
    <div className={s.bloco}><strong>Próximo passo</strong><p>{dados.resumo.motivo}</p>{dados.resumo.proximaReuniao && <p>Reunião: {dados.resumo.proximaReuniao.prevista.replace("T", " · ")} · hora de Lisboa</p>}
      {!!dados.resumo.tarefasAtrasadasMentor && <p className={s.pendente}>Mentor / conjunto: {dados.resumo.tarefasAtrasadasMentor} tarefa(s) para rever.</p>}{!!dados.resumo.tarefasAtrasadasTP && <p className={s.pendente}>TP / conjunto: {dados.resumo.tarefasAtrasadasTP} tarefa(s) para rever. Confirmar o estado; não presumir falta de trabalho.</p>}
    </div>
    <nav className={s.tabs} aria-label="Separadores da ficha">{[["geral", "Visão geral"], ["integracao", "Integração"], ["atividade", "Atividade"], ["competencias", "Competências"], ["historico", "Histórico"]].map(([id, nome]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id!)}>{nome}</button>)}</nav>
    {(tab === "integracao" || tab === "geral") && <PlanoOrientado dados={dados} enviar={enviar} ocupado={aGuardar} />}
    {tab === "geral" && <>
      <div className={s.resumo}><article>Integração de 30 dias<strong>{dados.resumo.concluidas} / 7</strong><small>{estado.concluidaEm ? `Concluída em ${formatar(estado.concluidaEm)}` : "Etapas e autonomia de base"}</small></article><article>Missão 15K<strong>{euros(dados.percursos?.missao?.vendas)}</strong><small>{dados.percursos?.missao ? "MyOffice · próprio acumulado desde a entrada; meta de 15.000 €" : "Percurso ainda sem fonte confirmada nesta ficha"}</small></article>{dados.opcaoPlano === "ambos" && <article>Core Rank voluntário<strong>{dados.percursos?.core.inicio ? dados.percursos.core.concluido ? "Concluído" : "Em curso" : "Não iniciado"}</strong><small>5.000 € próprios + 2 novos TPs em 60 dias</small></article>}</div>
      <p className={s.nota}>A integração não exige uma venda. O grupo Onboarding mantém a regra distinta dos 15.000 € próprios importados. Os resultados oficiais e os seus períodos continuam nas fontes MyOffice existentes.</p>
      <div className={s.grelha}>{[
        ["Dashboard e app", "Comunicados, notificações, pesquisa e recursos são a fonte principal de informação. Para instalar a app, usa o menu do navegador no telemóvel.", "comunicados"],
        ["Ferramentas", "Academia e curso inicial, MyOffice e site pessoal; tutoriais, operadores, propostas e reservas. Nunca partilhes palavras-passe ou códigos.", "operadores"],
        ["Formações e eventos", "Consulta o calendário atual para comunidade, Be Expert, Reservas na Prática, Be a Pro, webinars, sessões da Tropa de Elite, Café e Core Rank. Datas, acessos e condições são os do calendário.", "calendario"],
        ["WhatsApp", "A adesão é voluntária. Onboarding e Promoções e Marketing mantêm-se disponíveis; Travel Partner junta-se aos 15.000 € próprios importados. Leaders depende do perfil.", "inicio"],
      ].map(([titulo, texto, destino]) => <article className={s.bloco} key={titulo}><h3>{titulo}</h3><p>{texto}</p>{abrir ? <button type="button" onClick={() => abrir(destino as SeccaoNovaArea)}>Abrir →</button> : <a className={s.ligacao} href={`/consultor/nova-area?seccao=${destino}`}>Abrir →</a>}</article>)}</div>
      <p><a href={LINK_CURSO_TRAVEL_PARTNER} target="_blank" rel="noopener noreferrer">Abrir o curso inicial na Academia ↗</a></p>
      <details className={s.bloco}><summary>Começa aqui · progresso já guardado pelo TP</summary><ul>{CHECKS_TP_MENTOR.map((titulo, i) => <li key={titulo}>{dados.legado.progressoTP.feitos.includes(i + 1) ? "✓ " : "○ "}{titulo}</li>)}</ul><p>Estes indicadores são os registos existentes; não validam reuniões ou competências automaticamente.</p></details>
      {gestor && <MensagemBoasVindas nome={dados.conta.nome} />}
    </>}
    {tab === "integracao" && <>
      {!estado.inicio ? <div className={s.bloco}><h3>{dados.historicoAnterior ? "Reativar o acompanhamento no novo modelo" : "Preparar a integração"}</h3><p>{dados.historicoAnterior ? "Os registos anteriores continuam no Histórico. Escolhe a data e o motivo para começar as novas etapas, preservando o que já foi feito." : "O mentor combina a data de início com o TP. Cada ficha recebe o seu próprio plano."}</p>{gestor ? <Formulario {...props} acao="iniciar" extra={{ historico: dados.historicoAnterior }} botao={dados.historicoAnterior ? "Reativar com data e motivo" : "Iniciar integração"}><Campo nome="inicio" titulo="Data de início acordada" tipo="date" valor={dados.hoje} /><Campo nome="motivo" titulo="Motivo / contexto" tipo="textarea" obrigatorio={dados.historicoAnterior} /></Formulario> : <p>Combina o arranque das etapas com o teu mentor. Podes atualizar o questionário e a atividade no separador Atividade.</p>}</div> : <>
        <p className={s.nota}>{REGRA_INTEGRACAO}</p>
        {MODELO_INTEGRACAO.map((e, i) => {
          const tarefas = estado.tarefas.filter(t => t.etapa === e.id && !tarefaOrientada(estado, t, dados.opcaoPlano).foraCaminho), concluidas = tarefas.filter(t => ["validada", "na"].includes(t.estado)).length, fechado = !!estado.etapas[e.id]?.concluidaEm;
          return <details className={`${s.bloco} ${s.etapa}`} key={e.id} open={etapa === e.id} data-etapa={e.id} data-concluida={fechado}>
            <summary onClick={event => { event.preventDefault(); setEtapaAberta(etapa === e.id ? null : e.id); }}><span>{fechado ? "✓" : i + 1}</span><strong>{e.titulo}</strong><span>{fechado ? "Concluída" : etapa === e.id ? "Em curso" : "Pendente"}</span><small>{concluidas}/{tarefas.length} ações · dia {e.dia}{e.minutos ? ` · ${e.minutos} minutos` : ""}{!fechado && tarefas.find(t => !["validada", "na"].includes(t.estado)) ? ` · A seguir: ${tarefas.find(t => !["validada", "na"].includes(t.estado))!.titulo}` : ""}</small></summary>
            {e.guiao.map(texto => <p key={texto}>{texto}</p>)}
            {e.id === "reuniao-2" && <blockquote>{EXERCICIO_INTEGRACAO}</blockquote>}
            <ul className={s.tarefas}>{tarefas.map(t => <TarefaFicha key={`${t.id}:${t.em ?? ""}`} {...props} tarefa={t} bloqueada={fechado || !!estado.pausada || !!estado.concluidaEm} />)}</ul>
            {gestor && !fechado && !estado.pausada && !estado.concluidaEm && <>
              <NovaTarefaFicha {...props} etapa={e.id} />
              {e.id !== "preparacao" && <ReuniaoFicha key={`${e.id}:${estado.reunioes[e.id]?.prevista ?? "nova"}`} {...props} etapa={e.id} />}
              <button type="button" disabled={aGuardar} onClick={() => void enviar("concluir-etapa", { etapa: e.id })}>Guardar e concluir etapa</button>
            </>}
            {fechado && <><p>Concluída em {formatar(estado.etapas[e.id]?.concluidaEm)} · {estado.etapas[e.id]?.autor}</p>{gestor && <Formulario {...props} acao="reabrir-etapa" extra={{ etapa: e.id }} botao="Reabrir etapa"><Campo nome="motivo" titulo="Motivo da reabertura" tipo="textarea" /></Formulario>}</>}
          </details>;
        })}
        {estado.tarefas.some(t => !["validada", "na"].includes(t.estado)) && <details className={s.bloco}><summary>Ações pendentes · {estado.tarefas.filter(t => !["validada", "na"].includes(t.estado)).length}</summary><ul>{estado.tarefas.filter(t => !["validada", "na"].includes(t.estado)).map(t => <li key={t.id}>{t.titulo} · {t.responsavel === "ambos" ? "TP e mentor" : t.responsavel} · prazo {formatar(t.prazo)}</li>)}</ul></details>}
        {gestor && !estado.concluidaEm && !estado.pausada && <div className={s.bloco}><h3>Concluir integração</h3><p>Requer as sete etapas, as competências de base autónomas e os bloqueios resolvidos. Missão 15K e Core Rank mantêm o seu acompanhamento.</p><button type="button" disabled={aGuardar} onClick={() => void enviar("concluir", {})}>Concluir integração e arquivar</button></div>}
        {gestor && <details className={s.bloco}><summary>{estado.pausada ? "Retomar plano" : estado.concluidaEm ? "Reabrir integração" : "Pausar por acordo"}</summary><Formulario {...props} acao={estado.pausada ? "retomar" : estado.concluidaEm ? "reativar" : "pausar"} botao={estado.pausada ? "Retomar plano" : estado.concluidaEm ? "Reabrir integração" : "Guardar pausa"}><Campo nome="motivo" titulo="Motivo acordado" tipo="textarea" />{!estado.pausada && <Campo nome="revisaoEm" titulo="Data de revisão" tipo="date" valor={dados.hoje} />}</Formulario></details>}
      </>}
    </>}
    {tab === "atividade" && <>{tpEmail === demo ? <PercursoIndividualPainel email={email} admin={admin} abrir={abrir} /> : <div className={s.bloco}><p>Esta ficha conserva a integração. O questionário e o registo individual de atividade permanecem nas contas de teste autorizadas.</p><p>Os dados oficiais dos percursos só aparecem quando estiver disponível a fonte correspondente; ausência de informação não é zero.</p></div>}</>}
    {tab === "competencias" && <>
      <p>Avaliar pela execução observada, com evidência curta. Rever uma tarefa não valida vendas.</p>
      {COMPETENCIAS_INTEGRACAO.map(([id, titulo]) => {
        const c = estado.competencias[id];
        return <details className={s.bloco} key={`${id}:${c?.em ?? ""}`}><summary>{titulo} · {c?.nivel === "autonomo" ? "Autónomo" : c?.nivel === "com-ajuda" ? "Com ajuda" : c?.nivel === "na" ? "Não aplicável" : "Por aprender"}</summary>{c && <><p>{c.evidencia}</p><p>{c.reforco}</p><small>{formatar(c.em)} · {c.autor}</small></>}{gestor && estado.inicio && !estado.concluidaEm && !estado.pausada && <Formulario {...props} acao="competencia" extra={{ id }} botao="Guardar avaliação"><Campo nome="nivel" titulo="Nível"><select name="nivel" defaultValue={c?.nivel ?? "por-aprender"}><option value="por-aprender">Por aprender</option><option value="com-ajuda">Com ajuda</option><option value="autonomo">Autónomo</option>{id === "oportunidade" && <option value="na">Não aplicável</option>}</select></Campo><Campo nome="evidencia" titulo="Evidência ou comentário; obrigatório para autonomia / não aplicável" tipo="textarea" valor={c?.evidencia} obrigatorio={false} /><Campo nome="reforco" titulo="Exercício a reforçar; obrigatório quando precisa de ajuda" tipo="textarea" valor={c?.reforco} obrigatorio={false} /></Formulario>}</details>;
      })}
    </>}
    {tab === "historico" && <>
      <h3>Reuniões e decisões guardadas</h3>{Object.values(estado.reunioes).map(r => <article className={s.bloco} key={r.etapa}><h3>{MODELO_INTEGRACAO.find(e => e.id === r.etapa)?.titulo}</h3><p>{r.estado} · prevista {r.prevista.replace("T", " · ")} · realizada {formatar(r.realizada)}</p><p>{r.resumo}</p><p>Feedback: {r.feedback}</p><p>Ação: {r.acao} · prazo {formatar(r.prazo)} · revisão {formatar(r.revisaoEm)}</p>{r.revisadaEm ? <p>Revisão registada em {formatar(r.revisadaEm)}: {r.revisaoNota}</p> : gestor && r.estado === "realizada" && !estado.pausada && <Formulario {...props} acao="rever-acao" extra={{ etapa: r.etapa }} botao="Registar revisão da ação"><Campo nome="nota" titulo="Resultado da revisão e próximo passo" tipo="textarea" /></Formulario>}</article>)}
      <h3>Alterações com data e autor</h3><ol className={s.historico}>{dados.eventos.map(e => <li key={e.id}><strong>{e.autor.nome} · {e.autor.papel} · {e.pedido.acao.replaceAll("-", " ")}</strong><time>{formatar(e.em)}</time>{e.privada && <span>Nota de gestão restrita</span>}<details><summary>Ver alteração</summary><h4>Estado anterior</h4><ValoresHistorico valor={e.antes} /><h4>Registo guardado</h4><ValoresHistorico valor={e.depois} /></details></li>)}</ol>
      <details className={s.bloco}><summary>Modelo anterior · marcas preservadas</summary><p>Arquivo da checklist anterior. As regras e tarefas atuais são as das sete etapas.</p>{ETAPAS_MENTOR.map(e => <div key={e.id}><h3>{e.titulo}</h3><ul>{e.tarefas.map(t => <li key={t.id}>{dados.legado.feitos.includes(t.id) ? "✓ " : "○ "}{t.texto}</li>)}</ul></div>)}</details>
      {tpEmail === demo && dados.acessoOnboardingAnterior && <details className={s.bloco}><summary>Registos anteriores de Onboarding</summary><AcompanhamentoOnboarding email={email} admin={admin} /></details>}
    </>}
    {estado.inicio && <>
      <details className={`${s.bloco} ${s.ajuda}`} open={estado.bloqueios.some(b => !b.resolvido)}><summary>Preciso de ajuda · bloqueios e ações</summary>
        {estado.bloqueios.map(b => <article className={s.bloco} key={b.id}><strong>{b.resolvido ? "Resolvido" : b.urgente ? "Urgente" : "Por rever"}</strong><p>{b.texto}</p><p>Ação: {b.acao || "Por acordar"} · revisão {formatar(b.revisaoEm)}</p>{gestor && !b.resolvido && !estado.concluidaEm && <Formulario {...props} acao="bloqueio" extra={{ id: b.id, texto: b.texto, urgente: b.urgente, resolvido: true, revisaoEm: b.revisaoEm }} botao="Registar resolução"><Campo nome="acao" titulo="Ação realizada / resolução" tipo="textarea" /></Formulario>}</article>)}
        {!estado.concluidaEm && !estado.pausada && <NovoBloqueioFicha {...props} />}
      </details>
      <details className={s.bloco}><summary>Orientações e notas</summary>{estado.notas.map(n => <article key={n.id}><p>{n.texto}</p><small>{n.privada ? "Gestão restrita" : "Partilhada com o TP"} · {n.autor} · {formatar(n.em)}</small></article>)}<Formulario {...props} acao="nota" botao="Guardar nota"><Campo nome="texto" titulo="Nota / orientação" tipo="textarea" />{gestor && <label><input type="checkbox" name="privada" />Nota de gestão restrita, visível ao autor e à administração</label>}</Formulario></details>
    </>}
    {admin && <details className={s.bloco}><summary>Atribuição e alertas da ficha</summary><Formulario {...props} acao="configurar" extra={{ mentor: estado.mentorAtribuido }} botao="Guardar configuração">{tpEmail !== demo ? <Campo nome="mentor" titulo="Email do mentor atribuído; vazio usa upline atual" valor={estado.mentorAtribuido ?? ""} tipo="email" obrigatorio={false} /> : <p>A atribuição da conta de teste é a da configuração existente em Atividade.</p>}<label><input type="checkbox" name="alertas" defaultChecked={estado.alertas} />Mostrar alertas desta integração no dashboard</label></Formulario></details>}
  </section>;
}

export function AvisoIntegracaoTP({ email }: { email: string }) {
  const { dados } = usePainelPiloto<{ iniciado: boolean; alertas: boolean; resumo: DadosFichaIntegracao["resumo"] }>(api(false), email, { acao: "resumo", tpEmail: demo });
  if (!dados?.iniciado) return null;
  return <aside className={`${s.raiz} ${s.bloco}`}><strong>A minha integração</strong>{dados.alertas && <p><Selo resumo={dados.resumo} /> {dados.resumo.motivo}</p>}<p><a href={`/consultor/nova-area?seccao=mentor-checklist&tp=${encodeURIComponent(demo)}`}>Ver o meu plano, reuniões e histórico →</a></p></aside>;
}

function ValoresHistorico({ valor }: { valor: unknown }): ReactNode {
  if (valor === null || valor === undefined) return <p>Sem registo anterior.</p>;
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  if (typeof valor !== "object") { const texto = String(valor); return <span>{(/^\d{4}-\d\d-\d\dT/.test(texto) ? texto.replace("T", " · ") : texto) || "Sem indicação"}</span>; }
  if (Array.isArray(valor)) return <ul>{valor.map((v, i) => <li key={i}><ValoresHistorico valor={v} /></li>)}</ul>;
  const nomes: Record<string, string> = { titulo: "Tarefa", instrucao: "Instrução", responsavel: "Responsável", prazo: "Prazo", formacaoId: "Formação associada", estado: "Estado", motivo: "Motivo", em: "Data", autor: "Autor", prevista: "Data prevista", realizada: "Data realizada", resumo: "Resumo", feedback: "Feedback", bloqueios: "Bloqueios", acao: "Ação acordada", revisaoEm: "Próxima revisão", observada: "Execução observada", decisao: "Decisão", mentor: "Mentor", nivel: "Competência", evidencia: "Evidência", reforco: "Exercício a reforçar", texto: "Nota", privada: "Gestão restrita", urgente: "Urgente", resolvido: "Resolvido", concluidaEm: "Concluída em", inicio: "Início", mentorAtribuido: "Mentor atribuído", alertas: "Alertas no dashboard", pausada: "Pausa" };
  return <dl>{Object.entries(valor).filter(([k]) => k in nomes).map(([k, v]) => <div key={k}><dt><strong>{nomes[k]}</strong></dt><dd><ValoresHistorico valor={v} /></dd></div>)}</dl>;
}
function MensagemBoasVindas({ nome }: { nome: string }) {
  const [primeiro, setPrimeiro] = useState(""), [segundo, setSegundo] = useState("");
  const mensagem = `Olá, ${nome}! Bem-vindo/a à Tropa de Elite. Este é o teu negócio e estou aqui para te ensinar e ajudar a ter sucesso. Começa pelo dashboard e instala a app com notificações. Os grupos podem esperar. Quero conhecer-te e montar o teu plano. Podes reunir ${primeiro || "[horário 1]"} ou ${segundo || "[horário 2]"}?`;
  return <details className={s.bloco}><summary>Preparar mensagem de boas-vindas</summary><div className={s.grelha}><label>Primeiro horário<input value={primeiro} maxLength={100} onChange={e => setPrimeiro(e.target.value)} /></label><label>Segundo horário<input value={segundo} maxLength={100} onChange={e => setSegundo(e.target.value)} /></label></div><p>{mensagem}</p><p className={s.nota}>Texto para copiares e enviares pelo teu canal habitual.</p></details>;
}
function TarefaFicha({ dados, enviar, guardar, tarefa: t, bloqueada }: { dados: DadosFichaIntegracao; enviar: Enviar; guardar: boolean; tarefa: TarefaIntegracao; bloqueada: boolean }) {
  const orientada = tarefaOrientada(dados.estado, t, dados.opcaoPlano);
  if (orientada.foraCaminho) return null;
  bloqueada ||= !orientada.disponivel;
  const gestor = dados.papel !== "tp", permitida = gestor || t.responsavel !== "mentor", feita = ["validada", "na"].includes(t.estado);
  return <li id={`tarefa-${t.id}`}><label className={s.tarefa}><input type="checkbox" checked={feita || (!gestor && t.estado === "reportada")} disabled={guardar || bloqueada || !permitida || (!gestor && t.estado === "reportada")} onChange={e => void enviar("tarefa", { id: t.id, estado: gestor ? e.target.checked ? "validada" : "por-fazer" : "reportada", motivo: "" })} /><span>{t.titulo}<small>{ESTADOS_TAREFA_INTEGRACAO[t.estado]} · {t.responsavel === "ambos" ? "TP e mentor" : t.responsavel === "tp" ? "TP" : "Mentor"} · até {formatar(t.prazo)}</small>{t.motivo && <small>{t.motivo}</small>}</span></label>{orientada.motivoBloqueio && <p>Antes: {orientada.motivoBloqueio}. O trabalho já feito mantém-se.</p>}{orientada.recurso && <a href={orientada.recurso}>Abrir recurso / ferramenta →</a>}{dados.percursos?.formacoes.find(f => f.id === t.formacaoId)?.url && <a href={dados.percursos.formacoes.find(f => f.id === t.formacaoId)!.url!} target="_blank" rel="noopener noreferrer">Abrir formação associada ↗</a>}
    {!bloqueada && permitida && <details><summary>Detalhes e estado da tarefa</summary><p>{t.instrucao}</p><Formulario dados={dados} enviar={enviar} guardar={guardar} acao="tarefa" extra={{ id: t.id }} botao="Guardar tarefa"><Campo nome="estado" titulo="Estado"><select name="estado" defaultValue={t.estado}>{Object.entries(ESTADOS_TAREFA_INTEGRACAO).filter(([id]) => gestor || ["em-curso", "reportada"].includes(id)).map(([id, nome]) => <option value={id} key={id}>{nome}</option>)}</select></Campo><Campo nome="motivo" titulo="Observação; motivo obrigatório para não aplicável ou a corrigir" tipo="textarea" valor={t.motivo} obrigatorio={false} />{gestor && <><Campo nome="prazo" titulo="Prazo acordado" tipo="date" valor={t.prazo} /><Campo nome="formacaoId" titulo="Formação associada"><select name="formacaoId" defaultValue={t.formacaoId ?? ""}><option value="">Sem formação associada</option>{dados.percursos?.formacoes.map(f => <option key={f.id} value={f.id}>{f.titulo}</option>)}</select></Campo></>}</Formulario></details>}
  </li>;
}
function NovaTarefaFicha(props: { dados: DadosFichaIntegracao; enviar: Enviar; guardar: boolean; etapa: string }) {
  const [id, setId] = useState(() => crypto.randomUUID());
  return <details className={s.bloco}><summary>Acrescentar tarefa</summary><Formulario {...props} acao="adicionar-tarefa" extra={{ etapa: props.etapa, id }} botao="Atribuir tarefa" aoGuardar={() => setId(crypto.randomUUID())}><Campo nome="titulo" titulo="Título" max={200} /><Campo nome="instrucao" titulo="Instrução" tipo="textarea" /><Campo nome="responsavel" titulo="Responsável"><select name="responsavel" defaultValue="tp"><option value="tp">TP</option><option value="mentor">Mentor</option><option value="ambos">TP e mentor</option></select></Campo><Campo nome="prazo" titulo="Prazo acordado" tipo="date" valor={props.dados.hoje} /></Formulario></details>;
}
function NovoBloqueioFicha(props: { dados: DadosFichaIntegracao; enviar: Enviar; guardar: boolean }) {
  const [id, setId] = useState(() => crypto.randomUUID());
  return <Formulario {...props} acao="bloqueio" extra={{ id, resolvido: false }} botao="Pedir apoio e guardar bloqueio" aoGuardar={() => setId(crypto.randomUUID())}><Campo nome="texto" titulo="Onde precisas de ajuda? Sem dados de clientes." tipo="textarea" /><Campo nome="acao" titulo="Ação proposta" tipo="textarea" obrigatorio={false} /><Campo nome="revisaoEm" titulo="Data para rever" tipo="date" valor={props.dados.hoje} /><label><input type="checkbox" name="urgente" />Precisa de apoio urgente</label></Formulario>;
}
function ReuniaoFicha({ dados, enviar, guardar, etapa }: { dados: DadosFichaIntegracao; enviar: Enviar; guardar: boolean; etapa: string }) {
  if (dados.estado.orientacao?.dependenciasAtivas) return <p><a href={`${dados.papel === "admin" ? "/admin/acompanhamento?" : "/consultor/nova-area?seccao=mentor-checklist&"}tp=${encodeURIComponent(dados.conta.email)}&reuniao=${encodeURIComponent(etapa)}`}>Abrir agenda bilateral e guião desta reunião →</a></p>;
  const r: Partial<ReuniaoIntegracao> = dados.estado.reunioes[etapa] ?? {};
  return <details className={s.bloco}><summary>Registar reunião / check-in e próximos passos</summary><Formulario dados={dados} enviar={enviar} guardar={guardar} acao="reuniao" extra={{ etapa }} botao="Guardar reunião"><div className={s.grelha}><Campo nome="prevista" titulo="Data e hora previstas · Lisboa" tipo="datetime-local" valor={r.prevista ?? ""} /><Campo nome="realizada" titulo="Data realizada" tipo="date" valor={r.realizada ?? ""} obrigatorio={false} /><Campo nome="estado" titulo="Estado"><select name="estado" defaultValue={r.estado ?? "marcada"}><option value="marcada">Marcada</option><option value="realizada">Realizada</option><option value="reagendada">Reagendada</option><option value="faltou">Faltou · rever com o TP</option></select></Campo></div><Campo nome="resumo" titulo="Resumo; obrigatório quando realizada" tipo="textarea" valor={r.resumo} obrigatorio={false} /><Campo nome="feedback" titulo="Feedback; obrigatório quando realizada" tipo="textarea" valor={r.feedback} obrigatorio={false} /><Campo nome="bloqueios" titulo="Dificuldades / bloqueios revistos" tipo="textarea" valor={r.bloqueios} obrigatorio={false} /><Campo nome="acao" titulo="Ação acordada; obrigatória quando realizada" tipo="textarea" valor={r.acao} obrigatorio={false} /><div className={s.grelha}><Campo nome="prazo" titulo="Prazo da ação" tipo="date" valor={r.prazo ?? dados.hoje} /><Campo nome="revisaoEm" titulo="Próxima reunião ou revisão" tipo="date" valor={r.revisaoEm ?? dados.hoje} /></div><label><input type="checkbox" name="observada" defaultChecked={r.observada} />Observei a execução do TP; a evidência está no feedback</label>{etapa === "reuniao-4" && <Campo nome="decisao" titulo="Decisão sobre autonomia"><select name="decisao" defaultValue={r.decisao ?? ""}><option value="">Selecionar</option><option value="domina">Domina a base</option><option value="reforco">Precisa de reforço</option><option value="disponibilidade">Disponibilidade mudou</option></select></Campo>}</Formulario></details>;
}
