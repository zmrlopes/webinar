"use client";
import { useEffect, useState } from "react";
import { CATEGORIAS_MARKETING, filtrarMarketing, juntarMarketing, type DadosMarketing } from "@/lib/marketing-piloto";
import type { SeccaoNovaArea } from "@/lib/consultor-navegacao";
import { usePainelPiloto } from "./use-painel-piloto";
import s from "./onboarding-acompanhamento.module.css";
import c from "./marketing.module.css";
import { PlanoSocialMarketing } from "./plano-orientado";
export function MarketingPiloto({ email, abrir, abrirComunicado }: { email: string; abrir: (s: SeccaoNovaArea) => void; abrirComunicado: (id: number) => void }) {
  const { dados, erro, aCarregar, carregar } = usePainelPiloto<DadosMarketing>("/api/consultor/nova-area/marketing", email);
  const [cache, setCache] = useState<DadosMarketing | null>(null), [consulta, setConsulta] = useState(""), [categoria, setCategoria] = useState("");
  useEffect(() => { if (dados) setCache(v => juntarMarketing(v, dados)); else setCache(null); }, [dados]);
  const itens = filtrarMarketing(cache?.itens ?? [], consulta, categoria);
  return <section className={s.raiz} aria-label="Promoções e recursos de marketing"><header className={s.intro}><div><span className={s.etiqueta}>PROMOÇÕES E MARKETING</span><h1>Recursos para comunicar<span>.</span></h1><p>Encontra campanhas publicadas, materiais, guiões e formações de marketing da equipa.</p></div></header>
    <PlanoSocialMarketing email={email} />
    <div className={c.ferramentas}><button onClick={() => abrir("reservas")}><strong>Criar templates</strong><span>Prepara uma publicação com as ferramentas existentes →</span></button><button onClick={() => abrir("calendario-criativo")}><strong>Calendário criativo</strong><span>Consulta as ideias de conteúdos →</span></button></div>
    <div className={c.filtros}><label>Pesquisar materiais<input type="search" value={consulta} onChange={e => setConsulta(e.target.value)} placeholder="Instagram, Canva, campanha, guião…" /></label><label>Categoria<select value={categoria} onChange={e => setCategoria(e.target.value)}><option value="">Todas</option>{Object.entries(CATEGORIAS_MARKETING).map(([id, titulo]) => <option key={id} value={id}>{titulo}</option>)}</select></label><button onClick={() => void carregar()}>Atualizar</button></div>
    {erro && <p className={s.erro} role="alert">{erro}</p>}{!!cache?.fontesIndisponiveis.length && <div className={s.erro} role="alert"><p>Consulta incompleta: {cache.fontesIndisponiveis.join(", ")}. Os últimos materiais consultados dessas fontes mantêm-se visíveis.</p><button onClick={() => void carregar()}>Tentar novamente</button></div>}
    {aCarregar && !cache && <p role="status">A carregar os materiais publicados…</p>}
    <p className={s.nota}>As condições e datas das campanhas são as indicadas no conteúdo original.</p>
    <div className={c.grelha}>{itens.map(i => <article key={i.id} className={s.cartao}><span className={s.etiqueta}>{CATEGORIAS_MARKETING[i.categoria]}</span><h2>{i.titulo}</h2><p>{i.resumo}</p><small>{i.caminho}</small>{i.publicadoEm && <p><time dateTime={i.publicadoEm}>Publicado em {new Date(i.publicadoEm).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}</time></p>}{cache?.fontesIndisponiveis.includes(i.fonte) && <p>Última consulta · fonte por atualizar</p>}
      {i.destino.tipo === "recurso" ? <a href={i.destino.url} target="_blank" rel="noopener noreferrer">Abrir material ↗</a> : i.destino.tipo === "seccao" ? <button className={s.secundario} onClick={() => { if (i.destino.tipo === "seccao" && i.destino.comunicadoId) abrirComunicado(i.destino.comunicadoId); }}>Abrir comunicado →</button> : null}</article>)}</div>
    {!aCarregar && cache && !itens.length && <article className={s.bloco}><h2>{consulta || categoria ? "Sem materiais para esta pesquisa" : "Ainda não há materiais de marketing publicados"}</h2><p>{consulta || categoria ? "Experimenta outra palavra ou categoria." : "Os conteúdos aparecem aqui a partir dos documentos, comunicados e formações publicados pela equipa."}</p></article>}
  </section>;
}
