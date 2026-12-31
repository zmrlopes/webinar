"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { COMPETENCIAS_INTEGRACAO, ESTADOS_TAREFA_INTEGRACAO, MODELO_INTEGRACAO } from "@/lib/integracao-tp";
import { CAMPOS_FEEDBACK, contextoPonto, estadoReuniao, GUIOES_REUNIOES, horariosPorResponder, METODO_MENTOR, progressoReuniao, type CampoReuniao, type GuiaoReuniao, type RegistoReuniao } from "@/lib/guioes-reunioes";
import { META_MISSAO_15K } from "@/lib/jornada-15k";
import type { DadosFichaIntegracao } from "@/lib/integracao-tp-servidor";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "@/lib/demo";
import { ETAPAS_MENTOR } from "@/lib/mentor-checklist";
import { AcompanhamentoOnboarding } from "./onboarding-acompanhamento";
import { eurosMissao, TarefasDaJornada } from "./jornada-15k";
import { PercursoIndividualPainel } from "./percursos-individuais";
import { PlanoOrientado } from "./plano-orientado";
import { useFichaIntegracao, type EnviarIntegracao } from "./use-ficha-integracao";
import css from "./ficha-mentor.module.css";

const dia = (v: string | null | undefined) => v ? new Date(v.length === 10 ? `${v}T12:00:00Z` : v).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "numeric" }) : "Sem registo";
/** Datas guardadas já em hora de Lisboa ("2027-01-18T21:00"). */
export const diaHora = (v: string) => `${dia(v.slice(0, 10))} · ${v.slice(11, 16).replace(":", "h")}`;
const instante = (v: string) => new Date(v).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export function FaturacaoMissao({ vendas }: { vendas: number | null }) {
  return <div className={css.missao}><p><strong>{eurosMissao(vendas)}</strong> / {eurosMissao(META_MISSAO_15K)}{vendas !== null && ` · ${(vendas / META_MISSAO_15K * 100).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%`}</p>
    {vendas !== null && <progress max={META_MISSAO_15K} value={Math.max(0, Math.min(META_MISSAO_15K, vendas))} aria-label="Progresso da Missão 15K" />}</div>;
}

interface Operacao {
  chave: string; acao: string; dados: Record<string, unknown>;
  /** Compara com a versão do servidor: já ficou guardado, ninguém mexeu neste valor, ou há outra alteração. */
  verificar?: (novos: DadosFichaIntegracao) => "feito" | "livre" | "conflito";
  aoGuardar?: () => void;
}
type Agendar = (o: Operacao) => void;
/** Uma gravação de cada vez, pela ordem em que o mentor trabalhou. Uma falha nunca aparece como guardada. */
function useFilaGravacao(ficha: ReturnType<typeof useFichaIntegracao>) {
  const fila = useRef<Operacao[]>([]), ativa = useRef(false), revisao = useRef(0);
  const [pendentes, setPendentes] = useState<Record<string, unknown>>({}), [falha, setFalha] = useState(""), [guardado, setGuardado] = useState(false);
  const atual = useRef(ficha); atual.current = ficha;
  if (ficha.dados && ficha.dados.estado.revisao > revisao.current) revisao.current = ficha.dados.estado.revisao;
  const mostrar = () => setPendentes(Object.fromEntries(fila.current.map(o => [o.chave, o.dados])));
  async function processar() {
    if (ativa.current) return; ativa.current = true; setFalha(""); setGuardado(false); let recusada = false;
    while (fila.current.length) {
      const o = fila.current[0]!, usada = revisao.current;
      let novos = await atual.current.enviar(o.acao, o.dados, usada);
      if (!novos) {
        const { mensagem, status } = atual.current.ultimoErro.current, recentes = await atual.current.carregar(), situacao = recentes ? o.verificar?.(recentes) ?? "conflito" : null;
        if (recentes && situacao === "feito") novos = recentes;
        else if (recentes && situacao === "livre" && recentes.estado.revisao !== usada) { revisao.current = recentes.estado.revisao; novos = await atual.current.enviar(o.acao, o.dados, recentes.estado.revisao); }
        if (recentes) revisao.current = Math.max(revisao.current, recentes.estado.revisao);
        if (!novos) {
          // Os botões ficam disponíveis para repetir; o que foi escrito ou marcado continua na fila.
          setFalha(mensagem || "Não foi possível guardar.");
          // Um valor recusado não prende as gravações seguintes; corrigi-lo volta a pedir a gravação.
          if (status === 400) { fila.current.shift(); recusada = true; mostrar(); continue; }
          if (!o.verificar) fila.current.shift();
          mostrar(); ativa.current = false; return;
        }
      }
      revisao.current = Math.max(revisao.current, novos.estado.revisao); fila.current.shift(); mostrar(); o.aoGuardar?.();
    }
    ativa.current = false; setGuardado(!recusada);
  }
  const agendar: Agendar = o => {
    // Uma alteração mais recente ao mesmo valor substitui a que ainda não seguiu.
    const i = fila.current.findIndex((v, n) => v.chave === o.chave && (n > 0 || !ativa.current));
    if (i >= 0) fila.current[i] = o; else fila.current.push(o);
    mostrar(); void processar();
  };
  return { agendar, pendentes, falha, guardado, repetir: () => void processar(), porGuardar: Object.keys(pendentes).length > 0 };
}

