"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CATEGORIAS_PESQUISA, gruposPesquisa, type CategoriaPesquisa, type DestinoPesquisa, type RespostaPesquisaGlobal } from "@/lib/pesquisa-global";
import s from "./pesquisa-global.module.css";

export function PesquisaGlobal({ email, aoAbrir }: { email: string; aoAbrir: (destino: Exclude<DestinoPesquisa, { tipo: "recurso" }>) => void }) {
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [consulta, setConsulta] = useState("");
  const [categoria, setCategoria] = useState<CategoriaPesquisa | undefined>();
  const [aberta, setAberta] = useState(false);
  const [dados, setDados] = useState<RespostaPesquisaGlobal | null>(null);
  const [aPesquisar, setAPesquisar] = useState(false);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const valida = consulta.trim().length >= 2 && gruposPesquisa(consulta).length > 0;

  useEffect(() => {
    function fora(evento: PointerEvent) { if (!raiz.current?.contains(evento.target as Node)) setAberta(false); }
    function atalho(evento: globalThis.KeyboardEvent) {
      if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "k") {
        evento.preventDefault(); campo.current?.focus(); setAberta(true);
      }
    }
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", atalho);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", atalho); };
  }, []);

  useEffect(() => {
    setDados(null); setErro("");
    if (!aberta || !valida) { setAPesquisar(false); return; }
    const controller = new AbortController();
    setAPesquisar(true);
    let tempoLimite: number | undefined;
    const pausa = window.setTimeout(async () => {
      tempoLimite = window.setTimeout(() => controller.abort("demora"), 15000);
      try {
        const resposta = await fetch("/api/consultor/nova-area/pesquisa", {
          method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
          body: JSON.stringify({ email, consulta: consulta.trim(), ...(categoria ? { categoria } : {}) }), signal: controller.signal,
        });
        const corpo = await resposta.json();
        if (controller.signal.aborted) return;
        if (!resposta.ok) throw new Error(corpo.erro ?? "Não foi possível pesquisar. Tenta novamente.");
        setDados(corpo);
      } catch (falha) {
        if (controller.signal.aborted && controller.signal.reason !== "demora") return;
        setErro(controller.signal.reason === "demora" ? "A pesquisa demorou demasiado. Tenta novamente." : falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente.");
      } finally {
        window.clearTimeout(tempoLimite);
        if (!controller.signal.aborted || controller.signal.reason === "demora") setAPesquisar(false);
      }
    }, 250);
    return () => { window.clearTimeout(pausa); window.clearTimeout(tempoLimite); controller.abort(); };
  }, [email, consulta, categoria, aberta, valida, tentativa]);

  function alterarConsulta(texto: string) {
    setConsulta(texto); setCategoria(undefined); setAberta(true); setDados(null); setErro("");
  }
  function fechar() { campo.current?.focus(); setAberta(false); }
  function teclas(evento: KeyboardEvent) {
    if (evento.key === "Escape") { evento.preventDefault(); fechar(); return; }
    if (!["ArrowDown", "ArrowUp"].includes(evento.key)) return;
    const opcoes = Array.from(raiz.current?.querySelectorAll<HTMLElement>("[data-resultado-pesquisa]") ?? []);
    if (!opcoes.length) return;
    evento.preventDefault();
    const atual = opcoes.indexOf(document.activeElement as HTMLElement);
    if (evento.key === "ArrowUp" && atual <= 0) campo.current?.focus();
    else opcoes[Math.min(opcoes.length - 1, atual + (evento.key === "ArrowDown" ? 1 : -1))]?.focus();
  }

  return <div className={s.raiz} ref={raiz} onKeyDown={teclas} onBlur={evento => {
    if (evento.relatedTarget && !evento.currentTarget.contains(evento.relatedTarget)) setAberta(false);
  }}>
    <form role="search" aria-label="Pesquisa global" onSubmit={evento => {
      evento.preventDefault(); setAberta(true);
      if (dados && !aPesquisar) raiz.current?.querySelector<HTMLElement>("[data-resultado-pesquisa]")?.focus();
    }}>
      <label htmlFor={`${id}-campo`} className={s.rotulo}>Pesquisar no dashboard</label>
      <div className={s.campo}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
        <input ref={campo} id={`${id}-campo`} type="search" value={consulta} placeholder="O que procuras?" autoComplete="off" maxLength={120}
          aria-controls={aberta ? `${id}-resultados` : undefined} aria-describedby={`${id}-ajuda`} onChange={evento => alterarConsulta(evento.target.value)} onFocus={() => setAberta(true)} />
        {consulta ? <button type="button" onClick={() => { alterarConsulta(""); campo.current?.focus(); }} aria-label="Limpar pesquisa">×</button> : <kbd aria-hidden="true">Ctrl K</kbd>}
      </div>
      <span className={s.rotulo} id={`${id}-ajuda`}>Escreve para ver sugestões. Usa as setas para percorrer os resultados e Escape para fechar.</span>
    </form>
    {aberta && <section id={`${id}-resultados`} className={s.painel} aria-label="Resultados da pesquisa">
      <div className={s.cabecalho}><strong>Encontra o teu próximo passo</strong><button type="button" onClick={fechar} aria-label="Fechar resultados">×</button></div>
      <div className={s.filtros} role="group" aria-label="Filtrar resultados por categoria">
        <button type="button" aria-pressed={!categoria} onClick={() => setCategoria(undefined)}>Tudo</button>
        {Object.entries(CATEGORIAS_PESQUISA).map(([chave, nome]) => <button type="button" key={chave} aria-pressed={categoria === chave} onClick={() => setCategoria(chave as CategoriaPesquisa)}>
          {nome}{dados ? ` (${dados.contagens[chave as CategoriaPesquisa]})` : ""}
        </button>)}
      </div>
      <div className={s.conteudo}>
        {!valida && <div className={s.ajuda}><p>Pesquisa ferramentas, formações, documentos, eventos e orientações.</p><p>Escreve pelo menos duas letras. Podes começar por:</p>
          <div className={s.sugestoes}>{["Comissões", "Instagram", "Onboarding"].map(t => <button type="button" key={t} onClick={() => alterarConsulta(t)}>{t}</button>)}</div></div>}
        <p className={s.estado} role="status" aria-live="polite">{aPesquisar ? "A pesquisar…" : dados ? `${dados.total} ${dados.total === 1 ? "resultado" : "resultados"}${dados.total > dados.resultados.length ? ` · a mostrar os primeiros ${dados.resultados.length}; afina a pesquisa ou a categoria` : ""}` : ""}</p>
        {erro && <div className={s.aviso} role="alert"><p>{erro}</p><button type="button" onClick={() => setTentativa(n => n + 1)}>Tentar novamente</button></div>}
        {!!dados?.fontesIndisponiveis.length && <div className={s.aviso}><p>Pesquisa incompleta. Não foi possível consultar: {dados.fontesIndisponiveis.join(", ")}.</p><button type="button" onClick={() => setTentativa(n => n + 1)}>Tentar novamente</button></div>}
        {dados && !dados.resultados.length && <div className={s.ajuda}>
          <p>{dados.fontesIndisponiveis.length ? "Sem correspondências nas fontes consultadas." : `Não encontrámos resultados para “${dados.consulta}”${categoria ? ` em ${CATEGORIAS_PESQUISA[categoria]}` : ""}.`}</p>
          <p>Experimenta outra palavra ou uma categoria diferente.</p>
          <div className={s.sugestoes}>{dados.sugestoes.map(t => <button type="button" key={t} onClick={() => alterarConsulta(t)}>Procurar “{t}”</button>)}</div>
          {categoria && <button type="button" className={s.todas} onClick={() => setCategoria(undefined)}>Procurar em todas as categorias</button>}
        </div>}
        {!!dados?.resultados.length && <ul className={s.resultados}>{dados.resultados.map(resultado => {
          const conteudo = <><span className={s.categoria}>{CATEGORIAS_PESQUISA[resultado.categoria]}</span><strong>{resultado.titulo}</strong><span className={s.descricao}>{resultado.descricao}</span><span className={s.caminho}>{resultado.caminho}</span><span className={s.acesso}>{resultado.destino.tipo === "recurso" ? "Abrir recurso ↗" : "Abrir no dashboard →"}</span></>;
          return <li key={resultado.id}>{resultado.destino.tipo === "recurso"
            ? <a data-resultado-pesquisa href={resultado.destino.url} target="_blank" rel="noopener noreferrer" onClick={() => setAberta(false)} aria-label={`${resultado.titulo} (abre num novo separador)`}>{conteudo}</a>
            : <button type="button" data-resultado-pesquisa onClick={() => { if (resultado.destino.tipo !== "recurso") aoAbrir(resultado.destino); setAberta(false); }}>{conteudo}</button>}</li>;
        })}</ul>}
      </div>
    </section>}
  </div>;
}
