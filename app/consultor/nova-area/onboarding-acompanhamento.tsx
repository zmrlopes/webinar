"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { META_INICIAL_ONBOARDING, META_ONBOARDING, TAREFAS_ONBOARDING, progressoOnboarding, type DadosOnboarding, type EventoOnboarding, type PedidoOnboarding, type PontoSituacao } from "@/lib/onboarding-tp";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";
import { CHECKS_TP_MENTOR } from "@/lib/mentor-checklist";
import type { SeccaoNovaArea } from "@/lib/consultor-navegacao";
import s from "./onboarding-acompanhamento.module.css";

const euros = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const data = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "numeric", ...(iso.length > 10 ? { hour: "2-digit", minute: "2-digit" } : {}) });
const vazio = (): PontoSituacao => ({ duvidas: "", bloqueios: "", proximosPassos: "", pedirApoio: false });
class FalhaOnboarding extends Error { constructor(mensagem: string, public status: number) { super(mensagem); } }
function juntar(anteriores: DadosOnboarding | null, novos: DadosOnboarding, mais = false): DadosOnboarding {
  if (!anteriores) return novos;
  if (!mais && !novos.eventos.some(n => anteriores.eventos.some(a => a.id === n.id))) return novos;
  const eventos = [...new Map([...anteriores.eventos, ...novos.eventos].map(e => [e.id, e])).values()].sort((a, b) => b.ordem - a.ordem);
  return { ...novos, eventos, proximoCursor: mais ? novos.proximoCursor : anteriores.proximoCursor };
}

