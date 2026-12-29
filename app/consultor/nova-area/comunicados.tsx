"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Comunicado } from "@/lib/comunicados";
import css from "./comunicados.module.css";
import estilosInicio from "./inicio.module.css";
import estilos from "./nova-area.module.css";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";

function IconeComunicado() {
  return <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m4 10 14-6v16L4 14v-4ZM4 10H2v4h2m3 1 1 6h3l-1-5m11-7 2-1m-2 8 2 1" />
  </svg>;
}

function Imagem({ comunicado }: { comunicado: Comunicado }) {
  const [falhou, setFalhou] = useState(false);
  if (!comunicado.temImagem || falhou) return null;
  return <span className={css.imagem} aria-hidden="true">
    <img src={`/api/comunicados/${comunicado.id}/imagem`} alt="" loading="lazy" decoding="async" onError={() => setFalhou(true)} />
  </span>;
}

function CartaoComunicado({ comunicado }: { comunicado: Comunicado }) {
  const data = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "short", year: "numeric" }).format(new Date(comunicado.criadoEm));
  return <article id={`comunicado-${comunicado.id}`} tabIndex={-1} className={`${css.cartao} ${comunicado.temImagem ? "" : css.semImagem}`}>
    <Imagem comunicado={comunicado} />
    <div className={css.conteudo}>
      <p className={css.data}>{data}</p>
      <h3 className={css.titulo}>{comunicado.link ? <a href={comunicado.link} target="_blank" rel="noopener noreferrer">{comunicado.titulo}</a> : comunicado.titulo}</h3>
      {comunicado.texto && <p className={css.texto}>{comunicado.texto}</p>}
      {comunicado.link && <a className={css.abrir} href={comunicado.link} target="_blank" rel="noopener noreferrer">Abrir<span aria-label="(abre num novo separador)">↗</span></a>}
    </div>
  </article>;
}

function useComunicados(email: string, comunicadoId?: number) {
  const [comunicados, setComunicados] = useState<Comunicado[] | null>(null);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function carregar() {
      setErro("");
      try {
        const resposta = await fetch("/api/consultor/nova-area/comunicados", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, ...(comunicadoId ? { comunicadoId } : {}) }), signal: controller.signal,
        });
        const corpo = await resposta.json();
        if (controller.signal.aborted) return;
        if (!resposta.ok) throw new Error(corpo.erro ?? "Não foi possível carregar os comunicados.");
        setComunicados(corpo.comunicados);
      } catch (falha) {
        if (controller.signal.aborted) return;
        setErro(falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente.");
      }
    }
    void carregar();
    const aoVoltar = () => { if (document.visibilityState === "visible") void carregar(); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => { controller.abort(); document.removeEventListener("visibilitychange", aoVoltar); };
  }, [email, tentativa, comunicadoId]);

  return { comunicados, erro, tentarNovamente: () => setTentativa(n => n + 1) };
}

