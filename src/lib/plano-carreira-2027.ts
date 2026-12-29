import { ESCADA_PATAMARES, indicePatamar } from "./patamares-carreira";

export const INICIO_PLANO_2027 = "2027-01-01";
export const TAXAS_DIRETAS_2026 = [30, 31, 33, 37, 42, 46, 49, 50, 50, 50, 50] as const;
export const TAXAS_DIRETAS_2027 = [60, 61, 63, 67, 72, 76, 79, 80, 80, 80, 80] as const;
export const DIFERENCIAIS_CARREIRA = [0, 1, 3, 7, 12, 16, 19, 20, 20, 20, 20] as const;
export const NIVEIS_COMERCIAIS = [
  { id: "sem", nome: "Sem qualificação comercial", pontos: 0, percentagem: null },
  { id: "especialista", nome: "Especialista", pontos: 400, percentagem: 70 },
  { id: "pro", nome: "Especialista Pro", pontos: 750, percentagem: 72 },
  { id: "elite", nome: "Especialista Elite", pontos: 1250, percentagem: 75 },
] as const;
export type CategoriaComercial = typeof NIVEIS_COMERCIAIS[number]["id"];
export interface PerfilPlano2027 {
  patamar: string | null; pontosCarreira: number | null; ativo: boolean | null; atualizadoEm: string | null;
  inicioCiclo: null; pontosPropriosCiclo: null; categoriaComercialVigente: null;
}
export const TABELA_CARREIRA_2027 = ESCADA_PATAMARES.map((p, i) => ({ ...p, anterior: TAXAS_DIRETAS_2026[i]!, direta: TAXAS_DIRETAS_2027[i]! }));
const centimos = (valor: number) => Math.round((valor + Number.EPSILON) * 100) / 100;
function numero(v: number, max = 1e12) { if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > max) throw Error("Indica um valor válido, igual ou superior a zero."); return v; }
export function diaPlanoValido(dia: string) { return /^\d{4}-\d{2}-\d{2}$/.test(dia) && Number.isFinite(Date.parse(dia)) && new Date(dia).toISOString().slice(0, 10) === dia; }
export function somarDiasPlano(dia: string, n: number) {
  if (!diaPlanoValido(dia) || !Number.isInteger(n)) throw Error("Indica uma data válida.");
  return new Date(Date.parse(dia) + n * 86400000).toISOString().slice(0, 10);
}
export function aniversarioRenovacao(dia: string, anos: number) {
  if (!diaPlanoValido(dia) || !Number.isInteger(anos) || anos < 0 || anos > 6) throw Error("Indica uma data de renovação válida.");
  const [ano, mes, d] = dia.split("-").map(Number) as [number, number, number];
  const ultimo = new Date(Date.UTC(ano + anos, mes, 0)).getUTCDate();
  return `${ano + anos}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}
export function qualificarViaComercial(pontos: number | null): CategoriaComercial | null {
  if (pontos === null) return null;
  numero(pontos);
  return pontos >= 1250 ? "elite" : pontos >= 750 ? "pro" : pontos >= 400 ? "especialista" : "sem";
}
export function percentagemPatamar(patamar: string | null, dataReserva: string): number | null {
  if (!diaPlanoValido(dataReserva)) throw Error("Indica a data em que a reserva foi feita.");
  const i = indicePatamar(patamar);
  return i < 0 ? null : (dataReserva < INICIO_PLANO_2027 ? TAXAS_DIRETAS_2026[i]! : TAXAS_DIRETAS_2027[i]!);
}
export function percentagemDiretaPlano(patamar: string | null, dataReserva: string, categoria: CategoriaComercial | null): number | null {
  const base = percentagemPatamar(patamar, dataReserva);
  if (base === null || dataReserva < INICIO_PLANO_2027 || indicePatamar(patamar) < 3) return base;
  if (categoria === null) return base >= 75 ? base : null;
  const nivel = NIVEIS_COMERCIAIS.find(n => n.id === categoria);
  if (!nivel) throw Error("Escolhe uma qualificação comercial válida.");
  return Math.max(base, nivel.percentagem ?? base);
}
export function comissaoDiretaPlano(vendas: number | null, margemPercentual: number, percentagem: number | null): number | null {
  numero(margemPercentual, 100);
  if (vendas !== null) numero(vendas);
  if (percentagem !== null) numero(percentagem, 100);
  return vendas === null || percentagem === null ? null : centimos(vendas * margemPercentual / 100 * percentagem / 100);
}
export function objetivoComissaoPlano2027(objetivo: number | null, margem: number, percentagem: number | null, bonusElegiveis: number | null = 0) {
  numero(margem, 100); if (objetivo !== null) numero(objetivo); if (percentagem !== null) numero(percentagem, 100);
  if (bonusElegiveis !== null && (!Number.isSafeInteger(bonusElegiveis) || bonusElegiveis < 0 || bonusElegiveis > 100000)) throw Error("Indica uma quantidade inteira de bónus elegíveis.");
  if (objetivo === null || bonusElegiveis === null) return null;
  const bonus = bonusElegiveis * 50, emVendas = Math.max(0, objetivo - bonus), taxa = percentagem === null ? null : margem / 100 * percentagem / 100;
  const centimosNecessarios = taxa === null || taxa === 0 ? null : emVendas / taxa * 100;
  const inteiro = centimosNecessarios === null ? 0 : Math.round(centimosNecessarios);
  const pvp = emVendas === 0 ? 0 : centimosNecessarios === null ? null : (inteiro > 0 && Math.abs(centimosNecessarios - inteiro) <= Number.EPSILON * Math.max(1, Math.abs(centimosNecessarios)) * 4 ? inteiro : Math.ceil(centimosNecessarios)) / 100;
  if (pvp !== null) numero(pvp);
  return { bonus, objetivoVendas: emVendas, vendasNecessarias: pvp };
}
/** Um TP/canal sem patamares intermédios: a via comercial não entra no diferencial. */
export function diferencialPatamares(patamar: string | null, patamarCanal: string | null) {
  const a = indicePatamar(patamar), b = indicePatamar(patamarCanal);
  return a < 0 || b < 0 ? null : Math.max(0, DIFERENCIAIS_CARREIRA[a]! - DIFERENCIAIS_CARREIRA[b]!);
}
export function simularCiclosComerciais({ inicio, patamar, vendas, margem, fator, pontos, categoriaInicial = "sem", renovacoes }: {
  inicio: string; patamar: string | null; vendas: number | null; margem: number; fator: number; pontos: (number | null)[]; categoriaInicial?: CategoriaComercial | null; renovacoes?: string[];
}) {
  if (!diaPlanoValido(inicio) || inicio < INICIO_PLANO_2027) throw Error("O cenário do novo plano começa a partir de 1 de janeiro de 2027.");
  numero(fator, 10); numero(margem, 100); if (vendas !== null) numero(vendas);
  if (pontos.length < 1 || pontos.length > 6) throw Error("Simula entre um e seis ciclos.");
  if (renovacoes && (renovacoes.length !== pontos.length + 1 || renovacoes[0] !== inicio || renovacoes.some((d, i) => !diaPlanoValido(d) || i > 0 && (Date.parse(d) <= Date.parse(renovacoes[i - 1]!) || (Date.parse(d) - Date.parse(renovacoes[i - 1]!)) / 86400000 < 365 || (Date.parse(d) - Date.parse(renovacoes[i - 1]!)) / 86400000 > 366)))) throw Error("As renovações do cenário devem ser anuais, em datas válidas e consecutivas.");
  let categoria = categoriaInicial;
  return pontos.map((p, i) => {
    const de = renovacoes?.[i] ?? somarDiasPlano(inicio, i * 365), proxima = renovacoes?.[i + 1] ?? somarDiasPlano(de, 365), ate = somarDiasPlano(proxima, -1);
    const porPontos = qualificarViaComercial(p), indice = indicePatamar(patamar), elegivel = indice < 0 ? null : indice >= 3, seguinte = elegivel === null ? null : elegivel ? porPontos : "sem";
    const volume = vendas === null ? null : centimos(numero(vendas * fator ** i));
    const percentagem = percentagemDiretaPlano(patamar, de, categoria);
    const linha = { ciclo: i + 1, inicio: de, fim: ate, categoria: elegivel === null ? null : elegivel ? categoria : "sem", percentagem, vendas: volume, comissao: comissaoDiretaPlano(volume, margem, percentagem), pontos: p, seguinte };
    categoria = seguinte; return linha;
  });
}
export function janelasBonus2027(adesao: string) {
  if (!diaPlanoValido(adesao) || adesao < INICIO_PLANO_2027) throw Error("Indica uma adesão a partir de 1 de janeiro de 2027 para este cenário.");
  return { inicio: adesao, fimReservasTP: somarDiasPlano(adesao, 29), fimReservasPatrocinador: somarDiasPlano(adesao, 364) };
}
export function simularBonus2027(valores: { reservasTP30: number | null; reservasProprias365: number | null; checkoutsTP: number | null; checkoutsProprios: number | null }) {
  const campos = Object.values(valores); campos.forEach(v => { if (v !== null) numero(v); });
  if (campos.some(v => v === null)) return null;
  if (valores.checkoutsTP! > valores.reservasTP30! || valores.checkoutsProprios! > valores.reservasProprias365!) throw Error("Os check-outs elegíveis não podem exceder as reservas da respetiva janela.");
  return valores.reservasTP30! >= 5000 && valores.reservasProprias365! >= 10000 && valores.checkoutsTP! >= 5000 && valores.checkoutsProprios! >= 10000 ? 50 : 0;
}
