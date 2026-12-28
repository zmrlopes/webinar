"use client";

import { useEffect, useRef, useState } from "react";
import { diaDoAcontecimento, diaEmPortugal, diasDoMes, mudarMes, NOMES_CATEGORIAS, type AcontecimentoCalendario, type CategoriaAcontecimento } from "@/lib/calendario-consultor";
import estilos from "./nova-area.module.css";
import s from "./calendario.module.css";
import { EventoForm } from "../evento-form";
import { BandeiraFormacao } from "./bandeira-formacao";
import { LINGUAS_FORMACOES } from "@/lib/formacoes-forum-icligo";
import { CalendarioCompacto } from "./calendario-compacto";
import { acontecimentoPorTerminar, estadoInscricao, ficheiroCalendario, formatoAcontecimento, type DadosCalendarioConsultor } from "@/lib/calendario-dashboard";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";

const CATEGORIAS = Object.keys(NOMES_CATEGORIAS) as CategoriaAcontecimento[];
const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
/**
 * Logótipo da origem, quando há um. O da Tropa de Elite só identifica as
 * formações criadas por nós (`criadaPeloAdmin`) — as sincronizadas da sala
 * do Patrick são da comunidade geral e ficam só com o ponto de cor, como
 * webinar/welcome/evento.
 */
function logoDoAcontecimento(categoria: CategoriaAcontecimento, criadaPeloAdmin?: boolean): string | null {
  if (categoria === "icligo") return "/icligo-logo.png";
  if (categoria === "formacao" && criadaPeloAdmin) return "/tropa-elite-logo.png";
  return null;
}
function MarcaAcontecimento({ categoria, criadaPeloAdmin }: { categoria: CategoriaAcontecimento; criadaPeloAdmin?: boolean }) {
  const logo = logoDoAcontecimento(categoria, criadaPeloAdmin);
  return <span className={s.marcaEvento}>
    {logo ? <img className={s.logoCategoria} src={logo} alt="" width={32} height={32} /> : <span className={s.ponto} aria-hidden="true" />}
  </span>;
}

function dataLonga(dia: string): string {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-PT", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon",
  });
}

function hora(data: string): string {
  return new Date(data).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
}

/** "8 a 10 de janeiro de 2027", "30 de abril a 2 de maio de 2027" ou só o dia, para os encontros presenciais. */
function intervalo(acontecimento: AcontecimentoCalendario): string {
  const inicio = acontecimento.diaInicio ?? acontecimento.comecaEm.slice(0, 10), fim = acontecimento.diaFim;
  const formatar = (dia: string, opcoes: Intl.DateTimeFormatOptions) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-PT", { ...opcoes, timeZone: "Europe/Lisbon" });
  if (!fim || fim === inicio) return dataLonga(inicio);
  const ultimo = formatar(fim, { day: "numeric", month: "long", year: "numeric" });
  if (inicio.slice(0, 7) === fim.slice(0, 7)) return `${Number(inicio.slice(8))} a ${ultimo}`;
  return `${formatar(inicio, { day: "numeric", month: "long" })} a ${ultimo}`;
}

function DataPresencial({ acontecimento }: { acontecimento: AcontecimentoCalendario }) {
  const inicio = acontecimento.comecaEm.slice(0, 10), fim = acontecimento.diaFim ?? inicio;
  const mesCurto = (dia: string) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-PT", { month: "short", timeZone: "Europe/Lisbon" }).replace(".", "");
  const mesmoMes = inicio.slice(0, 7) === fim.slice(0, 7);
  return <span className={s.dataPresencial} aria-hidden="true">
    <strong>{Number(inicio.slice(8))}{fim !== inicio && `–${Number(fim.slice(8))}`}</strong>
    <span>{mesmoMes ? mesCurto(inicio) : `${mesCurto(inicio)}–${mesCurto(fim)}`}</span>
  </span>;
}

