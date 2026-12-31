"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { diaDoAcontecimento, diaEmPortugal, diasDoMes, logoDoAcontecimento, mudarMes, NOMES_CATEGORIAS, type AcontecimentoCalendario } from "@/lib/calendario-consultor";
import { atividadesDaSerie, type AtividadeAdmin, type PedidoDetalhesCalendario } from "@/lib/calendario-detalhes";
import { usePainelPiloto } from "../../consultor/nova-area/use-painel-piloto";
import c from "../../consultor/nova-area/calendario.module.css";
import s from "./calendario-admin.module.css";

interface Retirada { id: string; titulo: string; comecaEm: string; diaInteiro: boolean }
interface Dados { mes: string; hoje: string; atividades: AtividadeAdmin[]; retiradas: Retirada[]; alteradas: string[]; aviso: string | null }
type Campos = Record<"titulo" | "dia" | "hora" | "descricao" | "responsavel" | "local" | "formato", string>;

const hora = (a: Pick<AtividadeAdmin, "comecaEm" | "diaInteiro">) => a.diaInteiro ? "" : new Date(a.comecaEm).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
const dataLonga = (dia: string) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon" });
const quando = (a: Pick<AtividadeAdmin, "comecaEm" | "diaInteiro">) => `${dataLonga(a.diaInteiro ? a.comecaEm.slice(0, 10) : diaEmPortugal(new Date(a.comecaEm)))}${hora(a) ? `, ${hora(a)}` : ""}`;
const noDia = (a: AtividadeAdmin, dia: string) => diaDoAcontecimento(a) <= dia && dia <= (a.diaFim ?? diaDoAcontecimento(a));
const campos = (a: AcontecimentoCalendario): Campos => ({ titulo: a.titulo, dia: diaDoAcontecimento(a), hora: hora(a), descricao: a.descricao ?? "", responsavel: a.responsavel ?? "", local: a.local ?? "", formato: a.formato ?? "" });

