"use client";
import { useEffect, useRef, useState } from "react";
import type { DadosInformacoesPiloto, EstadoInformacoesPiloto } from "@/lib/informacoes-piloto";
import type { DestinoPesquisa } from "@/lib/pesquisa-global";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";
import { usePainelPiloto } from "./use-painel-piloto";
import c from "./informacoes.module.css";
export function SinoInformacoes({ email, aoEstado, aoAbrir, aoPendentes }: {
  email: string; aoEstado: (estado: EstadoInformacoesPiloto) => void;
  aoAbrir: (destino: Exclude<DestinoPesquisa, { tipo: "recurso" }>) => void; aoPendentes: () => void;
}) {
  const { dados, erro, aGuardar, carregar, executar } = usePainelPiloto<DadosInformacoesPiloto>("/api/consultor/nova-area/informacoes", email);
  const [aberto, setAberto] = useState(false), raiz = useRef<HTMLDivElement>(null), botao = useRef<HTMLButtonElement>(null);
  useEffect(() => { aoEstado({ ativo: dados?.ativo ?? false, onboardingConcluido: dados?.onboardingConcluido ?? false, acessoCore: dados?.acessoCore ?? false }); }, [dados?.ativo, dados?.onboardingConcluido, dados?.acessoCore, aoEstado]);
  useEffect(() => {
    if (!aberto) return;
    const clicar = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { setAberto(false); botao.current?.focus(); } };
    document.addEventListener("pointerdown", clicar); document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", clicar); document.removeEventListener("keydown", tecla); };
  }, [aberto]);
  if (!dados?.ativo && email !== EMAIL_PAINEL_DEMONSTRACAO) return null;
  const quantidade = (dados?.naoLidos ?? 0) + (dados?.pendentes ?? 0);
  return <div className={c.raiz} ref={raiz}>
    <button ref={botao} type="button" className={c.sino} aria-expanded={aberto} aria-controls="painel-informacoes" aria-label={`Informações e notificações${quantidade ? ` · ${quantidade} por consultar` : ""}`} onClick={() => setAberto(v => !v)}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>{quantidade > 0 && <span className={c.contagem}>{quantidade > 99 ? "99+" : quantidade}</span>}{erro && <span aria-label="Falha de atualização">!</span>}</button>
    {aberto && <section id="painel-informacoes" className={c.painel} aria-label="Novas informações"><header><h2>O que há de novo</h2><button type="button" onClick={() => setAberto(false)}>Fechar</button></header>
      {erro && <p role="alert">{erro} <button onClick={() => void carregar()}>Tentar novamente</button></p>}
      {!!dados?.fontesIndisponiveis.length && <p role="alert">Consulta incompleta: {dados.fontesIndisponiveis.join(", ")}. <button onClick={() => void carregar()}>Repetir</button></p>}
      {!!dados?.pendentes && <button className={c.pendentes} onClick={() => { aoPendentes(); setAberto(false); }}>{dados.pendentes} ações ou respostas pendentes →</button>}
      {!dados?.avisos.length && <p>As novas informações vão aparecer aqui.</p>}
      <ul>{dados?.avisos.map(a => <li key={a.id} data-novo={!a.lidoEm}><span className={c.fonte}>{a.fonte.replaceAll("-", " ")}</span><strong>{a.titulo}</strong><p>{a.descricao}</p><small>{new Date(a.em).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}</small><div className={c.acoes}>{a.destino.tipo === "recurso" ? <a href={a.destino.url} target="_blank" rel="noopener noreferrer" onClick={() => { void executar({ acao: "ler", id: a.id }); }}>Abrir ↗</a> : <button onClick={() => { if (a.destino.tipo !== "recurso") aoAbrir(a.destino); void executar({ acao: "ler", id: a.id }); setAberto(false); }}>Abrir →</button>}{!a.lidoEm && <button disabled={aGuardar} onClick={() => void executar({ acao: "ler", id: a.id })}>Marcar como lida</button>}</div></li>)}</ul>
    </section>}
  </div>;
}
