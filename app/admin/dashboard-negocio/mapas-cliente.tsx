"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * Porta o separador Mapas do artefacto "Negócio iCligo" para dentro do site,
 * tal e qual: cartões, gráficos mês a mês, projeções com simulador, mapa de
 * comissões (com as outras contas editáveis, guardadas neste browser), os
 * mapas de pontos, consultores e faturação da folha MAPAS e o próximo patamar. Os números não vivem aqui — chegam no prop `dados`, lido
 * da base de dados privada (dashboard_config), porque o repositório é público.
 */

type Unidade = "eur" | "num";

interface Metrica {
  label: string;
  unit: Unidade;
  decimals: number;
  monthly_recent: Record<string, number[]>;
  ytd_atual: number;
  ytd_anterior: number;
  delta_pct: number | null;
  mes_atual: number;
  mes_anterior: number;
}

export interface DadosMapas {
  months: string[];
  years_recent: number[];
  projection_years: number[];
  ytd_through_idx: number;
  ytd_partial_day: number;
  metrics: Record<string, Metrica>;
  com_hist: { a: number; m: (number | null)[]; p: number }[];
  com_outras: Record<string, number[]>;
  pat_escaloes: { n: string; p: number; c: number }[];
  pat_linhas: { u: string; n: string; lvl: string; p: number; a: number; aAnterior?: number; prox?: string; proxP?: number; eu?: boolean }[];
  pat_ate: string;
  pat_meses: number;
}

/** Anos antigos (mês a mês, null = ainda não havia) dos mapas da folha MAPAS, por métrica. */
export type HistoricoMapas = Partial<Record<string, { a: number; m: (number | null)[] }[]>>;

