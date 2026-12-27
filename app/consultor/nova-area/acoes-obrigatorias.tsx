"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AcaoPendente } from "@/lib/acoes-obrigatorias";
import type { AtualizarAvisoSondagem } from "@/lib/sondagens-eventos";
import { SondagemBeARock } from "./be-a-rock";
import { SondagemCruzeiroTropaElite } from "./cruzeiro-tropa-elite";
import { QuestionarioMindsetFevereiro } from "./mindset-fevereiro";
import c from "./acoes-obrigatorias.module.css";

async function pedir(corpo: Record<string, unknown>, url = "/api/consultor/nova-area/acoes-obrigatorias") {
  const controller = new AbortController(), tempo = window.setTimeout(() => controller.abort(), 20000);
  try {
    const resposta = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: controller.signal });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw Object.assign(new Error(dados.erro ?? "Não foi possível concluir o pedido."), { status: resposta.status });
    return dados;
  } catch (erro) {
    if (controller.signal.aborted) throw Error("A ligação demorou demasiado. Tenta novamente.");
    throw erro;
  } finally { window.clearTimeout(tempo); }
}

export function AcoesObrigatorias({ email, uplineEmail, aoInscrever, aoAtualizarAviso, aoSair }: {
  email: string; uplineEmail?: string; aoInscrever: (id: string) => void; aoAtualizarAviso: AtualizarAvisoSondagem; aoSair: () => void;
}) {
  const [pendentes, setPendentes] = useState<AcaoPendente[]>([]);
  const [carregar, setCarregar] = useState(true);
  const [guardar, setGuardar] = useState(false);
  const [erroLigacao, setErroLigacao] = useState("");
  const [erroAcao, setErroAcao] = useState("");
  const [problemaTecnico, setProblemaTecnico] = useState(false);
  const [adiadas, setAdiadas] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null), titulo = useRef<HTMLHeadingElement>(null);
  const emCurso = useRef(false), aGuardar = useRef(false), contador = useRef(0), ativo = useRef(true);
  const primeiro = pendentes[0], identidade = primeiro ? `${primeiro.id}:${primeiro.versao}` : "";
  const atualizar = useCallback(async () => {
    if (emCurso.current || aGuardar.current) return;
    emCurso.current = true;
    const pedido = ++contador.current;
    try {
      const dados = await pedir({ email, acao: "consultar" });
      if (!Array.isArray(dados.pendentes)) throw Error("A consulta das ações ficou incompleta.");
      if (ativo.current && pedido === contador.current) { setPendentes(dados.pendentes); setErroLigacao(""); }
    } catch (erro) {
      if (ativo.current && pedido === contador.current) setErroLigacao(erro instanceof Error ? erro.message : "Falha de ligação. Tenta novamente.");
    } finally { if (ativo.current) setCarregar(false); emCurso.current = false; }
  }, [email]);
  const atualizarRef = useRef(atualizar); atualizarRef.current = atualizar;
  const confirmarFonteRef = useRef<() => void>(() => {});
  const avisoRef = useRef(aoAtualizarAviso); avisoRef.current = aoAtualizarAviso;
  const aoResponder: AtualizarAvisoSondagem = useCallback((id, aviso) => {
    avisoRef.current(id, aviso);
    if (!aviso) confirmarFonteRef.current();
  }, []);

  useEffect(() => {
    ativo.current = true; void atualizar();
    const aoVoltar = () => { if (document.visibilityState === "visible") void atualizar(); };
    const intervalo = window.setInterval(aoVoltar, 15000);
    window.addEventListener("focus", aoVoltar); document.addEventListener("visibilitychange", aoVoltar);
    return () => { ativo.current = false; window.clearInterval(intervalo); window.removeEventListener("focus", aoVoltar); document.removeEventListener("visibilitychange", aoVoltar); };
  }, [atualizar]);
  useEffect(() => { setConfirmado(false); setMostrarFormulario(false); setErroAcao(""); setProblemaTecnico(false); titulo.current?.focus(); }, [identidade]);
  const deveAbrir = !adiadas && (carregar || !!primeiro || !!erroLigacao);
  useEffect(() => {
    if (deveAbrir && !dialogo.current?.open) dialogo.current?.showModal();
    if (!deveAbrir && dialogo.current?.open) dialogo.current.close();
  }, [deveAbrir]);

  async function concluir(extra: Record<string, unknown> = {}, inscrever = false) {
    if (!primeiro || aGuardar.current) return;
    aGuardar.current = true; contador.current++; setGuardar(true); setErroAcao(""); setProblemaTecnico(false);
    try {
      if (inscrever) {
        const id = primeiro.fonte.formacao?.id;
        if (!id) throw Error("Esta formação já não está disponível.");
        const acesso = await pedir({ email, webinarId: id }, "/api/consultor/backoffice/formacao");
        if (typeof acesso.url !== "string" || !acesso.url) throw Error("A inscrição não foi confirmada. Tenta verificar novamente.");
        aoInscrever(id);
      }
      const dados = await pedir({ email, acao: "concluir", id: primeiro.id, versao: primeiro.versao, ...extra });
      if (!Array.isArray(dados.pendentes)) throw Error("Não foi possível confirmar a conclusão. Tenta novamente.");
      if (ativo.current) setPendentes(dados.pendentes);
    } catch (erro) {
      if (ativo.current) {
        setErroAcao(erro instanceof Error ? erro.message : "Falha de ligação. Tenta novamente.");
        const status = (erro as { status?: number })?.status;
        setProblemaTecnico(status === undefined || status >= 500);
      }
    } finally { aGuardar.current = false; if (ativo.current) setGuardar(false); }
  }
  confirmarFonteRef.current = () => { if (primeiro?.tipo === "sondagem") void concluir(); else void atualizarRef.current(); };
  function linkQuestionario(a: AcaoPendente) {
    const url = new URL(a.fonte.url!, window.location.origin);
    url.searchParams.set("acaoObrigatoria", a.id); url.searchParams.set("versaoAcao", String(a.versao));
    return url.pathname + url.search;
  }
  const prazo = primeiro ? new Date(`${primeiro.fim}T12:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon" }) : "";
  return <>
    {adiadas && (pendentes.length > 0 || erroLigacao) && <div className={c.adiada} role="status"><span>As ações continuam pendentes. Retoma quando a ligação estiver disponível.</span><button type="button" onClick={() => { setAdiadas(false); void atualizar(); }}>Retomar ações</button></div>}
    <dialog ref={dialogo} className={c.dialogo} aria-labelledby="titulo-acao-obrigatoria" onCancel={e => e.preventDefault()}
      onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); } }}
      onClose={() => { if (deveAbrir && dialogo.current?.isConnected && !dialogo.current.open) dialogo.current.showModal(); }}>
      <span className={c.etiqueta}>{primeiro ? `${pendentes.length} ${pendentes.length === 1 ? "AÇÃO PENDENTE" : "AÇÕES PENDENTES"}` : "A TUA ÁREA"}</span>
      <h2 id="titulo-acao-obrigatoria" ref={titulo} tabIndex={-1}>{primeiro?.titulo ?? (carregar ? "A verificar as tuas ações…" : "Não foi possível verificar as ações")}</h2>
      {carregar && !primeiro && <p role="status">Só um momento.</p>}
      {primeiro && <div key={identidade}>
        <p className={c.descricao}>{primeiro.descricao}</p>
        <p className={c.prazo}>Até {prazo} · Hora de Lisboa</p>
        {primeiro.versao > 1 && primeiro.fonte.concluida && <p className={c.prazo}>Já existe uma resposta ou inscrição. Este é um novo pedido de confirmação.</p>}
        {primeiro.fonte.texto && primeiro.fonte.texto !== primeiro.descricao && <div className={c.texto}>{primeiro.fonte.texto}</div>}
        {primeiro.fonte.formacao && <div className={c.formacao}><strong>{primeiro.fonte.formacao.titulo}</strong><span>{new Date(primeiro.fonte.formacao.comecaEm).toLocaleString("pt-PT", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Lisbon" })} · Hora de Lisboa</span><span>{primeiro.fonte.formacao.local}{primeiro.responsavel ? ` · ${primeiro.responsavel}` : ""}</span></div>}
        <div className={c.acoes}>
          {primeiro.tipo === "leitura" && <>
            {primeiro.fonte.url && <a href={primeiro.fonte.url} target="_blank" rel="noopener noreferrer">Abrir comunicado ↗</a>}
            <label className={c.confirmacao}><input type="checkbox" checked={confirmado} onChange={e => setConfirmado(e.target.checked)} disabled={guardar} />Li e tomei conhecimento.</label>
            <button type="button" disabled={!confirmado || guardar} onClick={() => void concluir({ confirmado: true })}>{guardar ? "A confirmar…" : "Confirmar leitura"}</button>
          </>}
          {primeiro.tipo === "externa" && <>
            <a className={c.abrir} href={primeiro.fonte.url} target="_blank" rel="noopener noreferrer">Responder ao formulário ↗</a>
            <label className={c.confirmacao}><input type="checkbox" checked={confirmado} onChange={e => setConfirmado(e.target.checked)} disabled={guardar} />Já respondi ao formulário externo.</label>
            <small>Esta confirmação é uma autodeclaração. A plataforma não verifica as respostas do formulário externo.</small>
            <button type="button" disabled={!confirmado || guardar} onClick={() => void concluir({ confirmado: true })}>{guardar ? "A confirmar…" : "Confirmar que respondi"}</button>
          </>}
          {primeiro.tipo === "questionario" && <>
            <a className={c.abrir} href={linkQuestionario(primeiro)} target="_blank" rel="noopener noreferrer">Responder ao questionário ↗</a>
            <p>A conclusão é verificada automaticamente quando regressares a esta janela.</p>
            <button type="button" disabled={guardar} onClick={() => void concluir()}>Verificar resposta</button>
          </>}
          {primeiro.tipo === "sondagem" && <>
            {!mostrarFormulario && <button type="button" onClick={() => setMostrarFormulario(true)}>Responder agora</button>}
            {mostrarFormulario && <div className={c.formulario}>
              {primeiro.referencia === "be-a-rock" && <SondagemBeARock email={email} aoAtualizarAviso={aoResponder} />}
              {primeiro.referencia === "cruzeiro" && <SondagemCruzeiroTropaElite email={email} aoAtualizarAviso={aoResponder} />}
              {primeiro.referencia === "mindset-fevereiro" && <QuestionarioMindsetFevereiro email={email} aoAtualizarAviso={aoResponder} />}
            </div>}
            <button type="button" className={c.secundario} disabled={guardar} onClick={() => void concluir()}>Verificar resposta registada</button>
          </>}
          {primeiro.tipo === "formacao" && <>
            <button type="button" disabled={guardar} onClick={() => void concluir({ resposta: "participar" }, true)}>{guardar ? "A confirmar a inscrição…" : primeiro.formacaoOpcional ? "Vou participar" : "Inscrever-me"}</button>
            {primeiro.formacaoOpcional && <button type="button" className={c.secundario} disabled={guardar} onClick={() => void concluir({ resposta: "indisponivel" })}>Não tenho disponibilidade</button>}
          </>}
        </div>
      </div>}
      {(erroLigacao || erroAcao) && <div className={c.erro} role="alert"><p>{erroLigacao || erroAcao}</p><button type="button" disabled={guardar} onClick={() => void atualizar()}>Tentar verificar novamente</button></div>}
      {!carregar && <details className={c.ajuda}><summary>Precisas de ajuda para concluir?</summary>
        <p>{uplineEmail ? <a href={`mailto:${encodeURIComponent(uplineEmail)}`}>Contactar o meu upline</a> : "Pede apoio ao teu upline pelos contactos habituais."}</p>
        {!problemaTecnico && !erroLigacao && <button type="button" className={c.secundario} onClick={() => setProblemaTecnico(true)}>Estou com um problema técnico</button>}
        {(problemaTecnico || erroLigacao) && <><p>Se o erro impedir a conclusão, podes aceder temporariamente à área. A ação continua pendente e volta a ser verificada na próxima visita.</p><button type="button" className={c.secundario} disabled={guardar} onClick={() => setAdiadas(true)}>Continuar enquanto resolvemos</button></>}
      </details>}
      <button type="button" className={c.sair} onClick={aoSair}>Sair da área</button>
    </dialog>
  </>;
}