export function FichaMentor({ email, admin = false, tpEmail, aoVoltar }: { email?: string; admin?: boolean; tpEmail: string; aoVoltar?: () => void }) {
  const ficha = useFichaIntegracao(email, tpEmail, admin), { dados, erro, aCarregar, aGuardar, carregar } = ficha, fila = useFilaGravacao(ficha);
  const [abertas, setAbertas] = useState<number[]>(() => { const n = Number(/^reuniao-([1-5])$/.exec(new URLSearchParams(location.search).get("reuniao") ?? "")?.[1]); return n ? [n] : []; });
  const titulo = useRef<HTMLHeadingElement>(null), pronto = !!dados;
  useEffect(() => { titulo.current?.focus({ preventScroll: true }); }, [pronto]);
  const voltar = aoVoltar && <button type="button" className={css.ligacao} onClick={aoVoltar}>← Voltar aos meus TPs</button>;
  if (!dados) return <section className={css.raiz}>{voltar}{aCarregar && !erro ? <p role="status">A abrir a ficha…</p> : <div className={css.erro} role="alert"><p>{erro}</p><button type="button" onClick={() => void carregar()}>Tentar novamente</button></div>}</section>;
  const { estado, acompanhamento: a } = dados;
  const alternar = (n: number, aberta: boolean) => setAbertas(v => aberta ? [...v.filter(x => x !== n), n] : v.filter(x => x !== n));
  return <section className={css.raiz} data-ficha-integracao={tpEmail}>
    {voltar}
    <header className={css.topo}>
      <h2 ref={titulo} tabIndex={-1}>{dados.conta.nome}</h2><p>{dados.conta.dataRegisto ? `Desde ${dia(dados.conta.dataRegisto)}` : "Data de entrada por confirmar"}</p>
      <h3>Missão 15K</h3><FaturacaoMissao vendas={dados.jornada.vendas} />
      <h3>Próxima reunião</h3><p data-proxima-reuniao>{dados.proximaReuniao ? diaHora(dados.proximaReuniao) : "Por agendar"}</p>
      {a?.porRegistar && <p className={css.realce}>! A reunião de {diaHora(a.porRegistar)} ainda não tem registo.</p>}
    </header>
    <div className={css.gravacao} data-gravacao>
      {fila.falha ? <div className={css.erro} role="alert"><p>! {fila.falha}{fila.porGuardar ? " O que escreveste continua aqui, por guardar." : ""}</p>{fila.porGuardar && <button type="button" onClick={fila.repetir}>Repetir</button>}</div>
        : <p role="status">{fila.porGuardar || aGuardar ? "A guardar…" : erro ? "" : fila.guardado ? "✓ Guardado" : ""}</p>}
      {erro && !fila.falha && <div className={css.erro} role="alert"><p>! {erro}</p><button type="button" onClick={() => void carregar()}>Atualizar</button></div>}
    </div>
    {!dados.guioesAutorizados ? <p>Os guiões das reuniões são do mentor atribuído a este TP.</p> : <>
      <PedidosDoTP dados={dados} agendar={fila.agendar} ocupado={fila.porGuardar} />
      <p className={css.metodo}><strong>Passar autonomia:</strong> {METODO_MENTOR.join(" → ")}</p>
      <ol className={css.reunioes}>{GUIOES_REUNIOES.map(g => <Reuniao key={g.numero} guiao={g} dados={dados} agendar={fila.agendar} pendentes={fila.pendentes} aberta={abertas.includes(g.numero)} alternar={v => alternar(g.numero, v)} />)}</ol>
    </>}
    <Historico dados={dados} email={email} admin={admin} tpEmail={tpEmail} agendar={fila.agendar} enviar={ficha.enviar} ocupado={aGuardar} />
  </section>;
}

