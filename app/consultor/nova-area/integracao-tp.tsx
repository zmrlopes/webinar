"use client";
import { useEffect, useRef, useState } from "react";
import type { DadosListaIntegracao } from "@/lib/integracao-tp-servidor";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";
import { situacaoMentor } from "@/lib/jornada-15k";
import { usePainelPiloto } from "./use-painel-piloto";
import { FaturacaoMissao, FichaMentor } from "./ficha-mentor";
import { JornadaMissao } from "./jornada-15k";
import { apiIntegracao } from "./use-ficha-integracao";
import s from "./ficha-mentor.module.css";

type Membro = DadosListaIntegracao["membros"][number];
const normalizar = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Sem atribuição atual não há guiões; mantém-se a situação geral que a relação permite ver. */
const corDe = (m: Membro) => m.acompanhamento?.cor ?? m.resumo.cor;
const prioridadeDe = (m: Membro) => m.acompanhamento?.prioridade ?? m.resumo.prioridade;
const FILTROS: Record<string, [string, (m: Membro) => boolean]> = {
  ativos: ["Em acompanhamento", m => ["novo", "ativo", "ajuda", "atrasado"].includes(corDe(m))],
  atencao: ["Requer atenção", m => situacaoMentor(corDe(m)).atencao],
  concluidos: ["Percurso concluído", m => corDe(m) === "concluido"],
  percursos: ["Missão ou Core Rank ativos", m => m.missaoAtiva || m.coreAtivo],
  historico: ["Histórico", m => m.historico || !m.ativo || corDe(m) === "pausado"],
  todos: ["Todos", () => true],
};

export function IntegracoesMentor({ email, admin = false }: { email?: string; admin?: boolean }) {
  const { dados, erro, aCarregar, carregar } = usePainelPiloto<DadosListaIntegracao>(apiIntegracao(admin), email, { acao: "listar" });
  const [selecionado, setSelecionado] = useState<string | null>(() => typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tp") : null), [pesquisa, setPesquisa] = useState("");
  const [filtro, setFiltro] = useState("ativos"), [mentor, setMentor] = useState(""), [vistaMentor, setVistaMentor] = useState(false);
  const temFicha = !admin && !!email && temDashboard2027(email), propria = temFicha && selecionado === email;
  const posicao = useRef(0), titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (selecionado && dados && !propria && !dados.membros.some(m => m.email === selecionado)) setSelecionado(null); }, [dados, selecionado, propria]);
  if (!admin && !temFicha && !dados?.ativo) return null;
  // A própria ficha abre como percurso do TP; a gestão fica para o mentor.
  if (propria) return <><button type="button" className={s.voltarTP} onClick={() => setSelecionado(null)}>Ver os meus novos Travel Partners →</button><JornadaMissao email={email} /></>;
  if (selecionado) return <FichaMentor key={selecionado} email={email} admin={admin} tpEmail={selecionado} aoVoltar={() => {
    setSelecionado(null); void carregar(); requestAnimationFrame(() => { titulo.current?.focus({ preventScroll: true }); window.scrollTo(0, posicao.current); });
  }} />;
  const membros = dados?.membros ?? [], visiveis = membros.filter(m => normalizar(`${m.nome} ${m.email}`).includes(normalizar(pesquisa)) && (!mentor || m.mentor === mentor) && FILTROS[filtro]![1](m))
    .sort((a, b) => prioridadeDe(a) - prioridadeDe(b) || (b.dataRegisto ?? "").localeCompare(a.dataRegisto ?? ""));
  const abrirTP = (tp: string) => { posicao.current = window.scrollY; setSelecionado(tp); };
  return <section className={`${s.raiz} ${s.lista}`} aria-labelledby="titulo-integracoes">
    <h2 id="titulo-integracoes" ref={titulo} tabIndex={-1}>{admin ? "Acompanhamento dos mentores" : "Tenho um novo TP, e agora?"}</h2>
    <div className={s.topoLista}><h3>{admin ? "Novos Travel Partners" : "Os meus novos Travel Partners"}</h3><button type="button" className={s.secundario} onClick={() => void carregar()}>Atualizar lista</button></div>
    <div className={s.filtros}><label>Pesquisar TP<input type="search" placeholder="Nome ou email" value={pesquisa} onChange={e => setPesquisa(e.target.value)} /></label><label>Mostrar<select value={filtro} onChange={e => setFiltro(e.target.value)}>{Object.entries(FILTROS).map(([id, [nome]]) => <option key={id} value={id}>{nome}</option>)}</select></label>
      {admin && <label>Mentor<select value={mentor} onChange={e => setMentor(e.target.value)}><option value="">Todos os mentores</option>{[...new Set(membros.flatMap(m => m.mentor ? [m.mentor] : []))].map(m => <option key={m}>{m}</option>)}</select></label>}{admin && <label>Agrupar<select value={vistaMentor ? "mentor" : "tp"} onChange={e => setVistaMentor(e.target.value === "mentor")}><option value="tp">Por TP</option><option value="mentor">Por mentor</option></select></label>}</div>
    {erro && <p className={s.erro} role="alert">{erro}</p>}{dados?.percursosIndisponiveis && <p className={s.erro}>A consulta dos percursos ficou incompleta. Atualiza para confirmar a Missão e o Core Rank.</p>}
    {aCarregar && !dados ? <p role="status">A carregar os teus TPs…</p> : vistaMentor && admin ? <div className={s.cartoes}>{[...new Set(visiveis.map(m => m.mentor ?? "Por atribuir"))].map(nome => {
      const grupo = visiveis.filter(m => (m.mentor ?? "Por atribuir") === nome), contar = (teste: (m: Membro) => boolean) => grupo.filter(teste).length;
      return <article className={s.cartao} key={nome}><h3>{nome}</h3><p>{grupo.length} TPs nestes filtros · {contar(m => corDe(m) === "novo")} por começar</p><p>{contar(m => m.acompanhamento?.seguinte === 1)} com a Reunião 1 por concluir</p><p>{contar(m => corDe(m) === "ajuda")} pedidos de ajuda · {contar(m => corDe(m) === "atrasado")} à espera de resposta ou registo</p>{grupo.map(m => <button type="button" key={m.email} onClick={() => abrirTP(m.email)}>Abrir ficha de {m.nome}</button>)}</article>;
    })}</div> : <div className={s.cartoes}>{visiveis.map(m => { const v = situacaoMentor(corDe(m)); return <button type="button" className={s.cartao} key={m.email} onClick={() => abrirTP(m.email)} aria-label={`Abrir ficha de ${m.nome}`}>
      <h3>{m.nome}</h3><span className={s.situacao} data-atencao={v.atencao}>{v.atencao ? "! " : "✓ "}{v.nome}</span><p>{m.etapaMissao}</p><FaturacaoMissao vendas={m.missaoValor} />
      {m.acompanhamento && <p><small>Próxima ação</small>{m.acompanhamento.proximaAcao}</p>}
    </button>; })}</div>}
    {dados && !visiveis.length && <p>Nenhum TP para estes filtros. Os novos TPs diretos aparecem aqui depois da atualização da equipa.</p>}
  </section>;
}
