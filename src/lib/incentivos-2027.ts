import { dataLisboa, somarDias } from "./core-rank";
import type { Periodo } from "./dashboard-sincronizar";
import { EMAIL_PAINEL_DEMONSTRACAO } from "./demo";

/** Com `false`, só a conta de teste vê os incentivos; a restante equipa continua a ver a frase. */
export const INCENTIVOS_2027_PUBLICADOS = false;
export const veIncentivos2027 = (email: string): boolean => INCENTIVOS_2027_PUBLICADOS || email.trim().toLowerCase() === EMAIL_PAINEL_DEMONSTRACAO;

export const ANO_INCENTIVOS = "2027";
/** Dias seguidos em que o MyOffice ainda pode registar reservas do fim de uma campanha. */
const DIAS_FECHO = 7;
const DIAS_JANELA = 30;

export type Medida =
  | { tipo: "novos-tps" | "arranque-30-dias" | "arranque-vendas" | "meses-seguidos" | "vendas-ano" | "cores"; meta: number }
  | { tipo: "arranque-reserva" | "arranque-duplica" | "core-30-dias" }
  | { tipo: "evento"; data: string };
export interface DefinicaoIncentivo {
  id: string; titulo: string; resumo: string; tipo: "vendas" | "novos-tps" | "ritmo-tps" | "bingo"; inicio: string; fim: string;
  escaloes: { meta: number; premio: string }[]; premio?: string; entrega: string; nota?: string;
  casas?: { id: string; titulo: string; medida: Medida }[][];
}
/** Os prémios e as metas vivem na base de dados privada: este repositório é público. */
export const CHAVE_DEFINICOES_INCENTIVOS = "incentivos:2027:definicoes:v1";
export const CHAVE_PROGRESSO_INCENTIVOS = "incentivos:2027:progresso:v1";

/** Valores por email, sempre vendas próprias do MyOffice. Quem não aparece numa recolha completa tem zero. */
export interface ProgressoIncentivos {
  atualizadoEm: string | null;
  ano: { ate: string; valores: Record<string, number> } | null;
  campanhas: Record<string, { ate: string; recolhidoEm: string; valores: Record<string, number> }>;
  /** Quem teve reservas em cada mês. */
  meses: Record<string, string[]>;
  /** Novos TPs que chegaram à meta ainda dentro dos primeiros 30 dias. */
  rapidos: string[];
  /** Vendas em 30 dias a contar de uma data, para os casos que a atualização não apanhou a tempo. */
  janelas: Record<string, Record<string, number>>;
}
export const progressoVazio = (): ProgressoIncentivos => ({ atualizadoEm: null, ano: null, campanhas: {}, meses: {}, rapidos: [], janelas: {} });
export const fimJanela = (inicio: string): string => somarDias(inicio, DIAS_JANELA - 1);

type Bruto = Record<string, { corpo: unknown; recebidoEm?: string }>;
interface Pessoa { user?: { username?: string; email?: string; creationDate?: string }; stats?: { sales?: number; bookings?: number } }

/** Devolve null se faltar alguma pessoa: um resultado parcial nunca substitui o anterior. */
function pessoasDe(bruto: Bruto, nome: string): Pessoa[] | null {
  const falhas = bruto.falhas?.corpo, paginas = Object.entries(bruto).filter(([k]) => k.startsWith(`${nome}:p`)).map(([, v]) => v.corpo as { list?: { content?: Pessoa[]; totalElements?: number } });
  const etiqueta = nome === "equipa" ? "Equipa:" : `Equipa ${nome.slice("equipa-".length)}:`;
  if (!paginas.length || (Array.isArray(falhas) && falhas.some(f => typeof f === "string" && f.startsWith(etiqueta)))) return null;
  const total = paginas[0]!.list?.totalElements, pessoas = new Map<string, Pessoa>();
  for (const p of paginas) for (const a of p.list?.content ?? []) if (a.user?.username) pessoas.set(a.user.username.trim().toLowerCase(), a);
  if (typeof total !== "number" || pessoas.size < total) return null;
  return [...pessoas.values()];
}
const emailDe = (p: Pessoa) => p.user?.email?.trim().toLowerCase() ?? "";
function vendasPorEmail(pessoas: Pessoa[]): Record<string, number> {
  const r: Record<string, number> = {};
  for (const p of pessoas) { const e = emailDe(p), v = Number(p.stats?.sales ?? 0); if (e && Number.isFinite(v) && v !== 0) r[e] = Math.round(((r[e] ?? 0) + v) * 100) / 100; }
  return r;
}

/** Períodos próprios das campanhas a pedir ao MyOffice, até uma semana depois do fim. */
export function periodosCampanhas(defs: DefinicaoIncentivo[], progresso: ProgressoIncentivos, hoje: string): Periodo[] {
  return defs.filter(d => d.tipo === "vendas" && !anual(d) && d.inicio <= hoje && !((progresso.campanhas[d.id]?.recolhidoEm ?? "") > somarDias(d.fim, DIAS_FECHO)))
    .map(d => ({ chave: `incentivo-${d.id}`, inicio: d.inicio, fim: d.fim < hoje ? d.fim : hoje }));
}
const anual = (d: DefinicaoIncentivo) => d.inicio === `${ANO_INCENTIVOS}-01-01` && d.fim === `${ANO_INCENTIVOS}-12-31`;

