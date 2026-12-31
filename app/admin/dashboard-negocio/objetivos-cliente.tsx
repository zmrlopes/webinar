"use client";

import React, { useState } from "react";
import { DashboardEstilos } from "./estilos";
import type { ObjetivosNegocio } from "@/lib/dashboard-ano";
import type { DadosMapas } from "./mapas-cliente";

const ORDEM = ["faturacao", "comissoes", "pontos", "consultores"];

function fmt(v: number, unit: "eur" | "num", decimals: number): string {
  if (unit === "eur") {
    if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} M€`;
    if (Math.abs(v) >= 1_000) return `${(v / 1_000).toLocaleString("pt-PT", { maximumFractionDigits: 0 })} k€`;
    return `${v.toLocaleString("pt-PT", { maximumFractionDigits: decimals })} €`;
  }
  return v.toLocaleString("pt-PT", { maximumFractionDigits: decimals });
}
function fmtFull(v: number, unit: "eur" | "num", decimals: number): string {
  return unit === "eur"
    ? `${v.toLocaleString("pt-PT", { maximumFractionDigits: decimals })} €`
    : v.toLocaleString("pt-PT", { maximumFractionDigits: decimals });
}

/**
 * Objetivos: objetivo mensal = real do mesmo mês do ano anterior × crescimento
 * pretendido. O crescimento de cada ano vem de dashboard_config. Cada mês fica
 * verde se cumpriu, vermelho se ficou abaixo, neutro se ainda não aconteceu.
 */
export function ObjetivosCliente({ dados, objetivos, anoInicial }: { dados: DadosMapas; objetivos: ObjetivosNegocio; anoInicial: number }): React.JSX.Element {
  const anoDados = dados.years_recent.at(-1)!;
  const comBase = (a: number) => !!dados.metrics.faturacao!.monthly_recent[a - 1];
  const anos = [...new Set([...Object.keys(objetivos).map(Number), anoDados])].filter((a) => comBase(a) && a <= anoDados + 1).sort((a, b) => a - b);
  const [ano, setAno] = useState(anos.includes(anoInicial) ? anoInicial : anoDados);
  const [textos, setTextos] = useState<Record<number, string>>({});
  const definido = Math.round(((objetivos[ano] ?? 1) - 1) * 1000) / 10;
  const texto = textos[ano] ?? String(definido);
  const digitado = parseFloat(texto.replace(",", "."));
  const pctObjetivo = Number.isFinite(digitado) && digitado >= -100 ? digitado : definido;
  const mult = 1 + pctObjetivo / 100;
  const anoAnt = ano - 1;

  // Último mês fechado (-1 = nenhum) e mês em curso do ano escolhido.
  const through = ano < anoDados ? 11 : ano > anoDados ? -1 : dados.ytd_through_idx;
  const aMeio = ano === anoDados && dados.ytd_partial_day < new Date(ano, through + 1, 0).getDate();
  const lastIdx = aMeio ? through - 1 : through;
  const curIdx = aMeio ? through : -1;

  return (
    <div className="viz-root">
      <DashboardEstilos />
      <div className="section-label">Objetivo de {ano}: crescer {pctObjetivo.toLocaleString("pt-PT")}%</div>
      <div className="section-note">
        O objetivo é repartido por mês com a sazonalidade de {anoAnt} (objetivo do mês = real desse mês em {anoAnt} +{" "}
        {pctObjetivo.toLocaleString("pt-PT")}%). Cada mês fica a <b style={{ color: "var(--good)" }}>verde</b> se atingiste o objetivo, ou a{" "}
        <b style={{ color: "var(--bad)" }}>vermelho</b> se ficaste abaixo.
      </div>
      <div className="proj-sim">
        {anos.length > 1 && anos.map((a) => (
          <button key={a} type="button" aria-pressed={a === ano} onClick={() => setAno(a)} style={a === ano ? { background: "var(--brand-700)", color: "#fff" } : undefined}>
            {a}
          </button>
        ))}
        <label htmlFor="dnm-goal">Crescimento face a {anoAnt} (%)</label>
        <input id="dnm-goal" type="number" step="5" min="-100" value={texto} onChange={(e) => setTextos({ ...textos, [ano]: e.target.value })} />
        <span className="proj-sim-hint">muda o número para simular; o objetivo definido mantém-se</span>
        <button type="button" onClick={() => setTextos({ ...textos, [ano]: String(definido) })}>
          Repor {definido.toLocaleString("pt-PT")}%
        </button>
      </div>

      {ORDEM.map((key) => {
        const m = dados.metrics[key]!;
        const realAnt = m.monthly_recent[anoAnt] ?? [];
        const realAno = m.monthly_recent[ano] ?? [];
        const target = realAnt.map((v) => v * mult);
        let ytdTarget = 0,
          ytdReal = 0;
        for (let i = 0; i <= lastIdx; i++) {
          ytdTarget += target[i] ?? 0;
          ytdReal += realAno[i] ?? 0;
        }
        const ytdPct = ytdTarget > 0 ? (ytdReal / ytdTarget) * 100 : 0;
        const onTrack = ytdReal >= ytdTarget;
        const annualTarget = target.reduce((a, b) => a + b, 0);
        const monthsElapsed = lastIdx + 1;
        const expectedPct = (monthsElapsed / 12) * 100;
        const actualPct = annualTarget > 0 ? (ytdReal / annualTarget) * 100 : 0;
        const paceOk = actualPct >= expectedPct;
        const expectedValue = annualTarget * (monthsElapsed / 12);

        return (
          <div key={key} className="goal-card">
            <div className="goal-head">
              <div>
                <h3>{m.label}</h3>
                <div className="goal-sub">
                  Objetivo anual: {fmtFull(annualTarget, m.unit, m.decimals)} ({pctObjetivo >= 0 ? "+" : ""}{pctObjetivo.toLocaleString("pt-PT")}% face a {anoAnt}:{" "}
                  {fmtFull(realAnt.reduce((a, b) => a + b, 0), m.unit, m.decimals)})
                </div>
              </div>
              {lastIdx >= 0 && <div className={`goal-badge ${onTrack ? "good" : "bad"}`}>
                <span className="gv">
                  {onTrack ? "▲" : "▼"} {ytdPct.toFixed(0)}%
                </span>
                <span className="gl">do objetivo cumprido {lastIdx === 0 ? "em" : "Jan–"}{lastIdx === 0 ? " " : ""}{dados.months[lastIdx]}</span>
              </div>}
            </div>
            {lastIdx < 0 ? <p className="goal-sub">Ainda não há meses fechados em {ano}. O ritmo aparece quando janeiro terminar.</p> : <div className="goal-pace">
              <div className="goal-pace-row">
                <span className="gp-label">
                  Ritmo do objetivo anual, a {dados.months[lastIdx]} ({monthsElapsed} de 12 meses)
                </span>
                <span className="gp-values">
                  devia estar em <b className="exp">{fmtFull(expectedValue, m.unit, m.decimals)} ({expectedPct.toFixed(0)}%)</b> ·
                  está em{" "}
                  <b className={paceOk ? "good" : "bad"}>
                    {fmtFull(ytdReal, m.unit, m.decimals)} ({actualPct.toFixed(0)}%)
                  </b>
                </span>
              </div>
              <div className="goal-pace-bar">
                <div className={`goal-pace-fill ${paceOk ? "good" : "bad"}`} style={{ width: `${Math.max(0, Math.min(100, actualPct))}%` }} />
                <div className="goal-pace-marker" style={{ left: `${expectedPct}%` }}>
                  <span className="gp-marker-label">hoje</span>
                </div>
              </div>
            </div>}
            <div className="goal-caption">
              Por mês: real ÷ objetivo desse mês (objetivo = real de {anoAnt} no mesmo mês {pctObjetivo >= 0 ? "+" : ""}{pctObjetivo.toLocaleString("pt-PT")}%). 100% = cumpriu; abaixo
              disso fica vermelho. O mês em curso aparece com <b>*</b> e fica neutro.
            </div>
            <div className="goal-cells">
              {dados.months.map((mo, i) => {
                const tgt = target[i] ?? 0;
                const real = realAno[i] ?? 0;
                const emCurso = i === curIdx;
                const isPending = i > lastIdx && !emCurso;
                const pct = tgt > 0 ? (real / tgt) * 100 : 0;
                const status = isPending || emCurso ? "pending" : real >= tgt ? "good" : "bad";
                const barPct = Math.max(0, Math.min(100, pct));
                return (
                  <div key={mo} className={`goal-cell ${status}`}>
                    <div className="gc-month">{mo}</div>
                    <div className="gc-real">{isPending ? "—" : fmt(real, m.unit, 0)}</div>
                    <div className="gc-target">obj. {fmt(tgt, m.unit, 0)}</div>
                    <div className="gc-bar">
                      <div className="gc-bar-fill" style={{ width: `${isPending ? 0 : barPct}%` }} />
                    </div>
                    <div className="gc-pct">{isPending ? "por vir" : `${pct.toFixed(0)}%${emCurso ? "*" : ""}`}</div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
