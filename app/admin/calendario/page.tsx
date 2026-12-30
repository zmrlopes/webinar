"use client";
import { useRef, useState, type FormEvent } from "react";
import type { AcontecimentoCalendario } from "@/lib/calendario-consultor";
import type { DetalhesCalendario, PedidoDetalhesCalendario } from "@/lib/calendario-detalhes";
import { usePainelPiloto } from "../../consultor/nova-area/use-painel-piloto";
import s from "../../consultor/nova-area/onboarding-acompanhamento.module.css";
import c from "../../consultor/nova-area/core-rank-acompanhamento.module.css";
type AtividadeAdmin = AcontecimentoCalendario & { referencia: string; detalhes: DetalhesCalendario | null };
interface DadosAdmin { atividades: AtividadeAdmin[]; historico: DetalhesCalendario[] }
export default function CalendarioAdmin() {
  const [id, setId] = useState("");
  const { dados, erro, aGuardar, carregar, executar } = usePainelPiloto<DadosAdmin>("/api/admin/calendario-detalhes", undefined, id ? { id } : {});
  const [form, setForm] = useState<PedidoDetalhesCalendario | null>(null), [mensagem, setMensagem] = useState("");
  const envio = useRef<{ assinatura: string; pedido: PedidoDetalhesCalendario } | null>(null);
  function escolher(a: AtividadeAdmin) {
    setId(a.referencia); setMensagem(""); envio.current = null;
    setForm({ id: a.referencia, idPedido: "", revisao: a.detalhes?.revisao ?? 0, descricao: a.detalhes?.descricao ?? "", responsavel: a.detalhes?.responsavel ?? "", local: a.detalhes?.local ?? "", formato: a.detalhes?.formato ?? "" });
  }
  async function guardar(e: FormEvent) {
    e.preventDefault(); if (!form) return;
    const assinatura = JSON.stringify(form);
    if (envio.current?.assinatura !== assinatura) envio.current = { assinatura, pedido: { ...form, idPedido: crypto.randomUUID() } };
    const novos = await executar({ acao: "guardar", ...envio.current!.pedido });
    if (novos) { const atual = novos.atividades.find(a => a.referencia === id); if (atual) escolher(atual); setMensagem("Detalhes guardados no calendário da conta de teste."); envio.current = null; }
  }
  const atual = dados?.atividades.find(a => a.referencia === id);
  return <main className={s.raiz} style={{ maxWidth: 1050, margin: "0 auto", padding: "24px 16px" }}><header className={s.intro}><div><span className={s.etiqueta}>CALENDÁRIO CENTRAL · TESTE</span><h1>Atividades e detalhes</h1><p>Completa a descrição, o formador/responsável, o formato e o local das atividades disponíveis ao TP de teste.</p></div></header>
    <p className={s.nota}>As datas, os destinatários, os acessos e as inscrições mantêm a gestão nas sessões e eventos existentes. Guardar estes detalhes não envia comunicações.</p><div className={s.acoes}><a href="/admin/formacoes/nova">Criar sessão →</a><a href="/admin/sessoes">Gerir sessões e inscrições →</a><a href="/admin/eventos">Gerir eventos →</a><a href="/admin/zoom">Ligar o Zoom →</a><button type="button" disabled={aGuardar} onClick={() => void carregar()}>Atualizar lista</button></div>
    {erro && <p className={s.erro} role="alert">{erro}</p>}{!dados && !erro && <p role="status">A carregar as atividades…</p>}
    {dados && <label className={c.seletor}>Atividade<select value={id} disabled={aGuardar} onChange={e => { const a = dados.atividades.find(a => a.referencia === e.target.value); if (a) escolher(a); }}><option value="">Escolhe uma atividade</option>{dados.atividades.map(a => <option key={a.referencia} value={a.referencia}>{new Date(a.comecaEm.length === 10 ? `${a.comecaEm}T12:00:00Z` : a.comecaEm).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })} · {a.titulo}</option>)}</select></label>}
    {form && <section className={s.bloco}><h2>{atual?.titulo ?? "Detalhes da atividade"}</h2>{atual?.webinarId && atual.criadaPeloAdmin && <p><a href={`/admin/formacoes/${atual.webinarId}/editar`}>Alterar a sessão original →</a></p>}<form className={s.formulario} onSubmit={e => void guardar(e)}>
      <label>Descrição<textarea maxLength={4000} rows={5} disabled={aGuardar} value={form.descricao} onChange={e => setForm(f => f ? { ...f, descricao: e.target.value } : f)} /></label>
      <label>Formador / responsável<input className={c.campo} maxLength={200} disabled={aGuardar} value={form.responsavel} onChange={e => setForm(f => f ? { ...f, responsavel: e.target.value } : f)} /></label>
      <label>Formato<select className={c.campo} disabled={aGuardar} value={form.formato} onChange={e => setForm(f => f ? { ...f, formato: e.target.value as PedidoDetalhesCalendario["formato"] } : f)}><option value="">Usar informação da atividade</option><option value="online">Online</option><option value="presencial">Presencial</option><option value="hibrido">Presencial / online</option></select></label>
      <label>Local · opcional<input className={c.campo} maxLength={300} placeholder={atual?.local ?? "Usar informação da atividade"} disabled={aGuardar} value={form.local} onChange={e => setForm(f => f ? { ...f, local: e.target.value } : f)} /></label><p>Os campos em branco mantêm a informação disponibilizada na atividade original.</p>
      <div className={s.acoes}><button disabled={aGuardar}>{aGuardar ? "A guardar…" : "Guardar detalhes"}</button>{atual && <button type="button" className={s.secundario} disabled={aGuardar} onClick={() => escolher(atual)}>Repor dados da última consulta</button>}</div><p className={s.mensagem} role="status">{mensagem}</p></form>
      {!!dados?.historico.length && <details><summary>Histórico dos detalhes</summary><ol className={s.historico}>{dados.historico.map(h => <li key={h.revisao}><strong>Versão {h.revisao} · Admin</strong><p>{new Date(h.atualizadoEm).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}</p><p>{h.descricao}</p><p>{h.responsavel} · {h.formato || "Formato original"} · {h.local || "Local original"}</p></li>)}</ol></details>}
    </section>}</main>;
}
