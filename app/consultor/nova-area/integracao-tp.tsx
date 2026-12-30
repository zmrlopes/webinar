"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { COMPETENCIAS_INTEGRACAO, ESTADOS_TAREFA_INTEGRACAO, EXERCICIO_INTEGRACAO, MODELO_INTEGRACAO, REGRA_INTEGRACAO,
  type ReuniaoIntegracao, type TarefaIntegracao } from "@/lib/integracao-tp";
import type { DadosFichaIntegracao, DadosListaIntegracao } from "@/lib/integracao-tp-servidor";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "@/lib/demo";
import { situacaoMentor } from "@/lib/jornada-15k";
import { CHECKS_TP_MENTOR, ETAPAS_MENTOR } from "@/lib/mentor-checklist";
import { usePainelPiloto } from "./use-painel-piloto";
import { PercursoIndividualPainel } from "./percursos-individuais";
import { AcompanhamentoOnboarding } from "./onboarding-acompanhamento";
import s from "./integracao-tp.module.css";
import { CentralIntervencao, PlanoOrientado } from "./plano-orientado";
import { tarefaOrientada, type AcaoIntervencao } from "@/lib/integracao-orientada";
import { BarraMissao, eurosMissao, JornadaMissao, TarefasDaJornada } from "./jornada-15k";
import { apiIntegracao as api, useFichaIntegracao, type EnviarIntegracao as Enviar } from "./use-ficha-integracao";

