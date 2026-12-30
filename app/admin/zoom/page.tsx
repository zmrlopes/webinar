"use client";

import { useEffect, useState, type FormEvent } from "react";
import s from "../../consultor/nova-area/onboarding-acompanhamento.module.css";
import c from "../../consultor/nova-area/core-rank-acompanhamento.module.css";

interface Estado { configurado: boolean; geridoNoAlojamento: boolean; sincronizacaoCalendarioAtiva: boolean }
const CAMINHO_WEBHOOK_ZOOM = "/api/webhooks/zoom";

export default function ZoomAdmin() {
  const [estado, setEstado] = useState<Estado | null>(null), [segredo, setSegredo] = useState("");
  const [erro, setErro] = useState(""), [mensagem, setMensagem] = useState(""), [ocupado, setOcupado] = useState(false);
  const [endereco, setEndereco] = useState("");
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
  return <main className={s.raiz} style={{ maxWidth: 900, margin: "0 auto", padding: "24px 16px" }}>
    <header className={s.intro}><div><span className={s.etiqueta}>LIGAÇÕES DA PLATAFORMA</span><h1>Ligar o Zoom</h1><p>Prepara a receção dos avisos das formações agendadas na vossa conta.</p></div></header>
    <section className={s.bloco}><h2>1. Guardar o Secret Token</h2><p>No Zoom Marketplace, abre a aplicação e procura <strong>Feature → Secret Token</strong>. Copia esse valor para este formulário.</p>
      {!estado && !erro && <p role="status">A consultar a configuração…</p>}
      {estado && <p>{estado.configurado ? "Secret Token configurado." : "Falta configurar o Secret Token."}{estado.geridoNoAlojamento ? " Gerido nas variáveis do alojamento." : ""}</p>}
      <form onSubmit={e => void guardar(e)} className={s.formulario}><label>Secret Token do webhook Zoom<input className={c.campo} type="password" name="zoom-secret-token" autoComplete="new-password" minLength={16} maxLength={512} required disabled={!estado || ocupado || estado.geridoNoAlojamento} value={segredo} onChange={e => setSegredo(e.target.value)} /></label><p className={s.nota}>Usa o Secret Token dos eventos. O Client Secret da aplicação é outro campo. O valor guardado não é devolvido ao navegador.</p><div className={s.acoes}><button disabled={!estado || ocupado || estado.geridoNoAlojamento || !segredo.trim()}>{ocupado ? "A guardar…" : "Guardar Secret Token"}</button></div></form>
    </section>
    <section className={s.bloco}><h2>2. Validar no Zoom</h2><p>Em <strong>Event notification endpoint URL</strong>, coloca:</p><p style={{ overflowWrap: "anywhere" }}><strong>{endereco || CAMINHO_WEBHOOK_ZOOM}</strong></p><p>Depois de guardar o Secret Token, carrega em <strong>Validate</strong> no Zoom. Mantém o método <strong>Webhook</strong> e os eventos de reunião criada, alterada e eliminada.</p><p className={s.nota}>Esta etapa valida a receção dos avisos. A sincronização do calendário ainda está por configurar; os avisos autenticados ficam registados para o passo seguinte.</p></section>
    {erro && <p role="alert" className={s.erro}>{erro}</p>}<p role="status" className={s.mensagem}>{mensagem}</p><p><a href="/admin/calendario">Voltar ao calendário →</a></p>
  </main>;
}