function Reuniao({ guiao: g, dados, agendar, pendentes, aberta, alternar }: { guiao: GuiaoReuniao; dados: DadosFichaIntegracao; agendar: Agendar; pendentes: Record<string, unknown>; aberta: boolean; alternar: (v: boolean) => void }) {
  const r = dados.estado.guioes15k?.[g.numero], estado = estadoReuniao(r), corpo = useRef<HTMLDivElement>(null), n = g.numero;
  const marcado = (id: string) => (pendentes[`ponto:${n}:${id}`] as { feito: boolean } | undefined)?.feito ?? !!r?.itens[id]?.feito;
  const pontos = g.seccoes.flatMap(s => s.pontos), feitos = pontos.filter(([id]) => marcado(id)).length, tarefas = g.seccoes.find(s => s.tarefas)?.pontos ?? [], porFazer = tarefas.filter(([id]) => !marcado(id)).length;
  const proximaMinima = r?.realizada ? `${r.realizada}T00:00` : undefined, aFechar = !!pendentes[`fecho:${n}`];
  function marcar(id: string) {
    const feito = !marcado(id), antes = !!r?.itens[id]?.feito;
    agendar({ chave: `ponto:${n}:${id}`, acao: "reuniao-ponto", dados: { reuniao: n, ponto: id, feito }, verificar: d => { const v = !!d.estado.guioes15k?.[n]?.itens[id]?.feito; return v === feito ? "feito" : v === antes ? "livre" : "conflito"; } });
  }
  function concluir() {
    const campos = Array.from(corpo.current!.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-campo]"));
    if (campos.some(c => !c.reportValidity())) return;
    agendar({ chave: `fecho:${n}`, acao: "reuniao-concluir", dados: { reuniao: n, campos: Object.fromEntries(campos.map(c => [c.dataset.campo, c.value])) }, verificar: d => d.estado.guioes15k?.[n]?.concluidaEm ? "feito" : "livre", aoGuardar: () => alternar(false) });
  }
  const campo = (nome: CampoReuniao, titulo: string, tipo: "texto" | "date" | "datetime-local", obrigatorio: boolean, extra?: { max?: string; min?: string }) =>
    <CampoGuiao key={nome} reuniao={n} nome={nome} titulo={titulo} tipo={tipo} obrigatorio={obrigatorio} registo={r} agendar={agendar} pendente={!!pendentes[`campo:${n}:${nome}`]} {...extra} />;
  return <li data-reuniao={n} data-estado={estado}><details open={aberta}>
    <summary onClick={e => { e.preventDefault(); alternar(!aberta); }}>
      <span className={css.numero} aria-hidden="true">{estado === "concluida" ? "✓" : n}</span>
      <span className={css.resumo}><strong>Reunião {n} · {g.titulo}</strong>
        <small><span className={css.selo} data-estado={estado}>{estado === "concluida" ? "✓ Concluída" : estado === "em-curso" ? "◐ Em curso" : "○ Por realizar"}</span>{r?.realizada && ` ${dia(r.realizada)} ·`} {feitos}/{pontos.length} pontos{estado === "concluida" && porFazer ? ` · ${porFazer} ${porFazer === 1 ? "tarefa" : "tarefas"} por confirmar` : ""}</small></span>
      <span className={css.seta} aria-hidden="true">{aberta ? "▴" : "▾"}</span>
    </summary>
    <div className={css.corpo} ref={corpo}>
      <p>{g.objetivo} <small>{g.duracao}</small></p>
      <progress max={pontos.length} value={feitos} aria-label={`Pontos concluídos da Reunião ${n}`} />
      {g.seccoes.map(s => <fieldset key={s.titulo} data-tarefas={!!s.tarefas}><legend>{s.titulo}</legend>
        {s.tarefas && <p className={css.ajuda}>Atribuídas ao TP. Marca só quando confirmares que foram feitas.</p>}
        {s.pontos.map(([id, texto]) => { const contexto = !marcado(id) || n === 1 ? contextoPonto(n, id, dados.estado, dados.legado.feitosMentor) : null; return <label key={id} className={css.ponto}><input type="checkbox" data-ponto={id} checked={marcado(id)} onChange={() => marcar(id)} /><span>{texto}{contexto && <small>{contexto}</small>}</span></label>; })}
      </fieldset>)}
      <fieldset data-feedback><legend>Feedback e registo final</legend>
        <p className={css.ajuda}>Curto e concreto. Ao concluíres, o TP vê estes três campos.</p>
        {CAMPOS_FEEDBACK.map(([nome, titulo]) => campo(nome, titulo, "texto", true))}
        {campo("observacoes", "Observações (opcional) · o TP não vê", "texto", false)}
        <div className={css.datas}>{campo("realizada", "Data da reunião realizada", "date", true, { max: dados.hoje })}{campo("proxima", "Próxima reunião (se já combinada)", "datetime-local", false, { min: proximaMinima })}</div>
      </fieldset>
      {estado === "concluida" ? <button type="button" className={css.secundario} disabled={!!pendentes[`fecho:${n}`]} onClick={() => agendar({ chave: `fecho:${n}`, acao: "reuniao-reabrir", dados: { reuniao: n }, verificar: d => d.estado.guioes15k?.[n]?.concluidaEm ? "livre" : "feito", aoGuardar: () => alternar(true) })}>Reabrir reunião</button>
        : <><button type="button" disabled={aFechar} onClick={concluir}>{aFechar ? "A concluir…" : "Concluir reunião"}</button>{feitos < pontos.length && <p className={css.ajuda}>Podes concluir com pontos por fazer; ficam visíveis como pendentes.</p>}</>}
      {!!r?.anteriores.length && <details className={css.anteriores}><summary>Registos anteriores desta reunião · {r.anteriores.length}</summary>{r.anteriores.map(v => <article key={v.concluidaEm}><strong>{dia(v.realizada)}</strong><p>Bem feito: {v.bem}</p><p>A melhorar: {v.melhorar}</p><p>Próxima ação: {v.acao}</p>{v.observacoes && <p>Observações: {v.observacoes}</p>}</article>)}</details>}
    </div>
  </details></li>;
}