const formatar = (v: string | null | undefined) => v ? new Date(v.length === 10 ? `${v}T12:00:00Z` : v).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", ...(v.length > 10 ? { timeStyle: "short" as const } : {}) }) : "Sem registo";
const normalizar = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function Selo({ resumo }: { resumo: DadosFichaIntegracao["resumo"] }) { const v = situacaoMentor(resumo.cor); return <span className={s.estado} data-cor={resumo.cor} data-atencao={v.atencao}>{v.nome}</span>; }
/** A primeira ação que depende do mentor; sem ação aberta, usa a próxima reunião ou o motivo atual. */
function acaoMentor(resumo: DadosFichaIntegracao["resumo"], acoes: AcaoIntervencao[] = []) {
  const abertas = acoes.filter(v => v.responsabilidade === "mentor" && ["pendente", "em-curso"].includes(v.estado)), a = abertas.find(v => v.tipo === "bloqueios") ?? abertas[0];
  return a ? `${a.titulo}${a.tipo === "bloqueios" ? `: ${a.motivo}` : ""}` : resumo.cor === "novo" ? "Combinar o início e a primeira reunião" : resumo.proximaReuniao ? `Próxima reunião: ${resumo.proximaReuniao.prevista.replace("T", " · ")}` : resumo.motivo;
}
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
  const [filtro, setFiltro] = useState("ativos"), [mentor, setMentor] = useState("");
  const [vistaMentor, setVistaMentor] = useState(false);
  const posicao = useRef(0), titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (selecionado && dados && !(email === demo && selecionado === demo) && !dados.membros.some(m => m.email === selecionado)) setSelecionado(null); }, [dados, selecionado, email]);
  if (!admin && email !== demo && !dados?.ativo) return null;
  const membros = dados?.membros ?? [], visiveis = membros.filter(m => normalizar(`${m.nome} ${m.email}`).includes(normalizar(pesquisa))
    && (!mentor || m.mentor === mentor)
    && (filtro === "todos" || (filtro === "ativos" ? ["novo", "ativo", "ajuda", "atrasado"].includes(m.resumo.cor) : filtro === "atencao" ? situacaoMentor(m.resumo.cor).atencao : filtro === "concluidos" ? m.resumo.cor === "concluido" : filtro === "historico" ? m.historico || !m.ativo || m.resumo.cor === "pausado" : m.missaoAtiva || m.coreAtivo)))
    .sort((a, b) => a.resumo.prioridade - b.resumo.prioridade || (a.resumo.prazo ?? "9999").localeCompare(b.resumo.prazo ?? "9999") || (b.dataRegisto ?? "").localeCompare(a.dataRegisto ?? ""));
  // A própria ficha abre como percurso do TP; a gestão fica para o mentor.
  if (selecionado === demo && email === demo && !admin) return <><button type="button" className={s.voltarTP} onClick={() => setSelecionado(null)}>Ver os meus novos Travel Partners →</button><JornadaMissao email={email} /></>;
  if (selecionado) return <FichaIntegracao key={selecionado} email={email} admin={admin} tpEmail={selecionado} aoVoltar={() => {
    setSelecionado(null); void carregar(); requestAnimationFrame(() => { titulo.current?.focus({ preventScroll: true }); window.scrollTo(0, posicao.current); });
  }} />;
  const abrirTP = (tp: string) => { posicao.current = window.scrollY; setSelecionado(tp); };
  return <section className={s.raiz} aria-labelledby="titulo-integracoes">
    <h2 id="titulo-integracoes" ref={titulo} tabIndex={-1}>{admin ? "Acompanhamento dos mentores" : "Tenho um novo TP, e agora?"}</h2>
    <div className={s.topoLista}><h3>{admin ? "Novos Travel Partners" : "Os meus novos Travel Partners"}</h3><button type="button" className={s.secundario} onClick={() => void carregar()}>Atualizar lista</button></div>
    <div className={s.filtros}><label>Pesquisar TP<input type="search" placeholder="Nome ou email" value={pesquisa} onChange={e => setPesquisa(e.target.value)} /></label><label>Mostrar<select value={filtro} onChange={e => setFiltro(e.target.value)}>{[["ativos", "Em acompanhamento"], ["atencao", "Requer atenção"], ["concluidos", "Integração concluída"], ["percursos", "Missão ou Core Rank ativos"], ["historico", "Histórico"], ["todos", "Todos"]].map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
      {admin && <label>Mentor<select value={mentor} onChange={e => setMentor(e.target.value)}><option value="">Todos os mentores</option>{[...new Set(membros.flatMap(m => m.mentor ? [m.mentor] : []))].map(m => <option key={m}>{m}</option>)}</select></label>}{admin && <label>Agrupar<select value={vistaMentor ? "mentor" : "tp"} onChange={e => setVistaMentor(e.target.value === "mentor")}><option value="tp">Por TP</option><option value="mentor">Por mentor</option></select></label>}</div>
    {erro && <p className={s.erro} role="alert">{erro}</p>}{dados?.percursosIndisponiveis && <p className={s.aviso}>A consulta dos percursos ficou incompleta. Atualiza para confirmar a Missão e o Core Rank.</p>}
    {vistaMentor && admin ? <div className={s.lista}>{[...new Set(visiveis.map(m => m.mentor ?? "Por atribuir"))].map(nome => {
      const grupo = visiveis.filter(m => (m.mentor ?? "Por atribuir") === nome);
      return <article className={s.cartao} key={nome}><h3>{nome}</h3><p>{grupo.length} TPs nestes filtros · {grupo.filter(m => m.resumo.cor === "novo").length} por começar</p><p>{grupo.filter(m => ["preparacao", "reuniao-1"].includes(m.resumo.seguinte ?? "")).length} primeiras reuniões por concluir</p><p>{grupo.filter(m => m.resumo.cor === "ajuda").length} pedidos de ajuda · {grupo.filter(m => m.resumo.cor === "concluido").length} integrações concluídas</p><p>{grupo.reduce((n, m) => n + m.resumo.tarefasAtrasadasMentor, 0)} tarefas do mentor / conjuntas fora do prazo · {grupo.reduce((n, m) => n + m.resumo.acoesSemRevisao, 0)} revisões por confirmar</p><div className={s.acoes}>{grupo.map(m => <button type="button" key={m.email} onClick={() => abrirTP(m.email)}>Abrir ficha de {m.nome}</button>)}</div></article>;
    })}</div> : aCarregar && !dados ? <p role="status">A carregar os teus TPs…</p> : <div className={s.lista}>{visiveis.map(m => <button type="button" className={s.cartao} key={m.email} onClick={() => abrirTP(m.email)} aria-label={`Abrir ficha de ${m.nome}`}>
      <Selo resumo={m.resumo} /><h3>{m.nome}</h3><p className={s.etapaAtual}>{m.etapaMissao}</p>
      <p className={s.valor}><strong>{eurosMissao(m.missaoValor)}</strong> / 15.000 €</p><BarraMissao vendas={m.missaoValor} />
      <p><small>Próxima ação</small>{acaoMentor(m.resumo, m.intervencoes)}</p>
    </button>)}</div>}
    {dados && !visiveis.length && <p>Nenhum TP para estes filtros. Os novos TPs diretos aparecem aqui depois da atualização da equipa.</p>}
    {!!membros.length && <CentralIntervencao membros={membros} abrir={abrirTP} />}
  </section>;
}

