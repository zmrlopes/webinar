"use client";
import { useEffect, useRef, useState } from "react";
import type { DadosFichaIntegracao } from "@/lib/integracao-tp-servidor";
import type { JornadaMissao15K, RecursoJornada } from "@/lib/jornada-15k";
import type { SeccaoNovaArea } from "@/lib/consultor-navegacao";
import { GUIOES_REUNIOES } from "@/lib/guioes-reunioes";
import { MODELO_INTEGRACAO } from "@/lib/integracao-tp";
import { orientacaoDoEstado } from "@/lib/integracao-orientada";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "@/lib/demo";
import { apiIntegracao, useFichaIntegracao, type EnviarIntegracao } from "./use-ficha-integracao";
import { usePainelPiloto } from "./use-painel-piloto";
import { Campo, campo, Form, Mensagem, PlanoOrientado } from "./plano-orientado";
import css from "./jornada-15k.module.css";

/** Separador de milhares com ponto, como nas metas da equipa: 15.000 €. */
export const eurosMissao = (n: number | null) => n === null ? "Por atualizar" : `${n.toLocaleString("de-DE", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} €`;
const quando = (v: string) => new Date(v).toLocaleString("pt-PT", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const ligacao = (r: RecursoJornada) => r.url ?? `/consultor/nova-area?seccao=${r.seccao}`;
type Tarefa = JornadaMissao15K["etapas"][number]["tarefas"][number];
interface Props { dados: DadosFichaIntegracao; enviar: EnviarIntegracao; ocupado: boolean }

export function BarraMissao({ vendas }: { vendas: number | null }) {
  return vendas === null ? null : <progress className={css.barra} max={15000} value={Math.max(0, Math.min(15000, vendas))} aria-label="Progresso da Missão 15K" />;
}

/** Página do novo TP: o que fazer agora. A gestão da integração fica na ficha do mentor. */
export function JornadaMissao({ email, abrir }: { email: string; abrir?: (s: SeccaoNovaArea) => void }) {
  const { dados, erro, mensagem, aCarregar, aGuardar, carregar, enviar } = useFichaIntegracao(email, demo);
  const missao = usePainelPiloto<unknown>("/api/consultor/nova-area/acompanhamento", email, {}, false);
  const [aberta, setAberta] = useState<string | null | undefined>(undefined);
  const [reunioes, setReunioes] = useState(false);
  const inicioPedido = useRef<string | null>(null), apoio = useRef<HTMLDetailsElement>(null);
  const atual = dados?.jornada.atual?.id ?? null, anterior = useRef(atual);
  // Ao concluir uma etapa, a seguinte abre e a anterior fica recolhida.
  useEffect(() => { if (anterior.current !== atual) { anterior.current = atual; setAberta(undefined); } }, [atual]);
  const pronto = !!dados;
  useEffect(() => {
    if (!pronto) return;
    const p = new URLSearchParams(location.search), painel = p.get("painel");
    if (painel === "compromisso") setAberta("primeiros-passos");
    if (p.has("reuniao") || painel === "reunioes") { setReunioes(true); requestAnimationFrame(() => apoio.current?.scrollIntoView({ block: "start" })); }
  }, [pronto]);
  if (!dados) return <section className={css.raiz}>{aCarregar && !erro ? <p role="status">A abrir a tua Missão 15K…</p> : <div className={css.erro} role="alert"><p>{erro}</p><button type="button" onClick={() => void carregar()}>Tentar novamente</button></div>}</section>;
  const { jornada: j, estado } = dados, props = { dados, enviar, ocupado: aGuardar }, percurso = dados.percursos;
  const podeIniciar = !!percurso?.missao && !percurso.missao.inicio && !!percurso.configuracao.inicioMissao && percurso.configuracao.inicioMissao <= dados.hoje;
  const abertaAgora = aberta === undefined ? atual : aberta, porConfirmar = Object.values(orientacaoDoEstado(estado).agenda).filter(a => a.estado === "proposta" && a.aceitaPor === "mentor" && Date.parse(a.proposta!) > Date.now());
  async function iniciarMissao() {
    inicioPedido.current ??= crypto.randomUUID();
    if (await missao.executar({ acao: "iniciar-missao", idPedido: inicioPedido.current, revisao: percurso!.revisaoConfig })) { inicioPedido.current = null; await carregar(); }
  }
  return <section className={css.raiz} data-jornada-15k aria-labelledby="titulo-jornada-15k">
    <header className={css.topo}>
      <span className={css.etiqueta}>A MINHA JORNADA</span><h1 id="titulo-jornada-15k">Missão 15K</h1>
      <p className={css.valor}><strong>{eurosMissao(j.vendas)}</strong><span>Objetivo: {eurosMissao(j.meta)}</span></p>
      <BarraMissao vendas={j.vendas} />
      <small>Vendas próprias confirmadas pelo MyOffice{percurso?.missao?.inicio ? ` · dia ${percurso.missao.dia}` : ""}</small>
      {podeIniciar && <button type="button" className={css.claro} disabled={missao.aGuardar} onClick={() => void iniciarMissao()}>{missao.aGuardar ? "A iniciar…" : `Começar a contar os meus ${percurso!.configuracao.diasMissao} dias`}</button>}
      {missao.erro && <p role="alert">{missao.erro}</p>}
    </header>
    {erro && <div className={css.erro} role="alert"><p>{erro}</p><button type="button" onClick={() => void carregar()}>Atualizar</button></div>}
    <p role="status" className={css.estado}>{aGuardar ? "A guardar…" : mensagem}</p>
    {j.concluida && <div className={css.concluida}><strong>Missão 15K concluída. Parabéns!</strong><p>As etapas ficam aqui para consultares quando quiseres.</p></div>}
    {porConfirmar.map(a => <PropostaReuniao key={a.id} {...props} etapa={a.etapa} />)}
    <ol className={css.etapas}>{j.etapas.map((e, i) => {
      const feitas = e.tarefas.filter(t => t.feita).length, numero = <span className={css.numero} aria-hidden="true">{e.situacao === "concluida" ? "✓" : i + 1}</span>;
      if (e.situacao === "seguinte") return <li key={e.id} data-etapa-jornada={e.id} data-situacao="seguinte" className={css.seguinte}>{numero}<span>{e.titulo}</span></li>;
      return <li key={e.id} data-etapa-jornada={e.id} data-situacao={e.situacao}><details open={abertaAgora === e.id}>
        <summary onClick={ev => { ev.preventDefault(); setAberta(abertaAgora === e.id ? null : e.id); }}>{numero}<span className={css.tituloEtapa}><strong>{e.titulo}</strong><small>{e.situacao === "concluida" ? feitas < e.tarefas.length ? `Concluída · ${e.tarefas.length - feitas} por rever` : "Concluída" : i === 0 && !feitas ? "Começa aqui" : `${feitas} de ${e.tarefas.length} feitas`}</small></span></summary>
        <p className={css.objetivo}>{e.objetivo}</p>
        <ul className={css.tarefas}>{e.tarefas.map(t => <TarefaJornada key={t.id} {...props} tarefa={t} abrir={abrir} />)}
          {e.situacao === "atual" && j.acordadas.map(t => <li key={t.id} data-tarefa-acordada={t.id}><div className={css.linha}><button type="button" role="checkbox" aria-checked={false} aria-label={`Assinalar: ${t.titulo}`} className={css.visto} disabled={aGuardar} onClick={() => void enviar("tarefa", { id: t.id, estado: "reportada", motivo: "Realizada pelo TP." })} /><div><strong>{t.titulo}</strong><p>Combinado com o mentor · até {new Date(`${t.prazo}T12:00:00Z`).toLocaleDateString("pt-PT")}</p>{t.correcao && <p className={css.correcao}>O mentor pediu para rever: {t.correcao}</p>}</div></div></li>)}
        </ul>
        {e.situacao === "atual" && e.marco !== undefined && <p className={css.nota}>{j.vendas === null ? "Os dados do MyOffice ainda não estão disponíveis." : e.marco < 1 ? "Esta etapa conclui-se quando a primeira venda aparecer no MyOffice." : `Faltam ${eurosMissao(Math.round((e.marco - j.vendas) * 100) / 100)} para concluir esta etapa.`}</p>}
      </details></li>;
    })}</ol>
    <PedirAjuda {...props} />
    <details className={css.apoio} ref={apoio} open={reunioes} onToggle={e => setReunioes(e.currentTarget.open)}><summary>Reuniões com o mentor</summary>{reunioes && <><OrientacoesMentor dados={dados} /><PlanoOrientado {...props} mostrar={["reunioes"]} /></>}</details>
  </section>;
}

function TarefaJornada({ dados, enviar, ocupado, tarefa: t, abrir }: Props & { tarefa: Tarefa; abrir?: (s: SeccaoNovaArea) => void }) {
  const seguinte = dados.jornada.tarefaAtual === t.id;
  // Só a próxima tarefa abre; as outras ficam pelo título até serem precisas.
  const [detalhe, setDetalhe] = useState(false), mostrar = seguinte || detalhe;
  // As respostas e a marcação confirmam-se no próprio registo; não precisam de um segundo visto.
  const automatica = !!t.tipo, orientacao = orientacaoDoEstado(dados.estado);
  return <li data-tarefa-jornada={t.id} data-feita={t.feita} data-seguinte={seguinte}><div className={css.linha}>
    {automatica ? <span className={css.visto} data-feito={t.feita} aria-hidden="true">{t.feita ? "✓" : ""}</span>
      : <button type="button" role="checkbox" aria-checked={t.feita} aria-label={`Assinalar: ${t.titulo}`} className={css.visto} data-feito={t.feita} disabled={ocupado || t.feita && !t.marcada} onClick={() => void enviar("jornada", { tarefa: t.id, concluido: !t.feita })}>{t.feita ? "✓" : ""}</button>}
    <div className={css.corpo}>{seguinte && <span className={css.aSeguir}>A seguir</span>}<strong>{t.titulo}</strong>
      {!seguinte && <button type="button" className={css.texto} aria-expanded={detalhe} aria-label={`${detalhe ? "Fechar" : "Ver"}: ${t.titulo}`} onClick={() => setDetalhe(v => !v)}>{detalhe ? "Fechar" : t.tipo === "compromisso" && t.feita ? "Ver ou alterar" : "Ver"}</button>}
      {!mostrar && t.tipo === "reuniao" && t.feita && <PrimeiraReuniao dados={dados} enviar={enviar} ocupado={ocupado} />}
      {t.confirmada && <small>Confirmada pelo mentor</small>}
      {t.correcao !== null && <p className={css.correcao}>O mentor pediu para rever: {t.correcao || "fala com o teu mentor."}</p>}
      {mostrar && <><p>{t.instrucao}</p>
        {!!t.recursos?.length && <p className={css.recursos}>{t.recursos.map(r => r.seccao && abrir ? <button type="button" key={r.titulo} onClick={() => abrir(r.seccao!)}>{r.titulo} →</button> : <a key={r.titulo} href={ligacao(r)} {...(r.url ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{r.titulo} {r.url ? "↗" : "→"}</a>)}</p>}
        {t.mensagens?.flatMap(id => orientacao.mensagens.filter(m => m.id === id && m.publicado)).map(m => <MensagemPronta key={`${m.id}:${m.versao}`} modelo={m} nome={dados.conta.nome} />)}
        {t.tipo === "compromisso" && <Compromisso dados={dados} enviar={enviar} ocupado={ocupado} />}
        {t.tipo === "reuniao" && <PrimeiraReuniao dados={dados} enviar={enviar} ocupado={ocupado} />}
      </>}
    </div></div></li>;
}
function MensagemPronta({ modelo, nome }: { modelo: Parameters<typeof Mensagem>[0]["modelo"]; nome: string }) {
  const [aviso, setAviso] = useState("");
  return <div className={css.mensagem}><Mensagem modelo={modelo} nome={nome} tarefa="próximo passo" horario="horário a combinar" aoCopiar={setAviso} rotulo={`Mensagem pronta: ${modelo.titulo.toLowerCase()}`} />{aviso && <p role="status">{aviso}</p>}</div>;
}
function Compromisso(props: Props) {
  const o = orientacaoDoEstado(props.dados.estado), entrada = props.dados.entradaPlano, c = o.propostaCompromisso ?? o.compromisso;
  return <>{o.propostaCompromisso && <p className={css.correcao}>O mentor sugeriu ajustes. Revê e confirma.</p>}
    <Form key={c?.em ?? "novo"} {...props} acao="compromisso" titulo="Guardar" construir={f => ({ porque: campo(f, "porque"), objetivo: campo(f, "objetivo"), prazo: campo(f, "prazo"), horas: Number(campo(f, "horas")),
      dias: c?.dias ?? "", blocos: c?.blocos ?? entrada?.blocos ?? "", desafio: c?.desafio ?? entrada?.dificuldades ?? "", apoio: c?.apoio ?? entrada?.apoio ?? "" })}>
      <Campo nome="objetivo" titulo="O que quero alcançar" valor={c?.objetivo ?? entrada?.objetivo ?? ""} />
      <Campo nome="prazo" titulo="Até quando" tipo="date" valor={c?.prazo ?? ""} />
      <Campo nome="horas" titulo="Horas que tenho por semana" tipo="number" valor={c?.horas ?? entrada?.disponibilidade ?? ""} />
      <Campo nome="porque" titulo="Porque comecei (opcional)" valor={c?.porque ?? entrada?.motivacao ?? ""} opcional />
    </Form></>;
}
function PrimeiraReuniao(props: Props) {
  const a = orientacaoDoEstado(props.dados.estado).agenda["reuniao-1"], fuso = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (a?.inicioConfirmado) return <p><strong>{quando(a.inicioConfirmado)}</strong> · {a.local}</p>;
  if (a?.estado === "proposta") return <p>{a.aceitaPor === "mentor" ? `O mentor propôs ${quando(a.proposta!)}. Confirma no topo da página.` : `Propuseste ${quando(a.proposta!)}. Falta o mentor confirmar.`}</p>;
  if (a?.estado === "disponibilidade" && a.autor !== props.dados.conta.email) return <><p>O mentor indicou estes horários. Escolhe um:</p><p className={css.recursos}>{a.opcoes.map(v => <button type="button" key={v} disabled={props.ocupado || Date.parse(v) <= Date.now()} onClick={() => void props.enviar("agenda-propor", { etapa: "reuniao-1", proposta: v, motivo: "Horário escolhido entre as opções partilhadas." })}>{quando(v)}</button>)}</p></>;
  if (a?.estado === "disponibilidade") return <p>Horários enviados: {a.opcoes.map(quando).join(" ou ")}. Falta o mentor escolher.</p>;
  return <>{!props.dados.mentor && <p>Ainda não tens um mentor atribuído. Os horários ficam guardados para quando tiveres.</p>}<Form {...props} acao="disponibilidade" titulo="Enviar horários" construir={f => ({ etapa: "reuniao-1", opcoes: ["opcao1", "opcao2"].map(n => new Date(campo(f, n)).toISOString()), fuso, minutos: 60, local: "A combinar", tipo: MODELO_INTEGRACAO.find(e => e.id === "reuniao-1")!.titulo, lembreteMinutos: 0, motivo: "" })}>
    <Campo nome="opcao1" titulo="Primeiro horário" tipo="datetime-local" /><Campo nome="opcao2" titulo="Segundo horário" tipo="datetime-local" />
  </Form></>;
}
function PropostaReuniao({ dados, enviar, ocupado, etapa }: Props & { etapa: string }) {
  const a = orientacaoDoEstado(dados.estado).agenda[etapa]!;
  return <aside className={css.proposta} data-proposta-reuniao={etapa}><div><strong>O mentor propôs uma reunião</strong><p>{quando(a.proposta!)} · {a.local}</p></div><button type="button" disabled={ocupado} onClick={() => void enviar("agenda-confirmar", { etapa, proposta: a.proposta })}>Confirmar horário</button></aside>;
}
/** Só o que o mentor partilhou: resumos, ações combinadas e notas não privadas. */
function OrientacoesMentor({ dados }: { dados: DadosFichaIntegracao }) {
  const fechadas = GUIOES_REUNIOES.flatMap(g => { const r = dados.estado.guioes15k?.[g.numero]; return r?.concluidaEm ? [{ g, r }] : []; });
  const reunioes = Object.values(dados.estado.reunioes).filter(r => r.estado === "realizada"), notas = dados.estado.notas.filter(n => !n.privada);
  return <>{dados.proximaReuniao && <p><strong>Próxima reunião:</strong> {quando(dados.proximaReuniao)}</p>}
    {fechadas.map(({ g, r }) => <article key={g.numero}><strong>Reunião {g.numero} · {g.titulo}</strong><p>Correu bem: {r.bem}</p><p>A melhorar: {r.melhorar}</p><p>Próxima ação: {r.acao}</p></article>)}
    {reunioes.map(r => <article key={r.etapa}><strong>{MODELO_INTEGRACAO.find(e => e.id === r.etapa)?.titulo ?? "Revisão"}</strong><p>{r.resumo}</p>{r.feedback && <p>{r.feedback}</p>}{r.acao && <p>Ficou combinado: {r.acao}</p>}</article>)}
    {!!notas.length && <><strong>Notas do mentor</strong>{notas.map(n => <p key={n.id}>{n.texto}</p>)}</>}</>;
}
function PedirAjuda({ dados, enviar, ocupado }: Props) {
  const [id, setId] = useState(() => crypto.randomUUID()), [versao, setVersao] = useState(0);
  const abertos = dados.estado.bloqueios.filter(b => !b.resolvido), resolvido = dados.estado.bloqueios.filter(b => b.resolvido).at(-1);
  return <details className={css.apoio} data-pedir-ajuda><summary>Preciso de ajuda{abertos.length ? ` · ${abertos.length} ${abertos.length === 1 ? "pedido" : "pedidos"} com o mentor` : ""}</summary>
    {abertos.map(b => <p key={b.id}>{b.texto} <small>· à espera do mentor</small></p>)}
    {resolvido && <p><strong>Última resposta:</strong> {resolvido.acao}</p>}
    <Form key={versao} dados={dados} ocupado={ocupado} acao="bloqueio" titulo="Pedir ajuda ao mentor" enviar={async (...args) => { const r = await enviar(...args); if (r) { setId(crypto.randomUUID()); setVersao(v => v + 1); } return r; }}
      construir={f => ({ id, texto: campo(f, "texto"), urgente: f.has("urgente"), resolvido: false, acao: "", revisaoEm: dados.hoje })}>
      <Campo nome="texto" titulo="Onde estás com dificuldade? Não incluas dados de clientes." tipo="textarea" /><label><input type="checkbox" name="urgente" />É urgente</label>
    </Form></details>;
}

/** Vista do mentor sobre as mesmas marcas; permite confirmar uma tarefa observada. */
export function TarefasDaJornada({ dados, enviar, ocupado }: Props) {
  return <div data-jornada-mentor>{dados.jornada.etapas.map(e => {
    const feitas = e.tarefas.filter(t => t.feita).length;
    return <details key={e.id} className={css.etapaMentor} open={e.situacao === "atual"} data-situacao={e.situacao}><summary>{e.situacao === "concluida" ? "✓ " : ""}{e.titulo} <small>· {feitas} de {e.tarefas.length}{e.situacao === "atual" ? " · etapa atual" : ""}</small></summary>
      {e.tarefas.map(t => <label key={t.id} className={css.tarefaMentor}><input type="checkbox" checked={t.feita} disabled={ocupado || t.feita && !t.marcada} onChange={() => void enviar("jornada", { tarefa: t.id, concluido: !t.feita })} /><span>{t.titulo}{t.correcao !== null && <small>Correção pedida: {t.correcao}</small>}</span></label>)}
    </details>;
  })}</div>;
}

export function CartaoProximaAcao({ email, variante, abrir }: { email: string; variante: "pc" | "movel"; abrir: () => void }) {
  const { dados } = usePainelPiloto<{ jornada: JornadaMissao15K | null }>(apiIntegracao(false), email, { acao: "resumo", tpEmail: demo });
  // Sem dados não há passo a mostrar; a página do percurso apresenta a falha e permite repetir.
  const proxima = dados?.jornada?.proxima; if (!proxima) return null;
  return <aside className={`${css.proxima} ${variante === "pc" ? css.pc : css.movel}`} data-proxima-acao={variante} aria-label="O teu próximo passo">
    <span>MISSÃO 15K · O TEU PRÓXIMO PASSO</span><h2>{proxima.titulo}</h2><p>{proxima.instrucao}</p><button type="button" onClick={abrir}>Continuar →</button></aside>;
}