function CampoGuiao({ reuniao, nome, titulo, tipo, obrigatorio, registo, agendar, pendente, min, max }: { reuniao: number; nome: CampoReuniao; titulo: string; tipo: "texto" | "date" | "datetime-local"; obrigatorio: boolean; registo?: RegistoReuniao; agendar: Agendar; pendente: boolean; min?: string; max?: string }) {
  const servidor = registo?.[nome] ?? "", [valor, setValor] = useState(servidor), base = useRef(servidor), temporizador = useRef<number | null>(null), enviado = useRef(servidor);
  const editado = valor !== base.current;
  // Sem edição em curso acompanha o servidor; com edição, mostra a outra versão em vez de a substituir.
  useEffect(() => { if (servidor === base.current) return; if (servidor === enviado.current) { base.current = servidor; return; } if (valor === base.current || valor.trim() === servidor) { setValor(v => v.trim() === servidor ? v : servidor); base.current = servidor; } }, [servidor, valor]);
  const outra = editado && servidor !== enviado.current && servidor !== base.current && servidor !== valor.trim();
  function guardar(v: string) {
    if (temporizador.current) window.clearTimeout(temporizador.current); temporizador.current = null;
    const novo = v.trim(), antes = base.current; if (novo === servidor && !pendente || obrigatorio && !novo && !!registo?.concluidaEm) return;
    enviado.current = novo;
    agendar({ chave: `campo:${reuniao}:${nome}`, acao: "reuniao-campos", dados: { reuniao, campos: { [nome]: novo } },
      verificar: d => { const s = d.estado.guioes15k?.[reuniao]?.[nome] ?? ""; return s === novo ? "feito" : s === antes ? "livre" : "conflito"; } });
  }
  const comum = { "data-campo": nome, value: valor, required: obrigatorio, onBlur: () => guardar(valor) };
  return <label className={css.campo}>{titulo}
    {tipo === "texto" ? <textarea {...comum} rows={2} maxLength={2000} onChange={e => { const v = e.target.value; setValor(v); if (temporizador.current) window.clearTimeout(temporizador.current); temporizador.current = window.setTimeout(() => guardar(v), 1200); }} />
      : <input {...comum} type={tipo} min={min} max={max} onChange={e => setValor(e.target.value)} />}
    {obrigatorio && !valor.trim() && registo?.concluidaEm && <small className={css.realce}>Obrigatório numa reunião concluída; mantém-se o valor anterior.</small>}
    {outra && <small className={css.realce}>Entretanto ficou guardado: «{servidor || "vazio"}». Repetir substitui essa versão pela tua.</small>}</label>;
}