/** Ficha do mentor e da administração: reuniões, tarefas, bloqueios, observações e próxima ação. */
export function FichaIntegracao({ email, admin = false, tpEmail, aoVoltar }: { email?: string; admin?: boolean; tpEmail: string; aoVoltar?: () => void }) {
  const { dados, erro, mensagem, aCarregar, aGuardar, carregar, enviar: guardarFicha } = useFichaIntegracao(email, tpEmail, admin);
  const [tab, setTab] = useState(() => { const p = new URLSearchParams(location.search); return ["tarefa", "reuniao", "painel"].some(n => p.has(n)) ? "integracao" : "resumo"; });
  const [etapaAberta, setEtapaAberta] = useState<string | null | undefined>(undefined), cabecalho = useRef<HTMLHeadingElement>(null);
  const etapasAnteriores = useRef<Record<string, { concluidaEm: string | null }>>({}), pronto = !!dados;
  useEffect(() => { const parametros = new URLSearchParams(location.search); cabecalho.current?.focus({ preventScroll: parametros.has("painel") || parametros.has("reuniao") }); }, [pronto]);
  useEffect(() => {
    if (!dados) return;
    // As ligações para uma tarefa abrem o separador e a etapa onde ela está.
    const mostrar = (id: string | null) => {
      const tarefa = dados.estado.tarefas.find(t => t.id === id); if (!tarefa) return;
      setTab("integracao"); setEtapaAberta(tarefa.etapa); setTimeout(() => {
        const alvo = document.getElementById(`tarefa-${tarefa.id}`);
        for (let d = alvo?.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
        alvo?.scrollIntoView({ block: "center" });
      });
    };
    const clicar = (e: MouseEvent) => { const h = (e.target as Element).closest?.('a[href^="#tarefa-"]')?.getAttribute("href"); if (h) { e.preventDefault(); mostrar(decodeURIComponent(h.slice(8))); } };
    if (!Object.keys(etapasAnteriores.current).length) mostrar(new URLSearchParams(location.search).get("tarefa"));
    document.addEventListener("click", clicar); return () => document.removeEventListener("click", clicar);
  }, [dados]);
  useEffect(() => {
    if (!dados) return;
    if (etapaAberta && dados.estado.etapas[etapaAberta]?.concluidaEm && etapasAnteriores.current[etapaAberta] && !etapasAnteriores.current[etapaAberta]?.concluidaEm) setEtapaAberta(dados.resumo.seguinte);
    etapasAnteriores.current = dados.estado.etapas;
  }, [dados?.estado.revisao]);
  const enviar: Enviar = async (acao, payload, revisao) => {
    const novos = await guardarFicha(acao, payload, revisao);
    if (novos && ["iniciar", "concluir-etapa", "reabrir-etapa", "reativar"].includes(acao)) setEtapaAberta(acao === "reabrir-etapa" ? String(payload.etapa) : novos.resumo.seguinte);
    return novos;
  };
  if (!dados) return <section className={s.raiz}>{aoVoltar && <button type="button" className={s.secundario} onClick={aoVoltar}>← Voltar aos meus TPs</button>}{aCarregar && !erro ? <p role="status">A abrir a ficha…</p> : <div className={s.erro} role="alert"><p>{erro}</p><button type="button" onClick={() => void carregar()}>Tentar novamente</button></div>}</section>;
  const estado = dados.estado, gestor = dados.papel !== "tp", etapa = etapaAberta === undefined ? dados.resumo.seguinte : etapaAberta;
  const props = { dados, enviar, guardar: aGuardar };
  const realizadas = Object.values(estado.reunioes).filter(r => r.estado === "realizada").sort((a, b) => (b.realizada ?? "").localeCompare(a.realizada ?? ""));
  return <section className={s.raiz} data-ficha-integracao={tpEmail}>
    {aoVoltar && <button type="button" className={s.secundario} disabled={aGuardar} onClick={aoVoltar}>← Voltar aos meus TPs</button>}
    <header className={s.cabecalho}><Selo resumo={dados.resumo} /><h2 ref={cabecalho} tabIndex={-1}>{dados.conta.nome}</h2><p className={s.etapaAtual}>{dados.jornada.atual?.titulo ?? "Missão 15K concluída"}</p><p className={s.valor}><strong>{eurosMissao(dados.jornada.vendas)}</strong> / 15.000 €</p><BarraMissao vendas={dados.jornada.vendas} /><small>Mentor: {dados.mentor ?? "Por atribuir"} · último registo: {formatar(estado.atualizadoEm)}</small></header>
    {erro && <p className={s.erro} role="alert">{erro}</p>}<p role="status">{aGuardar ? "A guardar…" : mensagem}</p>
    <nav className={s.tabs} aria-label="Separadores da ficha">{[["resumo", "Resumo"], ["integracao", "Reuniões e tarefas"], ["competencias", "Competências"], ["historico", "Histórico"]].map(([id, nome]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id!)}>{nome}</button>)}</nav>
    {tab === "resumo" && <div data-resumo-mentor>
      <div className={`${s.bloco} ${s.proximaAcao}`}><small>Próxima ação de acompanhamento</small><strong>{acaoMentor(dados.resumo, dados.acoesIntervencao)}</strong><button type="button" onClick={() => setTab("integracao")}>Abrir reuniões e tarefas →</button></div>
      <section className={s.bloco}><h3>Reuniões realizadas · {realizadas.length}</h3>{realizadas.map(r => <article className={s.linhaResumo} key={r.etapa}><strong>{MODELO_INTEGRACAO.find(e => e.id === r.etapa)?.titulo ?? "Revisão"} · {formatar(r.realizada)}</strong><p>{r.resumo}</p>{r.acao && <p>Ficou combinado: {r.acao} · até {formatar(r.prazo)}</p>}</article>)}{!realizadas.length && <p>Ainda não há reuniões registadas.</p>}</section>
      <section className={s.bloco}><h3>Tarefas da Missão 15K</h3><TarefasDaJornada dados={dados} enviar={enviar} ocupado={aGuardar} /></section>
      <section className={s.bloco}><h3>Bloqueios</h3>
        {estado.bloqueios.map(b => <article className={s.linhaResumo} key={b.id}><strong>{b.resolvido ? "Resolvido" : b.urgente ? "Urgente" : "Por rever"}</strong><p>{b.texto}</p>{b.acao && <p>Ação: {b.acao}</p>}{!b.resolvido && <Formulario {...props} acao="bloqueio" extra={{ id: b.id, texto: b.texto, urgente: b.urgente, resolvido: true, revisaoEm: b.revisaoEm }} botao="Registar resolução"><Campo nome="acao" titulo="Como ficou resolvido? O TP vê esta resposta." tipo="textarea" /></Formulario>}</article>)}
        {!estado.bloqueios.length && <p>Sem bloqueios registados.</p>}<details><summary>Registar bloqueio</summary><NovoBloqueioFicha {...props} /></details></section>
      <section className={s.bloco}><h3>Observações</h3>{estado.notas.map(n => <article className={s.linhaResumo} key={n.id}><p>{n.texto}</p><small>{n.privada ? "Só gestão" : "Partilhada com o TP"} · {n.autor} · {formatar(n.em)}</small></article>)}
        <Formulario {...props} acao="nota" botao="Guardar observação"><Campo nome="texto" titulo="Nova observação" tipo="textarea" /><label className={s.tarefa}><input type="checkbox" name="privada" />Só para mim e para a administração</label></Formulario></section>
    </div>}
    {tab === "integracao" && <PlanoOrientado dados={dados} enviar={enviar} ocupado={aGuardar} mostrar={["compromisso", "reunioes", "tarefas"]} />}
    {tab === "integracao" && <>
      {!estado.inicio ? <div className={s.bloco}><h3>{dados.historicoAnterior ? "Reativar o acompanhamento no novo modelo" : "Preparar a integração"}</h3><p>{dados.historicoAnterior ? "Os registos anteriores continuam no Histórico. Escolhe a data e o motivo para começar as novas etapas, preservando o que já foi feito." : "O mentor combina a data de início com o TP. Cada ficha recebe o seu próprio plano."}</p><Formulario {...props} acao="iniciar" extra={{ historico: dados.historicoAnterior }} botao={dados.historicoAnterior ? "Reativar com data e motivo" : "Iniciar integração"}><Campo nome="inicio" titulo="Data de início acordada" tipo="date" valor={dados.hoje} /><Campo nome="motivo" titulo="Motivo / contexto" tipo="textarea" obrigatorio={dados.historicoAnterior} /></Formulario></div> : <>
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
    {tab === "competencias" && <>
      <p>Avaliar pela execução observada, com evidência curta. Rever uma tarefa não valida vendas.</p>
      {COMPETENCIAS_INTEGRACAO.map(([id, titulo]) => {
        const c = estado.competencias[id];
        return <details className={s.bloco} key={`${id}:${c?.em ?? ""}`}><summary>{titulo} · {c?.nivel === "autonomo" ? "Autónomo" : c?.nivel === "com-ajuda" ? "Com ajuda" : c?.nivel === "na" ? "Não aplicável" : "Por aprender"}</summary>{c && <><p>{c.evidencia}</p><p>{c.reforco}</p><small>{formatar(c.em)} · {c.autor}</small></>}{gestor && estado.inicio && !estado.concluidaEm && !estado.pausada && <Formulario {...props} acao="competencia" extra={{ id }} botao="Guardar avaliação"><Campo nome="nivel" titulo="Nível"><select name="nivel" defaultValue={c?.nivel ?? "por-aprender"}><option value="por-aprender">Por aprender</option><option value="com-ajuda">Com ajuda</option><option value="autonomo">Autónomo</option>{id === "oportunidade" && <option value="na">Não aplicável</option>}</select></Campo><Campo nome="evidencia" titulo="Evidência ou comentário; obrigatório para autonomia / não aplicável" tipo="textarea" valor={c?.evidencia} obrigatorio={false} /><Campo nome="reforco" titulo="Exercício a reforçar; obrigatório quando precisa de ajuda" tipo="textarea" valor={c?.reforco} obrigatorio={false} /></Formulario>}</details>;
      })}
    </>}
    {tab === "historico" && <>
      {tpEmail === demo && <details className={s.bloco}><summary>Atividade, questionário e configuração</summary><PercursoIndividualPainel email={email} admin={admin} /></details>}
      {dados.papel === "admin" && tpEmail === demo && <details className={s.bloco}><summary>Construção de equipa e liderança</summary><PlanoOrientado dados={dados} enviar={enviar} ocupado={aGuardar} mostrar={["equipa"]} /></details>}
      <details className={s.bloco}><summary>Começa aqui · progresso já guardado pelo TP</summary><ul>{CHECKS_TP_MENTOR.map((titulo, i) => <li key={titulo}>{dados.legado.progressoTP.feitos.includes(i + 1) ? "✓ " : "○ "}{titulo}</li>)}</ul><p>Estes indicadores são os registos existentes; não validam reuniões ou competências automaticamente.</p></details>
      <h3>Reuniões e decisões guardadas</h3>{Object.values(estado.reunioes).map(r => <article className={s.bloco} key={r.etapa}><h3>{MODELO_INTEGRACAO.find(e => e.id === r.etapa)?.titulo}</h3><p>{r.estado} · prevista {r.prevista.replace("T", " · ")} · realizada {formatar(r.realizada)}</p><p>{r.resumo}</p><p>Feedback: {r.feedback}</p><p>Ação: {r.acao} · prazo {formatar(r.prazo)} · revisão {formatar(r.revisaoEm)}</p>{r.revisadaEm ? <p>Revisão registada em {formatar(r.revisadaEm)}: {r.revisaoNota}</p> : gestor && r.estado === "realizada" && !estado.pausada && <Formulario {...props} acao="rever-acao" extra={{ etapa: r.etapa }} botao="Registar revisão da ação"><Campo nome="nota" titulo="Resultado da revisão e próximo passo" tipo="textarea" /></Formulario>}</article>)}
      <h3>Alterações com data e autor</h3><ol className={s.historico}>{dados.eventos.map(e => <li key={e.id}><strong>{e.autor.nome} · {e.autor.papel} · {e.pedido.acao.replaceAll("-", " ")}</strong><time>{formatar(e.em)}</time>{e.privada && <span>Nota de gestão restrita</span>}<details><summary>Ver alteração</summary><h4>Estado anterior</h4><ValoresHistorico valor={e.antes} /><h4>Registo guardado</h4><ValoresHistorico valor={e.depois} /></details></li>)}</ol>
      <details className={s.bloco}><summary>Modelo anterior · marcas preservadas</summary><p>Arquivo da checklist anterior. As regras e tarefas atuais são as das sete etapas.</p>{ETAPAS_MENTOR.map(e => <div key={e.id}><h3>{e.titulo}</h3><ul>{e.tarefas.map(t => <li key={t.id}>{dados.legado.feitos.includes(t.id) ? "✓ " : "○ "}{t.texto}</li>)}</ul></div>)}</details>
      {tpEmail === demo && dados.acessoOnboardingAnterior && <details className={s.bloco}><summary>Registos anteriores de Onboarding</summary><AcompanhamentoOnboarding email={email} admin={admin} /></details>}
    </>}
    {admin && <details className={s.bloco}><summary>Atribuição e alertas da ficha</summary><Formulario {...props} acao="configurar" extra={{ mentor: estado.mentorAtribuido }} botao="Guardar configuração">{tpEmail !== demo ? <Campo nome="mentor" titulo="Email do mentor atribuído; vazio usa upline atual" valor={estado.mentorAtribuido ?? ""} tipo="email" obrigatorio={false} /> : <p>A atribuição da conta de teste é a da configuração existente em Histórico → Atividade.</p>}<label><input type="checkbox" name="alertas" defaultChecked={estado.alertas} />Mostrar alertas desta integração no dashboard</label></Formulario></details>}
  </section>;
}

function ValoresHistorico({ valor }: { valor: unknown }): ReactNode {
  if (valor === null || valor === undefined) return <p>Sem registo anterior.</p>;
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  if (typeof valor !== "object") { const texto = String(valor); return <span>{(/^\d{4}-\d\d-\d\dT/.test(texto) ? texto.replace("T", " · ") : texto) || "Sem indicação"}</span>; }
  if (Array.isArray(valor)) return <ul>{valor.map((v, i) => <li key={i}><ValoresHistorico valor={v} /></li>)}</ul>;
  const nomes: Record<string, string> = { titulo: "Tarefa", instrucao: "Instrução", responsavel: "Responsável", prazo: "Prazo", formacaoId: "Formação associada", estado: "Estado", motivo: "Motivo", em: "Data", autor: "Autor", prevista: "Data prevista", realizada: "Data realizada", resumo: "Resumo", feedback: "Feedback", bloqueios: "Bloqueios", acao: "Ação acordada", revisaoEm: "Próxima revisão", observada: "Execução observada", decisao: "Decisão", mentor: "Mentor", nivel: "Competência", evidencia: "Evidência", reforco: "Exercício a reforçar", texto: "Nota", privada: "Gestão restrita", urgente: "Urgente", resolvido: "Resolvido", concluidaEm: "Concluída em", inicio: "Início", mentorAtribuido: "Mentor atribuído", alertas: "Alertas no dashboard", pausada: "Pausa" };
  return <dl>{Object.entries(valor).filter(([k]) => k in nomes).map(([k, v]) => <div key={k}><dt><strong>{nomes[k]}</strong></dt><dd><ValoresHistorico valor={v} /></dd></div>)}</dl>;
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
