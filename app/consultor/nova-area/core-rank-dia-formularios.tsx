"use client";
import { useEffect, useRef, useState } from "react";
import { adicionarResultadoCoreDia, diaCoreParaGuardar, indicadoresCoreDia, pedirApoioCoreDia } from "@/lib/core-rank-dia";
import type { DiaAtividadeIndividual } from "@/lib/percursos-individuais";
import type { ApresentacaoIndividual } from "./percursos-individuais";
import css from "./core-rank-dia.module.css";

type Props = { individual: ApresentacaoIndividual; podeEditar: boolean; ocupado: boolean };
function useGuardarDia(individual: ApresentacaoIndividual) {
  const pendente = useRef<{ assinatura: string; dia: DiaAtividadeIndividual } | null>(null);
  const [erro, setErro] = useState("");
  async function guardar(assinatura: string, preparar: () => DiaAtividadeIndividual) {
    setErro("");
    try {
      if (pendente.current?.assinatura !== assinatura) pendente.current = { assinatura, dia: preparar() };
      const novos = await individual.enviar({ acao: "atividade", dias: [pendente.current.dia] });
      if (!novos) { setErro("Ainda não foi possível confirmar. Repete para verificar o mesmo pedido."); return false; }
      pendente.current = null; return novos;
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível guardar."); return false; }
  }
  return { guardar, erro, limparErro: () => setErro("") };
}

export function ResultadoRapidoCore({ individual, podeEditar, ocupado }: Props) {
  const [tipo, setTipo] = useState<"reserva" | "adesao" | null>(null), [mensagem, setMensagem] = useState("");
  const [reserva, setReserva] = useState({ referencia: "", valor: "" }), [adesao, setAdesao] = useState("");
  const campo = useRef<HTMLInputElement>(null), { guardar, erro, limparErro } = useGuardarDia(individual);
  const { dados } = individual, referencia = tipo === "reserva" ? reserva.referencia : adesao;
  useEffect(() => { if (tipo) campo.current?.focus({ preventScroll: true }); }, [tipo]);
  return <><div className={css.botoesResultado}>{([ ["reserva", "Nova reserva"], ["adesao", "Novo TP"] ] as const).map(([id, titulo]) => <button type="button" className={css.botao} key={id} disabled={!podeEditar || ocupado} aria-expanded={tipo === id} aria-controls="core-resultado-rapido" onClick={() => { setTipo(tipo === id ? null : id); setMensagem(""); limparErro(); }}>{titulo}</button>)}</div>
    {tipo && <form id="core-resultado-rapido" data-core-resultado={tipo} className={css.formularioRapido} onSubmit={async e => {
      e.preventDefault(); if (!podeEditar || ocupado) return;
      const valor = tipo === "reserva" && reserva.valor !== "" ? Number(reserva.valor) : null;
      if (await guardar(JSON.stringify([dados.hoje, tipo, referencia, valor]), () => adicionarResultadoCoreDia(dados.dias.find(d => d.dia === dados.hoje), dados.hoje, tipo, referencia, valor))) {
        if (tipo === "reserva") setReserva({ referencia: "", valor: "" }); else setAdesao("");
        setMensagem(tipo === "reserva" ? "Reserva guardada." : "Novo TP guardado."); setTipo(null);
      }
    }}>
      <label>{tipo === "reserva" ? "Referência da reserva" : "Referência do novo TP"}<input ref={campo} data-core-referencia required maxLength={64} disabled={ocupado || !podeEditar} value={referencia} onChange={e => tipo === "reserva" ? setReserva(v => ({ ...v, referencia: e.target.value })) : setAdesao(e.target.value)} /></label>
      {tipo === "reserva" && <label>Valor em €<input data-core-valor type="number" inputMode="decimal" required min={0} max={100000000} step=".01" disabled={ocupado || !podeEditar} value={reserva.valor} onChange={e => setReserva(v => ({ ...v, valor: e.target.value }))} /></label>}
      <button className={`${css.botao} ${css.guardarRapido}`} disabled={ocupado || !podeEditar}>{ocupado ? "A guardar…" : tipo === "reserva" ? "Guardar reserva" : "Guardar novo TP"}</button>
      {erro && <p className={css.erro} role="alert">{erro}</p>}
    </form>}
    <p role="status" className={css.mensagemRapida}>{mensagem}</p>
  </>;
}

export function ApoioRapidoCore({ individual, podeEditar, ocupado }: Props) {
  const { dados } = individual, hoje = dados.dias.find(d => d.dia === dados.hoje);
  const [aberto, setAberto] = useState(false), [problema, setProblema] = useState(hoje?.problema ?? ""), [apoio, setApoio] = useState(hoje?.apoio ?? "");
  const campo = useRef<HTMLTextAreaElement>(null), { guardar, erro } = useGuardarDia(individual);
  useEffect(() => { if (aberto) campo.current?.focus({ preventScroll: true }); }, [aberto]);
  return <><button type="button" className={`${css.botao} ${css.secundario}`} disabled={!podeEditar || ocupado} aria-expanded={aberto} aria-controls="core-apoio-rapido" onClick={async () => {
    if (hoje?.bloqueio) { setProblema(hoje.problema); setApoio(hoje.apoio); setAberto(v => !v); return; }
    const pedido = "Pedido de apoio no Core Rank.", ajuda = "Pedi uma conversa com o mentor.";
    await guardar(JSON.stringify([dados.hoje, pedido, ajuda]), () => pedirApoioCoreDia(dados.dias.find(d => d.dia === dados.hoje), dados.hoje, pedido, ajuda));
  }}>{ocupado ? "A guardar…" : aberto ? "Fechar pedido" : hoje?.bloqueio ? "Pedido registado" : "Preciso de ajuda"}</button>
    {aberto && <form id="core-apoio-rapido" data-core-apoio className={css.formularioRapido} onSubmit={async e => {
      e.preventDefault(); if (!podeEditar || ocupado) return;
      if (await guardar(JSON.stringify([dados.hoje, problema, apoio]), () => pedirApoioCoreDia(dados.dias.find(d => d.dia === dados.hoje), dados.hoje, problema, apoio))) setAberto(false);
    }}><label>Em que precisas de ajuda?<textarea ref={campo} data-core-problema required maxLength={1000} disabled={ocupado || !podeEditar} value={problema} onChange={e => setProblema(e.target.value)} /></label><label>Apoio que precisas do mentor<textarea data-core-apoio-texto required maxLength={1000} disabled={ocupado || !podeEditar} value={apoio} onChange={e => setApoio(e.target.value)} /></label><button className={css.botao} disabled={ocupado || !podeEditar}>Guardar pedido</button>{erro && <p className={css.erro} role="alert">{erro}</p>}</form>}
    {hoje?.bloqueio && !aberto && <p role="status" data-core-pedido-apoio>Pedido de apoio guardado. Podes tocar em «Pedido registado» para acrescentar detalhes.</p>}
    {!aberto && erro && <p className={css.erro} role="alert">{erro}</p>}
  </>;
}

export function CorrigirDiaCore({ individual, podeEditar, ocupado }: Props) {
  const { dados } = individual, [data, setData] = useState(dados.hoje);
  const [dia, setDia] = useState(() => diaCoreParaGuardar(dados.dias.find(d => d.dia === dados.hoje), dados.hoje)), [mensagem, setMensagem] = useState("");
  const { guardar, erro } = useGuardarDia(individual), indicadores = indicadoresCoreDia(dados.configuracao, dia);
  return <form className={css.formularioRapido} data-core-corrigir onSubmit={async e => {
    e.preventDefault(); if (!podeEditar || ocupado) return;
    const novos = await guardar(JSON.stringify(dia), () => diaCoreParaGuardar(dia, data));
    if (novos) { setMensagem("Correção guardada no histórico."); setDia(structuredClone(novos.dias.find(d => d.dia === data)!)); }
  }}><label>Dia a consultar / corrigir<input data-core-dia type="date" max={dados.hoje} required value={data} disabled={ocupado} onChange={e => { const d = e.target.value; setData(d); if (d) setDia(diaCoreParaGuardar(dados.dias.find(x => x.dia === d), d)); setMensagem(""); }} /></label><p className={css.nota}>{dia.revisao ? `Registo existente · versão ${dia.revisao}` : "Dia ainda sem registo"}</p>
    <fieldset className={css.camposDia} disabled={ocupado || !podeEditar}>{indicadores.map(t => <label key={t.id}>{t.titulo}{t.id === "stories" ? <select value={dia.stories === null ? "" : dia.stories ? "sim" : "nao"} onChange={e => setDia(v => ({ ...v, stories: e.target.value === "" ? null : e.target.value === "sim" }))}><option value="">Por registar</option><option value="sim">Sim</option><option value="nao">Não</option></select> : <input data-core-corrigir-indicador={t.id} type="number" min={0} max={1000000} step={1} value={dia.numeros[t.id] ?? ""} onChange={e => setDia(v => ({ ...v, numeros: { ...v.numeros, [t.id]: e.target.value === "" ? null : Number(e.target.value) } }))} />}</label>)}</fieldset>
    {!!dia.referencias.length && <div className={css.referenciasDia}><h3>Resultados registados neste dia</h3>{dia.referencias.map((r, i) => <fieldset key={i} disabled={ocupado || !podeEditar}>
      <legend>{r.tipo === "reserva" ? "Reserva" : "Novo TP"}</legend>
      <label>Referência<input required maxLength={64} value={r.referencia} onChange={e => setDia(v => ({ ...v, referencias: v.referencias.map((ref, n) => i === n ? { ...ref, referencia: e.target.value } : ref) }))} /></label>
      {r.tipo === "reserva" && <label>Valor em €<input type="number" min={0} max={100000000} step=".01" required value={r.valor ?? ""} onChange={e => setDia(v => ({ ...v, referencias: v.referencias.map((ref, n) => i === n ? { ...ref, valor: e.target.value === "" ? null : Number(e.target.value) } : ref) }))} /></label>}
      <label className={css.checkbox}><input type="checkbox" checked={r.cancelada} onChange={e => setDia(v => ({ ...v, referencias: v.referencias.map((ref, n) => i === n ? { ...ref, cancelada: e.target.checked } : ref) }))} />Cancelada</label>
    </fieldset>)}</div>}
    <button className={css.botao} disabled={ocupado || !podeEditar}>{ocupado ? "A guardar…" : "Guardar correção"}</button><button type="button" className={`${css.botao} ${css.secundario}`} disabled={ocupado || !data} onClick={() => { setDia(diaCoreParaGuardar(dados.dias.find(d => d.dia === data), data)); setMensagem(""); }}>Recarregar este dia</button>{erro && <p className={css.erro} role="alert">{erro}</p>}<p role="status">{mensagem}</p>
  </form>;
}
