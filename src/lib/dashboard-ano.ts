import type { DadosCoreRank } from "../../app/admin/dashboard-negocio/core-rank-cliente";
import type { DadosIncentivos } from "../../app/admin/dashboard-negocio/incentivos-cliente";
import type { DadosLinhaDireta } from "../../app/admin/dashboard-negocio/linha-direta-cliente";
import type { DadosMapas } from "../../app/admin/dashboard-negocio/mapas-cliente";

/**
 * Passagem de ano do Dashboard Negócio. Na primeira atualização de um ano novo
 * fecha-se dezembro com o mês completo, arquiva-se o ano (`ano_<ano>_<chave>`)
 * e só depois se abre o seguinte. Funções puras, sem base de dados.
 */
export const SEPARADORES_ANUAIS = ["mapas", "linha_direta", "incentivos", "core_rank"] as const;
export type SeparadorAnual = (typeof SEPARADORES_ANUAIS)[number];
export const chaveArquivoAno = (ano: number, separador: string) => `ano_${ano}_${separador}`;

export interface EstadoAnual {
  mapas: DadosMapas | null;
  linha_direta: DadosLinhaDireta | null;
  incentivos: DadosIncentivos | null;
  core_rank: DadosCoreRank | null;
}
const zeros = () => Array<number>(12).fill(0);

/** Os snapshots gravados até 2026 tinham o ano no nome dos campos. */
export function normalizarMapas(valor: unknown): DadosMapas | null {
  if (!valor || typeof valor !== "object") return null;
  const dados = structuredClone(valor) as DadosMapas & { pat_meses_2026?: number };
  for (const [chave, m] of Object.entries(dados.metrics)) {
    const { ytd_2026, ytd_2025, last_month_2026, last_month_2025, projection_values: _projecao, ...resto } =
      m as unknown as Record<string, unknown>;
    dados.metrics[chave] = {
      ytd_atual: ytd_2026, ytd_anterior: ytd_2025, mes_atual: last_month_2026, mes_anterior: last_month_2025, ...resto,
    } as unknown as DadosMapas["metrics"][string];
  }
  const { pat_meses_2026, ...resto } = dados;
  return { ...resto, pat_meses: resto.pat_meses ?? pat_meses_2026 ?? 0 };
}

export const anoDosMapas = (dados: Pick<DadosMapas, "years_recent">): number => dados.years_recent.at(-1)!;
/** «31 de Dezembro de 2026» → 2026 */
export const anoDoTexto = (ate: string): number => Number(/\d{4}$/.exec(ate.trim())?.[0] ?? NaN);

/** Datas a calcular: o fecho de cada ano por fechar e, por fim, hoje. */
export function referenciasAno(anoGuardado: number | null, hoje: string): string[] {
  const ano = Number(hoje.slice(0, 4)), datas: string[] = [];
  for (let a = anoGuardado ?? ano; a < ano; a++) datas.push(`${a}-12-31`);
  return [...datas, hoje];
}

/** Abre `ano` a partir do ano anterior já fechado. O histórico mensal nunca se apaga. */
export function abrirAno(fechado: EstadoAnual, ano: number): EstadoAnual {
  const { mapas, linha_direta: linha, incentivos, core_rank: core } = structuredClone(fechado);
  if (mapas) {
    mapas.years_recent = [...mapas.years_recent, ano].slice(-3);
    // A base das projeções passa a ser o último ano completo.
    mapas.projection_years = Array.from({ length: 6 }, (_, i) => ano - 1 + i);
    for (const m of Object.values(mapas.metrics)) {
      m.monthly_recent[String(ano)] = zeros();
      Object.assign(m, { ytd_atual: 0, ytd_anterior: 0, mes_atual: 0, mes_anterior: 0, delta_pct: null });
    }
    mapas.com_outras[String(ano)] ??= zeros();
    for (const l of mapas.pat_linhas) { l.aAnterior = l.a; l.a = 0; }
    Object.assign(mapas, { ytd_through_idx: 0, ytd_partial_day: 0, pat_meses: 0 });
  }
  if (linha) {
    linha.meses = []; linha.geral = [];
    for (const l of linha.linhas) l.m = [];
    for (const a of linha.anos) delete a.parcial;
    linha.anos.push({ ano, diretos: 0, geral: 0, eq: 0, pessoais: 0, parcial: true });
    for (const h of linha.hist) h.v = linha.anos.map((_, i) => h.v[i] ?? 0);
  }
  // Os incentivos e o Core Rank de 2026 não continuam (31/12/2026): ficam no arquivo
  // e o ano novo abre em pausa, até haver regras novas.
  if (incentivos) Object.assign(incentivos, { emPausa: true, linhas: [], escaloes: {}, anualFat: [], anualDir: [] });
  if (core) {
    Object.assign(core, { emPausa: true, meses: [], consultores: [] });
  }
  return { mapas, linha_direta: linha, incentivos, core_rank: core };
}

/**
 * Fator de crescimento que está a acontecer: média das métricas com comparação no
 * mesmo período do ano anterior. Sem nenhuma, usa o crescimento dos dois últimos anos completos.
 */
export function fatorAtual(dados: Pick<DadosMapas, "metrics" | "years_recent">): { fator: number; metricas: string[]; anoCompleto: boolean } {
  const ano = anoDosMapas(dados), lista = Object.values(dados.metrics);
  const total = (m: DadosMapas["metrics"][string], a: number) => (m.monthly_recent[String(a)] ?? []).reduce((s, v) => s + v, 0);
  const media = (itens: { label: string; c: number | null }[], anoCompleto: boolean) => {
    const validos = itens.filter((i): i is { label: string; c: number } => i.c !== null && Number.isFinite(i.c));
    return validos.length ? { fator: Math.round((1 + validos.reduce((s, i) => s + i.c, 0) / validos.length / 100) * 100) / 100, metricas: validos.map((i) => i.label), anoCompleto } : null;
  };
  return media(lista.map((m) => ({ label: m.label, c: m.delta_pct })), false)
    ?? media(lista.map((m) => ({ label: m.label, c: total(m, ano - 2) > 0 ? (total(m, ano - 1) / total(m, ano - 2) - 1) * 100 : null })), true)
    ?? { fator: 1, metricas: [], anoCompleto: true };
}

/** Crescimento pretendido por ano (1.7 = +70%), em dashboard_config.objetivos_negocio. */
export type ObjetivosNegocio = Record<string, number>;