const ORDEM = ["faturacao", "comissoes", "pontos", "consultores"];
const ICONS: Record<string, string> = {
  faturacao: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline>',
  comissoes: '<line x1="19" y1="5" x2="5" y2="19"></line><circle cx="6.5" cy="6.5" r="2.5"></circle><circle cx="17.5" cy="17.5" r="2.5"></circle>',
  pontos: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
  consultores:
    '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>',
};
/** Da mais clara (ano mais antigo) à mais escura (ano atual). */
const corDoAno = (anos: number[], ano: number): string => ["var(--ano-atual)", "var(--ano-anterior)"][anos.length - 1 - anos.indexOf(ano)] ?? "var(--ano-antigo)";
const anoAtualDe = (dados: DadosMapas): number => dados.years_recent[dados.years_recent.length - 1]!;
const MES_LONGO = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function fmt(v: number | null, unit: Unidade, decimals: number): string {
  if (v === null || v === undefined) return "—";
  if (unit === "eur") {
    if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} M€`;
    if (Math.abs(v) >= 1_000) return `${(v / 1_000).toLocaleString("pt-PT", { maximumFractionDigits: 0 })} k€`;
    return `${v.toLocaleString("pt-PT", { maximumFractionDigits: decimals })} €`;
  }
  return v.toLocaleString("pt-PT", { maximumFractionDigits: decimals });
}
function fmtFull(v: number | null, unit: Unidade, decimals: number): string {
  if (v === null || v === undefined) return "—";
  return unit === "eur"
    ? `${v.toLocaleString("pt-PT", { maximumFractionDigits: decimals })} €`
    : v.toLocaleString("pt-PT", { maximumFractionDigits: decimals });
}
const r2 = (v: number): number => Math.round(v * 100) / 100;

/** Meses decorridos no snapshot, incluindo a fração do mês em curso. */
function mesesDecorridos(dados: DadosMapas): number {
  const diasMes = new Date(anoAtualDe(dados), dados.ytd_through_idx + 1, 0).getDate();
  return dados.ytd_through_idx + (dados.ytd_partial_day ? Math.min(dados.ytd_partial_day, diasMes) / diasMes : 1);
}

/** As projeções partem do total do último ano completo (ou do ano a terminar). */
function baseProjecao(dados: DadosMapas, m: Metrica): number {
  return r2((m.monthly_recent[dados.projection_years[0]!] ?? []).reduce((a, b) => a + b, 0));
}

export function MapasCliente({ dados, historico, objetivo }: { dados: DadosMapas; historico: HistoricoMapas; objetivo?: number }): React.JSX.Element {
  const LS = "icligo.comissoes.outras.v2";
  const [comMan, setComMan] = useState<Record<string, number>>({});
  const [tooltip, setTooltip] = useState<{ x: number; y: number; html: string } | null>(null);
  const carregou = useRef(false);

  useEffect(() => {
    try {
      setComMan(JSON.parse(localStorage.getItem(LS) || "{}") || {});
    } catch {
      setComMan({});
    }
    carregou.current = true;
  }, []);
  useEffect(() => {
    if (!carregou.current) return;
    try {
      localStorage.setItem(LS, JSON.stringify(comMan));
    } catch {
      /* browser sem storage — segue sem guardar */
    }
  }, [comMan]);

  const meses = dados.months;
  const through = dados.ytd_through_idx;
  const mesAtual = meses[through] ?? "";
  const ateDia = dados.ytd_partial_day ? ` (até dia ${dados.ytd_partial_day})` : "";
  const ano = anoAtualDe(dados), anoAnt = ano - 1;
  const intervalo = through === 0 ? mesAtual : `Jan–${mesAtual}`;
  const periodoCurto = `${intervalo} ${String(ano).slice(2)}`;
  const periodoLongo = `${intervalo} ${ano}`;
  const mesAMeio = !!dados.ytd_partial_day && dados.ytd_partial_day < new Date(ano, through + 1, 0).getDate();

  const defaultFator = useMemo(() => {
    if (objetivo) return objetivo;
    const avg = ORDEM.reduce((s, k) => s + (dados.metrics[k]?.delta_pct ?? 0), 0) / ORDEM.length;
    return Math.round((1 + avg / 100) * 100) / 100;
  }, [dados, objetivo]);
  const [fatorTexto, setFatorTexto] = useState<string>("");
  useEffect(() => {
    setFatorTexto(String(defaultFator));
  }, [defaultFator]);
  const fator = (() => {
    const v = parseFloat((fatorTexto || "").replace(",", "."));
    return Number.isFinite(v) && v >= 0 ? v : defaultFator;
  })();
  const fatorPorOmissao = fator === defaultFator;

  const comValor = (ano: string, i: number): number => {
    const k = `${ano}:${i}`;
    if (k in comMan) return comMan[k] ?? 0;
    return dados.com_outras[ano]?.[i] ?? 0;
  };

  // Comissões ajustadas com as outras contas (base do artefacto + correções).
  const metricas = useMemo(() => {
    const m: Record<string, Metrica> = {};
    for (const k of ORDEM) m[k] = { ...dados.metrics[k]! };
    const c = m.comissoes!;
    const base = dados.metrics.comissoes!;
    const adj = (ano: string) => (base.monthly_recent[ano] ?? []).map((v, i) => r2(v + comValor(ano, i)));
    c.monthly_recent = { ...base.monthly_recent, ...Object.fromEntries(Object.keys(base.monthly_recent).filter((a) => a in dados.com_outras).map((a) => [a, adj(a)])) };
    const rAtual = c.monthly_recent[ano]!;
    const rAnt = c.monthly_recent[anoAnt]!;
    // Outras contas do ano anterior no mês em curso: só a parte dos dias já decorridos.
    const fracMes = dados.ytd_partial_day ? Math.min(1, dados.ytd_partial_day / new Date(anoAnt, through + 1, 0).getDate()) : 1;
    const parcialAnt = r2(base.mes_anterior + comValor(String(anoAnt), through) * fracMes);
    const ytdAtual = r2(rAtual.slice(0, through + 1).reduce((a, b) => a + b, 0));
    const ytdAnt = r2(rAnt.slice(0, through).reduce((a, b) => a + b, 0) + parcialAnt);
    c.ytd_atual = ytdAtual;
    c.ytd_anterior = ytdAnt;
    c.delta_pct = ytdAnt ? Math.round((ytdAtual / ytdAnt - 1) * 10000) / 100 : null;
    c.mes_atual = rAtual[through] ?? 0;
    c.mes_anterior = parcialAnt;
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, comMan]);

  const proj = (key: string, f: number): number[] => {
    const base = baseProjecao(dados, metricas[key]!);
    const n = dados.projection_years.length;
    const vals = [base];
    for (let i = 1; i < n; i++) vals.push(base * Math.pow(f, i));
    return vals;
  };

  function mover(e: React.MouseEvent, html: string): void {
    setTooltip({ x: e.clientX, y: e.clientY, html });
  }

  return (
    <div className="viz-root">
      <MapasEstilos />
      {tooltip && (
        <div className="dnm-tooltip" style={{ left: tooltip.x, top: tooltip.y - 10 }} dangerouslySetInnerHTML={{ __html: tooltip.html }} />
      )}

      <div className="section-label">Visão geral</div>
      <div className="kpi-grid">
        {ORDEM.map((key) => {
          const m = metricas[key]!;
          const up = m.delta_pct !== null && m.delta_pct >= 0;
          return (
            <div key={key} className="kpi-card">
              <div className="kpi-icon">
                <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: ICONS[key] ?? "" }} />
              </div>
              <div className="kpi-label">
                {m.label} · acumulado {periodoCurto}
              </div>
              <div className="kpi-value">{fmt(m.ytd_atual, m.unit, m.decimals)}</div>
              <div className={`kpi-delta ${up ? "up" : ""}`}>
                {m.delta_pct === null ? "—" : `${up ? "▲" : "▼"} ${Math.abs(m.delta_pct)}% vs período homólogo ${anoAnt}`}
              </div>
              <div className="kpi-sub">
                {mesAtual}
                {ateDia}: {fmt(m.mes_atual, m.unit, m.decimals)} (vs {fmt(m.mes_anterior, m.unit, m.decimals)} nos mesmos
                dias de {anoAnt})
              </div>
            </div>
          );
        })}
      </div>

      <div className="legend-row">
        <div className="grp">
          {dados.years_recent.map((y) => (
            <span key={y} className="legend-item">
              <span className="legend-swatch" style={{ background: corDoAno(dados.years_recent, y) }} />
              {y}
              {y === dados.years_recent[dados.years_recent.length - 1] ? " (atual)" : ""}
            </span>
          ))}
          <span className="legend-item">
            <span className="legend-line dashed" style={{ borderTopColor: "var(--text-primary)" }} />
            mesmo período ({dados.years_recent[dados.years_recent.length - 1]! - 1}) do mês em curso
          </span>
        </div>
      </div>

      <div className="section-note" style={{ marginTop: "-6px" }}>
        {mesAMeio && <b>{mesAtual} está a meio. </b>}A barra do mês em curso mostra só o que já entrou, por isso é normal parecer mais
        baixa — não é uma queda. O acumulado dos cartões vai de <b>{through === 0 ? MES_LONGO[0] : `Janeiro a ${mesAtual}`}</b> e é comparado com <b>exatamente
        os mesmos dias de {anoAnt}</b>. Na barra de {mesAtual}, a linha tracejada marca esse mesmo período (dia 1 a{" "}
        {dados.ytd_partial_day}) no ano anterior — compara diretamente com a barra a decorrer.
      </div>

      {ORDEM.map((key) => {
        const m = metricas[key]!;
        const up = m.delta_pct !== null && m.delta_pct >= 0;
        return (
          <div key={key} className="metric-card">
            <div className="metric-head">
              <div>
                <h2>{m.label}</h2>
                <div className="metric-sub">
                  Média mensal desde 1 de janeiro: <b>{fmtFull(m.ytd_atual / mesesDecorridos(dados), m.unit, Math.max(2, m.decimals))}</b>
                  {" "}· até {dados.ytd_partial_day || new Date(ano, through + 1, 0).getDate()}/{through + 1}/{ano} (última atualização)
                </div>
                <div className="metric-sub">
                  Acumulado {periodoLongo}: {fmtFull(m.ytd_atual, m.unit, m.decimals)} · exatamente o mesmo período em {anoAnt}:{" "}
                  {fmtFull(m.ytd_anterior, m.unit, m.decimals)}
                </div>
              </div>
              <div className={`growth-chip ${up ? "" : "down"}`}>
                <span className="gv">
                  {m.delta_pct === null ? "—" : `${up ? "▲" : "▼"} ${Math.abs(m.delta_pct)}%`}
                </span>
                <span className="gl">YTD vs {anoAnt}</span>
              </div>
            </div>
            <div className="chart-title">Por mês — {dados.years_recent.join(" / ")}</div>
            <GraficoBarras dados={dados} m={m} onHover={mover} onLeave={() => setTooltip(null)} />
          </div>
        );
      })}

      <div className="section-label" style={{ marginTop: 8 }}>
        Projeções — 5 anos ({dados.projection_years[1]}–{dados.projection_years[dados.projection_years.length - 1]})
      </div>
      <div className="section-note">
        {objetivo
          ? <>Partem do total de {dados.projection_years[0]} e, por omissão, usam o <b>objetivo de {dados.projection_years[1]}: crescer {Math.round((objetivo - 1) * 100)}%</b> ao ano.</>
          : <>Por omissão o fator é a <b>média do crescimento das 4 métricas em {ano}</b> (vs o mesmo período de {anoAnt}).</>}{" "}Muda o
        número para simular outro cenário — os gráficos e os mapas acompanham.
      </div>
      <div className="proj-section">
        <div className="proj-sim">
          <label htmlFor="dnm-fator">Fator de crescimento anual</label>
          <input
            id="dnm-fator"
            type="number"
            step="0.1"
            min="0"
            value={fatorTexto}
            onChange={(e) => setFatorTexto(e.target.value)}
          />
          <span className="proj-sim-hint">1 = mantém, 2 = duplica, 3 = triplica… por omissão é {objetivo ? "o objetivo do ano" : "a média atual"}</span>
          <button type="button" onClick={() => setFatorTexto(String(defaultFator))}>
            {objetivo ? "Repor objetivo" : "Repor média atual"}
          </button>
        </div>
        <div className="legend-row">
          <div className="grp">
            <span className="legend-item">
              <span className="legend-line" />
              {dados.projection_years[0]} (real)
            </span>
            <span className="legend-item">
              <span className="legend-line dashed" />
              projeção {dados.projection_years[1]}–{dados.projection_years[dados.projection_years.length - 1]}
            </span>
          </div>
        </div>
        <div className="proj-grid">
          {ORDEM.map((key) => {
            const m = metricas[key]!;
            const vals = proj(key, fator);
            const pct = (fator - 1) * 100;
            return (
              <div key={key} className="proj-card">
                <h3>{m.label}</h3>
                <GraficoProjecao dados={dados} m={m} vals={vals} onHover={mover} onLeave={() => setTooltip(null)} />
                <div className="proj-end">
                  {dados.projection_years[dados.projection_years.length - 1]} (projeção):{" "}
                  <b>{fmtFull(vals[vals.length - 1] ?? 0, m.unit, m.decimals)}</b>
                </div>
                <div className={`proj-rate ${fatorPorOmissao ? "" : "sim"}`}>
                  {fatorPorOmissao
                    ? `≈ ${pct >= 0 ? "+" : ""}${pct.toFixed(0)}%/ano — ${objetivo ? "objetivo" : `média do crescimento atual (${ano} vs ${anoAnt})`}`
                    : `cenário simulado: ×${fator} ao ano (${pct >= 0 ? "+" : ""}${pct.toFixed(0)}%/ano)`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="section-label" style={{ marginTop: 26 }}>
        Próximo patamar — quando lá chegas
      </div>
      <ProximoPatamar dados={dados} fator={fator} fatorPorOmissao={fatorPorOmissao} rotuloFator={objetivo ? "objetivo do ano" : "crescimento atual"} />

      <div className="section-label" style={{ marginTop: 26 }}>
        Mapa de comissões
      </div>
      <MapaComissoes dados={dados} metricas={metricas} fator={fator} comValor={comValor} />

      <div className="section-label" style={{ marginTop: 26 }}>
        Comissões das outras contas
      </div>
      <OutrasContas dados={dados} comValor={comValor} comMan={comMan} setComMan={setComMan} />

      {(["pontos", "consultores", "faturacao"] as const).map((chave) => (
        <React.Fragment key={chave}>
          <div className="section-label" style={{ marginTop: 26 }}>
            Mapa de {metricas[chave]!.label.toLowerCase()}
          </div>
          <MapaMetrica dados={dados} m={metricas[chave]!} hist={historico[chave] ?? []} fator={fator} />
        </React.Fragment>
      ))}
    </div>
  );
}

function GraficoBarras({
  dados,
  m,
  onHover,
  onLeave,
}: {
  dados: DadosMapas;
  m: Metrica;
  onHover: (e: React.MouseEvent, html: string) => void;
  onLeave: () => void;
}): React.JSX.Element {
  const W = 940,
    H = 230,
    padL = 46,
    padR = 8,
    padT = 22,
    padB = 24;
  const plotW = W - padL - padR,
    plotH = H - padT - padB;
  const years = dados.years_recent;
  const through = dados.ytd_through_idx;
  const comparoAno = (years[years.length - 1] ?? 0) - 1;
  const comparoValor = m.mes_anterior;
  let maxV = 0;
  years.forEach((y) => (m.monthly_recent[y] ?? []).forEach((v) => (v > maxV ? (maxV = v) : null)));
  if (comparoValor > maxV) maxV = comparoValor;
  maxV = maxV * 1.18 || 1;
  const groupW = plotW / dados.months.length;
  const barGap = 3;
  const barW = (groupW - barGap * (years.length + 1)) / years.length;

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${m.label} por mês`}>
      {Array.from({ length: 5 }).map((_, i) => {
        const yv = (maxV * i) / 4;
        const y = padT + plotH - (yv / maxV) * plotH;
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} className="gridline" />
            <text x={padL - 6} y={y + 3} className="axis-label" textAnchor="end">
              {fmt(yv, m.unit, 0)}
            </text>
          </g>
        );
      })}
      <line x1={padL} x2={W - padR} y1={padT + plotH} y2={padT + plotH} className="baseline" />
      {dados.months.map((mo, mi) => {
        const gx = padL + mi * groupW;
        return (
          <g key={mo}>
            {years.map((y, yi) => {
              const v = (m.monthly_recent[y] ?? [])[mi] ?? 0;
              const bh = (v / maxV) * plotH;
              const bx = gx + barGap + yi * (barW + barGap);
              const by = padT + plotH - bh;
              return (
                <g key={y}>
                  <rect
                    x={bx}
                    y={v > 0 ? by : padT + plotH - 1.5}
                    width={barW}
                    height={v > 0 ? Math.max(bh, 1.5) : 1.5}
                    rx={2}
                    fill={corDoAno(years, y)}
                    stroke="rgba(75,83,32,0.30)"
                    strokeWidth={1}
                    opacity={v > 0 ? 1 : 0.25}
                    onMouseMove={(e) => onHover(e, `<b>${mo} ${y}</b><br>${m.label}: ${fmtFull(v, m.unit, m.decimals)}`)}
                    onMouseLeave={onLeave}
                  />
                  {v > 0 && (
                    <text x={bx + barW / 2} y={by - 3} className="bar-value-label" textAnchor="middle">
                      {fmt(v, m.unit, m.unit === "eur" ? 0 : m.decimals)}
                    </text>
                  )}
                </g>
              );
            })}
            {mi === through && comparoValor > 0 && (() => {
              const my = padT + plotH - (comparoValor / maxV) * plotH;
              return (
                <g>
                  <line x1={gx + 2} x2={gx + groupW - 2} y1={my} y2={my} className="compare-marker" />
                  <line x1={gx + 2} x2={gx + 2} y1={my - 4} y2={my + 4} className="compare-tick" />
                  <line x1={gx + groupW - 2} x2={gx + groupW - 2} y1={my - 4} y2={my + 4} className="compare-tick" />
                  <rect
                    x={gx}
                    y={my - 6}
                    width={groupW}
                    height={12}
                    fill="transparent"
                    style={{ cursor: "pointer" }}
                    onMouseMove={(e) =>
                      onHover(
                        e,
                        `<b>Mesmo período ${comparoAno}</b> (dia 1–${dados.ytd_partial_day} de ${mo})<br>${m.label}: ${fmtFull(comparoValor, m.unit, m.decimals)}`,
                      )
                    }
                    onMouseLeave={onLeave}
                  />
                </g>
              );
            })()}
            <text x={gx + groupW / 2} y={H - 6} className="axis-label" textAnchor="middle">
              {mo}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function GraficoProjecao({
  dados,
  m,
  vals,
  onHover,
  onLeave,
}: {
  dados: DadosMapas;
  m: Metrica;
  vals: number[];
  onHover: (e: React.MouseEvent, html: string) => void;
  onLeave: () => void;
}): React.JSX.Element {
  const W = 300,
    H = 150,
    padL = 50,
    padR = 10,
    padT = 12,
    padB = 22;
  const plotW = W - padL - padR,
    plotH = H - padT - padB;
  const maxV = Math.max(...vals) * 1.08 || 1;
  const years = dados.projection_years;
  const xStep = plotW / (years.length - 1);
  const pts = vals.map((v, i) => [padL + i * xStep, padT + plotH - (v / maxV) * plotH] as const);
  const pathFor = (i0: number, i1: number) =>
    pts.slice(i0, i1 + 1).map((p, i) => (i === 0 ? "M" : "L") + p[0] + "," + p[1]).join(" ");
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${m.label} projeção`}>
      {Array.from({ length: 4 }).map((_, i) => {
        const yv = (maxV * i) / 3;
        const y = padT + plotH - (yv / maxV) * plotH;
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} className="gridline" />
            <text x={padL - 6} y={y + 3} className="axis-label" textAnchor="end">
              {fmt(yv, m.unit, 0)}
            </text>
          </g>
        );
      })}
      <line x1={padL} x2={W - padR} y1={padT + plotH} y2={padT + plotH} className="baseline" />
      <path d={pathFor(0, vals.length - 1)} fill="none" stroke="var(--brand-700)" strokeWidth={2} strokeDasharray="4 3" opacity={0.55} />
      <path d={pathFor(0, 0)} fill="none" stroke="var(--brand-700)" strokeWidth={2} />
      {pts.map((p, i) => {
        const isReal = i === 0;
        return (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r={isReal ? 3.5 : 3}
            fill={isReal ? "var(--brand-700)" : "var(--surface-1)"}
            stroke="var(--brand-700)"
            strokeWidth={isReal ? 0 : 1.5}
            opacity={isReal ? 1 : 0.75}
            style={{ cursor: "pointer" }}
            onMouseMove={(e) =>
              onHover(e, `<b>${years[i]}</b> (${isReal ? "real" : "projeção"})<br>${m.label}: ${fmtFull(vals[i] ?? 0, m.unit, m.decimals)}`)
            }
            onMouseLeave={onLeave}
          />
        );
      })}
      {years.map((y, i) => (
        <text key={y} x={pts[i]![0]} y={H - 4} className="axis-label" textAnchor="middle">
          {"'" + String(y).slice(2)}
        </text>
      ))}
    </svg>
  );
}

/** Limite da projeção (50 anos): para lá disto, ou com o ritmo a encolher, não se chega lá. */
const MESES_MAX_PROJECAO = 600;

/**
 * Meses até juntar `falta` pontos, começando em `ritmo` pontos/mês e crescendo ao fator anual `fator`
 * (composto mês a mês: ×fator^(1/12) por mês). Devolve null se não chega dentro do limite.
 */
export function mesesAteMeta(falta: number, ritmo: number, fator: number): number | null {
  if (falta <= 0) return 0;
  if (!(ritmo > 0) || !(fator > 0)) return null;
  const g = Math.pow(fator, 1 / 12);
  let soma = 0;
  let r = ritmo;
  for (let n = 1; n <= MESES_MAX_PROJECAO; n++) {
    if (soma + r >= falta) return n - 1 + (falta - soma) / r;
    soma += r;
    r *= g;
  }
  return null;
}

function ProximoPatamar({
  dados,
  fator,
  fatorPorOmissao,
  rotuloFator,
}: {
  dados: DadosMapas;
  fator: number;
  fatorPorOmissao: boolean;
  rotuloFator: string;
}): React.JSX.Element {
  const nf = (v: number, d: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = dados.pat_escaloes;
  const pctFator = (fator - 1) * 100;
  const textoFator = `${pctFator >= 0 ? "+" : ""}${pctFator.toFixed(0)}%/ano`;
  const mesData = (meses: number): string => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + Math.ceil(meses));
    return `${MES_LONGO[d.getMonth()]} de ${d.getFullYear()}`;
  };

  function calc(l: DadosMapas["pat_linhas"][number]) {
    let iAtual = 0;
    for (let i = 0; i < esc.length; i++) if (l.p >= esc[i]!.p) iAtual = i;
    const porNome = esc.map((e) => e.n).indexOf(l.lvl);
    if (porNome >= 0) iAtual = porNome;
    const prox = l.prox ? { n: l.prox, p: l.proxP ?? 0 } : esc[iAtual + 1] ?? null;
    const base = esc[iAtual] && esc[iAtual]!.p <= l.p ? esc[iAtual]!.p : 0;
    // Com o ano no início, completa com o ano anterior: sempre os últimos 12 meses, sem saltos em janeiro.
    const ritmo = l.aAnterior !== undefined ? (l.a + l.aAnterior * Math.max(0, 1 - dados.pat_meses / 12)) / 12
      : dados.pat_meses > 0 ? l.a / dados.pat_meses : 0;
    const falta = prox ? Math.max(0, prox.p - l.p) : 0;
    const meses = prox ? mesesAteMeta(falta, ritmo, fator) : null;
    const mesesLinear = prox && ritmo > 0 ? falta / ritmo : null;
    const quando = meses !== null ? mesData(meses) : null;
    const quandoLinear = mesesLinear !== null ? mesData(mesesLinear) : null;
    const pct = prox ? Math.max(0, Math.min(100, ((l.p - base) / (prox.p - base)) * 100)) : 100;
    return { atual: l.lvl || esc[iAtual]!.n, prox, falta, ritmo, quando, quandoLinear, pct };
  }

  const eu = dados.pat_linhas.find((l) => l.eu);
  const outros = dados.pat_linhas.filter((l) => !l.eu);

  return (
    <div>
      {eu &&
        (() => {
          const c = calc(eu);
          return (
            <div className="pat-hero">
              <div className="pat-hero-top">
                <div>
                  <h3>
                    {eu.n} · <span className="pat-tag">{c.atual}</span>
                  </h3>
                  <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: 3 }}>
                    {c.prox ? (
                      <>
                        Faltam <b style={{ color: "var(--brand-700)" }}>{nf(c.falta, 1)} pontos</b> para <b>{c.prox.n}</b>
                      </>
                    ) : (
                      "Não há patamar acima deste"
                    )}
                  </div>
                </div>
                {c.prox ? (
                  c.quando ? (
                    <div className="pat-quando">
                      {c.quando}
                      <span>
                        ao ritmo de {nf(c.ritmo, 1)} pontos por mês, a crescer {textoFator}
                        {fatorPorOmissao ? ` (${rotuloFator})` : " (cenário simulado)"}
                      </span>
                      {c.quandoLinear && c.quandoLinear !== c.quando && <span>sem crescimento: {c.quandoLinear}</span>}
                    </div>
                  ) : (
                    <div className="pat-quando pat-sem">
                      {c.ritmo > 0 ? `não chega lá a ${textoFator}` : "sem ritmo para projetar"}
                    </div>
                  )
                ) : (
                  <div className="pat-quando pat-topo">já estás no topo da carreira</div>
                )}
              </div>
              <div className="pat-barra">
                <span style={{ width: `${c.pct.toFixed(1)}%` }} />
              </div>
              <div className="pat-legenda">
                <span>
                  <b>{nf(eu.p, 1)}</b> pontos acumulados
                </span>
                {c.prox && (
                  <span>
                    <b>{nf(c.prox.p, 0)}</b> para {c.prox.n}
                  </span>
                )}
              </div>
            </div>
          );
        })()}

      <div className="events-card">
        <h3>
          Os consultores ativos com mais pontos <span style={{ fontSize: "11.5px", fontWeight: 500, color: "var(--text-muted)" }}>quanto falta a cada um e quando lá chega, ao ritmo dos últimos 12 meses a crescer {textoFator}</span>
        </h3>
        <div style={{ overflowX: "auto" }}>
          <table className="events-table">
            <thead>
              <tr>
                <th>Consultor</th>
                <th>Patamar</th>
                <th style={{ textAlign: "right" }}>Pontos</th>
                <th>Próximo</th>
                <th style={{ textAlign: "right" }}>Faltam</th>
                <th style={{ textAlign: "right" }} title="Média mensal dos últimos 12 meses">
                  Ritmo/mês
                </th>
                <th>Previsão</th>
              </tr>
            </thead>
            <tbody>
              {outros.map((l) => {
                const c = calc(l);
                return (
                  <tr key={l.u}>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <span className="ev-name">{l.n}</span>
                      <span className="ev-user">@{l.u}</span>
                    </td>
                    <td>
                      <span className="pat-tag">{c.atual}</span>
                    </td>
                    <td className="ev-num">{nf(l.p, 1)}</td>
                    <td>{c.prox ? c.prox.n : "—"}</td>
                    <td className="ev-num">{c.prox ? nf(c.falta, 1) : "—"}</td>
                    <td className="ev-num" style={{ fontWeight: 500, color: "var(--text-muted)" }}>
                      {c.ritmo > 0 ? nf(c.ritmo, 1) : "—"}
                    </td>
                    <td style={{ fontWeight: 600, color: c.prox && c.quando ? "var(--brand-700)" : "inherit" }}>
                      {!c.prox ? <span className="pat-topo">no topo</span> : c.quando ? c.quando : <span className="pat-sem">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: "11px", color: "var(--text-muted)", margin: "10px 0 0" }}>
          Escada oficial do plano de carreira. O ritmo é a média mensal dos últimos 12 meses e cresce mês a mês ao fator de crescimento
          das projeções ({fatorPorOmissao ? `por omissão, ${rotuloFator}` : "cenário simulado"}: ×{fator} ao
          ano); a previsão é quando, a esse ritmo, os pontos em falta ficam feitos. É uma projeção, não uma promessa.
        </p>
      </div>
    </div>
  );
}

function MapaComissoes({
  dados,
  metricas,
  fator,
  comValor,
}: {
  dados: DadosMapas;
  metricas: Record<string, Metrica>;
  fator: number;
  comValor: (ano: string, i: number) => number;
}): React.JSX.Element {
  const meses = dados.months;
  const IRS = 0.25;
  const nf = (v: number | null) => (v === null || v === undefined ? "—" : v.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €");
  const nx = (v: number | null) => (v === null || !isFinite(v) ? "—" : v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  const pct = (v: number | null) => (v === null || !isFinite(v) ? "—" : Math.round(v * 100) + "%");

  const ano = anoAtualDe(dados), anoAnt = ano - 1;
  const euroPonto = (ano: string): number | null => {
    const c = metricas.comissoes!.monthly_recent[ano];
    const p = dados.metrics.pontos!.monthly_recent[ano];
    if (!c || !p) return null;
    const tc = c.reduce((a, b) => a + b, 0),
      tp = p.reduce((a, b) => a + b, 0);
    return tp ? tc / tp : null;
  };

  type Ano = { a: number; m: (number | null)[]; p: number | null; curso?: boolean; proj?: boolean; pts?: number };
  const viva = (ano: string) => (dados.metrics.comissoes!.monthly_recent[ano] ?? []).map((v, i) => r2(v + comValor(ano, i)));
  const reais: Ano[] = [
    ...dados.com_hist.map((h) => ({ a: h.a, m: h.m as (number | null)[], p: h.p as number | null })),
    ...Object.keys(dados.metrics.comissoes!.monthly_recent).map(Number)
      .filter((a) => !dados.com_hist.some((h) => h.a === a)).sort((a, b) => a - b)
      .map((a): Ano => ({
        a, p: euroPonto(String(a)), curso: a === ano,
        m: viva(String(a)).map((v, i) => (a === ano && i > dados.ytd_through_idx ? null : v)),
      })),
  ];

  const p25 = dados.metrics.pontos!.monthly_recent[anoAnt] ?? [];
  const t25 = p25.reduce((a, b) => a + b, 0);
  const peso = t25 ? p25.map((v) => v / t25) : p25.map(() => 1 / 12);
  const pontosProj = (() => {
    const base = baseProjecao(dados, metricas.pontos!);
    const n = dados.projection_years.length;
    const vals = [base];
    for (let i = 1; i < n; i++) vals.push(base * Math.pow(fator, i));
    return vals;
  })();
  const futuros: Ano[] = [];
  let epAnterior = euroPonto(String(dados.projection_years[0]));
  dados.projection_years.slice(1).forEach((anoProj, k) => {
    const ptsAno = pontosProj[k + 1] ?? 0;
    const mm = peso.map((w) => r2(ptsAno * w * (epAnterior ?? 0)));
    if (anoProj > ano) futuros.push({ a: anoProj, m: mm, p: epAnterior, pts: ptsAno, proj: true });
    const totalAno = mm.reduce((a, b) => a + (b ?? 0), 0);
    epAnterior = ptsAno ? totalAno / ptsAno : epAnterior;
  });
  const anos: Ano[] = reais.concat(futuros);

  const total = (a: Ano) => a.m.reduce<number>((s, v) => s + (v || 0), 0);
  const cheios = (a: Ano) => a.m.filter((v) => v !== null).length;
  const media = (a: Ano) => a.curso ? total(a) / mesesDecorridos(dados) : (cheios(a) ? total(a) / cheios(a) : 0);
  const liq = (v: number) => v * (1 - IRS);
  const ref = anos.filter((a) => a.a >= 2020 && a.a <= anoAnt);
  const mediaMes = meses.map((_, i) => ref.reduce<number>((s, a) => s + (a.m[i] || 0), 0) / (ref.length || 1));
  const mediaAnual = anos.filter((a) => a.a >= 2019 && a.a < anoAnt).reduce((s, a, _, l) => s + total(a) / l.length, 0);
  const cres = (a: Ano, i: number): number | null => {
    const k = anos.indexOf(a);
    if (k <= 0) return null;
    const ant = anos[k - 1]!.m[i];
    if (!ant) return null;
    return (a.m[i] || 0) / ant;
  };
  const cresTot = (a: Ano): number | null => {
    const k = anos.indexOf(a);
    if (k <= 0) return null;
    // Uma projeção não se compara com um ano que ainda vai a meio.
    if (a.proj && anos[k - 1]!.curso && dados.projection_years[0] !== anos[k - 1]!.a) return null;
    const ant = total(anos[k - 1]!);
    return ant ? (total(a) - ant) / ant : null;
  };
  let acB = 0,
    acL = 0;
  const ac = anos.map((a) => {
    acB += total(a);
    acL += liq(total(a));
    return { b: acB, l: acL };
  });

  const aAtual = anos.find((a) => a.a === ano)!;
  const aAnt = anos.find((a) => a.a === anoAnt)!;
  const through = dados.ytd_through_idx;
  const feitos = aAtual.m.slice(0, through + 1).reduce<number>((s, v) => s + (v || 0), 0);
  const mesmoPeriodo = aAnt.m.slice(0, through).reduce<number>((s, v) => s + (v || 0), 0) + metricas.comissoes!.mes_anterior;

  const linhaTot = (nome: string, fn: (a: Ano) => number | null, forte?: boolean) => (
    <tr key={nome} className={forte ? "cm-forte" : undefined}>
      <td className="cm-y">{nome}</td>
      <td />
      {anos.map((a, i) => (
        <React.Fragment key={i}>
          <td className={`ev-num ${a.proj ? "cm-proj" : ""}`}>{nf(fn(a))}</td>
          <td className="cm-c" />
        </React.Fragment>
      ))}
    </tr>
  );

  return (
    <>
      <div className="events-summary">
        <div className="es-stat">
          <div className="es-value">{nf(feitos)}</div>
          <div className="es-label">bruto em {ano}, até {dados.ytd_partial_day} de {MES_LONGO[through]}</div>
        </div>
        <div className="es-stat">
          <div className="es-value">{nf(liq(feitos))}</div>
          <div className="es-label">líquido, depois dos 25%</div>
        </div>
        <div className="es-stat">
          <div className="es-value" style={{ color: feitos >= mesmoPeriodo ? "var(--good)" : "var(--bad)" }}>
            {mesmoPeriodo > 0 ? `${feitos >= mesmoPeriodo ? "+" : ""}${Math.round((feitos / mesmoPeriodo - 1) * 100)}%` : "—"}
          </div>
          <div className="es-label">face aos mesmos dias de {anoAnt} ({nf(mesmoPeriodo)})</div>
        </div>
        <div className="es-stat">
          <div className="es-value">{nf(total(aAnt))}</div>
          <div className="es-label">foi o ano de {anoAnt} inteiro</div>
        </div>
      </div>
      <div className="events-card">
        <h3>
          Comissões, mês a mês e ano a ano <span style={{ fontSize: "11.5px", fontWeight: 500, color: "var(--text-muted)" }}>desliza para o lado para ver todos os anos</span>
        </h3>
        <div style={{ overflowX: "auto" }}>
          <table className="events-table cm-tabela" id="comTabela">
            <thead>
              <tr>
                <th className="cm-y">Mês</th>
                <th className="cm-y">Média mensal</th>
                {anos.map((a, i) => (
                  <React.Fragment key={i}>
                    <th style={{ textAlign: "right" }} className={a.proj ? "cm-proj" : ""}>
                      {a.a}
                      {a.curso && <span className="cm-tag">a decorrer</span>}
                      <div className="cm-ep">
                        {a.p ? `${nx(a.p)} €/pt` : ""}
                        {a.pts ? ` · ${Math.round(a.pts).toLocaleString("pt-PT")} pt` : ""}
                      </div>
                    </th>
                    <th className="cm-c">cres</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {meses.map((mes, i) => (
                <tr key={mes}>
                  <td className="cm-y">
                    <b>{mes}</b>
                  </td>
                  <td className="ev-num" style={{ fontWeight: 500, color: "var(--text-muted)" }}>
                    {nf(mediaMes[i] ?? 0)}
                  </td>
                  {anos.map((a, k) => {
                    const v = a.m[i];
                    const c = cres(a, i);
                    return (
                      <React.Fragment key={k}>
                        <td className={`ev-num ${a.proj ? "cm-proj" : ""}`}>{v == null ? "—" : nf(v)}</td>
                        <td className="cm-c">{c === null ? "" : nx(c)}</td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              ))}
              <tr className="cm-sep">
                <td className="cm-y">
                  <b>Anual</b>
                </td>
                <td className="ev-num" style={{ fontWeight: 700 }}>
                  {nf(mediaAnual)}
                </td>
                {anos.map((_, i) => (
                  <React.Fragment key={i}>
                    <td />
                    <td className="cm-c" />
                  </React.Fragment>
                ))}
              </tr>
              {linhaTot("Total anual bruto", total, true)}
              {linhaTot("Total anual líquido", (a) => liq(total(a)))}
              {linhaTot("Acumulado bruto", (a) => ac[anos.indexOf(a)]!.b)}
              {linhaTot("Acumulado líquido", (a) => ac[anos.indexOf(a)]!.l)}
              {linhaTot("Média mensal bruta", media)}
              {linhaTot("Média mensal líquida", (a) => liq(media(a)))}
              <tr>
                <td className="cm-y">% cres. anual</td>
                <td />
                {anos.map((a, i) => {
                  const c = cresTot(a);
                  return (
                    <React.Fragment key={i}>
                      <td className={`ev-num ${a.proj ? "cm-proj" : ""}`} style={{ color: c === null ? "inherit" : c >= 0 ? "var(--good)" : "var(--bad)" }}>
                        {pct(c)}
                      </td>
                      <td className="cm-c" />
                    </React.Fragment>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/**
 * Mapa de uma métrica como na folha MAPAS: mês a mês e ano a ano, com o
 * crescimento face ao ano anterior, totais, acumulado e projeção. Os anos
 * recentes vêm vivos do dashboard; os antigos do histórico da folha. Os anos
 * projetados repartem o total projetado pelos meses com o peso do último ano
 * completo, tal como o mapa de comissões.
 */
function MapaMetrica({
  dados,
  m,
  hist,
  fator,
}: {
  dados: DadosMapas;
  m: Metrica;
  hist: { a: number; m: (number | null)[] }[];
  fator: number;
}): React.JSX.Element {
  const meses = dados.months;
  const anoAtual = dados.years_recent[dados.years_recent.length - 1]!;
  const casas = m.unit === "eur" ? 2 : m.decimals;
  const nf = (v: number | null) =>
    v === null || !isFinite(v)
      ? "—"
      : v.toLocaleString("pt-PT", { minimumFractionDigits: casas, maximumFractionDigits: casas }) + (m.unit === "eur" ? " €" : "");
  const nx = (v: number | null) => (v === null || !isFinite(v) ? "—" : v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  const pct = (v: number | null) => (v === null || !isFinite(v) ? "—" : Math.round(v * 100) + "%");

  type Ano = { a: number; m: (number | null)[]; curso?: boolean; proj?: boolean };
  const vivos = Object.keys(m.monthly_recent).map(Number);
  const reais: Ano[] = [
    ...hist.filter((h) => !vivos.includes(h.a)).map((h) => ({ a: h.a, m: h.m })),
    ...vivos.map((y) => ({
      a: y,
      m: (m.monthly_recent[y] ?? []).map((v, i) => (y === anoAtual && i > dados.ytd_through_idx ? null : v)),
      curso: y === anoAtual,
    })),
  ].sort((x, y) => x.a - y.a);

  const ultimoCompleto = reais.filter((a) => !a.curso).at(-1);
  const pesoBase = meses.map((_, i) => ultimoCompleto?.m[i] ?? 0);
  const totBase = pesoBase.reduce((a, b) => a + b, 0);
  const peso = pesoBase.map((v) => (totBase ? v / totBase : 1 / 12));
  const base = baseProjecao(dados, m);
  const futuros: Ano[] = dados.projection_years.slice(1).map((ano, k) => {
    const totalAno = base * Math.pow(fator, k + 1);
    return { a: ano, m: peso.map((w) => r2(totalAno * w)), proj: true };
  }).filter((a) => a.a > anoAtual);
  const anos: Ano[] = reais.concat(futuros);

  const total = (a: Ano) => a.m.reduce<number>((s, v) => s + (v || 0), 0);
  const cheios = (a: Ano) => a.m.filter((v) => v !== null).length;
  const media = (a: Ano) => a.curso ? total(a) / mesesDecorridos(dados) : (cheios(a) ? total(a) / cheios(a) : 0);
  const completos = reais.filter((a) => !a.curso && cheios(a) === 12);
  const mediaMes = meses.map((_, i) => completos.reduce<number>((s, a) => s + (a.m[i] || 0), 0) / (completos.length || 1));
  const mediaAnual = completos.reduce((s, a) => s + total(a), 0) / (completos.length || 1);
  const cres = (a: Ano, i: number): number | null => {
    const k = anos.indexOf(a);
    if (k <= 0 || a.m[i] === null) return null;
    const ant = anos[k - 1]!.m[i];
    return ant ? (a.m[i] || 0) / ant : null;
  };
  const cresTot = (a: Ano): number | null => {
    const k = anos.indexOf(a);
    if (k <= 0) return null;
    // Uma projeção não se compara com um ano que ainda vai a meio.
    if (a.proj && anos[k - 1]!.curso && dados.projection_years[0] !== anos[k - 1]!.a) return null;
    const ant = total(anos[k - 1]!);
    return ant ? (total(a) - ant) / ant : null;
  };
  let soma = 0;
  const acumulado = anos.map((a) => (soma += total(a)));
  const anoPassado = reais.find((a) => a.a === anoAtual - 1);

  const linhaTot = (nome: string, fn: (a: Ano, k: number) => number | null, forte?: boolean) => (
    <tr key={nome} className={forte ? "cm-forte" : undefined}>
      <td className="cm-y">{nome}</td>
      <td />
      {anos.map((a, k) => (
        <React.Fragment key={k}>
          <td className={`ev-num ${a.proj ? "cm-proj" : ""}`}>{nf(fn(a, k))}</td>
          <td className="cm-c" />
        </React.Fragment>
      ))}
    </tr>
  );

  return (
    <>
      <div className="events-summary">
        <div className="es-stat">
          <div className="es-value">{nf(m.ytd_atual)}</div>
          <div className="es-label">
            em {anoAtual}, até {dados.ytd_partial_day} de {MES_LONGO[dados.ytd_through_idx]}
          </div>
        </div>
        {m.delta_pct !== null && (
          <div className="es-stat">
            <div className="es-value" style={{ color: m.delta_pct >= 0 ? "var(--good)" : "var(--bad)" }}>
              {m.delta_pct >= 0 ? "+" : ""}
              {Math.round(m.delta_pct)}%
            </div>
            <div className="es-label">
              face aos mesmos dias de {anoAtual - 1} ({nf(m.ytd_anterior)})
            </div>
          </div>
        )}
        {anoPassado && (
          <div className="es-stat">
            <div className="es-value">{nf(total(anoPassado))}</div>
            <div className="es-label">foi o ano de {anoPassado.a} inteiro</div>
          </div>
        )}
      </div>
      <div className="events-card">
        <h3>
          {m.label}, mês a mês e ano a ano{" "}
          <span style={{ fontSize: "11.5px", fontWeight: 500, color: "var(--text-muted)" }}>desliza para o lado para ver todos os anos</span>
        </h3>
        <div style={{ overflowX: "auto" }}>
          <table className="events-table cm-tabela">
            <thead>
              <tr>
                <th className="cm-y">Mês</th>
                <th className="cm-y">Média mensal</th>
                {anos.map((a, k) => (
                  <React.Fragment key={k}>
                    <th style={{ textAlign: "right" }} className={a.proj ? "cm-proj" : ""}>
                      {a.a}
                      {a.curso && <span className="cm-tag">a decorrer</span>}
                      {a.proj && <div className="cm-ep">projeção</div>}
                    </th>
                    <th className="cm-c">cres</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {meses.map((mes, i) => (
                <tr key={mes}>
                  <td className="cm-y">
                    <b>{mes}</b>
                  </td>
                  <td className="ev-num" style={{ fontWeight: 500, color: "var(--text-muted)" }}>
                    {nf(mediaMes[i] ?? 0)}
                  </td>
                  {anos.map((a, k) => {
                    const v = a.m[i];
                    const c = cres(a, i);
                    return (
                      <React.Fragment key={k}>
                        <td className={`ev-num ${a.proj ? "cm-proj" : ""}`}>{v == null ? "—" : nf(v)}</td>
                        <td className="cm-c">{c === null ? "" : nx(c)}</td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              ))}
              <tr className="cm-sep">
                <td className="cm-y">
                  <b>Anual</b>
                </td>
                <td className="ev-num" style={{ fontWeight: 700 }}>
                  {nf(mediaAnual)}
                </td>
                {anos.map((_, k) => (
                  <React.Fragment key={k}>
                    <td />
                    <td className="cm-c" />
                  </React.Fragment>
                ))}
              </tr>
              {linhaTot("Total anual", total, true)}
              {linhaTot("Total acumulado", (_, k) => acumulado[k] ?? null)}
              {linhaTot("Média mensal", media)}
              <tr>
                <td className="cm-y">% cres. anual</td>
                <td />
                {anos.map((a, k) => {
                  const c = cresTot(a);
                  return (
                    <React.Fragment key={k}>
                      <td
                        className={`ev-num ${a.proj ? "cm-proj" : ""}`}
                        style={{ color: c === null ? "inherit" : c >= 0 ? "var(--good)" : "var(--bad)" }}
                      >
                        {pct(c)}
                      </td>
                      <td className="cm-c" />
                    </React.Fragment>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: "11px", color: "var(--text-muted)", margin: "10px 0 0" }}>
          {hist.length === 0
            ? "Ainda não há histórico dos anos antigos carregado — só aparecem os anos que o dashboard já recolhe. "
            : "Os anos antigos vêm da folha MAPAS; os recentes atualizam com o dashboard. "}
          A média mensal usa os anos completos. Os anos projetados seguem o fator do simulador, repartidos pelos meses como
          em {ultimoCompleto?.a ?? "—"}.
        </p>
      </div>
    </>
  );
}

function OutrasContas({
  dados,
  comValor,
  comMan,
  setComMan,
}: {
  dados: DadosMapas;
  comValor: (ano: string, i: number) => number;
  comMan: Record<string, number>;
  setComMan: (v: Record<string, number>) => void;
}): React.JSX.Element {
  const meses = dados.months;
  const anos = [anoAtualDe(dados) - 1, anoAtualDe(dados)].map(String);
  const nf = (v: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const base = (ano: string, i: number) => dados.metrics.comissoes!.monthly_recent[ano]?.[i] ?? 0;
  const tot = (ano: string) => meses.reduce((s, _, i) => s + comValor(ano, i), 0);

  function editar(ano: string, i: number, texto: string): void {
    const k = `${ano}:${i}`;
    const novo = { ...comMan };
    const v = parseFloat(texto.replace(",", "."));
    const original = dados.com_outras[ano]?.[i] ?? 0;
    if (!Number.isFinite(v)) {
      delete novo[k];
    } else if (v === original) {
      delete novo[k];
    } else {
      novo[k] = v;
    }
    setComMan(novo);
  }

  const nCorr = Object.keys(comMan).length;

  return (
    <div className="events-card">
      <div className="dnm-bar">
        <span>
          O que ganhaste fora da conta principal — contas da <b>Gabriela</b> e da <b>Sara</b>, somadas.
        </span>
        {nCorr > 0 && (
          <span>
            <b>{nCorr}</b> valor{nCorr === 1 ? "" : "es"} corrigido{nCorr === 1 ? "" : "s"} neste browser
          </span>
        )}
        <button type="button" onClick={() => navigator.clipboard?.writeText(JSON.stringify(comMan, null, 1))}>
          Copiar as minhas correções
        </button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="events-table" id="comOutras">
          <thead>
            <tr>
              <th>Mês</th>
              {anos.map((a) => (
                <th key={a} style={{ textAlign: "right" }}>
                  Outras contas {a.slice(2)}
                </th>
              ))}
              {anos.map((a) => (
                <th key={a} style={{ textAlign: "right" }}>
                  Total {a.slice(2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {meses.map((m, i) => (
              <tr key={m}>
                <td style={{ whiteSpace: "nowrap" }}>
                  <b>{m}</b>
                </td>
                {anos.map((a) => (
                  <td key={a} style={{ textAlign: "right" }}>
                    <input
                      className="com-in"
                      type="number"
                      step="0.01"
                      min="0"
                      value={comValor(a, i) || ""}
                      placeholder="0"
                      onChange={(e) => editar(a, i, e.target.value)}
                    />
                  </td>
                ))}
                {anos.map((a) => (
                  <td key={a} className="ev-num" style={{ fontWeight: 500, color: "var(--text-muted)" }}>
                    {nf(base(a, i) + comValor(a, i))} €
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              {anos.map((a) => (
                <td key={a} className="ev-num">
                  {nf(tot(a))} €
                </td>
              ))}
              {anos.map((a) => (
                <td key={a} className="ev-num">
                  {nf((dados.metrics.comissoes!.monthly_recent[a] ?? []).reduce((s, v) => s + v, 0) + tot(a))} €
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p style={{ fontSize: "11px", color: "var(--text-muted)", margin: "10px 0 0" }}>
        Só tenho sessão na conta principal, por isso estas duas não se leem sozinhas. Os valores vieram da tua folha; se
        algum estiver errado, corrige no campo e tudo em cima atualiza. A correção fica guardada neste browser.
      </p>
    </div>
  );
}

function MapasEstilos(): React.JSX.Element {
  return (
    <style>{`
      .viz-root {
        --brand-900:#4b5320; --brand-700:#5a6728; --brand-tint-bg:#eef1e4; --brand-tint-fg:#4b5320;
        --good-tint-bg:#e4f3e4; --good:#0ca30c; --bad-tint-bg:#fbe7e4; --bad:#c0392b;
        --surface-1:#ffffff; --surface-2:#f7f8f2; --page-plane:#ffffff;
        --text-primary:#111111; --text-secondary:#6b6f61; --text-muted:#8a8d80;
        --grid:#eeeeee; --axis:#dcded4; --border:rgba(75,83,32,0.22); --border-soft:rgba(75,83,32,0.14);
        --shadow:0 6px 18px rgba(75,83,32,0.14),0 1px 3px rgba(11,11,11,0.06);
        --ano-antigo:#bfc7a0; --ano-anterior:#8e9963; --ano-atual:#4b5320; --swatch-ring:rgba(75,83,32,0.35);
        --tooltip-bg:#2b2f18; --tooltip-text:#ffffff;
        color:var(--text-primary); font-family:system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .viz-root * { box-sizing:border-box; }
      .section-label { font-size:11px; font-weight:700; color:var(--text-secondary); text-transform:uppercase; letter-spacing:.05em; margin-bottom:10px; }
      .section-note { font-size:12.5px; color:var(--text-muted); line-height:1.5; margin:-4px 0 16px; max-width:720px; }
      .kpi-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:30px; }
      @media (max-width:780px){ .kpi-grid { grid-template-columns:repeat(2,1fr); } }
      .kpi-card { background:var(--surface-1); border:1px solid var(--border); border-radius:14px; padding:16px 18px; box-shadow:var(--shadow); }
      .kpi-icon { width:34px; height:34px; border-radius:9px; background:var(--brand-tint-bg); display:flex; align-items:center; justify-content:center; margin-bottom:12px; }
      .kpi-icon svg { width:17px; height:17px; stroke:var(--brand-tint-fg); fill:none; stroke-width:2; }
      .kpi-label { font-size:12px; color:var(--text-secondary); margin-bottom:4px; }
      .kpi-value { font-size:25px; font-weight:700; letter-spacing:-0.015em; }
      .kpi-delta { font-size:12.5px; margin-top:5px; color:var(--text-secondary); }
      .kpi-delta.up { color:var(--good); font-weight:600; }
      .kpi-sub { font-size:11.5px; color:var(--text-muted); margin-top:9px; }
      .legend-row { display:flex; align-items:center; gap:20px; flex-wrap:wrap; font-size:13px; font-weight:600; color:var(--text-primary); margin-bottom:18px; }
      .legend-row .grp { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
      .legend-item { display:flex; align-items:center; gap:7px; }
      .legend-swatch { width:13px; height:13px; border-radius:4px; display:inline-block; box-shadow:0 0 0 1px var(--swatch-ring) inset,0 1px 2px rgba(11,11,11,0.15); }
      .legend-line { width:18px; height:0; border-top:2.5px solid var(--brand-700); display:inline-block; }
      .legend-line.dashed { border-top-style:dashed; opacity:.65; }
      .metric-card { background:var(--surface-1); border:1px solid var(--border); border-radius:14px; padding:18px 20px 14px; margin-bottom:18px; box-shadow:var(--shadow); }
      .metric-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14px; flex-wrap:wrap; }
      .metric-card h2 { font-size:15.5px; font-weight:700; margin:0 0 2px; }
      .metric-sub { font-size:12px; color:var(--text-muted); margin-bottom:14px; }
      .growth-chip { display:flex; align-items:baseline; gap:6px; background:var(--good-tint-bg); border-radius:10px; padding:6px 12px; white-space:nowrap; }
      .growth-chip .gv { font-size:15px; font-weight:700; color:var(--good); }
      .growth-chip .gl { font-size:11px; color:var(--text-secondary); }
      .growth-chip.down .gv { color:var(--text-secondary); }
      .growth-chip.down { background:var(--brand-tint-bg); }
      .chart-title { font-size:11.5px; color:var(--text-secondary); font-weight:600; margin-bottom:6px; text-transform:uppercase; letter-spacing:.03em; }
      svg.chart { display:block; width:100%; height:auto; overflow:visible; }
      .axis-label { font-size:10px; fill:var(--text-muted); }
      .bar-value-label { font-size:6.6px; font-weight:700; fill:var(--text-secondary); }
      .gridline { stroke:var(--grid); stroke-width:1; }
      .baseline { stroke:var(--axis); stroke-width:1; }
      .compare-marker { stroke:var(--text-primary); stroke-width:1.6; stroke-dasharray:4 3; }
      .compare-tick { stroke:var(--text-primary); stroke-width:1.6; }
      .proj-section { background:var(--surface-2); border:1px solid var(--border-soft); border-radius:16px; padding:22px 22px 8px; margin-top:8px; }
      .proj-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:14px; }
      @media (max-width:780px){ .proj-grid { grid-template-columns:1fr; } }
      .proj-card { background:var(--surface-1); border:1px solid var(--border); border-radius:14px; padding:16px 18px 10px; box-shadow:var(--shadow); }
      .proj-card h3 { font-size:13.5px; font-weight:700; margin:0 0 8px; }
      .proj-end { font-size:12px; color:var(--text-secondary); }
      .proj-end b { color:var(--text-primary); font-weight:700; }
      .proj-rate { font-size:11.5px; color:var(--text-muted); margin-top:2px; margin-bottom:8px; }
      .proj-rate.sim { color:var(--brand-700); font-weight:600; }
      .proj-sim { display:flex; align-items:center; gap:10px; flex-wrap:wrap; background:var(--surface-1); border:1px solid var(--border); border-radius:12px; padding:12px 16px; margin-bottom:16px; }
      .proj-sim label { font-size:12.5px; font-weight:700; color:var(--text-primary); }
      .proj-sim input[type="number"] { width:90px; font-size:13.5px; font-family:inherit; padding:6px 9px; border:1px solid var(--border); border-radius:8px; background:var(--surface-1); color:var(--text-primary); }
      .proj-sim input:focus { outline:2px solid var(--brand-700); outline-offset:1px; }
      .proj-sim-hint { font-size:11.5px; color:var(--text-muted); }
      .proj-sim button { font-family:inherit; font-size:12px; font-weight:600; background:var(--brand-tint-bg); color:var(--brand-tint-fg); border:1px solid var(--border); border-radius:8px; padding:6px 12px; cursor:pointer; }
      .proj-sim button:hover { background:var(--border-soft); }
      .pat-hero { background:var(--surface-1); border:1px solid var(--border); border-radius:14px; padding:16px 20px; box-shadow:var(--shadow); margin-bottom:14px; }
      .pat-hero-top { display:flex; align-items:baseline; justify-content:space-between; gap:14px; flex-wrap:wrap; margin-bottom:10px; }
      .pat-hero h3 { font-size:14.5px; font-weight:700; margin:0; }
      .pat-quando { font-size:20px; font-weight:700; color:var(--brand-700); }
      .pat-quando span { font-size:11.5px; font-weight:500; color:var(--text-secondary); margin-left:6px; }
      .pat-quando span + span { display:block; margin-left:0; margin-top:2px; text-align:right; }
      .pat-barra { position:relative; height:12px; border-radius:6px; background:var(--grid); overflow:hidden; margin:4px 0 7px; }
      .pat-barra span { display:block; height:100%; border-radius:6px; background:var(--brand-700); }
      .pat-legenda { display:flex; justify-content:space-between; gap:10px; font-size:11.5px; color:var(--text-muted); }
      .pat-legenda b { color:var(--text-primary); }
      .pat-tag { display:inline-block; font-size:10px; font-weight:700; letter-spacing:.02em; color:var(--brand-900); background:var(--brand-tint-bg); border:1px solid var(--border-soft); border-radius:5px; padding:1px 6px; }
      .pat-topo { color:var(--good); font-weight:700; }
      .pat-sem { color:var(--text-muted); }
      .events-summary { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:18px; }
      .es-stat { background:var(--surface-1); border:1px solid var(--border); border-radius:12px; padding:12px 18px; box-shadow:var(--shadow); }
      .es-value { font-size:20px; font-weight:700; }
      .es-label { font-size:11.5px; color:var(--text-secondary); margin-top:2px; }
      .events-card { background:var(--surface-1); border:1px solid var(--border); border-radius:14px; padding:18px 20px; box-shadow:var(--shadow); margin-bottom:14px; }
      .events-card h3 { font-size:14.5px; font-weight:700; margin:0 0 14px; }
      table.events-table { width:100%; border-collapse:collapse; font-size:13px; }
      table.events-table th { text-align:left; font-size:11px; text-transform:uppercase; letter-spacing:.03em; color:var(--text-secondary); font-weight:700; padding:0 10px 8px; border-bottom:1px solid var(--border); }
      table.events-table td { padding:9px 10px; border-bottom:1px solid var(--grid); }
      table.events-table tbody tr:hover { background:var(--brand-tint-bg); }
      table.events-table .ev-name { font-weight:600; color:var(--text-primary); }
      table.events-table .ev-user { font-size:11px; color:var(--text-muted); margin-left:4px; }
      table.events-table td.ev-num { text-align:right; font-weight:700; font-variant-numeric:tabular-nums; }
      .cm-tabela th, .cm-tabela td { padding:6px 8px; font-size:12px; white-space:nowrap; }
      .cm-tabela th.cm-y, .cm-tabela td.cm-y { position:sticky; left:0; z-index:1; background:var(--surface-1); box-shadow:1px 0 0 var(--grid); text-align:left; }
      .cm-tabela tbody tr:hover td.cm-y { background:var(--brand-tint-bg); }
      .cm-tabela th.cm-c, .cm-tabela td.cm-c { text-align:right; font-size:10px; color:var(--text-muted); font-weight:500; padding-left:2px; padding-right:6px; background:var(--surface-2); }
      .cm-tabela .cm-proj { color:var(--text-muted); font-weight:500; }
      .cm-tabela .cm-ep { font-size:9.5px; font-weight:500; color:var(--text-muted); text-transform:none; letter-spacing:0; }
      .cm-tabela .cm-tag { font-size:9px; font-weight:700; color:var(--brand-700); margin-left:5px; }
      .cm-tabela tr.cm-sep td { border-top:2px solid var(--border); }
      .cm-tabela tr.cm-forte td { font-weight:700; }
      #comOutras input.com-in { width:86px; font-family:inherit; font-size:12.5px; text-align:right; padding:4px 7px; border:1px solid var(--border); border-radius:7px; background:var(--surface-1); color:var(--text-primary); font-variant-numeric:tabular-nums; }
      #comOutras input.com-in:focus { outline:2px solid var(--brand-700); outline-offset:1px; }
      #comOutras td { padding-top:5px; padding-bottom:5px; }
      .dnm-bar { display:flex; align-items:center; gap:12px; flex-wrap:wrap; font-size:11.5px; color:var(--text-muted); margin-bottom:12px; }
      .dnm-bar button { font-family:inherit; font-size:11.5px; font-weight:600; background:var(--brand-tint-bg); color:var(--brand-tint-fg); border:1px solid var(--border); border-radius:8px; padding:5px 11px; cursor:pointer; }
      .dnm-bar b { color:var(--text-primary); }
      .dnm-tooltip { position:fixed; pointer-events:none; background:var(--tooltip-bg); color:var(--tooltip-text); font-size:12px; padding:6px 10px; border-radius:8px; white-space:nowrap; transform:translate(-50%,-100%); z-index:100; }
    `}</style>
  );
}
