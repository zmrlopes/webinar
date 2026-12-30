"use client";

import { useEffect, useState, type FormEvent } from "react";
import s from "../../consultor/nova-area/onboarding-acompanhamento.module.css";
import c from "../../consultor/nova-area/core-rank-acompanhamento.module.css";

interface Estado {
  configurado: boolean; geridoNoAlojamento: boolean; sincronizacaoCalendarioAtiva: boolean; contaTeste: string;
  ultimaSincronizacao: { sincronizadoEm?: string; ultimoAvisoEm?: string; reunioes?: number; sessoes?: number; semData?: number; erro?: string | null } | null;
}
const CAMINHO_WEBHOOK_ZOOM = "/api/webhooks/zoom";

export default function ZoomAdmin() {
  const [estado, setEstado] = useState<Estado | null>(null), [segredo, setSegredo] = useState("");
  const [erro, setErro] = useState(""), [mensagem, setMensagem] = useState(""), [ocupado, setOcupado] = useState(false);
  const [endereco, setEndereco] = useState("");
  const [credenciais, setCredenciais] = useState({ accountId: "", clientId: "", clientSecret: "" });
  async function pedir(corpo: Record<string, unknown>) {
    const r = await fetch("/api/admin/zoom", { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify(corpo) });
    const dados = await r.json();
    if (!r.ok) throw Error(dados.erro ?? "Não foi possível consultar a ligação.");
    return dados as Estado;
  }
  useEffect(() => {
    let ativo = true;
    setEndereco(window.location.origin + CAMINHO_WEBHOOK_ZOOM);
    void pedir({ acao: "consultar" }).then(d => { if (ativo) setEstado(d); }).catch(() => { if (ativo) setErro("Não foi possível consultar a ligação ao Zoom. Atualiza a página."); });
    return () => { ativo = false; };
  }, []);
  async function guardar(e: FormEvent) {
    e.preventDefault(); setOcupado(true); setErro(""); setMensagem("");
    try { setEstado(await pedir({ acao: "guardar", secretToken: segredo.trim() })); setSegredo(""); setMensagem("Secret Token guardado. Já podes validar o endereço no Zoom."); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível guardar."); }
    finally { setOcupado(false); }
  }
  async function ligar(e?: FormEvent) {
    e?.preventDefault(); setOcupado(true); setErro(""); setMensagem("");
    try {
      const novos = await pedir(e ? { acao: "ligar", credenciais: Object.fromEntries(Object.entries(credenciais).map(([k, v]) => [k, v.trim()])) } : { acao: "sincronizar" });
      setEstado(novos); if (e) setCredenciais({ accountId: "", clientId: "", clientSecret: "" });
      setMensagem(novos.sincronizacaoCalendarioAtiva ? "Ligação ativa. As reuniões agendadas já foram atualizadas no calendário da conta de teste." : "Preenche primeiro as credenciais da conta Zoom.");
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível ligar ao Zoom."); }
    finally { setOcupado(false); }
  }
  return <main className={s.raiz} style={{ maxWidth: 900, margin: "0 auto", padding: "24px 16px" }}>
    <header className={s.intro}><div><span className={s.etiqueta}>LIGAÇÕES DA PLATAFORMA</span><h1>Ligar o Zoom</h1><p>Prepara a receção dos avisos das formações agendadas na vossa conta.</p></div></header>
    <section className={s.bloco}><h2>1. Guardar o Secret Token</h2><p>No Zoom Marketplace, abre a aplicação e procura <strong>Feature → Secret Token</strong>. Copia esse valor para este formulário.</p>
      {!estado && !erro && <p role="status">A consultar a configuração…</p>}
      {estado && <p>{estado.configurado ? "Secret Token configurado." : "Falta configurar o Secret Token."}{estado.geridoNoAlojamento ? " Gerido nas variáveis do alojamento." : ""}</p>}
      <form onSubmit={e => void guardar(e)} className={s.formulario}><label>Secret Token do webhook Zoom<input className={c.campo} type="password" name="zoom-secret-token" autoComplete="new-password" minLength={16} maxLength={512} required disabled={!estado || ocupado || estado.geridoNoAlojamento} value={segredo} onChange={e => setSegredo(e.target.value)} /></label><p className={s.nota}>Usa o Secret Token dos eventos. O Client Secret da aplicação é outro campo. O valor guardado não é devolvido ao navegador.</p><div className={s.acoes}><button disabled={!estado || ocupado || estado.geridoNoAlojamento || !segredo.trim()}>{ocupado ? "A guardar…" : "Guardar Secret Token"}</button></div></form>
    </section>
    <section className={s.bloco}><h2>2. Validar no Zoom</h2><p>Em <strong>Event notification endpoint URL</strong>, coloca:</p><p style={{ overflowWrap: "anywhere" }}><strong>{endereco || CAMINHO_WEBHOOK_ZOOM}</strong></p><p>Depois de guardar o Secret Token, carrega em <strong>Validate</strong> e guarda no Zoom. Mantém o método <strong>Webhook</strong> e os eventos de reunião criada, alterada e eliminada.</p></section>
    <section className={s.bloco}><h2>3. Ligar as reuniões ao calendário</h2>
      <p>No Zoom Marketplace, abre <strong>App Credentials</strong> e copia os três valores para os campos abaixo. Em <strong>Activation</strong>, ativa a aplicação antes de ligar.</p>
      <p>Em <strong>Scopes</strong>, a aplicação precisa de <strong>listar utilizadores</strong> (<code>user:read:list_users:admin</code>), <strong>listar reuniões</strong> (<code>meeting:read:list_meetings:admin</code>) e <strong>consultar uma reunião</strong> (<code>meeting:read:meeting:admin</code>).</p>
      <p>Serão importadas todas as reuniões agendadas nesta conta, incluindo cada data das reuniões recorrentes. Nesta fase, ficam visíveis apenas em <strong>{estado?.contaTeste ?? "a conta de teste"}</strong>.</p>
      <form className={s.formulario} onSubmit={e => void ligar(e)}>
        {([["accountId", "Account ID"], ["clientId", "Client ID"], ["clientSecret", "Client Secret"]] as const).map(([id, titulo]) => <label key={id}>{titulo}<input className={c.campo} name={`zoom-${id}`} type={id === "clientSecret" ? "password" : "text"} autoComplete={id === "clientSecret" ? "new-password" : "off"} required maxLength={512} disabled={ocupado} value={credenciais[id]} onChange={e => setCredenciais(v => ({ ...v, [id]: e.target.value }))} /></label>)}
        <div className={s.acoes}><button disabled={ocupado || !estado?.configurado || Object.values(credenciais).some(v => !v.trim())}>{ocupado ? "A ligar e atualizar…" : "Ligar e importar reuniões"}</button>{estado?.sincronizacaoCalendarioAtiva && <button type="button" disabled={ocupado} onClick={() => void ligar()}>Atualizar agora</button>}</div>
      </form>
      <p className={s.nota}>As credenciais guardadas não são devolvidas ao navegador. As criações, alterações e cancelamentos são recebidos pelo webhook; uma verificação a cada cinco minutos recupera falhas de entrega. Reuniões sem data fixa aguardam agendamento no Zoom.</p>
      {estado?.sincronizacaoCalendarioAtiva && <p role="status">Sincronização ativa.</p>}
      {estado?.ultimaSincronizacao?.sincronizadoEm && <p>Última consulta completa: {new Date(estado.ultimaSincronizacao.sincronizadoEm).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })} · {estado.ultimaSincronizacao.reunioes} reuniões · {estado.ultimaSincronizacao.sessoes} datas agendadas{estado.ultimaSincronizacao.semData ? ` · ${estado.ultimaSincronizacao.semData} sem data fixa` : ""}.</p>}
      {estado?.ultimaSincronizacao?.erro && <p role="alert" className={s.erro}>{estado.ultimaSincronizacao.erro}</p>}
    </section>
    {erro && <p role="alert" className={s.erro}>{erro}</p>}<p role="status" className={s.mensagem}>{mensagem}</p><p><a href="/admin/calendario">Voltar ao calendário →</a></p>
  </main>;
}
