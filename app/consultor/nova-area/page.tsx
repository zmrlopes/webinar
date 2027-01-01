"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  podeVerNovaArea,
  ehContaPilotoNovaArea,
  type DadosNovaArea,
} from "@/lib/consultor-nova-area";
import { podeVerAreaEquipa } from "@/lib/lideres-equipa";
import { EquipaCoreAcompanhamento } from "./equipa-core";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";
import { AdminBlackFriday } from "./admin-blackfriday";
import { AdminBeARock } from "./admin-be-a-rock";
import { EMAIL_EQUIPA_ANA_BE_A_ROCK } from "@/lib/be-a-rock";
import { lerEmailGuardado, limparEmailGuardado, guardarEmail } from "../armazenamento";
import { seccaoEntradaNovaArea, type SeccaoNovaArea } from "@/lib/consultor-navegacao";
import estilos from "./nova-area.module.css";
import { ProximoWebinar } from "./organizacao";
import { ChecklistMentor } from "./mentor-checklist";
import { IntegracoesMentor } from "./integracao-tp";
import { LeadsNovaArea } from "./leads";
import { ProximasFormacoes, FormacoesGravadas, DocumentosNovaArea } from "./formacao";
import { CalendarioConsultor } from "./calendario";
import { CalendarioCriativo } from "./calendario-criativo";
import { EventosPresenciais } from "./eventos";
import { InicioNovaArea } from "./inicio";
import { ComunicadosSeccao } from "./comunicados";
import { TestemunhosNovaArea } from "./testemunhos";
import { AssistenteEquipa } from "./assistente";
import { CalculadorasNovaArea } from "./calculadoras";
import { CoreRankNovaArea, CoreRankTerminado } from "./core-rank";
import { coreAntigoTerminado } from "@/lib/core-rank";
import { ReservasNovaArea } from "./reservas";
import { DestinoDiaNovaArea } from "./destino-dia";
import type { DadosReserva } from "@/lib/reservas";
import { TravelPlannerNovaArea } from "./travel-planner";
import { PropostaNovaArea } from "./proposta";
import { OperadoresNovaArea } from "./operadores";
import { PedidosOrcamentoNovaArea } from "./orcamentos";
import { NegocioNovaArea } from "./negocio";
import { BarraJornada } from "./jornada";
import { AcoesObrigatorias } from "./acoes-obrigatorias";
import { PesquisaGlobal } from "./pesquisa-global";
import { AcompanhamentoCoreRank } from "./core-rank-acompanhamento";
import { CoreRankDia } from "./core-rank-dia";
import { ComunidadesPiloto } from "./comunidades";
import { EquipaCoreRank } from "./plano-orientado";
import { CartaoProximaAcao, JornadaMissao } from "./jornada-15k";
import orientado from "./plano-orientado.module.css";
import { MarketingPiloto } from "./marketing";
import { SinoInformacoes } from "./informacoes";
import type { EstadoInformacoesPiloto } from "@/lib/informacoes-piloto";
import type { DestinoPesquisa } from "@/lib/pesquisa-global";
import { FRASE_INCENTIVOS, avisosAtuaisDashboard, dashboard2027ParaTodos, temDashboard2027 } from "@/lib/dashboard-tp-2027";
import { MenuDashboard2027 } from "./menu-2027";
import { veIncentivos2027 } from "@/lib/incentivos-2027";
import { Incentivos2027 } from "./incentivos";
import dashboard2027 from "./dashboard-2027.module.css";
import type { AtualizarAvisoSondagem } from "@/lib/sondagens-eventos";
import { limparPrimeirosPassos, lerProgressoLocalPrimeirosPassos, chaveProgressoLocalPrimeirosPassos, RESUMO_PRIMEIROS_PASSOS, TOTAL_PRIMEIROS_PASSOS } from "@/lib/primeiros-passos";

function Seta() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function GrupoMenu({ titulo, ativo, children }: { titulo: string; ativo: boolean; children: ReactNode }) {
  return <details className={estilos.grupoMenu}>
    <summary className={estilos.tituloMenu} data-ativo={ativo}>
      {titulo}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </summary>
    <div className={estilos.itensMenu}>{children}</div>
  </details>;
}

