import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";

export const CHAVE_DEMO_NOVO_TP = `dashboard2027:demo-novo-tp:${demo}:v1`;
export interface SimulacaoNovoTP { ativo: true; email: typeof demo; desde: string; em: string; arquivo: string }
/** A marca só pode afetar a conta de demonstração; não altera os valores MyOffice. */
export function simulacaoNovoTP(email: string, valor: unknown): SimulacaoNovoTP | null {
  if (email !== demo || !valor || typeof valor !== "object") return null;
  const v = valor as Partial<SimulacaoNovoTP>;
  return v.ativo === true && v.email === demo && typeof v.desde === "string" && /^20\d\d-\d\d-\d\d$/.test(v.desde)
    && typeof v.em === "string" && Number.isFinite(Date.parse(v.em)) && typeof v.arquivo === "string" ? v as SimulacaoNovoTP : null;
}
/** Expressão constante, usada dentro das consultas privadas já autorizadas. */
export const SQL_DEMO_NOVO_TP = `(select valor from dashboard_config where chave = '${CHAVE_DEMO_NOVO_TP}')`;

export function contaInicialDemo<T extends { simulacao?: unknown }>(email: string, conta: T) {
  const simulacao = simulacaoNovoTP(email, conta.simulacao);
  return { conta: simulacao ? { ...conta, vendas: "0", pontos: "0", nivel: "JUNIOR", inicio: simulacao.desde,
    data_registo: simulacao.desde, atualizado_em: new Date(simulacao.em) } : conta, simulacao };
}