/** Junta uma recolha ao progresso guardado, sem perder o que a recolha não trouxe completo. */
export function juntarRecolha(bruto: Bruto, anterior: ProgressoIncentivos, defs: DefinicaoIncentivo[], hoje: string, agora: string): { progresso: ProgressoIncentivos; avisos: string[] } {
  const p = structuredClone(anterior), avisos: string[] = [];
  const periodos = ((bruto.plano?.corpo as { periodos?: Periodo[] } | undefined)?.periodos ?? []);
  let mudou = false;
  for (const periodo of periodos) {
    const mes = new RegExp(`^mes-(${ANO_INCENTIVOS}-\\d\\d)$`).exec(periodo.chave)?.[1];
    const campanha = defs.find(d => periodo.chave === `incentivo-${d.id}`), janela = /^incentivo-30d-(\d{4}-\d\d-\d\d)$/.exec(periodo.chave)?.[1];
    if (!mes && !campanha && !janela && periodo.chave !== `ano-${ANO_INCENTIVOS}`) continue;
    const pessoas = pessoasDe(bruto, `equipa-${periodo.chave}`);
    if (!pessoas) { avisos.push(`Incentivos (${campanha?.titulo ?? periodo.chave}): recolha incompleta; mantêm-se os últimos valores.`); continue; }
    mudou = true;
    if (mes) p.meses[mes] = pessoas.filter(x => Number(x.stats?.bookings ?? 0) > 0 || Number(x.stats?.sales ?? 0) > 0).map(emailDe).filter(Boolean);
    else if (campanha) p.campanhas[campanha.id] = { ate: periodo.fim, recolhidoEm: hoje, valores: vendasPorEmail(pessoas) };
    else if (janela) p.janelas[janela] = vendasPorEmail(pessoas);
    else p.ano = { ate: periodo.fim, valores: vendasPorEmail(pessoas) };
  }
  const meta = metaArranque(defs), todos = meta === null ? null : pessoasDe(bruto, "equipa");
  if (todos && meta !== null) {
    const rapidos = new Set(p.rapidos);
    for (const x of todos) {
      const criado = Date.parse(x.user?.creationDate ?? ""); if (!Number.isFinite(criado)) continue;
      const registo = dataLisboa(new Date(criado));
      if (registo.startsWith(ANO_INCENTIVOS) && hoje <= fimJanela(registo) && Number(x.stats?.sales ?? 0) >= meta && emailDe(x)) rapidos.add(emailDe(x));
    }
    p.rapidos = [...rapidos].sort();
  }
  if (mudou) p.atualizadoEm = agora;
  return { progresso: p, avisos };
}
export function metaArranque(defs: DefinicaoIncentivo[]): number | null {
  for (const c of defs.flatMap(d => d.casas?.flat() ?? [])) if (c.medida.tipo === "arranque-30-dias") return c.medida.meta;
  return null;
}

export interface NovoTP { registo: string; vendas: number; trouxe: boolean; rapido: boolean | null }
/** Tudo o que se sabe de um só TP. Um valor null é «por atualizar», nunca zero. */
export interface EntradasTP {
  atualizadoEm: string | null; ate: string | null; vendasAno: number | null; campanhas: Record<string, { ate: string; valor: number }>;
  meses: Record<string, boolean>; novos: NovoTP[]; cores: { completo: boolean; em30Dias: boolean | null }[];
}
export type EstadoIncentivo = "fechado" | "aberto" | "terminado";
export interface VistaCasa { id: string; titulo: string; feita: boolean; valor: number | null; meta: number; unidade: "eur" | "num"; nota: string | null }
export interface VistaIncentivo {
  id: string; titulo: string; resumo: string; tipo: DefinicaoIncentivo["tipo"]; estado: EstadoIncentivo; inicio: string; fim: string; ate: string | null;
  unidade: "eur" | "tps"; valor: number | null; entrega: string; nota: string | null; premio: string | null;
  escaloes: { meta: number; premio: string; atingido: boolean }[]; proximo: { meta: number; premio: string; falta: number; percentagem: number } | null;
  casas: VistaCasa[][] | null;
}
export interface VistaIncentivos { hoje: string; atualizadoEm: string | null; exemplo: boolean; podeVerExemplo: boolean; incentivos: VistaIncentivo[] }

/** O maior número de novos TPs em 30 dias seguidos. */
export function melhorRitmo(datas: string[]): number {
  return datas.reduce((melhor, inicio) => Math.max(melhor, datas.filter(d => d >= inicio && d <= fimJanela(inicio)).length), 0);
}
export function mesesSeguidos(meses: Record<string, boolean>): number {
  let atual = 0, melhor = 0;
  for (let m = 1; m <= 12; m++) { atual = meses[`${ANO_INCENTIVOS}-${String(m).padStart(2, "0")}`] ? atual + 1 : 0; melhor = Math.max(melhor, atual); }
  return melhor;
}