export default function NovaAreaConsultor() {
  const [estado, setEstado] = useState<"a-carregar" | "sem-acesso" | "erro" | "pronto">("a-carregar");
  const [email, setEmail] = useState("");
  const [emailEntrada, setEmailEntrada] = useState("");
  const [aEntrar, setAEntrar] = useState(false);
  const [categoriaInicial, setCategoriaInicial] = useState<string | null>(null);
  const [dados, setDados] = useState<DadosNovaArea | null>(null);
  const [vistaNegocio, setVistaNegocio] = useState<"mapas" | "patamar">("mapas");
  const [pedidoNegocio, setPedidoNegocio] = useState(0);
  const [feitos, setFeitos] = useState<number[]>([]);
  const [erro, setErro] = useState("");
  const [seccao, setSeccao] = useState<SeccaoNovaArea>("inicio");
  const [assistenteAberto, setAssistenteAberto] = useState(false);
  const [reservasAberto, setReservasAberto] = useState(false);
  const [destinoParaTemplate, setDestinoParaTemplate] = useState<{ token: number; dados: DadosReserva } | null>(null);
  const [coreAberto, setCoreAberto] = useState(false);
  const [abrirRelatoriosCore, setAbrirRelatoriosCore] = useState(0);
  const [aGuardarPasso, setAGuardarPasso] = useState<number | null>(null);
  const [erroProgresso, setErroProgresso] = useState("");
  const [acabadoAgora, setAcabadoAgora] = useState(false);
  const [voltarAoInicio, setVoltarAoInicio] = useState(false);
  const conteudo = useRef<HTMLElement>(null);
  const menu = useRef<HTMLElement>(null);
  const [pedidoNavegacao, setPedidoNavegacao] = useState(0);
  const [pedidoAvisos, setPedidoAvisos] = useState(0);
  const [mostrarVoltarAoMenu, setMostrarVoltarAoMenu] = useState(false);
  const [menu2027Aberto, setMenu2027Aberto] = useState(false);
  const [agoraDashboard, setAgoraDashboard] = useState(() => new Date());
  const [entradaCalendario, setEntradaCalendario] = useState<{ mes: string; dia: string; acontecimentoId?: string } | undefined>();
  const [destinoPesquisa, setDestinoPesquisa] = useState<Extract<DestinoPesquisa, { tipo: "seccao" }> | null>(null);
  const [pedidoPesquisa, setPedidoPesquisa] = useState(0);
  const [informacoes, setInformacoes] = useState<EstadoInformacoesPiloto | null>(null);
  useEffect(() => { setInformacoes(null); }, [email]);
  useEffect(() => {
    if (!pedidoPesquisa || !destinoPesquisa || destinoPesquisa.comunicadoId) return;
    const alvo = destinoPesquisa.ancora ? document.getElementById(destinoPesquisa.ancora) : conteudo.current;
    if (!alvo) return;
    alvo.tabIndex = -1;
    alvo.focus({ preventScroll: true });
    alvo.scrollIntoView({ block: "start", behavior: "instant" });
  }, [pedidoPesquisa, destinoPesquisa]);
  const atualizarAvisoSondagem: AtualizarAvisoSondagem = useCallback((id, aviso) => {
    setDados(atual => atual ? {
      ...atual, avisos: [...atual.avisos.filter(a => a.id !== id), ...(aviso ? [aviso] : [])],
    } : atual);
  }, []);

  useEffect(() => {
    if (!temDashboard2027(email)) return;
    const atualizar = () => { if (document.visibilityState === "visible") setAgoraDashboard(new Date()); };
    const intervalo = window.setInterval(atualizar, 60_000);
    window.addEventListener("focus", atualizar);
    document.addEventListener("visibilitychange", atualizar);
    return () => { window.clearInterval(intervalo); window.removeEventListener("focus", atualizar); document.removeEventListener("visibilitychange", atualizar); };
  }, [email]);

  useEffect(() => {
    if (!pedidoAvisos) return;
    const avisos = document.getElementById("questionarios-inicio");
    avisos?.focus({ preventScroll: true });
    avisos?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [pedidoAvisos]);

  useEffect(() => {
    if (!voltarAoInicio) return;
    conteudo.current?.focus({ preventScroll: true });
    conteudo.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    setVoltarAoInicio(false);
  }, [voltarAoInicio]);

  useEffect(() => {
    if (!pedidoNavegacao || !window.matchMedia("(max-width: 760px)").matches) return;
    conteudo.current?.focus({ preventScroll: true });
    conteudo.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [pedidoNavegacao]);

  useEffect(() => {
    if (estado !== "pronto" || !menu.current) return;
    const observador = new IntersectionObserver(([entrada]) => {
      setMostrarVoltarAoMenu(!!entrada && !entrada.isIntersecting && entrada.boundingClientRect.bottom < 0);
    });
    observador.observe(temDashboard2027(email) ? menu.current.closest("aside") ?? menu.current : menu.current);
    return () => observador.disconnect();
  }, [estado, email]);

  function abrirSeccao(proxima: typeof seccao) {
    setMenu2027Aberto(false);
    setDestinoPesquisa(null);
    setEntradaCalendario(undefined);
    if (proxima === "assistente") setAssistenteAberto(true);
    if (proxima === "core-rank") setCoreAberto(true);
    if (proxima === "reservas") setReservasAberto(true);
    setSeccao(proxima);
    // O contador também permite voltar ao conteúdo ao clicar na secção já ativa.
    setPedidoNavegacao(pedido => pedido + 1);
  }

  function criarTemplateComDestinoDia(dadosViagem: DadosReserva) {
    setDestinoParaTemplate(atual => ({ token: (atual?.token ?? 0) + 1, dados: dadosViagem }));
    abrirSeccao("reservas");
  }

  function voltarAoMenu() {
    if (temDashboard2027(email)) {
      setMenu2027Aberto(true);
      requestAnimationFrame(() => {
        menu.current?.querySelector<HTMLElement>("button[aria-current='page'], summary[data-ativo='true']")?.focus({ preventScroll: true });
        menu.current?.scrollIntoView({ block: "start", behavior: "instant" });
      });
      return;
    }
    const ativo = menu.current?.querySelector<HTMLButtonElement>("button[aria-current='page']");
    // Com grupos dentro de grupos, foca o título do grupo fechado mais exterior.
    let grupo = ativo?.closest("details") ?? null, fechado: HTMLDetailsElement | null = null;
    while (grupo) { if (!grupo.open) fechado = grupo; grupo = grupo.parentElement?.closest("details") ?? null; }
    const destino = fechado ? fechado.querySelector<HTMLElement>("summary") : ativo;
    destino?.focus({ preventScroll: true });
    menu.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  useEffect(() => {
    const conta = lerEmailGuardado()?.trim().toLowerCase() ?? "";
    const souLiderConta = podeVerAreaEquipa(conta);
    if (!podeVerNovaArea(conta) && !souLiderConta) { setEstado("sem-acesso"); return; }
    if (souLiderConta && !podeVerNovaArea(conta)) setSeccao("admin");
    else {
      const pedida = seccaoEntradaNovaArea(window.location.search, souLiderConta, temDashboard2027(conta));
      setSeccao(pedida);
      setAssistenteAberto(pedida === "assistente");
      setReservasAberto(pedida === "reservas");
      setCoreAberto(pedida === "core-rank");
      setCategoriaInicial(new URLSearchParams(window.location.search).get("categoria"));
      setVistaNegocio(new URLSearchParams(window.location.search).get("vista") === "patamar" ? "patamar" : "mapas");
    }
    const controller = new AbortController();
    setEmail(conta);
    let progressoLocal: number[] = [];
    try {
      progressoLocal = lerProgressoLocalPrimeirosPassos(conta, localStorage);
    } catch { /* O progresso continua a funcionar se o armazenamento estiver indisponível. */ }
    async function carregar() {
      try {
        const resposta = await fetch("/api/consultor/nova-area", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: conta }), signal: controller.signal,
        });
        const corpo = await resposta.json();
        if (controller.signal.aborted) return;
        if (resposta.status === 403) { setEstado("sem-acesso"); return; }
        if (!resposta.ok) throw new Error(corpo.erro ?? "Não foi possível carregar a nova área.");
        let feitosGuardados = limparPrimeirosPassos(corpo.primeirosPassos?.feitos);
        if (temDashboard2027(conta) && !corpo.primeirosPassos?.guardado && (conta === EMAIL_PAINEL_DEMONSTRACAO || progressoLocal.length)) {
          const importacao = await fetch("/api/consultor/nova-area/progresso", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: conta, versao: 2, feitos: limparPrimeirosPassos([...feitosGuardados, ...progressoLocal]) }), signal: controller.signal,
          });
          const progresso = await importacao.json();
          if (!importacao.ok) throw new Error(progresso.erro ?? "Não foi possível recuperar os teus primeiros passos.");
          feitosGuardados = limparPrimeirosPassos(progresso.feitos);
        }
        if (controller.signal.aborted) return;
        setFeitos(feitosGuardados);
        setDados(corpo);
        setEstado("pronto");
      } catch (falha) {
        if (controller.signal.aborted) return;
        setErro(falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente.");
        setEstado("erro");
      }
    }
    void carregar();
    return () => controller.abort();
  }, []);

  async function entrar() {
    if (aEntrar) return;
    setAEntrar(true);
    setErro("");
    try {
      const conta = emailEntrada.trim().toLowerCase();
      const resposta = await fetch("/api/consultor/backoffice/identificar", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: conta }),
      });
      const corpo = await resposta.json();
      if (!resposta.ok) throw new Error(corpo.erro ?? "Não foi possível entrar. Tenta novamente.");
      if (!corpo.ehConsultorEquipa && !ehContaPilotoNovaArea(conta)) throw new Error("Não encontrámos esta conta na equipa.");
      guardarEmail(conta);
      window.location.reload();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente.");
      setAEntrar(false);
    }
  }

  async function alternarPasso(numero: number) {
    if (aGuardarPasso !== null) return;
    setAGuardarPasso(numero);
    setErroProgresso("");
    try {
      const resposta = await fetch("/api/consultor/nova-area/progresso", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, versao: 2, passo: numero, concluido: !feitos.includes(numero) }),
      });
      const corpo = await resposta.json();
      if (!resposta.ok) throw new Error(corpo.erro ?? "Não foi possível guardar este passo.");
      const atualizados = limparPrimeirosPassos(corpo.feitos);
      setFeitos(atualizados);
      try { localStorage.setItem(chaveProgressoLocalPrimeirosPassos(email), JSON.stringify(atualizados)); } catch { /* A conta já tem o progresso guardado. */ }
      if (atualizados.length === TOTAL_PRIMEIROS_PASSOS) {
        setAcabadoAgora(true);
        setSeccao("inicio");
        setVoltarAoInicio(true);
      }
    } catch (falha) {
      setErroProgresso(falha instanceof Error ? falha.message : "Não foi possível guardar este passo. Tenta novamente.");
    } finally { setAGuardarPasso(null); }
  }

  if (estado !== "pronto" || !dados) {
    return (
      <div className={estilos.pagina}>
        <div className={estilos.estado} aria-live="polite">
          <span className={estilos.etiqueta}>A MINHA ÁREA</span>
          <h1>{estado === "a-carregar" ? "A preparar a tua área…" : estado === "sem-acesso" ? "Entra na tua área" : "Não conseguimos carregar a página"}</h1>
          <p>{estado === "erro" ? erro : estado === "sem-acesso" ? "Usa o email com que estás registado na equipa." : "Os teus primeiros passos estão a chegar."}</p>
          {estado === "sem-acesso" && <form onSubmit={e => { e.preventDefault(); void entrar(); }} style={{ display: "grid", gap: "1rem", maxWidth: 360, margin: "1rem auto" }}>
            <label htmlFor="email-consultor">O teu email</label>
            <input id="email-consultor" type="email" autoComplete="email" required value={emailEntrada} onChange={e => setEmailEntrada(e.target.value)} style={{ padding: "0.8rem", border: "1px solid #4b5320", borderRadius: 8, fontSize: "1rem", minWidth: 0 }} />
            <button type="submit" className={estilos.botao} disabled={aEntrar}>{aEntrar ? "A entrar…" : "Entrar"}</button>
            {erro && <p role="alert">{erro}</p>}
          </form>}
          {estado === "erro" && <button className={estilos.botaoSecundario} onClick={() => window.location.reload()}>Tentar novamente</button>}
        </div>
      </div>
    );
  }

  const souLider = podeVerAreaEquipa(email);
  const soAdmin = souLider && !podeVerNovaArea(email);
  const novaVersao = temDashboard2027(email);
  const totalFeitos = feitos.length;
  const primeiroNome = dados.nome.split(" ")[0];
  const avisosVisiveis = avisosAtuaisDashboard(email, dados.avisos ?? [], agoraDashboard);
  const respostasPendentes = avisosVisiveis.length;
  function navegar2027(destino: SeccaoNovaArea, vista?: "mapas" | "patamar") {
    if (destino === "negocio") { setVistaNegocio(vista ?? "mapas"); setPedidoNegocio(n => n + 1); }
    abrirSeccao(destino);
  }
  function abrirPesquisa(destino: Exclude<DestinoPesquisa, { tipo: "recurso" }>) {
    if (destino.tipo === "calendario") {
      abrirSeccao("calendario");
      setEntradaCalendario(destino);
    } else {
      navegar2027(destino.seccao, destino.vista);
      setDestinoPesquisa(destino);
    }
    setPedidoPesquisa(n => n + 1);
  }
  function atualizarInscricaoCalendario(id: string) {
    setDados(atual => atual ? { ...atual,
      proximasFormacoes: atual.proximasFormacoes.map(f => f.id === id && f.tipo === "interna" ? { ...f, inscrito: true } : f),
      proximoWebinar: atual.proximoWebinar?.id === id ? { ...atual.proximoWebinar, inscrito: true } : atual.proximoWebinar,
    } : atual);
  }
  const avisoRespostas = `${respostasPendentes} ${respostasPendentes === 1 ? "resposta pendente" : "respostas pendentes"}`;
  return (
    <div data-dashboard-2027={novaVersao} className={`${estilos.pagina} ${seccao === "negocio" ? estilos.paginaNegocio : ""} ${novaVersao ? dashboard2027.piloto : ""}`}>
      <div className={estilos.contentor}>
        {novaVersao && <AcoesObrigatorias key={email} email={email} uplineEmail={dados.upline?.email} aoInscrever={atualizarInscricaoCalendario} aoAtualizarAviso={atualizarAvisoSondagem} aoSair={() => { limparEmailGuardado(); setDados(null); setEstado("sem-acesso"); }} />}
        <header className={`${estilos.topo} ${!soAdmin ? estilos.topoComJornada : ""} ${novaVersao ? dashboard2027.topoPesquisa : ""}`}>
          <div className={estilos.marca}>
            <span className={estilos.simbolo} aria-hidden="true"><img src="/icons/icon-192.png" alt="" width="44" height="44" /></span>
            <div><span className={estilos.etiqueta}>TROPA DE ELITE{novaVersao ? " · 2027" : ""}</span><p>{novaVersao ? "O teu próximo passo começa aqui." : "A minha área"}</p></div>
          </div>
          {novaVersao && <PesquisaGlobal key={email} email={email} aoAbrir={abrirPesquisa} />}
          <div className={estilos.conta}>
            <div className={estilos.identidadeConta}>
              <div><strong>Olá, {primeiroNome}</strong><span className={estilos.emailConta}>{email}</span></div>
              <SinoInformacoes key={email} email={email} aoEstado={setInformacoes} aoAbrir={abrirPesquisa} aoSair={() => { limparEmailGuardado(); setDados(null); setEstado("sem-acesso"); }} />
              {!informacoes?.ativo && !novaVersao && respostasPendentes > 0 && <button type="button" className={estilos.avisosConta} aria-label={`${avisoRespostas}. Ver questionários e sondagens.`} title={avisoRespostas} aria-controls="questionarios-inicio" onClick={() => { setSeccao("inicio"); setPedidoAvisos(pedido => pedido + 1); }}>
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4M12 2V1" /></svg>
                <span className={estilos.numeroAvisos} aria-hidden="true">{respostasPendentes}</span>
              </button>}
            </div>
            {novaVersao && <button type="button" className={dashboard2027.menuTopo} aria-label="Abrir menu da área" aria-controls="menu-nova-area" onClick={voltarAoMenu}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>Menu</button>}
            <button type="button" className={estilos.sair} onClick={() => { limparEmailGuardado(); setDados(null); setEstado("sem-acesso"); }}>Sair <Seta /></button>
          </div>
        </header>

        {!soAdmin && <div className={novaVersao ? orientado.jornada : undefined}><BarraJornada key={email} email={email} inicial={dados.jornada ?? null} aoVerDetalhe={() => {setVistaNegocio("patamar"); setPedidoNegocio(n => n + 1); abrirSeccao("negocio");}} />{novaVersao && !["comeca-aqui", "mentor-checklist"].includes(seccao) && <CartaoProximaAcao email={email} variante="pc" abrir={() => abrirSeccao("comeca-aqui")} />}</div>}

        <div className={estilos.layout}>
          <aside className={`${estilos.lateral} ${novaVersao ? dashboard2027.lateral : ""}`} data-aberto={menu2027Aberto}>
            {novaVersao && <button type="button" className={dashboard2027.abrirMenu} aria-expanded={menu2027Aberto} aria-controls="menu-nova-area" onClick={() => setMenu2027Aberto(aberto => !aberto)}><span>{menu2027Aberto ? "Fechar menu" : "Explorar a minha área"}</span><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={menu2027Aberto ? "m6 6 12 12M6 18 18 6" : "M4 6h16M4 12h16M4 18h16"} /></svg></button>}
            <nav id="menu-nova-area" ref={menu} aria-label="Secções da nova área">
              {novaVersao && !soAdmin ? <MenuDashboard2027 seccao={seccao} vista={vistaNegocio} aoAbrir={navegar2027} souLider={souLider} onboardingConcluido={informacoes?.onboardingConcluido} comIncentivos={veIncentivos2027(email)} /> : soAdmin ? <div className={estilos.grupoMenu}>
                <button type="button" className={seccao === "admin" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("admin")} aria-current={seccao === "admin" ? "page" : undefined} aria-controls="conteudo-nova-area">Admin</button>
              </div> : <>
              <div className={estilos.grupoMenu}>
                <button type="button" className={seccao === "inicio" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("inicio")} aria-current={seccao === "inicio" ? "page" : undefined} aria-controls="conteudo-nova-area">Início <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m3 10 9-7 9 7v10H3V10Z" stroke="currentColor" strokeWidth="1.6" /><path d="M9 20v-7h6v7" stroke="currentColor" strokeWidth="1.6" /></svg></button>
              </div>
              <div className={estilos.grupoMenu}>
                <button type="button" className={seccao === "comunicados" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("comunicados")} aria-current={seccao === "comunicados" ? "page" : undefined} aria-controls="conteudo-nova-area">Comunicados <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 10 14-6v16L4 14v-4ZM4 10H2v4h2m3 1 1 6h3l-1-5m11-7 2-1m-2 8 2 1" /></svg></button>
              </div>
              {novaVersao && <div className={estilos.grupoMenu}>
                <button type="button" className={seccao === "comeca-aqui" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("comeca-aqui")} aria-current={seccao === "comeca-aqui" ? "page" : undefined} aria-controls="conteudo-nova-area">Começa aqui <span>{totalFeitos === TOTAL_PRIMEIROS_PASSOS ? "✓" : TOTAL_PRIMEIROS_PASSOS - totalFeitos}</span></button>
                {seccao === "comeca-aqui" && <div className={estilos.resumo}>
                  <span className={estilos.etiqueta}>O TEU ARRANQUE</span>
                  <p>Um passo de cada vez.</p>
                  <div className={estilos.barra} role="progressbar" aria-label="Primeiros passos concluídos" aria-valuemin={0} aria-valuemax={TOTAL_PRIMEIROS_PASSOS} aria-valuenow={totalFeitos}><span style={{ width: `${totalFeitos / TOTAL_PRIMEIROS_PASSOS * 100}%` }} /></div>
                  <span className={estilos.progressoTexto}>{totalFeitos} de {TOTAL_PRIMEIROS_PASSOS} tarefas feitas</span>
                  <ol className={estilos.listaPassos}>
                    {RESUMO_PRIMEIROS_PASSOS.map(({ titulo, tarefas }, i) => <li key={titulo}><a href={`#passo-${i + 1}`}><span className={tarefas.every(tarefa => feitos.includes(tarefa)) ? estilos.miniFeito : estilos.miniNumero}>{tarefas.every(tarefa => feitos.includes(tarefa)) ? "✓" : i + 1}</span>{titulo}</a></li>)}
                  </ol>
                </div>}
              </div>}
              <div className={estilos.grupoMenu}>
                <button type="button" className={seccao === "calendario" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("calendario")} aria-current={seccao === "calendario" ? "page" : undefined} aria-controls="conteudo-nova-area">Calendário <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.6" /><path d="M7 3v4m10-4v4M3 11h18" stroke="currentColor" strokeWidth="1.6" /></svg></button>
              </div>
              <div className={estilos.grupoMenu}>
                <button type="button" className={estilos.navDestaque} onClick={() => abrirSeccao("eventos-presenciais")} aria-current={seccao === "eventos-presenciais" ? "page" : undefined} aria-controls="conteudo-nova-area">EVENTOS PRESENCIAIS <span aria-hidden="true">✦</span></button>
              </div>
              <GrupoMenu titulo="O meu negócio" ativo={seccao === "assistente" || seccao === "leads" || seccao === "proximo-webinar" || seccao === "testemunhos" || seccao === "mentor-checklist" || seccao === "core-rank" || seccao === "calculadoras" || seccao === "negocio"}>
                <GrupoMenu titulo="A minha organização" ativo={seccao === "assistente" || seccao === "leads" || seccao === "proximo-webinar" || seccao === "testemunhos" || seccao === "mentor-checklist"}>
                  <button type="button" className={seccao === "mentor-checklist" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("mentor-checklist")} aria-current={seccao === "mentor-checklist" ? "page" : undefined} aria-controls="conteudo-nova-area">Tenho um novo TP, e agora?</button>
                  <button type="button" className={seccao === "assistente" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("assistente")} aria-current={seccao === "assistente" ? "page" : undefined} aria-controls="conteudo-nova-area">Assistente da equipa <span>IA</span></button>
                  <button type="button" className={seccao === "leads" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("leads")} aria-current={seccao === "leads" ? "page" : undefined} aria-controls="conteudo-nova-area">Leads</button>
                  <button type="button" className={seccao === "proximo-webinar" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("proximo-webinar")} aria-current={seccao === "proximo-webinar" ? "page" : undefined} aria-controls="conteudo-nova-area">Próximo webinar</button>
                  <button type="button" className={seccao === "testemunhos" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("testemunhos")} aria-current={seccao === "testemunhos" ? "page" : undefined} aria-controls="conteudo-nova-area">Testemunhos</button>
                </GrupoMenu>
                <GrupoMenu titulo="Gestão do negócio" ativo={seccao === "core-rank" || seccao === "calculadoras" || seccao === "negocio"}>
                  <button type="button" className={seccao === "negocio" ? estilos.navAtivo : estilos.navItem} onClick={() => {setVistaNegocio("mapas"); setPedidoNegocio(n => n + 1); abrirSeccao("negocio");}} aria-current={seccao === "negocio" ? "page" : undefined} aria-controls="conteudo-nova-area">Estatísticas e projeções</button>
                  {!coreAntigoTerminado() && <button type="button" className={seccao === "core-rank" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("core-rank")} aria-current={seccao === "core-rank" ? "page" : undefined} aria-controls="conteudo-nova-area">Core Rank</button>}
                  <button type="button" className={seccao === "calculadoras" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("calculadoras")} aria-current={seccao === "calculadoras" ? "page" : undefined} aria-controls="conteudo-nova-area">Calculadoras</button>
                </GrupoMenu>
              </GrupoMenu>
              <GrupoMenu titulo="Reservas" ativo={seccao === "operadores" || seccao === "propostas" || seccao === "travel-planner" || seccao === "reservas" || seccao === "destino-dia" || seccao === "calendario-criativo" || seccao === "orcamentos"}>
                <button type="button" className={seccao === "destino-dia" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("destino-dia")} aria-current={seccao === "destino-dia" ? "page" : undefined} aria-controls="conteudo-nova-area">Destino do dia</button>
                <button type="button" className={seccao === "operadores" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("operadores")} aria-current={seccao === "operadores" ? "page" : undefined} aria-controls="conteudo-nova-area">Onde posso vender?</button>
                <button type="button" className={seccao === "orcamentos" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("orcamentos")} aria-current={seccao === "orcamentos" ? "page" : undefined} aria-controls="conteudo-nova-area">Pedidos de orçamento</button>
                <button type="button" className={seccao === "propostas" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("propostas")} aria-current={seccao === "propostas" ? "page" : undefined} aria-controls="conteudo-nova-area">Propostas</button>
                <button type="button" className={seccao === "travel-planner" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("travel-planner")} aria-current={seccao === "travel-planner" ? "page" : undefined} aria-controls="conteudo-nova-area">Travel planner</button>
                <button type="button" className={seccao === "reservas" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("reservas")} aria-current={seccao === "reservas" ? "page" : undefined} aria-controls="conteudo-nova-area">Criar templates</button>
                <button type="button" className={seccao === "calendario-criativo" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("calendario-criativo")} aria-current={seccao === "calendario-criativo" ? "page" : undefined} aria-controls="conteudo-nova-area">Calendário criativo</button>
              </GrupoMenu>
              <GrupoMenu titulo="Formação e eventos" ativo={seccao === "proximas-formacoes" || seccao === "formacoes-gravadas" || seccao === "documentos"}>
                <button type="button" className={seccao === "proximas-formacoes" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("proximas-formacoes")} aria-current={seccao === "proximas-formacoes" ? "page" : undefined} aria-controls="conteudo-nova-area">Próximas formações</button>
                <button type="button" className={seccao === "formacoes-gravadas" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("formacoes-gravadas")} aria-current={seccao === "formacoes-gravadas" ? "page" : undefined} aria-controls="conteudo-nova-area">Formações gravadas</button>
                <button type="button" className={seccao === "documentos" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("documentos")} aria-current={seccao === "documentos" ? "page" : undefined} aria-controls="conteudo-nova-area">Documentos</button>
              </GrupoMenu>
              {souLider && <div className={estilos.grupoMenu}>
                <button type="button" className={seccao === "admin" ? estilos.navAtivo : estilos.navItem} onClick={() => abrirSeccao("admin")} aria-current={seccao === "admin" ? "page" : undefined} aria-controls="conteudo-nova-area">Admin</button>
              </div>}
              </>}
              {novaVersao && !soAdmin && <ComunidadesPiloto key={`comunidades-menu:${email}`} email={email} lateral />}
            </nav>
          </aside>

          <main id="conteudo-nova-area" ref={conteudo} tabIndex={-1} aria-label="Conteúdo da secção" className={estilos.conteudo}>
            {novaVersao && seccao === "inicio" && <CalendarioConsultor email={email} nome={dados.nome} simplificado aoInscrever={atualizarInscricaoCalendario} />}
            {novaVersao && seccao === "inicio" && <CartaoProximaAcao email={email} variante="movel" abrir={() => abrirSeccao("comeca-aqui")} />}
            {seccao === "admin" && souLider && <>
              {email === EMAIL_EQUIPA_ANA_BE_A_ROCK && <AdminBeARock key={email} email={email} />}
              <AdminBlackFriday email={email} />
            </>}
            {novaVersao && dados.simulacaoNovoTP && <p className={estilos.resumo} role="status">Conta de teste · início como novo TP. Faturação e pontos de demonstração a zero; o histórico anterior está preservado.</p>}
            {seccao === "inicio" && <InicioNovaArea email={email} aoAbrirSeccao={navegar2027} aoAbrirEventos={() => abrirSeccao("eventos-presenciais")} aoAbrirCore={() => {setAbrirRelatoriosCore(n => n + 1); abrirSeccao("core-rank");}} avisos={avisosVisiveis} erroAvisos={dados.erroAvisos ?? false} feitos={totalFeitos} aoComecar={novaVersao && !informacoes?.onboardingConcluido ? () => abrirSeccao("comeca-aqui") : undefined} acabadoAgora={acabadoAgora} />}
            {novaVersao && seccao === "inicio" && <ComunidadesPiloto key={`comunidades:${email}`} email={email} />}
            {seccao === "comunicados" && <ComunicadosSeccao key={novaVersao ? pedidoPesquisa : undefined} email={email} comunicadoId={novaVersao ? destinoPesquisa?.comunicadoId : undefined} />}
            {novaVersao && seccao === "marketing" && <MarketingPiloto key={email} email={email} abrir={abrirSeccao} abrirComunicado={id => abrirPesquisa({ tipo: "seccao", seccao: "comunicados", comunicadoId: id })} />}
            {novaVersao && seccao === "comeca-aqui" && <JornadaMissao key={`missao:${email}`} email={email} abrir={abrirSeccao} />}
            {seccao === "leads" && <LeadsNovaArea linkPartilha={dados.linkPartilha} />}
            {seccao === "calendario" && <CalendarioConsultor key={novaVersao ? pedidoPesquisa : undefined} email={email} nome={dados.nome} entrada={novaVersao ? entradaCalendario : undefined} aoInscrever={atualizarInscricaoCalendario} />}
            {seccao === "calendario-criativo" && <CalendarioCriativo key={novaVersao ? pedidoPesquisa : undefined} email={email} consultaInicial={novaVersao ? destinoPesquisa?.consulta : undefined} />}
            {novaVersao && seccao === "incentivos" && veIncentivos2027(email) && <Incentivos2027 key={email} email={email} />}
            {novaVersao && seccao === "incentivos" && !veIncentivos2027(email) && <p data-incentivos style={{ margin: 0, padding: "3rem 1.5rem", textAlign: "center", fontSize: "1.35rem", fontWeight: 700, lineHeight: 1.4 }}>{FRASE_INCENTIVOS}</p>}
            {seccao === "calculadoras" && <CalculadorasNovaArea key={email} email={email} />}
            {seccao === "negocio" && <NegocioNovaArea key={`${email}:${pedidoNegocio}`} email={email} vistaInicial={vistaNegocio} />}
            {seccao === "destino-dia" && <DestinoDiaNovaArea aoCriarTemplate={criarTemplateComDestinoDia} />}
            {reservasAberto && <div hidden={seccao !== "reservas"}><ReservasNovaArea email={email} destinoDia={destinoParaTemplate} /></div>}
            {seccao === "travel-planner" && <TravelPlannerNovaArea email={email} />}
            {seccao === "operadores" && <OperadoresNovaArea key={novaVersao ? pedidoPesquisa : undefined} email={email} consultaInicial={novaVersao ? destinoPesquisa?.consulta : undefined} />}
            {seccao === "orcamentos" && <PedidosOrcamentoNovaArea email={email} />}
            {seccao === "propostas" && <PropostaNovaArea email={email} abrirPlanner={() => abrirSeccao("travel-planner")} />}
            {coreAberto && <div hidden={seccao !== "core-rank"}>{novaVersao ? <CoreRankDia key={`core-dia:${email}`} email={email} abrir={abrirSeccao} abrirArquivo={abrirRelatoriosCore} historico2026={<CoreRankNovaArea email={email} nome={dados.nome} abrirRelatorios={abrirRelatoriosCore} somenteLeitura />} /> : coreAntigoTerminado() ? <CoreRankTerminado email={email} nome={dados.nome} /> : <CoreRankNovaArea email={email} nome={dados.nome} abrirRelatorios={abrirRelatoriosCore} />}</div>}
            {novaVersao && seccao === "core-rank" && <EquipaCoreAcompanhamento key={`core-equipa:${email}`} email={email} />}
            {novaVersao && seccao === "core-rank" && <EquipaCoreRank key={`equipa:${email}`} email={email} />}
            {seccao === "mentor-checklist" && <><IntegracoesMentor key={email} email={email} />{!novaVersao && <ChecklistMentor email={email} excluirPiloto />}</>}
            {!novaVersao && informacoes?.acessoCore && (seccao === "mentor-checklist" || seccao === "core-rank") && <details className={dashboard2027.acompanhamentoAscendente}><summary>Acompanhar Core Rank · conta de teste</summary><AcompanhamentoCoreRank key={email} email={email} /></details>}
            {seccao === "proximo-webinar" && <ProximoWebinar webinar={dados.proximoWebinar} email={email} aoInscrever={() => setDados(atual => atual?.proximoWebinar ? { ...atual, proximoWebinar: { ...atual.proximoWebinar, inscrito: true } } : atual)} />}
            {seccao === "proximas-formacoes" && <ProximasFormacoes formacoes={dados.proximasFormacoes} email={email} aoInscrever={id => setDados(atual => atual ? {
              ...atual, proximasFormacoes: atual.proximasFormacoes.map(f => f.id === id && f.tipo === "interna" ? { ...f, inscrito: true } : f),
            } : atual)} />}
            {seccao === "formacoes-gravadas" && <FormacoesGravadas categoriaInicial={categoriaInicial} />}
            {seccao === "testemunhos" && <TestemunhosNovaArea />}
            {assistenteAberto && <div hidden={seccao !== "assistente"}><AssistenteEquipa email={email} /></div>}
            {seccao === "documentos" && <DocumentosNovaArea />}
            {seccao === "eventos-presenciais" && <EventosPresenciais email={email} aoAtualizarAviso={atualizarAvisoSondagem} />}
            <footer className={estilos.rodape}><span className={estilos.ponto} />{soAdmin ? "Área de administração da tua equipa" : email === EMAIL_PAINEL_DEMONSTRACAO && !dashboard2027ParaTodos() ? <>Nova área em construção <span>·</span> Conta de teste</> : "Nova área de consultor"}</footer>
          </main>
        </div>
      </div>
      {mostrarVoltarAoMenu && <button type="button" className={estilos.voltarAoMenu} onClick={voltarAoMenu} aria-label="Voltar ao menu no topo" aria-controls="menu-nova-area">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        Menu
      </button>}
    </div>
  );
}
