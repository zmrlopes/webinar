"use client";
import { useState } from "react";
import type { VistaCasa, VistaIncentivo, VistaIncentivos } from "@/lib/incentivos-2027";
import { usePainelPiloto } from "./use-painel-piloto";
import s from "./incentivos.module.css";

const eur = (v: number) => `${v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: true })} €`;
const dia = (iso: string, ano = false) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "long", ...(ano ? { year: "numeric" } : {}), timeZone: "UTC" });
const tps = (v: number) => `${v} ${v === 1 ? "novo TP" : "novos TPs"}`;
const valorDe = (i: Pick<VistaIncentivo, "unidade">, v: number) => i.unidade === "eur" ? eur(v) : tps(v);

function Barra({ percentagem, rotulo }: { percentagem: number; rotulo: string }) {
  return <div className={s.barra} role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(percentagem)}><span style={{ width: `${percentagem}%` }} /></div>;
}
function Estado({ i }: { i: VistaIncentivo }) {
  return <span className={s.estado} data-estado={i.estado}>{i.estado === "fechado" ? `🔒 Abre a ${dia(i.inicio)}` : i.estado === "aberto" ? `Aberto até ${dia(i.fim)}` : "Terminado"}</span>;
}

function Casa({ c, fechado }: { c: VistaCasa; fechado: boolean }) {
  const mostrar = !fechado && !c.feita && c.valor !== null && c.meta > 1;
  return <li className={s.casa} data-feita={c.feita}>
    <strong>{c.feita && <span aria-hidden="true">✓ </span>}{c.titulo}</strong>
    {mostrar && <Barra percentagem={Math.min(100, c.valor! / c.meta * 100)} rotulo={c.titulo} />}
    <small>{c.feita ? "Concluído" : c.nota ?? (mostrar ? (c.unidade === "eur" ? `${eur(c.valor!)} de ${eur(c.meta)}` : `${c.valor} de ${c.meta}`) : "Por fazer")}</small>
  </li>;
}

function Cartao({ i }: { i: VistaIncentivo }) {
  const fechado = i.estado === "fechado", feitas = i.casas?.flat().filter(c => c.feita).length ?? 0, total = i.casas?.flat().length ?? 0;
  const ultimo = [...i.escaloes].reverse().find(e => e.atingido);
  return <article className={s.cartao} data-estado={i.estado} data-incentivo={i.id} data-largo={!!i.casas}>
    <header><h2>{i.titulo}</h2><Estado i={i} /></header>
    <p className={s.resumo}>{i.resumo}</p>
    {i.casas ? <>
      <div className={s.destaque}><strong>{feitas}<small> de {total} casas</small></strong><span>Prémio: {i.premio}</span></div>
      <Barra percentagem={total ? feitas / total * 100 : 0} rotulo={`${i.titulo}: ${feitas} de ${total} casas`} />
      <ol className={s.bingo}>{i.casas.flat().map(c => <Casa key={c.id} c={c} fechado={fechado} />)}</ol>
    </> : <>
      {!fechado && (i.valor === null ? <p className={s.aviso}>{i.estado === "aberto" ? "Já abriu. O teu progresso aparece depois da próxima atualização dos dados." : "A aguardar os resultados finais."}</p> : <>
        <div className={s.destaque}><strong>{valorDe(i, i.valor)}</strong>
          {i.proximo ? <span>{i.estado === "terminado" ? "Campanha terminada" : <>Faltam <b>{valorDe(i, i.proximo.falta)}</b> para: {i.proximo.premio}</>}</span> : <span>🎉 Chegaste ao prémio máximo</span>}</div>
        <Barra percentagem={i.proximo?.percentagem ?? 100} rotulo={`${i.titulo}: progresso para o próximo prémio`} />
        {i.proximo && <p className={s.extremos}><span>0</span><span>{valorDe(i, i.proximo.meta)}</span></p>}
      </>)}
      <ol className={s.escaloes}>{i.escaloes.map(e => <li key={e.meta} data-atingido={e.atingido} data-seguinte={!fechado && i.proximo?.meta === e.meta}>
        <span className={s.marca} aria-hidden="true">{e.atingido ? "✓" : ""}</span><b>{i.unidade === "eur" ? eur(e.meta) : `${e.meta} TPs`}</b><span>{e.premio}{e === ultimo && <em> · conquistado, sujeito a validação</em>}</span></li>)}</ol>
    </>}
    {i.nota && <p className={s.nota}>{i.nota}</p>}
    <footer>{i.entrega}{i.ate && !fechado && i.tipo === "vendas" ? ` Dados até ${dia(i.ate)}.` : ""}</footer>
  </article>;
}

export function Incentivos2027({ email }: { email: string }) {
  const [exemplo, setExemplo] = useState(false);
  const { dados, erro, aCarregar, carregar } = usePainelPiloto<VistaIncentivos>("/api/consultor/nova-area/incentivos", email, { exemplo });
  return <section className={s.raiz} data-incentivos-2027 aria-label="Incentivos">
    <header className={s.topo}><div><h1>Incentivos</h1><p>O que podes ganhar em 2027 e quanto te falta.</p></div>
      {dados && <small>{dados.atualizadoEm ? `Dados atualizados a ${new Date(dados.atualizadoEm).toLocaleString("pt-PT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" })}` : "Dados por atualizar"}</small>}</header>
    {(dados?.podeVerExemplo || exemplo) && <div className={s.teste} data-exemplo={exemplo}><p>{exemplo ? <><b>Exemplo.</b> Valores inventados, como se hoje fosse 20 de janeiro.</> : <><b>Conta de teste.</b> Ainda só tu vês esta página.</>}</p>
      <button type="button" aria-pressed={exemplo} onClick={() => setExemplo(v => !v)}>{exemplo ? "Ver os meus dados" : "Ver com valores de exemplo"}</button></div>}
    {erro && <div role="alert" className={s.erro}><p>{erro}</p><button type="button" onClick={() => void carregar()}>Tentar novamente</button></div>}
    {aCarregar && !dados && <p role="status">A carregar os incentivos…</p>}
    {dados && !dados.incentivos.length && <p>Os incentivos ainda não foram configurados.</p>}
    {dados && <div className={s.grelha}>{dados.incentivos.map(i => <Cartao key={i.id} i={i} />)}</div>}
  </section>;
}