/** O que o TP pediu e espera resposta: só aparece quando existe. */
function PedidosDoTP({ dados, agendar, ocupado }: { dados: DadosFichaIntegracao; agendar: Agendar; ocupado: boolean }) {
  const bloqueios = dados.estado.bloqueios.filter(b => !b.resolvido), horarios = horariosPorResponder(dados.estado), propostas = Object.values(dados.estado.orientacao?.agenda ?? {}).filter(a => a.estado === "proposta" && a.aceitaPor === "mentor" && Date.parse(a.proposta!) > Date.now());
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  if (!bloqueios.length && !horarios.length && !propostas.length) return null;
  return <section className={css.pedidos} data-pedidos-tp><h3>O TP espera por ti</h3>
    {bloqueios.map(b => <form key={b.id} onSubmit={e => { e.preventDefault(); agendar({ chave: `bloqueio:${b.id}`, acao: "bloqueio", dados: { id: b.id, texto: b.texto, urgente: b.urgente, resolvido: true, revisaoEm: b.revisaoEm, acao: respostas[b.id] ?? "" }, verificar: d => d.estado.bloqueios.find(x => x.id === b.id)?.resolvido ? "feito" : "livre" }); }}>
      <p><strong>{b.urgente ? "! Ajuda urgente" : "Pedido de ajuda"}:</strong> {b.texto}</p><label className={css.campo}>A tua resposta (o TP vê)<textarea required maxLength={2000} rows={2} value={respostas[b.id] ?? ""} onChange={e => setRespostas(v => ({ ...v, [b.id]: e.target.value }))} /></label><button disabled={ocupado}>Responder e resolver</button></form>)}
    {horarios.map(a => { const futuras = (a.estado === "proposta" ? [a.proposta!] : a.opcoes).filter(v => Date.parse(v) > Date.now()); return <div key={a.id} data-horarios={a.etapa}><p><strong>{a.tipo}:</strong> {futuras.length ? a.estado === "proposta" ? "o TP escolheu este horário." : "escolhe um dos horários do TP." : "os horários indicados pelo TP já passaram. Combina novos e regista a data na reunião."}</p>
      <p className={css.opcoes}>{futuras.map(v => <button type="button" key={v} disabled={ocupado} onClick={() => agendar(a.estado === "proposta" ? { chave: `agenda:${a.id}`, acao: "agenda-confirmar", dados: { etapa: a.etapa, proposta: v } } : { chave: `agenda:${a.id}`, acao: "agenda-propor", dados: { etapa: a.etapa, proposta: v, motivo: "Horário escolhido entre as opções partilhadas." } })}>{a.estado === "proposta" ? "Confirmar " : ""}{instante(v)}</button>)}
        {!futuras.length && <button type="button" className={css.secundario} disabled={ocupado} onClick={() => agendar({ chave: `agenda:${a.id}`, acao: "agenda-cancelar", dados: { etapa: a.etapa, motivo: "Os horários indicados já passaram." } })}>Retirar horários passados</button>}</p></div>; })}
    {propostas.map(a => <p key={a.id}>○ {a.tipo}: propuseste {instante(a.proposta!)}. Falta o TP confirmar.</p>)}
  </section>;
}

