"use client";

import { useCallback, useEffect, useState } from "react";
import { TIPOS_ACAO, validarDadosAcao, type AcaoObrigatoria, type DadosAcaoObrigatoria, type EstadoAcaoAdmin, type OpcaoFonteAcao, type TipoAcao } from "@/lib/acoes-obrigatorias";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";
import { dashboard2027ParaTodos } from "@/lib/dashboard-tp-2027";
import { diaEmPortugal } from "@/lib/calendario-consultor";
import c from "./gestor.module.css";

const paraTodos = dashboard2027ParaTodos();
const situacoes = { rascunho: "Inativa", ativa: "Ativa", agendada: "Agendada", expirada: "Expirada", cancelada: "Cancelada", indisponivel: "Conteúdo indisponível" };
const data = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", ...(iso.length > 10 ? { timeStyle: "short" as const } : {}) });
type Rascunho = { id: string; revisao: number; dados: DadosAcaoObrigatoria };

export function GestorAcoesObrigatorias() {
  const [acoes, setAcoes] = useState<EstadoAcaoAdmin[]>([]), [fontes, setFontes] = useState<OpcaoFonteAcao[]>([]);
  const [carregar, setCarregar] = useState(true), [guardar, setGuardar] = useState(false), [lembrar, setLembrar] = useState<string | null>(null);
  const [erro, setErro] = useState(""), [mensagem, setMensagem] = useState("");
  const [rascunho, setRascunho] = useState<Rascunho | null>(null), [novaVersao, setNovaVersao] = useState(false);
  const atualizar = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/acoes-obrigatorias", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok || !Array.isArray(d.acoes) || !Array.isArray(d.fontes)) throw Error(d.erro ?? "Não foi possível carregar as ações.");
      setAcoes(d.acoes); setFontes(d.fontes); setErro("");
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha de ligação. Tenta novamente."); }
    finally { setCarregar(false); }
  }, []);
  useEffect(() => { void atualizar(); }, [atualizar]);

  function nova() {
    const inicio = diaEmPortugal(), fim = new Date(`${inicio}T12:00:00Z`); fim.setUTCDate(fim.getUTCDate() + 14);
    setRascunho({ id: crypto.randomUUID(), revisao: 0, dados: { tipo: "leitura", titulo: "", descricao: "", referencia: "", link: "", inicio, fim: fim.toISOString().slice(0, 10), prioridade: 5, ativa: false, cancelada: false, formacaoOpcional: false, responsavel: "" } });
    setNovaVersao(false); setMensagem(""); setErro("");
  }
  function editar(acao: AcaoObrigatoria) { setRascunho({ id: acao.id, revisao: acao.revisao, dados: validarDadosAcao(acao) }); setNovaVersao(false); setMensagem(""); setErro(""); }
  function campo<K extends keyof DadosAcaoObrigatoria>(nome: K, valor: DadosAcaoObrigatoria[K]) { setRascunho(a => a ? { ...a, dados: { ...a.dados, [nome]: valor } } : a); }
  function tipo(valor: TipoAcao) {
    setRascunho(a => a ? { ...a, dados: { ...a.dados, tipo: valor, referencia: fontes.find(f => f.tipo === valor)?.referencia ?? "", link: "", formacaoOpcional: valor === "formacao" } } : a);
  }
  async function enviar(corpo: Record<string, unknown>) {
    const r = await fetch("/api/admin/acoes-obrigatorias", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.erro ?? "Não foi possível guardar."); return d;
  }
  async function gravar(alvo = rascunho, renovar = novaVersao) {
    if (!alvo || guardar) return;
    setGuardar(true); setErro(""); setMensagem("");
    try {
      await enviar({ acao: "guardar", ...alvo, novaVersao: renovar });
      setRascunho(null); setNovaVersao(false); setMensagem(paraTodos ? "Ação guardada. Enquanto estiver ativa, aplica-se a toda a equipa." : "Ação guardada. Só afeta a conta de teste."); await atualizar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha de ligação. Tenta novamente."); }
    finally { setGuardar(false); }
  }
  async function enviarLembrete(a: AcaoObrigatoria) {
    if (lembrar) return; setLembrar(a.id); setErro(""); setMensagem("");
    try {
      const d = await enviar({ acao: "lembrar", id: a.id, versao: a.versao });
      setMensagem(!d.lembrete.configurado ? "As notificações push não estão configuradas." : d.lembrete.enviadas > 0 ? `Lembrete enviado a ${d.lembrete.enviadas} dispositivo(s) da conta de teste.${d.lembrete.falhas ? " Houve também tentativas com falha." : ""}` : "Não foi entregue nenhum lembrete. A conta pode não ter dispositivos com notificações ativas.");
      await atualizar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha de ligação. Tenta novamente."); }
    finally { setLembrar(null); }
  }
  const d = rascunho?.dados;
  return <main className={c.pagina}>
    <div className={c.topo}><div><span className={c.etiqueta}>DASHBOARD 2027</span><h1>Ações obrigatórias</h1><p>Cria pedidos de leitura, resposta ou inscrição antes do acesso às restantes secções.</p></div><button type="button" onClick={nova} disabled={guardar}>Nova ação</button></div>
    <div className={c.piloto}><strong>{paraTodos ? "Destinatários: toda a equipa" : `Destinatário exclusivo: ${EMAIL_PAINEL_DEMONSTRACAO}`}</strong><span>{paraTodos ? "Uma ação ativa bloqueia a área de cada TP até ser concluída." : "As outras contas mantêm o acesso habitual."} Guardar ou ativar uma ação não envia notificações; os lembretes são manuais.</span></div>
    {erro && <div className={c.erro} role="alert"><p>{erro}</p><button type="button" onClick={() => void atualizar()}>Atualizar lista</button></div>}
    {mensagem && <p className={c.mensagem} role="status">{mensagem}</p>}
    {d && rascunho && <form className={c.editor} onSubmit={e => { e.preventDefault(); void gravar(); }}>
      <h2>{rascunho.revisao ? "Editar ação" : "Nova ação"}</h2>
      <fieldset disabled={guardar}>
        <div className={c.grelha}>
          <label>Tipo<select value={d.tipo} onChange={e => tipo(e.target.value as TipoAcao)}>{Object.entries(TIPOS_ACAO).map(([id, nome]) => <option value={id} key={id}>{nome}</option>)}</select></label>
          <label>Prioridade (10 é a mais alta)<input type="number" min="1" max="10" value={d.prioridade} onChange={e => campo("prioridade", Number(e.target.value))} required /></label>
          <label>Título<input value={d.titulo} maxLength={160} onChange={e => campo("titulo", e.target.value)} required /></label>
          <label>Estado<select value={d.cancelada ? "cancelada" : d.ativa ? "ativa" : "inativa"} onChange={e => setRascunho(a => a ? { ...a, dados: { ...a.dados, ativa: e.target.value === "ativa", cancelada: e.target.value === "cancelada" } } : a)}><option value="inativa">Inativa</option><option value="ativa">Ativa</option><option value="cancelada">Cancelada</option></select></label>
          <label>Início (dia de Lisboa)<input type="date" value={d.inicio} onChange={e => campo("inicio", e.target.value)} required /></label>
          <label>Último dia (inclusive, Lisboa)<input type="date" value={d.fim} min={d.inicio} onChange={e => campo("fim", e.target.value)} required /></label>
        </div>
        <label>Mensagem / descrição<textarea value={d.descricao} rows={4} maxLength={4000} onChange={e => campo("descricao", e.target.value)} required /></label>
        {d.tipo !== "externa" && <label>Conteúdo associado<select value={d.referencia} onChange={e => campo("referencia", e.target.value)} required={d.tipo !== "leitura"}>
          {d.tipo !== "leitura" && <option value="">Escolher…</option>}
          {d.referencia && !fontes.some(f => f.tipo === d.tipo && f.referencia === d.referencia) && <option value={d.referencia}>Conteúdo anteriormente associado — {d.referencia}</option>}
          {fontes.filter(f => f.tipo === d.tipo).map(f => <option key={f.referencia} value={f.referencia}>{f.titulo}</option>)}
        </select></label>}
        {d.tipo === "externa" && <label>Ligação para o formulário externo<input type="url" value={d.link} placeholder="https://…" onChange={e => campo("link", e.target.value)} required /><small>A confirmação será uma autodeclaração, identificada no TP e no histórico.</small></label>}
        {d.tipo === "formacao" && <><label>Formador / responsável (se conhecido)<input value={d.responsavel} maxLength={120} onChange={e => campo("responsavel", e.target.value)} /></label><label className={c.check}><input type="checkbox" checked={d.formacaoOpcional} onChange={e => campo("formacaoOpcional", e.target.checked)} />Participação opcional: pedir “Vou participar” ou “Não tenho disponibilidade”.</label><p className={c.nota}>A data, a hora, o acesso e a inscrição vêm da sessão existente. A opção de indisponibilidade não cria uma inscrição.</p></>}
        {rascunho.revisao > 0 && <label className={c.check}><input type="checkbox" checked={novaVersao} onChange={e => setNovaVersao(e.target.checked)} />Pedir nova confirmação (nova versão).</label>}
        <p className={c.nota}>Alterar o conteúdo de uma leitura ou mudar o conteúdo associado cria uma nova versão. O histórico mantém as confirmações anteriores. Respostas e inscrições internas já existentes são reconhecidas.</p>
        <div className={c.botoes}><button type="submit">{guardar ? "A guardar…" : "Guardar ação"}</button><button type="button" className={c.secundario} onClick={() => setRascunho(null)}>Fechar editor</button></div>
      </fieldset>
    </form>}
    <section className={c.lista} aria-label="Ações e acompanhamento">
      {carregar && <p role="status">A carregar as ações…</p>}
      {!carregar && !acoes.length && !erro && <p>Ainda não há ações configuradas. Cria uma ação e ativa-a {paraTodos ? "quando quiseres que apareça à equipa." : "quando quiseres ensaiar o pop-up na conta de teste."}</p>}
      {acoes.map(({ acao: a, situacao, fonte, conclusao, historicoConclusoes, lembreteEm }) => <article key={a.id} className={c.cartao}>
        <div className={c.linha}><div><span className={c.etiqueta}>{TIPOS_ACAO[a.tipo]} · PRIORIDADE {a.prioridade} · VERSÃO {a.versao}</span><h2>{a.titulo}</h2></div><span className={c.estado}>{situacoes[situacao]}</span></div>
        <p>{a.descricao}</p><p className={c.nota}>{data(a.inicio)} a {data(a.fim)} · Lisboa{a.formacaoOpcional ? " · Participação opcional" : ""}</p>
        {fonte.motivo && <p className={c.nota}>{fonte.motivo}</p>}
        <div className={c.resultado}>{paraTodos ? <strong>{historicoConclusoes?.filter(h => h.versao === a.versao).length ?? 0} contas concluíram esta versão</strong> : <><strong>{conclusao ? "1 de 1 concluída · 100%" : situacao === "ativa" ? "1 de 1 pendente · 0%" : "Sem pedido ativo"}</strong><span>{EMAIL_PAINEL_DEMONSTRACAO}</span>
          {conclusao && <span>{conclusao.resposta === "indisponivel" ? "Não tem disponibilidade" : conclusao.resposta === "participar" ? "Inscrição confirmada" : conclusao.origem === "autodeclaracao" ? "Resposta externa autodeclarada" : conclusao.origem === "leitura" ? "Leitura confirmada" : "Resposta verificada"} · {data(conclusao.concluidoEm)}</span>}
          {fonte.formacao && <span>Inscrição atual na formação: {fonte.formacao.inscrito ? "confirmada" : "sem inscrição"}</span>}</>}
        </div>
        <div className={c.botoes}>
          <button type="button" className={c.secundario} disabled={guardar} onClick={() => editar(a)}>Editar</button>
          <button type="button" className={c.secundario} disabled={guardar} onClick={() => void gravar({ id: a.id, revisao: a.revisao, dados: { ...validarDadosAcao(a), ativa: !a.ativa, cancelada: false } }, false)}>{a.ativa ? "Desativar" : "Ativar"}</button>
          {!a.cancelada && <button type="button" className={c.secundario} disabled={guardar} onClick={() => void gravar({ id: a.id, revisao: a.revisao, dados: { ...validarDadosAcao(a), ativa: false, cancelada: true } }, false)}>Cancelar ação</button>}
          {!paraTodos && situacao === "ativa" && !conclusao && <button type="button" disabled={!!lembrar} onClick={() => void enviarLembrete(a)}>{lembrar === a.id ? "A enviar…" : "Enviar lembrete push à conta de teste"}</button>}
        </div>
        {lembreteEm && <p className={c.nota}>Última tentativa de lembrete: {data(lembreteEm)}</p>}
        <details className={c.historico}><summary>Histórico de alterações e conclusões</summary><ol>{a.historico.map(h => <li key={h.revisao}>{data(h.em)} · Admin · Versão {h.versao}, revisão {h.revisao}: {h.dados.titulo} · {h.dados.cancelada ? "cancelada" : h.dados.ativa ? "ativa" : "inativa"}</li>)}</ol>
          <ul>{historicoConclusoes?.map(h => <li key={`${h.versao}:${h.email}`}>{h.email} · Versão {h.versao} · {data(h.concluidoEm)} · {h.resposta === "indisponivel" ? "Não tem disponibilidade" : h.resposta === "participar" ? "Inscrição confirmada" : h.origem === "autodeclaracao" ? "Autodeclaração externa" : h.origem === "leitura" ? "Leitura confirmada" : "Resposta verificada"}</li>)}</ul>
        </details>
      </article>)}
    </section>
  </main>;
}
