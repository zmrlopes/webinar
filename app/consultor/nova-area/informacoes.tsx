"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { exigePopupInformacao, type DadosInformacoesPiloto, type EstadoInformacoesPiloto } from "@/lib/informacoes-piloto";
import type { DestinoPesquisa } from "@/lib/pesquisa-global";
import { usePainelPiloto } from "./use-painel-piloto";
import c from "./informacoes.module.css";
import modal from "./acoes-obrigatorias.module.css";
import { SondagemBeARock } from "./be-a-rock";
import { SondagemCruzeiroTropaElite } from "./cruzeiro-tropa-elite";
import { QuestionarioMindsetFevereiro } from "./mindset-fevereiro";
import { Comunicados } from "./comunicados";
import { CalendarioConsultor } from "./calendario";
export function SinoInformacoes({ email, aoEstado, aoAbrir, aoSair }: {
  email: string; aoEstado: (estado: EstadoInformacoesPiloto) => void;
  aoAbrir: (destino: Exclude<DestinoPesquisa, { tipo: "recurso" }>) => void; aoSair: () => void;
}) {
  const { dados, erro, aCarregar, aGuardar, carregar, executar } = usePainelPiloto<DadosInformacoesPiloto>("/api/consultor/nova-area/informacoes", email, {}, true, 15_000);
  const [aberto, setAberto] = useState(false), raiz = useRef<HTMLDivElement>(null), botao = useRef<HTMLButtonElement>(null);
  const [confirmacaoId, setConfirmacaoId] = useState<string | null>(null), [adiado, setAdiado] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null), titulo = useRef<HTMLHeadingElement>(null);
  const novos = dados?.avisos.filter(a => !a.lidoEm) ?? [], obrigatorios = novos.filter(exigePopupInformacao), primeiro = obrigatorios[0];
  const bloquear = !adiado && (!!primeiro || (!dados && (aCarregar || !!erro)));
  const aoResponder = useCallback(() => { void carregar(); }, [carregar]);
  useEffect(() => { setConfirmacaoId(null); titulo.current?.focus(); }, [primeiro?.id]);
  useEffect(() => {
    if (bloquear && !dialogo.current?.open) dialogo.current?.showModal();
    if (!bloquear && dialogo.current?.open) dialogo.current.close();
  }, [bloquear]);
  useEffect(() => {
    const voltar = () => { if (document.visibilityState === "visible") setAdiado(false); };
    window.addEventListener("focus", voltar); document.addEventListener("visibilitychange", voltar);
    return () => { window.removeEventListener("focus", voltar); document.removeEventListener("visibilitychange", voltar); };
  }, []);
  useEffect(() => { aoEstado({ ativo: dados?.ativo ?? false, onboardingConcluido: dados?.onboardingConcluido ?? false, acessoCore: dados?.acessoCore ?? false }); }, [dados?.ativo, dados?.onboardingConcluido, dados?.acessoCore, aoEstado]);
  useEffect(() => {
    if (!aberto) return;
    const clicar = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { setAberto(false); botao.current?.focus(); } };
    document.addEventListener("pointerdown", clicar); document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", clicar); document.removeEventListener("keydown", tecla); };
  }, [aberto]);
  if (dados && !dados.ativo) return null;
  const quantidade = dados?.naoLidos ?? 0;
  const comunicadoId = primeiro?.destino.tipo === "seccao" ? primeiro.destino.comunicadoId : undefined;
  let urlResposta = primeiro?.resposta?.url ?? "";
  if (primeiro?.resposta && urlResposta.startsWith("/consultor/questionario/")) urlResposta += `?origem=nova-area&notificacao=${primeiro.id}`;
  return <div className={c.raiz} ref={raiz}>
    <button ref={botao} type="button" className={c.sino} aria-expanded={aberto} aria-controls="painel-informacoes" aria-label={`Informações e notificações${quantidade ? ` · ${quantidade} por consultar` : ""}`} onClick={() => setAberto(v => !v)}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>{quantidade > 0 && <span className={c.contagem}>{quantidade > 99 ? "99+" : quantidade}</span>}{erro && <span aria-label="Falha de atualização">!</span>}</button>
    {aberto && <section id="painel-informacoes" className={c.painel} aria-label="Novas informações"><header><h2>O que há de novo</h2><button type="button" onClick={() => setAberto(false)}>Fechar</button></header>
      {erro && <p role="alert">{erro} <button onClick={() => void carregar()}>Tentar novamente</button></p>}
      {!!dados?.fontesIndisponiveis.length && <p role="alert">Consulta incompleta: {dados.fontesIndisponiveis.join(", ")}. <button onClick={() => void carregar()}>Repetir</button></p>}
      {!novos.length && <p>Estás em dia. As novas informações vão aparecer aqui.</p>}
      <ul>{novos.map(a => <li key={a.id} data-novo data-informacao-aviso={a.id}><span className={c.fonte}>{a.fonte.replaceAll("-", " ")}</span><strong>{a.titulo}</strong><p>{a.descricao}</p><small>{new Date(a.em).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}</small><div className={c.acoes}>{a.destino.tipo === "recurso" ? <a href={a.destino.url} target="_blank" rel="noopener noreferrer">Abrir ↗</a> : <button onClick={() => { if (a.destino.tipo !== "recurso") aoAbrir(a.destino); setAberto(false); }}>Abrir →</button>}{!exigePopupInformacao(a) && <button type="button" data-marcar-informativa disabled={aGuardar || dados?.fontesIndisponiveis.includes(a.fonte)} onClick={() => void executar({ acao: "ler", id: a.id })}>Marcar como lido / visto</button>}</div></li>)}</ul>
    </section>}
    {adiado && <button type="button" className={c.retomar} onClick={() => { setAdiado(false); void carregar(); }}>Retomar notificações</button>}
    <dialog ref={dialogo} className={modal.dialogo} aria-labelledby="titulo-notificacao" onCancel={e => e.preventDefault()}
      onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); } }}
      onClose={() => { if (bloquear && dialogo.current?.isConnected && !dialogo.current.open) dialogo.current.showModal(); }}>
      <span className={modal.etiqueta}>{primeiro ? `${obrigatorios.length} ${obrigatorios.length === 1 ? "NOVA INFORMAÇÃO" : "NOVAS INFORMAÇÕES"}` : "NOTIFICAÇÕES"}</span>
      <h2 ref={titulo} tabIndex={-1} id="titulo-notificacao">{comunicadoId ? "Novo comunicado" : primeiro?.titulo ?? (aCarregar ? "A verificar novidades…" : "Não foi possível verificar as novidades")}</h2>
      {primeiro && <div key={primeiro.id}>
        {!comunicadoId && primeiro.destino.tipo !== "calendario" && <p className={modal.descricao}>{primeiro.descricao}</p>}
        <p className={modal.prazo}>Lê ou responde a esta informação para continuar no dashboard.</p>
        {comunicadoId && <Comunicados email={email} comunicadoId={comunicadoId} apenasSelecionado />}
        {primeiro.destino.tipo === "calendario" && <CalendarioConsultor email={email} nome={null} entrada={primeiro.destino} apenasDetalhes />}
        {primeiro.resposta?.referencia === "sondagem-be-a-rock" ? <SondagemBeARock email={email} aoAtualizarAviso={aoResponder} />
          : primeiro.resposta?.referencia === "sondagem-cruzeiro-tropa-elite" ? <SondagemCruzeiroTropaElite email={email} aoAtualizarAviso={aoResponder} />
          : primeiro.resposta?.referencia === "sondagem-mindset-fevereiro" ? <QuestionarioMindsetFevereiro email={email} aoAtualizarAviso={aoResponder} />
          : primeiro.resposta ? <div className={modal.acoes}><a className={modal.abrir} href={urlResposta} target="_blank" rel="noopener noreferrer">Responder agora ↗</a><p>A notificação desaparece quando a resposta for confirmada.</p><button type="button" disabled={aGuardar} onClick={() => void carregar()}>Verificar resposta</button></div>
          : <div className={modal.acoes}>
            {primeiro.destino.tipo === "recurso" && <a href={primeiro.destino.url} target="_blank" rel="noopener noreferrer">Abrir conteúdo ↗</a>}
            <label className={modal.confirmacao}><input type="checkbox" checked={confirmacaoId === primeiro.id} disabled={aGuardar} onChange={e => setConfirmacaoId(e.target.checked ? primeiro.id : null)} />{comunicadoId ? "Li este comunicado." : "Li / vi esta informação."}</label>
            <button type="button" disabled={confirmacaoId !== primeiro.id || aGuardar || dados?.fontesIndisponiveis.includes(primeiro.fonte)} onClick={() => void executar({ acao: "ler", id: primeiro.id })}>{aGuardar ? "A confirmar…" : comunicadoId ? "Confirmar leitura deste comunicado" : "Confirmar leitura / visto"}</button>
          </div>}
      </div>}
      {(erro || !!dados?.fontesIndisponiveis.length) && <div className={modal.erro} role="alert"><p>{erro || `Consulta incompleta: ${dados?.fontesIndisponiveis.join(", ")}.`}</p><button type="button" onClick={() => void carregar()}>Tentar novamente</button><p>O erro não conclui a notificação. Podes aceder temporariamente enquanto resolves a ligação.</p><button type="button" onClick={() => setAdiado(true)}>Continuar temporariamente</button></div>}
      <button type="button" className={modal.sair} onClick={aoSair}>Sair da área</button>
    </dialog>
  </div>;
}