function Historico({ dados, email, admin, tpEmail, agendar, enviar, ocupado }: { dados: DadosFichaIntegracao; email?: string; admin: boolean; tpEmail: string; agendar: Agendar; enviar: EnviarIntegracao; ocupado: boolean }) {
  const [aberto, setAberto] = useState(false), { estado } = dados, reunioes = Object.values(estado.reunioes), tarefas = estado.tarefas.filter(t => t.estado !== "por-fazer"), confirmadas = Object.values(estado.orientacao?.agenda ?? {}).filter(a => a.estado === "confirmada" && Date.parse(a.inicioConfirmado!) > Date.now());
  return <details className={css.historico} data-historico open={aberto} onToggle={e => { if (e.target === e.currentTarget) setAberto(e.currentTarget.open); }}><summary>Histórico e registos anteriores</summary>{aberto && <>
    <h4>Alterações</h4>{dados.eventos.length ? <ol>{dados.eventos.map(e => <li key={e.id}><strong>{NOMES_ACOES[e.pedido.acao] ?? e.pedido.acao.replaceAll("-", " ")}{typeof e.pedido.dados.reuniao === "number" && ` · Reunião ${e.pedido.dados.reuniao}`}</strong> <small>{e.autor.nome} · {dia(e.em)}{e.privada && " · só gestão"}</small><details><summary>Ver registo</summary><Valores valor={e.depois} /></details></li>)}</ol> : <p>Ainda sem alterações.</p>}
    {!!confirmadas.length && <><h4>Reuniões confirmadas na agenda</h4>{confirmadas.map(a => <p key={a.id}>{a.tipo} · {instante(a.inicioConfirmado!)} <button type="button" className={css.secundario} disabled={ocupado || !dados.guioesAutorizados} onClick={() => agendar({ chave: `agenda:${a.id}`, acao: "agenda-cancelar", dados: { etapa: a.etapa, motivo: "Reunião desmarcada pelo mentor." } })}>Desmarcar</button></p>)}</>}
    {estado.bloqueios.some(b => b.resolvido) && <><h4>Pedidos de ajuda resolvidos</h4>{estado.bloqueios.filter(b => b.resolvido).map(b => <p key={b.id}>{b.texto} → {b.acao}</p>)}</>}
    {!!estado.notas.length && <><h4>Notas anteriores</h4>{estado.notas.map(n => <p key={n.id}>{n.texto} <small>{n.privada ? "Só gestão" : "Partilhada com o TP"} · {dia(n.em)}</small></p>)}</>}
    {!!reunioes.length && <><h4>Reuniões do modelo anterior</h4>{reunioes.map(r => <article key={r.etapa}><strong>{MODELO_INTEGRACAO.find(e => e.id === r.etapa)?.titulo} · {dia(r.realizada ?? r.prevista.slice(0, 10))}</strong><p>{r.resumo}</p><p>{r.feedback}</p><p>{r.acao}</p></article>)}</>}
    {!!tarefas.length && <><h4>Tarefas do modelo anterior</h4><ul>{tarefas.map(t => <li key={t.id}>{t.titulo} · {ESTADOS_TAREFA_INTEGRACAO[t.estado]}{t.motivo && ` · ${t.motivo}`}</li>)}</ul></>}
    {!!Object.keys(estado.competencias).length && <><h4>Competências avaliadas</h4><ul>{COMPETENCIAS_INTEGRACAO.flatMap(([id, titulo]) => { const c = estado.competencias[id]; return c ? [<li key={id}>{titulo}: {c.nivel === "autonomo" ? "autónomo" : c.nivel === "com-ajuda" ? "com ajuda" : c.nivel === "na" ? "não aplicável" : "por aprender"}. {c.evidencia} {c.reforco}</li>] : []; })}</ul></>}
    {!!dados.legado.feitos.length && <details><summary>Checklist anterior do mentor</summary><ul>{ETAPAS_MENTOR.flatMap(e => e.tarefas.filter(t => dados.legado.feitos.includes(t.id)).map(t => <li key={t.id}>✓ {t.texto}</li>))}</ul></details>}
    <details><summary>O que o TP já assinalou na Missão 15K</summary><TarefasDaJornada dados={dados} enviar={enviar} ocupado={ocupado} /></details>
    {temDashboard2027(tpEmail) && <details><summary>Atividade, questionário e configuração</summary><PercursoIndividualPainel email={email} tpEmail={tpEmail} admin={admin} /></details>}
    {dados.papel === "admin" && temDashboard2027(tpEmail) && <details><summary>Construção de equipa e liderança</summary><PlanoOrientado dados={dados} enviar={enviar} ocupado={ocupado} mostrar={["equipa"]} /></details>}
    {temDashboard2027(tpEmail) && dados.acessoOnboardingAnterior && <details><summary>Registos anteriores de Onboarding</summary><AcompanhamentoOnboarding email={email} tpEmail={tpEmail} admin={admin} /></details>}
    {admin && <details><summary>Atribuição e alertas da ficha</summary><form key={estado.atualizadoEm} onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); agendar({ chave: "configurar", acao: "configurar", dados: { mentor: tpEmail === demo ? estado.mentorAtribuido : String(f.get("mentor") ?? "").trim() || null, alertas: f.has("alertas") } }); }}>
      {tpEmail !== demo ? <label className={css.campo}>Email do mentor atribuído; vazio usa o upline atual<input name="mentor" type="email" defaultValue={estado.mentorAtribuido ?? ""} /></label> : <p>A atribuição da conta de teste está em Atividade, questionário e configuração.</p>}
      <label className={css.ponto}><input type="checkbox" name="alertas" defaultChecked={estado.alertas} /><span>Mostrar alertas desta ficha no dashboard</span></label><button disabled={ocupado}>Guardar configuração</button></form></details>}
  </>}</details>;
}
const NOMES_ACOES: Record<string, string> = { "reuniao-concluir": "Reunião concluída", "reuniao-reabrir": "Reunião reaberta", jornada: "Tarefa da Missão 15K", compromisso: "Objetivo e disponibilidade", disponibilidade: "Horários indicados", "agenda-propor": "Horário proposto", "agenda-confirmar": "Reunião confirmada", "agenda-cancelar": "Reunião desmarcada", bloqueio: "Pedido de ajuda", nota: "Nota", configurar: "Configuração" };
const NOMES_CAMPOS: Record<string, string> = { estado: "Estado", realizada: "Realizada em", bem: "Bem feito", melhorar: "A melhorar", acao: "Ação", observacoes: "Observações", proxima: "Próxima reunião", feitos: "Pontos concluídos", total: "Total de pontos", texto: "Texto", resolvido: "Resolvido", urgente: "Urgente", titulo: "Tarefa", motivo: "Motivo", prazo: "Prazo", resumo: "Resumo", feedback: "Feedback", objetivo: "Objetivo", horas: "Horas por semana", porque: "Porque começou", tarefa: "Tarefa", concluido: "Concluída", inicio: "Início", nivel: "Nível", evidencia: "Evidência", reforco: "A reforçar", mentorAtribuido: "Mentor", alertas: "Alertas", proposta: "Horário", local: "Local", revisaoEm: "Rever em", concluidaEm: "Concluída em" };
function Valores({ valor }: { valor: unknown }): ReactNode {
  if (valor === null || valor === undefined || valor === "") return <span>Sem indicação</span>;
  if (typeof valor === "boolean") return <span>{valor ? "Sim" : "Não"}</span>;
  if (typeof valor !== "object") return <span>{String(valor).replace(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d).*/, "$1 · $2")}</span>;
  if (Array.isArray(valor)) return <>{valor.map((v, i) => <div key={i}><Valores valor={v} /></div>)}</>;
  return <dl>{Object.entries(valor).filter(([k]) => k in NOMES_CAMPOS).map(([k, v]) => <div key={k}><dt>{NOMES_CAMPOS[k]}</dt><dd><Valores valor={v} /></dd></div>)}</dl>;
}