export function AcompanhamentoOnboarding({ email, admin = false, abrir, feitosAtuais, children }: {
  email?: string; admin?: boolean; abrir?: (destino: SeccaoNovaArea) => void; feitosAtuais?: number[]; children?: ReactNode;
}) {
  const [dados, setDados] = useState<DadosOnboarding | null>(null), [erro, setErro] = useState(""), [mensagem, setMensagem] = useState("");
  const [aCarregar, setACarregar] = useState(true), [aGuardar, setAGuardar] = useState(false), [aLerMais, setALerMais] = useState(false);
  const [ponto, setPonto] = useState(vazio), [editar, setEditar] = useState<EventoOnboarding | null>(null);
  const [ocultar, setOcultar] = useState(false);
  const pedidoAtual = useRef(0), leitura = useRef<AbortController | null>(null), ocupado = useRef(false);
  const envio = useRef<{ assinatura: string; pedido: PedidoOnboarding } | null>(null);
  const enviosTarefas = useRef(new Map<string, Extract<PedidoOnboarding, { acao: "tarefa" }>>());
  const formulario = useRef<HTMLFormElement>(null);
  const api = admin ? "/api/admin/onboarding" : "/api/consultor/nova-area/onboarding";
  const pedir = useCallback(async (corpo: Record<string, unknown>, signal?: AbortSignal): Promise<DadosOnboarding> => {
    const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
      body: JSON.stringify({ email, tpEmail: EMAIL_PAINEL_DEMONSTRACAO, ...corpo }), signal });
    const c = await r.json();
    if (!r.ok) throw new FalhaOnboarding(c.erro ?? "Não foi possível consultar o acompanhamento.", r.status);
    if (!c.conta || !Array.isArray(c.eventos)) throw Error("A consulta ficou incompleta. Tenta novamente.");
    return c;
  }, [api, email]);
  const falhar = useCallback((e: unknown) => {
    if (e instanceof FalhaOnboarding && e.status === 403) { setDados(null); setOcultar(true); }
    setErro(e instanceof Error ? e.message : "Falha de ligação. Tenta novamente.");
  }, []);
  const carregar = useCallback(async (cursor?: number) => {
    if (ocupado.current) return;
    leitura.current?.abort();
    const controller = new AbortController(); leitura.current = controller;
    const numero = ++pedidoAtual.current;
    const tempo = window.setTimeout(() => controller.abort("demora"), 20_000);
    setErro(""); if (cursor) setALerMais(true);
    try {
      const novos = await pedir({ acao: "consultar", ...(cursor ? { cursor } : {}) }, controller.signal);
      if (controller.signal.aborted || numero !== pedidoAtual.current) return;
      setOcultar(false); setDados(atuais => juntar(atuais, novos, !!cursor));
    } catch (e) {
      if (numero !== pedidoAtual.current || (controller.signal.aborted && controller.signal.reason !== "demora")) return;
      falhar(controller.signal.reason === "demora" ? Error("A ligação demorou demasiado. Tenta novamente.") : e);
    } finally {
      window.clearTimeout(tempo);
      if (numero === pedidoAtual.current) { setACarregar(false); setALerMais(false); }
    }
  }, [pedir, falhar]);
  useEffect(() => {
    void carregar();
    const atualizar = () => { if (document.visibilityState === "visible") void carregar(); };
    const intervalo = window.setInterval(atualizar, 60_000);
    document.addEventListener("visibilitychange", atualizar); window.addEventListener("focus", atualizar);
    return () => { ++pedidoAtual.current; leitura.current?.abort(); window.clearInterval(intervalo); document.removeEventListener("visibilitychange", atualizar); window.removeEventListener("focus", atualizar); };
  }, [carregar]);
  async function guardar(pedido: PedidoOnboarding): Promise<boolean> {
    if (ocupado.current) return false;
    ocupado.current = true; ++pedidoAtual.current; leitura.current?.abort(); setAGuardar(true); setErro(""); setMensagem("");
    const controller = new AbortController();
    const tempo = window.setTimeout(() => controller.abort("demora"), 20_000);
    try {
      const novos = await pedir(pedido, controller.signal);
      setDados(atuais => juntar(atuais, novos)); setMensagem("Atualização guardada no histórico."); return true;
    } catch (e) { falhar(controller.signal.reason === "demora" ? Error("A ligação demorou demasiado. Repete o envio para verificar a atualização, sem duplicar o registo.") : e); return false; }
    finally { window.clearTimeout(tempo); ocupado.current = false; setAGuardar(false); }
  }
  async function marcarTarefa(tarefa: Extract<PedidoOnboarding, { acao: "tarefa" }>["tarefa"], concluido: boolean) {
    let pedido = enviosTarefas.current.get(tarefa);
    if (!pedido || pedido.concluido !== concluido) {
      pedido = { acao: "tarefa", idPedido: crypto.randomUUID(), tarefa, concluido };
      enviosTarefas.current.set(tarefa, pedido);
    }
    if (await guardar(pedido)) enviosTarefas.current.delete(tarefa);
  }
  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    const anterior = editar?.pedido.acao === "registo" ? editar.pedido : null;
    const assinatura = JSON.stringify({ ponto, registoId: anterior?.registoId, versao: anterior?.versao });
    if (envio.current?.assinatura !== assinatura) {
      const idPedido = crypto.randomUUID();
      envio.current = { assinatura, pedido: { acao: "registo", idPedido, registoId: anterior?.registoId ?? idPedido, versao: (anterior?.versao ?? 0) + 1, ponto } };
    }
    if (await guardar(envio.current!.pedido)) { setPonto(vazio()); setEditar(null); envio.current = null; }
  }
  function corrigir(evento: EventoOnboarding) {
    if (evento.pedido.acao !== "registo") return;
    setEditar(evento); setPonto(evento.pedido.ponto); setErro(""); envio.current = null;
    formulario.current?.scrollIntoView({ block: "center", behavior: "instant" });
    formulario.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }
  if (!dados || ocultar) return <div className={s.raiz}>{aCarregar && !erro ? <p role="status">A carregar o Onboarding…</p> : <div className={s.erro} role="alert"><p>{erro || "Acompanhamento indisponível."}</p><button type="button" onClick={() => void carregar()}>Tentar novamente</button></div>}</div>;
  const progresso = progressoOnboarding(dados.conta.faturacao);
  const ultimoPonto = dados.ultimoPontoTP?.pedido.acao === "registo" ? dados.ultimoPontoTP.pedido.ponto : null;
  const apoio = !!ultimoPonto?.pedirApoio;
  const feitos = dados.papel === "tp" && feitosAtuais ? feitosAtuais : dados.feitos;
  const estado = progresso.metaAtingida ? "Meta atingida" : apoio ? "Precisa de apoio" : dados.conta.faturacao === null ? "A aguardar dados" : "Em acompanhamento";
  const versoes = new Map<string, number>();
  for (const e of dados.eventos) if (e.pedido.acao === "registo") versoes.set(e.pedido.registoId, Math.max(versoes.get(e.pedido.registoId) ?? 0, e.pedido.versao));
  return <section className={s.raiz} aria-label={dados.papel === "tp" ? "O meu Onboarding" : `Onboarding de ${dados.conta.nome}`}>
    <header className={s.intro}><div><span className={s.etiqueta}>APRENDIZAGEM E RESERVAS</span>
      {dados.papel === "tp" ? <h1>Onboarding<span>.</span></h1> : <h2>Onboarding · {dados.conta.nome}</h2>}
      <p>Prioriza a primeira reserva com o teu upline e procura atingir os primeiros 10.000 € de faturação própria.</p></div><span className={s.estado}>{estado}</span></header>
    <p className={s.nota}>{dados.conta.inicio ? `Início: ${data(dados.conta.inicio)} · entrada na iCliGo.` : "Data de entrada ainda não disponível."} A meta usa a faturação própria acumulada desde a entrada na iCliGo.</p>
    {erro && <div role="alert" className={s.erro}><p>{erro}</p><button type="button" disabled={aGuardar} onClick={() => void carregar()}>Atualizar dados</button></div>}
    <p className={s.mensagem} role="status">{aGuardar ? "A guardar…" : mensagem}</p>
    <div className={s.resumo}>
      <article className={s.meta}><span>Faturação própria importada</span><strong>{dados.conta.faturacao === null ? "Por atualizar" : euros(dados.conta.faturacao)}</strong>
        <p>Meta do percurso: {euros(META_ONBOARDING)}</p>
        {progresso.percentagem !== null && <progress aria-label="Faturação própria até à meta do Onboarding" value={Math.max(0, Math.min(META_ONBOARDING, dados.conta.faturacao!))} max={META_ONBOARDING} />}
        <p>{progresso.faltam === null ? "Aguardamos os teus dados de faturação." : progresso.metaAtingida ? "Meta atingida. Combina com o teu upline os próximos passos; o teu histórico mantém-se disponível." : `Faltam ${euros(progresso.faltam)} para a meta do percurso.`}</p>
        <ul className={s.marcos}><li>{progresso.inicialAtingida ? "✓ " : "○ "}{euros(META_INICIAL_ONBOARDING)} · primeira meta</li><li>{progresso.metaAtingida ? "✓ " : "○ "}{euros(META_ONBOARDING)} · meta do Onboarding</li></ul>
        <small>MyOffice · vendas próprias da importação da equipa. {dados.conta.fichaAtualizadaEm ? `Ficha atualizada em ${data(dados.conta.fichaAtualizadaEm)}.` : "Data de atualização indisponível."}</small>
      </article>
      <article className={s.cartao}><h3>O teu arranque</h3><strong className={s.numero}>{feitos.length} de {CHECKS_TP_MENTOR.length}</strong><p>Primeiros passos concluídos.</p><p>{dados.tarefas.length} de {TAREFAS_ONBOARDING.length} tarefas práticas concluídas.</p>
        <p>Último ponto de situação do TP: {dados.ultimoPontoTP ? data(dados.ultimoPontoTP.em) : "ainda não registado"}.</p>
        <h3>Reservas próprias</h3><p>A importação atual fornece a faturação acumulada, sem a lista ou quantidade de reservas.</p><a href="https://myoffice.icligo.com" target="_blank" rel="noopener noreferrer">Consultar no MyOffice ↗</a>
      </article>
    </div>
    {apoio && <aside className={s.apoio}><strong>O TP pediu apoio ao upline.</strong><p>{ultimoPonto?.bloqueios || ultimoPonto?.duvidas || "Consulta o último ponto de situação para combinar o acompanhamento."}</p><small>Pedido registado neste painel, sem envio automático de mensagens.</small></aside>}
    {dados.papel === "tp" ? children : <details className={s.bloco}><summary>Primeiros passos · {feitos.length} de {CHECKS_TP_MENTOR.length}</summary><ul>{CHECKS_TP_MENTOR.map((t, i) => <li key={t}>{feitos.includes(i + 1) ? "✓ " : "○ "}{t}</li>)}</ul></details>}
    <details className={s.bloco} id="onboarding-guiao"><summary>Guião da reunião de integração individual</summary><ol>
      <li>Partilha os teus objetivos, motivação e tempo disponível.</li><li>Confirma os acessos, os grupos da equipa e a formação inicial.</li><li>Combina a formação prática e uma primeira tarefa sobre operadores ou propostas.</li><li>Revê as dúvidas e define o apoio de que precisas para a primeira reserva.</li><li>Marca o próximo contacto com o upline e regista os próximos passos.</li></ol></details>
    <section className={s.bloco} aria-labelledby="onboarding-pratica"><h2 id="onboarding-pratica">Passar à prática</h2><p>Estas tarefas registam aprendizagem e atividade. A faturação vem exclusivamente da importação do MyOffice.</p>
      <ul className={s.tarefas}>{TAREFAS_ONBOARDING.map(t => <li key={t.id}><label><input type="checkbox" checked={dados.tarefas.includes(t.id)} disabled={dados.papel !== "tp" || aGuardar} onChange={evento => void marcarTarefa(t.id, evento.target.checked)} /><span><strong>{t.titulo}</strong><small>{t.texto}</small></span></label>
        {"destino" in t && abrir && <button type="button" className={s.secundario} onClick={() => abrir(t.destino)}>Abrir ferramenta →</button>}</li>)}</ul></section>
    <section className={s.bloco} aria-labelledby="onboarding-ponto"><h2 id="onboarding-ponto">{editar ? "Corrigir atualização" : dados.papel === "tp" ? "O meu ponto de situação" : "Orientação de acompanhamento"}</h2>
      <p>Partilha dúvidas, bloqueios e o próximo passo. Visível ao TP, ao seu upline direto atual e ao admin.</p>
      <form ref={formulario} onSubmit={evento => void submeter(evento)} className={s.formulario}>
        <label>Dúvidas<textarea maxLength={2000} value={ponto.duvidas} disabled={aGuardar} onChange={e => setPonto(p => ({ ...p, duvidas: e.target.value }))} rows={2} /></label>
        <label>Bloqueios<textarea maxLength={2000} value={ponto.bloqueios} disabled={aGuardar} onChange={e => setPonto(p => ({ ...p, bloqueios: e.target.value }))} rows={2} /></label>
        <label>Próximos passos<textarea maxLength={2000} value={ponto.proximosPassos} disabled={aGuardar} onChange={e => setPonto(p => ({ ...p, proximosPassos: e.target.value }))} rows={2} /></label>
        {dados.papel === "tp" && <label className={s.check}><input type="checkbox" checked={ponto.pedirApoio} disabled={aGuardar} onChange={e => setPonto(p => ({ ...p, pedirApoio: e.target.checked }))} />Preciso de apoio do meu upline</label>}
        {editar && <p>É guardada uma nova versão. A atualização anterior continua no histórico.</p>}
        <div className={s.acoes}><button type="submit" disabled={aGuardar}>{aGuardar ? "A guardar…" : editar ? "Guardar correção" : "Guardar ponto de situação"}</button>{editar && <button type="button" className={s.secundario} disabled={aGuardar} onClick={() => { setEditar(null); setPonto(vazio()); envio.current = null; }}>Cancelar correção</button>}</div>
      </form>
    </section>
    <section className={s.bloco} aria-labelledby="onboarding-historico"><div className={s.linha}><h2 id="onboarding-historico">Histórico do acompanhamento</h2><button type="button" className={s.secundario} disabled={aGuardar} onClick={() => void carregar()}>Atualizar</button></div>
      {!dados.eventos.length && <p>Ainda não há atualizações. As tarefas e os pontos de situação vão aparecer aqui.</p>}
      <ol className={s.historico}>{dados.eventos.map(e => <li key={e.id}><header><strong>{e.autor.nome} · {e.autor.papel === "tp" ? "TP" : e.autor.papel === "upline" ? "Upline direto" : "Admin"}</strong><time dateTime={e.em}>{data(e.em)}</time></header>
        {e.pedido.acao === "tarefa" ? <p>{e.pedido.concluido ? "Concluiu" : "Desmarcou"}: {TAREFAS_ONBOARDING.find(t => e.pedido.acao === "tarefa" && t.id === e.pedido.tarefa)?.titulo}</p> : <>
          <small>{e.pedido.versao > 1 ? `Correção · versão ${e.pedido.versao}` : "Ponto de situação"}</small>
          {e.pedido.ponto.duvidas && <p><b>Dúvidas:</b> {e.pedido.ponto.duvidas}</p>}{e.pedido.ponto.bloqueios && <p><b>Bloqueios:</b> {e.pedido.ponto.bloqueios}</p>}{e.pedido.ponto.proximosPassos && <p><b>Próximos passos:</b> {e.pedido.ponto.proximosPassos}</p>}{e.pedido.ponto.pedirApoio && <p>Pedido de apoio registado pelo TP.</p>}
          {e.autor.email === dados.atorEmail && versoes.get(e.pedido.registoId) === e.pedido.versao && <button type="button" className={s.secundario} disabled={aGuardar} onClick={() => corrigir(e)}>Corrigir este registo</button>}
        </>}
      </li>)}</ol>
      {dados.proximoCursor !== null && <button type="button" className={s.secundario} disabled={aLerMais || aGuardar} onClick={() => void carregar(dados.proximoCursor!)}>{aLerMais ? "A carregar…" : "Ver atualizações anteriores"}</button>}
    </section>
  </section>;
}

export function OnboardingMentor({ email }: { email: string }) {
  const [aberto, setAberto] = useState(false);
  return <div className={s.entradaMentor}><button type="button" className={s.secundario} aria-expanded={aberto} onClick={() => setAberto(v => !v)}>{aberto ? "Fechar acompanhamento de Onboarding" : "Ver acompanhamento de Onboarding"}</button>{aberto && <AcompanhamentoOnboarding email={email} />}</div>;
}