function verCasa(casa: { id: string; titulo: string; medida: Medida }, e: EntradasTP, hoje: string): VistaCasa {
  const m = casa.medida, vista = (valor: number | null, meta: number, unidade: "eur" | "num" = "num", nota: string | null = null): VistaCasa =>
    ({ id: casa.id, titulo: casa.titulo, valor, meta, unidade, feita: valor !== null && valor >= meta, nota: valor === null && !nota ? "Por atualizar" : nota });
  const existe = (sim: boolean) => vista(sim ? 1 : 0, 1);
  switch (m.tipo) {
    case "novos-tps": return vista(e.novos.length, m.meta);
    case "arranque-reserva": return existe(e.novos.some(n => n.vendas > 0));
    case "arranque-duplica": return existe(e.novos.some(n => n.trouxe));
    case "arranque-vendas": return vista(Math.max(0, ...e.novos.map(n => n.vendas)), m.meta, "eur");
    case "arranque-30-dias": return e.novos.some(n => n.rapido) ? vista(1, 1) : e.novos.some(n => n.rapido === null) ? vista(null, 1, "num", "A confirmar na próxima atualização") : vista(0, 1);
    case "meses-seguidos": return Object.keys(e.meses).length ? vista(mesesSeguidos(e.meses), m.meta) : vista(null, m.meta);
    case "vendas-ano": return vista(e.vendasAno, m.meta, "eur");
    case "cores": return vista(e.cores.filter(c => c.completo).length, m.meta);
    case "core-30-dias": return e.cores.some(c => c.em30Dias) ? vista(1, 1) : e.cores.some(c => c.em30Dias === null) ? vista(null, 1, "num", "A confirmar na próxima atualização") : vista(0, 1);
    case "evento": return vista(null, 1, "num", m.data > hoje ? "Ainda por realizar" : "Presença por confirmar");
  }
}

export function montarIncentivos(defs: DefinicaoIncentivo[], e: EntradasTP, hoje: string): VistaIncentivo[] {
  const ordem = { aberto: 0, fechado: 1, terminado: 2 } as const;
  return defs.map((d): VistaIncentivo => {
    const estado: EstadoIncentivo = hoje < d.inicio ? "fechado" : hoje > d.fim ? "terminado" : "aberto";
    const campanha = e.campanhas[d.id], casas = d.casas?.map(linha => linha.map(c => verCasa(c, e, hoje))) ?? null;
    const valor = estado === "fechado" ? null : d.tipo === "vendas" ? (anual(d) ? e.vendasAno : campanha?.valor ?? null)
      : d.tipo === "novos-tps" ? e.novos.length : d.tipo === "ritmo-tps" ? melhorRitmo(e.novos.map(n => n.registo)) : casas?.flat().filter(c => c.feita).length ?? null;
    const escaloes = [...d.escaloes].sort((a, b) => a.meta - b.meta).map(x => ({ ...x, atingido: valor !== null && valor >= x.meta }));
    const seguinte = escaloes.find(x => !x.atingido);
    return { id: d.id, titulo: d.titulo, resumo: d.resumo, tipo: d.tipo, estado, inicio: d.inicio, fim: d.fim, ate: d.tipo === "vendas" && !anual(d) ? campanha?.ate ?? null : e.ate,
      unidade: d.tipo === "vendas" ? "eur" : "tps", valor, entrega: d.entrega, nota: d.nota ?? null, premio: d.premio ?? null, escaloes, casas,
      proximo: seguinte ? { meta: seguinte.meta, premio: seguinte.premio, falta: Math.max(0, seguinte.meta - (valor ?? 0)), percentagem: Math.max(0, Math.min(100, (valor ?? 0) / seguinte.meta * 100)) } : null };
  }).sort((a, b) => ordem[a.estado] - ordem[b.estado] || a.fim.localeCompare(b.fim) || a.inicio.localeCompare(b.inicio));
}

/** Valores inventados, só para a conta de teste ver as barras a andar. Nunca se guardam. */
export const HOJE_EXEMPLO = "2027-01-20";
export function entradasExemplo(defs: DefinicaoIncentivo[]): EntradasTP {
  const novo = (registo: string, vendas: number, trouxe = false, rapido = false): NovoTP => ({ registo, vendas, trouxe, rapido });
  return { atualizadoEm: "2027-01-20T09:00:00Z", ate: HOJE_EXEMPLO, vendasAno: 71_300,
    campanhas: Object.fromEntries(defs.filter(d => d.tipo === "vendas" && !anual(d) && d.inicio <= HOJE_EXEMPLO).map(d => [d.id, { ate: HOJE_EXEMPLO, valor: 62_400 }])),
    meses: { "2027-01": true }, novos: [novo("2027-01-04", 6_200, true, true), novo("2027-01-09", 1_850), novo("2027-01-15", 0), novo("2027-01-18", 0)], cores: [{ completo: true, em30Dias: true }] };
}