/** Usado dentro do Início (cabeçalho próprio da secção já existe à volta). */
export function Comunicados({ email, limite, comunicadoId, apenasSelecionado = false, emSlidesNoTelemovel = false }: { email: string; limite?: number; comunicadoId?: number; apenasSelecionado?: boolean; emSlidesNoTelemovel?: boolean }) {
  const { comunicados, erro, tentarNovamente } = useComunicados(email, comunicadoId);
  const focado = useRef<number | undefined>(undefined);
  const listaSlides = useRef<HTMLDivElement>(null), idLista = useId();
  const [indice, setIndice] = useState(0);
  useEffect(() => {
    if (!emSlidesNoTelemovel) return;
    listaSlides.current?.scrollTo({ left: 0, behavior: "instant" }); setIndice(0);
  }, [comunicados, emSlidesNoTelemovel]);
  useEffect(() => {
    if (!comunicadoId || focado.current === comunicadoId || !comunicados?.some(c => c.id === comunicadoId)) return;
    const artigo = document.getElementById(`comunicado-${comunicadoId}`);
    artigo?.focus({ preventScroll: true });
    artigo?.scrollIntoView({ block: "center", behavior: "instant" });
    focado.current = comunicadoId;
  }, [comunicados, comunicadoId]);
  if (erro) return <div role="alert"><p>{erro}</p><button type="button" onClick={tentarNovamente}>Tentar novamente</button></div>;
  if (comunicados === null) return <p role="status">A carregar os comunicados…</p>;
  const visiveis = apenasSelecionado ? comunicados.filter(c => c.id === comunicadoId) : comunicados;
  if (visiveis.length === 0) return <div className={estilosInicio.vazio}><span className={estilosInicio.icone}><IconeComunicado /></span>
    <div><strong>Sem comunicados de momento.</strong><p>Os comunicados da equipa vão aparecer aqui.</p></div>
  </div>;
  const apresentados = visiveis.slice(0, limite);
  const cartoes = apresentados.map(c => <CartaoComunicado key={c.id} comunicado={c} />);
  if (!emSlidesNoTelemovel) return <div className={css.lista} data-dashboard-2027={temDashboard2027(email)}>{cartoes}</div>;
  const atual = Math.min(indice, apresentados.length - 1);
  function irPara(novo: number) {
    const lista = listaSlides.current, destino = Math.max(0, Math.min(apresentados.length - 1, novo));
    const primeiro = lista?.firstElementChild as HTMLElement | null, artigo = lista?.children[destino] as HTMLElement | undefined;
    if (!lista || !primeiro || !artigo) return;
    lista.scrollTo({ left: artigo.offsetLeft - primeiro.offsetLeft, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  function atualizarIndice() {
    const lista = listaSlides.current, primeiro = lista?.firstElementChild as HTMLElement | null;
    if (!lista || !primeiro) return;
    let maisPerto = 0, distancia = Infinity;
    Array.from(lista.children).forEach((filho, i) => {
      const diferenca = Math.abs((filho as HTMLElement).offsetLeft - primeiro.offsetLeft - lista.scrollLeft);
      if (diferenca < distancia) { distancia = diferenca; maisPerto = i; }
    });
    setIndice(maisPerto);
  }
  return <div className={css.carrossel} data-comunicados-slides>
    <div ref={listaSlides} id={idLista} className={`${css.lista} ${css.slides}`} data-dashboard-2027={temDashboard2027(email)} tabIndex={apresentados.length > 1 ? 0 : undefined}
      role="region" aria-label="Comunicados recentes" onScroll={atualizarIndice} onKeyDown={e => {
        if (e.currentTarget.scrollWidth <= e.currentTarget.clientWidth + 1 || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
        e.preventDefault(); irPara(atual + (e.key === "ArrowRight" ? 1 : -1));
      }}>{cartoes}</div>
    {apresentados.length > 1 && <div className={css.controlosSlides}>
      <p>Desliza para ver mais comunicados.</p><div>
        <button type="button" aria-label="Comunicado anterior" aria-controls={idLista} disabled={atual === 0} onClick={() => irPara(atual - 1)}>‹</button>
        <span role="status" aria-live="polite">{atual + 1} de {apresentados.length}</span>
        <button type="button" aria-label="Comunicado seguinte" aria-controls={idLista} disabled={atual === apresentados.length - 1} onClick={() => irPara(atual + 1)}>›</button>
      </div>
    </div>}
  </div>;
}

/** Secção própria no menu, com o seu cabeçalho. */
export function ComunicadosSeccao({ email, comunicadoId }: { email: string; comunicadoId?: number }) {
  return <section id="comunicados" aria-labelledby="titulo-comunicados">
    <div className={estilos.intro}>
      <span className={estilos.etiqueta}>NOVIDADES DA EQUIPA</span>
      <h1 id="titulo-comunicados">Comunicados<span>.</span></h1>
      <p>Os avisos e novidades que a equipa partilha com todos.</p>
    </div>
    <Comunicados email={email} comunicadoId={comunicadoId} />
  </section>;
}