export default function CalendarioAdmin() {
  const hoje = diaEmPortugal();
  const [mes, setMes] = useState(hoje.slice(0, 7)), [dia, setDia] = useState(hoje);
  const { dados: atuais, erro, aGuardar, carregar, executar } = usePainelPiloto<Dados>("/api/admin/calendario-detalhes", undefined, { mes });
  // Mudar de mês mantém a última consulta visível enquanto chega a seguinte.
  const [dados, setDados] = useState<Dados | null>(null);
  useEffect(() => { if (atuais) setDados(atuais); }, [atuais]);
  const [aberta, setAberta] = useState<string | null>(null), [modo, setModo] = useState<"ver" | "retirar" | "editar">("ver");
  const [form, setForm] = useState<Campos | null>(null), [mensagem, setMensagem] = useState<{ texto: string; anular: string[] } | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null), envio = useRef<{ assinatura: string; pedido: PedidoDetalhesCalendario } | null>(null), revisao = useRef(0);
  const atividades = dados?.atividades ?? [], atual = atividades.find(a => a.referencia === aberta);
  const serie = atual ? atividadesDaSerie(atividades, atual) : [];
  const visivel = !!atual;
  useEffect(() => {
    if (visivel && !dialogo.current?.open) dialogo.current?.showModal();
    if (!visivel && dialogo.current?.open) dialogo.current.close();
  }, [visivel]);

  function abrir(a: AtividadeAdmin) { setAberta(a.referencia); setModo("ver"); setForm(null); envio.current = null; }
  const fechar = () => { setAberta(null); setModo("ver"); setForm(null); };
  function escolherMes(novo: string) { if (/^20\d{2}-(0[1-9]|1[0-2])$/.test(novo)) { setMes(novo); setDia(novo === hoje.slice(0, 7) ? hoje : `${novo}-01`); } }
  async function retirar(todas: boolean) {
    if (!atual) return;
    const r = await executar({ acao: "retirar", id: atual.referencia, serie: todas, mes });
    if (!r) return;
    const n = r.alteradas.length; fechar();
    setMensagem({ texto: n > 1 ? `«${atual.titulo}»: ${n} datas retiradas do calendário da equipa.` : `«${atual.titulo}» foi retirada do calendário da equipa.`, anular: r.alteradas });
  }
  async function repor(ids: string[]) {
    const r = await executar({ acao: "repor", ids, mes });
    if (r) setMensagem({ texto: ids.length > 1 ? "As atividades voltaram ao calendário." : "A atividade voltou ao calendário.", anular: [] });
  }
  async function guardar(e: FormEvent) {
    e.preventDefault(); if (!atual || !form) return;
    const fonte = campos(atual.original), diferente = (k: keyof Campos) => form[k].trim() === fonte[k].trim() ? "" : form[k];
    const mudouData = atual.dataEditavel && (form.dia !== fonte.dia || form.hora !== fonte.hora);
    // Só segue o que difere da fonte; o resto continua a acompanhar as atualizações da origem.
    const valores = { id: atual.referencia, revisao: revisao.current, titulo: diferente("titulo"), dia: mudouData ? form.dia : "", hora: mudouData ? form.hora : "",
      descricao: diferente("descricao"), responsavel: diferente("responsavel"), local: diferente("local"), formato: diferente("formato") as PedidoDetalhesCalendario["formato"] };
    const assinatura = JSON.stringify(valores);
    if (envio.current?.assinatura !== assinatura) envio.current = { assinatura, pedido: { ...valores, idPedido: crypto.randomUUID() } };
    const r = await executar({ acao: "guardar", mes, ...envio.current.pedido });
    if (!r) return;
    if (form.dia !== diaDoAcontecimento(atual)) { setMes(form.dia.slice(0, 7)); setDia(form.dia); }
    fechar(); setMensagem({ texto: `«${form.titulo.trim() || fonte.titulo}» foi atualizada no calendário da equipa.`, anular: [] });
  }
  const campo = (k: keyof Campos) => ({ name: k, value: form![k], disabled: aGuardar, onChange: (e: { target: { value: string } }) => setForm(f => f && { ...f, [k]: e.target.value }) });
  const marca = (a: AtividadeAdmin) => { const logo = logoDoAcontecimento(a); return <span className={c.marcaEvento}>{logo ? <img className={c.logoCategoria} src={logo} alt="" width={24} height={24} /> : <span className={c.ponto} aria-hidden="true" />}</span>; };
  const cores = (a: AtividadeAdmin) => ({ "data-categoria": a.categoria, "data-criado-pelo-admin": a.criadaPeloAdmin, "data-zoom-proprio": a.zoomProprio });
  const doDia = atividades.filter(a => noDia(a, dia));
  const tituloMes = new Date(`${mes}-01T12:00:00Z`).toLocaleDateString("pt-PT", { month: "long", year: "numeric", timeZone: "Europe/Lisbon" });
  const mostrarErro = erro && <p className={s.erro} role="alert">{erro}</p>;

  return <main className={s.pagina}>
    <h1>Calendário da equipa</h1>
    <p className={s.intro}>Clica numa formação para a retirar ou editar. A mudança aparece a todos os TPs que a veem.</p>
    <nav className={s.ligacoes} aria-label="Outras ações"><a href="/admin/formacoes/nova">Criar formação</a><a href="/admin/sessoes">Sessões e inscrições</a><a href="/admin/zoom">Zoom</a></nav>
    {mensagem && <div className={s.aviso} role="status"><p>{mensagem.texto}</p>{!!mensagem.anular.length && <button type="button" className={s.secundario} disabled={aGuardar} onClick={() => void repor(mensagem.anular)}>Anular</button>}</div>}
    {!atual && mostrarErro}{dados?.aviso && <p className={s.intro}>{dados.aviso}</p>}
    <div className={c.contentor}>
      <div className={c.barra}><div className={c.navegacao}>
        <button type="button" onClick={() => escolherMes(hoje.slice(0, 7))}>Hoje</button>
        <button type="button" aria-label="Mês anterior" disabled={mes <= hoje.slice(0, 7)} onClick={() => escolherMes(mudarMes(mes, -1))}>‹</button>
        <button type="button" aria-label="Mês seguinte" disabled={mes === "2099-12"} onClick={() => escolherMes(mudarMes(mes, 1))}>›</button>
        <h2 id="mes-admin">{tituloMes}</h2></div>
        <button type="button" disabled={aGuardar} onClick={() => void carregar()}>Atualizar</button></div>
      {!dados && !erro && <p className={c.resumo} role="status">A carregar o calendário…</p>}
      <div className={c.grelha} aria-labelledby="mes-admin">
        {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(d => <div className={c.diaSemana} key={d}>{d}</div>)}
        {diasDoMes(mes).map(d => <div key={d} className={c.dia} data-dia={d} data-fora={!d.startsWith(mes)} data-selecionado={d === dia}>
          <button type="button" className={c.numero} data-hoje={d === hoje} aria-label={dataLonga(d)} aria-pressed={d === dia} onClick={() => { if (!d.startsWith(mes)) setMes(d.slice(0, 7)); setDia(d); }}>{Number(d.slice(-2))}</button>
          <div className={c.eventosDia}>{atividades.filter(a => noDia(a, d)).map(a => <button type="button" key={a.referencia} className={c.acontecimento} {...cores(a)} data-atividade={a.referencia} title={a.titulo} aria-label={`${a.titulo}, ${hora(a) || "hora por confirmar"}`} onClick={() => abrir(a)}>
            {marca(a)}<span className={c.conteudoEvento}><span className={c.hora}>{hora(a) || "Hora por confirmar"}</span><span className={c.eventoTexto}>{a.titulo}</span></span></button>)}</div>
        </div>)}
      </div>
      <div className={c.agendaDia}><h3>{dataLonga(dia)}</h3>{doDia.length ? <div className={c.lista}>{doDia.map(a => <button type="button" key={a.referencia} className={c.itemAgenda} {...cores(a)} onClick={() => abrir(a)}>
        {marca(a)}<span className={c.itemTexto}><strong>{a.titulo}</strong><span>{hora(a) || "Hora por confirmar"} · {a.fonte.nome}</span></span><span aria-hidden="true">›</span></button>)}</div> : dados && <p>{dia < hoje ? "Os dias passados não aparecem aqui." : "Sem atividades neste dia."}</p>}</div>
    </div>
    {!!dados?.retiradas.length && <details className={s.retiradas} data-retiradas><summary>Retiradas ({dados.retiradas.length})</summary><ul>{dados.retiradas.map(r => <li key={r.id}><span><strong>{r.titulo}</strong><br />{quando(r)}</span><button type="button" className={s.secundario} disabled={aGuardar} aria-label={`Repor ${r.titulo}, ${quando(r)}`} onClick={() => void repor([r.id])}>Repor</button></li>)}</ul></details>}

    <dialog ref={dialogo} className={`${c.dialogo} ${s.dialogo}`} aria-labelledby="titulo-atividade" onCancel={e => { e.preventDefault(); if (!aGuardar) fechar(); }}>{atual && <div>
      <button type="button" className={c.fechar} aria-label="Fechar" disabled={aGuardar} onClick={fechar}>×</button>
      <span className={c.tipoDetalhes} {...cores(atual)}>{marca(atual)}{NOMES_CATEGORIAS[atual.categoria]} · {atual.fonte.nome}</span>
      <h2 id="titulo-atividade">{atual.titulo}</h2>
      <p>{quando(atual)}{atual.diaFim ? ` até ${dataLonga(atual.diaFim)}` : ""}</p>
      {mostrarErro}
      {modo === "ver" && <>
        {atual.responsavel && <p>Formador / responsável: {atual.responsavel}</p>}{atual.local && <p>{atual.local}</p>}
        {atual.detalhes && <p className={s.editada}>Editada no admin</p>}
        <div className={s.botoes}><button type="button" className={s.perigo} onClick={() => setModo("retirar")}>Retirar do calendário</button>
          <button type="button" className={s.secundario} onClick={() => { revisao.current = atual.detalhes?.id === atual.referencia ? atual.detalhes.revisao : 0; setForm(campos(atual)); setModo("editar"); }}>Editar</button></div>
        {atual.fonte.gerir && <p><a href={atual.fonte.gerir.url}>{atual.fonte.gerir.texto}</a></p>}
      </>}
      {modo === "retirar" && <>
        <p>Deixa de aparecer a toda a equipa. Podes repô-la mais tarde em «Retiradas».</p>
        {atual.webinarId && <p className={s.nota}>Não cancela a sessão{atual.zoomProprio ? " no Zoom" : ""}: quem já se inscreveu mantém a inscrição e os lembretes.</p>}
        <div className={s.botoes}><button type="button" className={s.perigo} data-forte="true" disabled={aGuardar} onClick={() => void retirar(false)}>{aGuardar ? "A retirar…" : serie.length > 1 ? "Retirar só esta data" : "Retirar"}</button>
          {serie.length > 1 && <button type="button" className={s.perigo} disabled={aGuardar} onClick={() => void retirar(true)}>Retirar esta e as {serie.length - 1} seguintes</button>}
          <button type="button" className={s.secundario} disabled={aGuardar} onClick={() => setModo("ver")}>Voltar</button></div>
      </>}
      {modo === "editar" && form && <form className={s.formulario} onSubmit={e => void guardar(e)}>
        <label>Título<input required maxLength={200} {...campo("titulo")} /></label>
        {atual.dataEditavel ? <div className={s.dupla}><label>Dia<input type="date" required min={hoje} {...campo("dia")} /></label><label>Hora de Lisboa<input type="time" {...campo("hora")} /></label></div>
          : <p className={s.nota}>{atual.zoomProprio ? "A data e a hora mudam-se no Zoom; o calendário atualiza-se sozinho." : atual.fonte.gerir ? <>A data e a hora mudam-se na origem: <a href={atual.fonte.gerir.url}>{atual.fonte.gerir.texto}</a>.</> : atual.diaFim ? "As datas deste encontro não se mudam aqui." : `A data e a hora vêm de: ${atual.fonte.nome}.`}</p>}
        <label>Formador / responsável<input maxLength={200} {...campo("responsavel")} /></label>
        <label>Local<input maxLength={300} {...campo("local")} /></label>
        <label>Formato<select {...campo("formato")}><option value="">Por confirmar</option><option value="online">Online</option><option value="presencial">Presencial</option><option value="hibrido">Presencial / online</option></select></label>
        <label>Descrição<textarea rows={4} maxLength={4000} {...campo("descricao")} /></label>
        <div className={s.botoes}><button className={s.principal} disabled={aGuardar}>{aGuardar ? "A guardar…" : "Guardar"}</button><button type="button" className={s.secundario} disabled={aGuardar} onClick={() => setModo("ver")}>Voltar</button></div>
      </form>}
    </div>}</dialog>
  </main>;
}