function horario(acontecimento: AcontecimentoCalendario): string {
  if (acontecimento.diaInteiro) return "Hora por confirmar";
  return `${hora(acontecimento.comecaEm)}${acontecimento.terminaEm ? ` – ${hora(acontecimento.terminaEm)}` : ""}`;
}

export function CalendarioConsultor({ email, nome, compacto = false, simplificado = false, apenasDetalhes = false, aoVerCompleto, aoInscrever, entrada }: {
  email: string; nome: string | null; compacto?: boolean; simplificado?: boolean; apenasDetalhes?: boolean;
  aoVerCompleto?: (entrada: { mes: string; dia: string }) => void;
  aoInscrever?: (id: string) => void;
  entrada?: { mes: string; dia: string; acontecimentoId?: string };
}) {
  const piloto = temDashboard2027(email);
  const hoje = diaEmPortugal();
  const [mes, setMes] = useState(entrada?.mes ?? hoje.slice(0, 7));
  const [diaSelecionado, setDiaSelecionado] = useState(entrada?.dia ?? hoje);
  const [vista, setVista] = useState<"mes" | "agenda" | "presenciais">("mes");
  const [mostrarDia, setMostrarDia] = useState(false);
  const [categorias, setCategorias] = useState(CATEGORIAS);
  const [dados, setDados] = useState<DadosCalendarioConsultor | null>(null);
  const [estado, setEstado] = useState<"carregar" | "pronto" | "erro">("carregar");
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const [selecionado, setSelecionado] = useState<AcontecimentoCalendario | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aPedir, setAPedir] = useState(false);
  const [erroAcao, setErroAcao] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [mostrarInscricaoEvento, setMostrarInscricaoEvento] = useState(false);
  const acontecimentoAtual = useRef<string | undefined>(undefined);
  const pedidoCalendario = useRef(0);
  const entradaAberta = useRef(false);
  acontecimentoAtual.current = selecionado?.id;

  function abrirAcontecimento(acontecimento: AcontecimentoCalendario) {
    setErroAcao("");
    setConfirmado(false);
    setMostrarInscricaoEvento(false);
    setSelecionado(acontecimento);
  }

  async function pedirAcesso() {
    if (!selecionado?.webinarId || aPedir) return;
    const acontecimento = selecionado;
    const janela = acontecimento.inscrito ? window.open("about:blank", "_blank") : null;
    if (janela) janela.opener = null;
    setAPedir(true);
    setErroAcao("");
    try {
      const resposta = await fetch(`/api/consultor/backoffice/${acontecimento.categoria === "webinar" ? "webinar" : "formacao"}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, webinarId: acontecimento.webinarId }),
      });
      const corpo = await resposta.json().catch(() => ({}));
      if (!resposta.ok || typeof corpo.url !== "string") throw new Error(corpo.erro ?? "Não foi possível preparar o teu acesso. Tenta novamente.");
      if (acontecimento.inscrito) {
        if (janela) janela.location.href = corpo.url;
        else window.location.href = corpo.url;
      } else {
        pedidoCalendario.current++;
        const atualizar = (a: AcontecimentoCalendario) => a.webinarId === acontecimento.webinarId ? { ...a, inscrito: true } : a;
        setDados(atual => atual ? { ...atual, acontecimentos: atual.acontecimentos.map(atualizar), proximos: atual.proximos?.map(atualizar) } : atual);
        aoInscrever?.(acontecimento.webinarId!);
        setSelecionado(atual => atual?.id === acontecimento.id ? { ...atual, inscrito: true } : atual);
        if (acontecimentoAtual.current === acontecimento.id) setConfirmado(true);
      }
    } catch (falha) {
      janela?.close();
      if (acontecimentoAtual.current === acontecimento.id) setErroAcao(falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente.");
    } finally { setAPedir(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    let ocupado = false;
    setEstado("carregar");
    setErro("");
    async function carregar() {
      if (ocupado) return;
      ocupado = true;
      const pedido = ++pedidoCalendario.current;
      const pedidoController = new AbortController();
      const cancelar = () => pedidoController.abort();
      controller.signal.addEventListener("abort", cancelar, { once: true });
      const tempoLimite = window.setTimeout(cancelar, 20000);
      try {
        const r = await fetch("/api/consultor/nova-area/calendario", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, mes, ...(compacto ? { compacto: true } : {}) }), signal: pedidoController.signal,
        });
        const corpo = await r.json();
        if (controller.signal.aborted || pedido !== pedidoCalendario.current) return;
        if (!r.ok) {
          if (piloto && [401, 403].includes(r.status)) { setDados(null); setSelecionado(null); }
          throw new Error(corpo.erro ?? "Não foi possível carregar o calendário.");
        }
        if (corpo.mes !== mes || !Array.isArray(corpo.acontecimentos) || (compacto && !Array.isArray(corpo.proximos))) throw new Error("A consulta do calendário ficou incompleta. Tenta novamente.");
        setDados(corpo);
        setErro("");
        setSelecionado(atual => atual ? [...corpo.acontecimentos, ...(corpo.proximos ?? []), ...(corpo.presenciais ?? [])].find((a: AcontecimentoCalendario) => a.id === atual.id) ?? null : null);
        setEstado("pronto");
      } catch (falha) {
        if (controller.signal.aborted || pedido !== pedidoCalendario.current) return;
        setErro(pedidoController.signal.aborted ? "A ligação demorou demasiado. Tenta novamente." : falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente.");
        setEstado("erro");
      } finally { window.clearTimeout(tempoLimite); controller.signal.removeEventListener("abort", cancelar); ocupado = false; }
    }
    void carregar();
    const aoVoltar = () => { if (document.visibilityState === "visible") void carregar(); };
    const intervaloAtualizacao = piloto ? window.setInterval(aoVoltar, 60_000) : null;
    if (piloto) { window.addEventListener("focus", aoVoltar); document.addEventListener("visibilitychange", aoVoltar); }
    return () => { controller.abort(); if (intervaloAtualizacao) window.clearInterval(intervaloAtualizacao); window.removeEventListener("focus", aoVoltar); document.removeEventListener("visibilitychange", aoVoltar); };
  }, [email, mes, tentativa, compacto, piloto]);

  useEffect(() => {
    if (apenasDetalhes) return;
    if (selecionado && !dialogo.current?.open) dialogo.current?.showModal();
    if (!selecionado && dialogo.current?.open) dialogo.current.close();
  }, [selecionado, apenasDetalhes]);

  useEffect(() => {
    if (!entrada?.acontecimentoId || entradaAberta.current || estado !== "pronto" || dados?.mes !== entrada.mes) return;
    entradaAberta.current = true;
    const acontecimento = [...dados.acontecimentos, ...(dados.proximos ?? []), ...(dados.presenciais ?? [])].find(a => a.id === entrada.acontecimentoId);
    if (acontecimento) abrirAcontecimento(acontecimento);
    else setErro("Esta atividade já não está disponível. Consulta as restantes atividades do calendário.");
  }, [piloto, entrada, estado, dados]);

  function escolherMes(novo: string) {
    if (!/^(20\d{2})-(0[1-9]|1[0-2])$/.test(novo)) return;
    setMes(novo);
    setDiaSelecionado(novo === hoje.slice(0, 7) ? hoje : `${novo}-01`);
    setSelecionado(null);
    setMostrarDia(false);
  }

  function escolherDia(dia: string) {
    if (!dia.startsWith(mes)) escolherMes(dia.slice(0, 7));
    setDiaSelecionado(dia);
    if (simplificado) setMostrarDia(true);
  }

  const acontecimentos = (piloto || estado !== "erro") && dados?.mes === mes ? dados.acontecimentos : [];
  const visiveis = acontecimentos.filter(a => categorias.includes(a.categoria));
  const porDia = new Map<string, AcontecimentoCalendario[]>();
  for (const a of visiveis) {
    const dia = diaDoAcontecimento(a);
    porDia.set(dia, [...(porDia.get(dia) ?? []), a]);
  }
  const presenciais = piloto || estado !== "erro" ? dados?.presenciais ?? null : null;
  const presenciaisPorMes = new Map<string, AcontecimentoCalendario[]>();
  for (const a of presenciais ?? []) {
    const chave = a.comecaEm.slice(0, 7);
    presenciaisPorMes.set(chave, [...(presenciaisPorMes.get(chave) ?? []), a]);
  }
  const tituloMes = new Date(`${mes}-01T12:00:00Z`).toLocaleDateString("pt-PT", { month: "long", year: "numeric", timeZone: "Europe/Lisbon" });

  function lista(listaEventos: AcontecimentoCalendario[]) {
    return <div className={s.lista}>{listaEventos.map(a => <button type="button" key={a.id} className={s.itemAgenda} data-categoria={a.categoria} data-criado-pelo-admin={a.criadaPeloAdmin} onClick={() => abrirAcontecimento(a)}>
      <MarcaAcontecimento categoria={a.categoria} criadaPeloAdmin={a.criadaPeloAdmin} />
      <span className={s.itemTexto}><strong>{a.titulo}</strong><span>{horario(a)} · {NOMES_CATEGORIAS[a.categoria]}</span>{a.local && <small>{a.local}</small>}</span>
      <BandeiraFormacao lingua={a.lingua} className={s.bandeiraAgenda} />
      <span aria-hidden="true">↗</span>
    </button>)}</div>;
  }

  function adicionarAoCalendario(a: AcontecimentoCalendario) {
    const url = URL.createObjectURL(new Blob([ficheiroCalendario(a)], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = `tropa-de-elite-${encodeURIComponent(a.id)}.ics`;
    link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function detalhes() {
    return selecionado && <div>
      {!apenasDetalhes && <button type="button" className={s.fechar} onClick={() => setSelecionado(null)} aria-label="Fechar detalhes">×</button>}
      <span className={s.tipoDetalhes} data-categoria={selecionado.categoria} data-criado-pelo-admin={selecionado.criadaPeloAdmin}><MarcaAcontecimento categoria={selecionado.categoria} criadaPeloAdmin={selecionado.criadaPeloAdmin} />{NOMES_CATEGORIAS[selecionado.categoria]}</span>
      {!apenasDetalhes && <h2 id={compacto ? "titulo-acontecimento-inicio" : "titulo-acontecimento"}>{selecionado.titulo}</h2>}
      <p>{selecionado.diaFim ? intervalo(selecionado) : dataLonga(diaDoAcontecimento(selecionado))}</p>
      <p><strong>{horario(selecionado)}</strong>{!selecionado.diaInteiro && " · Hora de Portugal"}</p>
      {selecionado.local && <p>{selecionado.local}</p>}
      {piloto && <p>{formatoAcontecimento(selecionado)} · <strong>{estadoInscricao(selecionado)}</strong></p>}
      {piloto && <div className={s.descricaoDetalhes}><h3>Sobre esta atividade</h3><p>{selecionado.descricao || "Descrição ainda não disponibilizada pela organização."}</p><p><strong>Formador / responsável:</strong> {selecionado.responsavel || "Por confirmar"}</p>{selecionado.detalhesAtualizadosEm && <small>Detalhes atualizados em {new Date(selecionado.detalhesAtualizadosEm).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}</small>}</div>}
      {selecionado.lingua && <p className={s.linguaDetalhes}><BandeiraFormacao lingua={selecionado.lingua} /> {LINGUAS_FORMACOES[selecionado.lingua].nome}</p>}
      <div className={s.acoes} data-categoria={selecionado.categoria}>
        {selecionado.webinarId && <button type="button" className={`${estilos.botao} ${s.botaoAcao}`} disabled={aPedir || (piloto && !acontecimentoPorTerminar(selecionado))} onClick={() => void pedirAcesso()}>
          {aPedir ? "A preparar o teu acesso…" : !selecionado.inscrito ? "Inscrever-me" : selecionado.categoria === "webinar" ? "Entrar no webinar" : selecionado.categoria === "welcome" ? "Entrar na sessão" : "Entrar na formação"} <span aria-hidden="true">↗</span>
        </button>}
        {selecionado.url && <a className={`${estilos.botao} ${s.botaoAcao}`} href={selecionado.url} target="_blank" rel="noopener noreferrer">{selecionado.categoria === "icligo" ? "Ir para a formação" : selecionado.id === "convencao-2027" ? "Comprar bilhetes" : "Ver evento"} <span aria-hidden="true">↗</span></a>}
        {selecionado.id === "teambuilding-2026" && <>
          <button type="button" className={`${estilos.botao} ${s.botaoAcao}`} disabled={!selecionado.inscricoesAbertas || mostrarInscricaoEvento} onClick={() => setMostrarInscricaoEvento(true)}>{selecionado.inscricoesAbertas ? "Inscrever-me no evento" : "Inscrições encerradas"}</button>
          {mostrarInscricaoEvento && <EventoForm email={email} nome={nome} />}
        </>}
        {confirmado && <p role="status" className={s.confirmado}>✓ Inscrição confirmada. Já podes usar o botão para entrar.</p>}
        {erroAcao && <p role="alert" className={s.erroAcao}>{erroAcao}</p>}
        {piloto && <><button type="button" className={s.adicionarCalendario} onClick={() => adicionarAoCalendario(selecionado)}>Adicionar ao meu calendário</button><small className={s.notaCalendario}>Adicionar ao calendário não faz a inscrição.</small></>}
      </div>
    </div>;
  }

  if (compacto && !piloto) return null;
  // A notificação já tem o seu diálogo: reutilizar só o conteúdo e as ações da atividade.
  if (apenasDetalhes) return <div className={s.detalhesNotificacao} data-detalhes-notificacao>
    {estado === "carregar" && !selecionado && <p role="status">A carregar os detalhes da atividade…</p>}
    {erro && <div className={s.erro} role="alert"><p>{erro}</p><button type="button" onClick={() => setTentativa(n => n + 1)}>Tentar novamente</button></div>}
    {detalhes()}
  </div>;
  return <section id={compacto ? "calendario-inicio" : "calendario"} className={simplificado ? s.simplificado : undefined} data-calendario-simplificado={simplificado || undefined} aria-label={compacto ? "Resumo do calendário da equipa" : "Calendário mensal"}>
    {compacto ? <CalendarioCompacto dados={dados} mes={mes} hoje={hoje} diaSelecionado={diaSelecionado} aCarregar={estado === "carregar"} erro={erro}
      aoEscolherDia={escolherDia} aoEscolherMes={escolherMes} aoAbrir={abrirAcontecimento}
      aoVerCompleto={aoVerCompleto ? () => aoVerCompleto({ mes, dia: diaSelecionado }) : undefined}
      aoTentar={() => setTentativa(n => n + 1)} /> : <>
    {simplificado ? <div className={s.tituloSimples}><h2>Calendário</h2></div> : <div className={estilos.intro}>
      <span className={estilos.etiqueta}>A TUA AGENDA</span>
      <h1>Calendário<span>.</span></h1>
      <p>Webinars, Welcome Aboard, formações e eventos da equipa num só lugar.</p>
    </div>}
    <div className={s.contentor}>
      <div className={s.barra}>
        {vista === "presenciais" ? <div className={s.navegacao}><h2 id="mes-calendario" className={s.semMaiusculas}>Eventos presenciais</h2></div> : <div className={s.navegacao}>
          <button type="button" onClick={() => escolherMes(hoje.slice(0, 7))}>Hoje</button>
          <button type="button" aria-label="Mês anterior" disabled={mes === "2000-01"} onClick={() => escolherMes(mudarMes(mes, -1))}>‹</button>
          <button type="button" aria-label="Mês seguinte" disabled={mes === "2099-12"} onClick={() => escolherMes(mudarMes(mes, 1))}>›</button>
          <h2 id="mes-calendario">{tituloMes}</h2>
        </div>}
        <div className={s.controlos}>
          {!simplificado && vista !== "presenciais" && <input type="month" aria-label="Escolher mês" value={mes} min="2000-01" max="2099-12" onChange={e => escolherMes(e.target.value)} />}
          <div className={s.vistas} aria-label="Vista do calendário">
            <button type="button" aria-pressed={vista === "mes"} onClick={() => setVista("mes")}>Mês</button>
            <button type="button" aria-pressed={vista === "agenda"} onClick={() => setVista("agenda")}>Agenda</button>
            <button type="button" aria-pressed={vista === "presenciais"} onClick={() => setVista("presenciais")}>Eventos presenciais</button>
          </div>
        </div>
      </div>
      {!simplificado && vista !== "presenciais" && <div className={s.legenda} aria-label="Filtrar acontecimentos">
        {CATEGORIAS.map(c => <button key={c} type="button" data-categoria={c} aria-pressed={categorias.includes(c)} onClick={() => setCategorias(atual => atual.includes(c) ? atual.filter(v => v !== c) : [...atual, c])}>
          <span className={s.ponto} aria-hidden="true" />{NOMES_CATEGORIAS[c]}
        </button>)}
      </div>}
      {vista === "presenciais" ? <p className={s.resumo} aria-live="polite">{estado === "erro" ? "Calendário indisponível" : presenciais === null ? "A carregar os eventos presenciais…" : `${presenciais.length} ${presenciais.length === 1 ? "evento presencial" : "eventos presenciais"} a partir de hoje`}</p> : <p className={s.resumo} aria-live="polite">{estado === "erro" ? "Calendário indisponível" : estado === "carregar" || dados?.mes !== mes ? "A carregar os acontecimentos…" : `${visiveis.length} ${visiveis.length === 1 ? "acontecimento" : "acontecimentos"} neste mês · Horas de Portugal`}</p>}
      {!simplificado && vista !== "presenciais" && dados?.mes === mes && dados.forum?.atualizadoEm && <p className={s.importacao}>Formações iCliGo atualizadas automaticamente · {new Date(dados.forum.atualizadoEm).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" })}</p>}
      {vista !== "presenciais" && dados?.mes === mes && dados.forum?.aviso && <p className={s.avisoImportacao} role="status">{dados.forum.aviso} As formações já importadas continuam disponíveis.</p>}
      {estado === "erro" && <div className={s.erro} role="alert"><p>{erro}</p>{piloto && dados && <p>A última consulta continua visível enquanto tentas atualizar.</p>}<button type="button" onClick={() => setTentativa(n => n + 1)}>Tentar novamente</button></div>}
      {vista === "presenciais" ? <div className={s.agendaMes}>
        {[...presenciaisPorMes.entries()].map(([chave, eventos]) => <div key={chave}>
          <h3 className={s.semMaiusculas}>{new Date(`${chave}-01T12:00:00Z`).toLocaleDateString("pt-PT", { month: "long", year: "numeric", timeZone: "Europe/Lisbon" }).replace(/^./, l => l.toUpperCase())}</h3>
          <div className={s.lista}>{eventos.map(a => <button type="button" key={a.id} className={s.itemAgenda} data-categoria={a.categoria} aria-haspopup="dialog" onClick={() => abrirAcontecimento(a)}>
            <DataPresencial acontecimento={a} />
            <span className={s.itemTexto}><strong>{a.titulo}</strong><span>{intervalo(a)}</span>{a.local && <small>{a.local}</small>}</span>
            <span aria-hidden="true">↗</span>
          </button>)}</div>
        </div>)}
        {presenciais?.length === 0 && <p>Sem eventos presenciais anunciados a partir de hoje.</p>}
      </div> : vista === "mes" ? <>
        <div className={s.deslocacaoMes} tabIndex={0} role="region" aria-label={`Calendário de ${tituloMes}`}>
        <div className={s.grelha} aria-labelledby="mes-calendario" aria-busy={estado === "carregar"}>
          {DIAS_SEMANA.map(d => <div className={s.diaSemana} key={d}>{d}</div>)}
          {diasDoMes(mes).map(dia => <div key={dia} className={s.dia} data-dia={dia} data-fora={!dia.startsWith(mes)} data-selecionado={diaSelecionado === dia}>
            <button type="button" className={s.numero} data-hoje={dia === hoje} aria-label={dataLonga(dia)} aria-pressed={diaSelecionado === dia} onClick={() => escolherDia(dia)}>{Number(dia.slice(-2))}</button>
            <div className={s.eventosDia}>{(porDia.get(dia) ?? []).slice(0, simplificado ? 1 : undefined).map(a => <button type="button" className={s.acontecimento} key={a.id} data-categoria={a.categoria} data-criado-pelo-admin={a.criadaPeloAdmin} data-com-lingua={!!a.lingua} title={`${a.titulo} · ${horario(a)}${a.lingua ? ` · ${LINGUAS_FORMACOES[a.lingua].nome}` : ""}`} aria-label={`${a.titulo}, ${dataLonga(dia)}, ${horario(a)}${a.lingua ? `, ${LINGUAS_FORMACOES[a.lingua].nome}` : ""}`} aria-haspopup="dialog" onClick={() => { setDiaSelecionado(dia); abrirAcontecimento(a); }}>
              <MarcaAcontecimento categoria={a.categoria} criadaPeloAdmin={a.criadaPeloAdmin} />
              <span className={s.conteudoEvento}>
                <span className={s.hora}>{a.diaInteiro ? "Hora por confirmar" : hora(a.comecaEm)}</span>
                <span className={s.eventoTexto}>{a.titulo}</span>
              </span>
              <BandeiraFormacao lingua={a.lingua} className={s.bandeiraEvento} />
            </button>)}{simplificado && (porDia.get(dia)?.length ?? 0) > 1 && <button type="button" className={s.maisEventos} aria-label={`Ver todas as ${porDia.get(dia)!.length} atividades de ${dataLonga(dia)}`} onClick={() => escolherDia(dia)}>+{porDia.get(dia)!.length - 1} mais</button>}</div>
          </div>)}
        </div>
        </div>
        {(!simplificado || mostrarDia) && <div className={s.agendaDia}>
          <h3>{dataLonga(diaSelecionado)}</h3>
          {porDia.has(diaSelecionado) ? lista(porDia.get(diaSelecionado)!) : estado === "pronto" && <p>Sem acontecimentos para este dia.</p>}
        </div>}
      </> : <div className={s.agendaMes}>
        {[...porDia.entries()].map(([dia, eventos]) => <div key={dia}><h3>{dataLonga(dia)}</h3>{lista(eventos)}</div>)}
        {estado === "pronto" && !visiveis.length && <p>Sem acontecimentos para os filtros selecionados neste mês.</p>}
      </div>}
    </div>
    </>}
    <dialog ref={dialogo} className={s.dialogo} aria-labelledby={compacto ? "titulo-acontecimento-inicio" : "titulo-acontecimento"} onCancel={() => setSelecionado(null)} onClick={e => { if (e.target === e.currentTarget) setSelecionado(null); }}>
      {detalhes()}
    </dialog>
  </section>;
}
