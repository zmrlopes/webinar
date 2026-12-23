import type { SeccaoNovaArea } from "./consultor-navegacao";

export const META_INICIAL_ONBOARDING = 10_000;
export const META_ONBOARDING = 15_000;
export const TAREFAS_ONBOARDING = [
  { id: "guiao-integracao", titulo: "Preparar a reunião de integração", texto: "Revê o guião abaixo e combina os teus objetivos com o upline." },
  { id: "formacao-reservas", titulo: "Fazer a formação prática de reservas", texto: "Vê os tutoriais e esclarece as dúvidas antes de preparar uma reserva.", destino: "formacoes-gravadas" },
  { id: "operadores", titulo: "Praticar a pesquisa de operadores", texto: "Escolhe um destino e confirma os operadores e as regras aplicáveis.", destino: "operadores" },
  { id: "proposta", titulo: "Preparar uma primeira proposta", texto: "Prepara as opções de viagem e revê-as com o teu upline.", destino: "propostas" },
  { id: "follow-up", titulo: "Combinar o follow-up da proposta", texto: "Define com o cliente quando voltam a falar e regista o próximo passo." },
] as const satisfies readonly { id: string; titulo: string; texto: string; destino?: SeccaoNovaArea }[];
export type TarefaOnboarding = typeof TAREFAS_ONBOARDING[number]["id"];
export type PapelOnboarding = "tp" | "upline" | "admin";
export interface PontoSituacao { duvidas: string; bloqueios: string; proximosPassos: string; pedirApoio: boolean }
export type PedidoOnboarding =
  | { acao: "tarefa"; idPedido: string; tarefa: TarefaOnboarding; concluido: boolean }
  | { acao: "registo"; idPedido: string; registoId: string; versao: number; ponto: PontoSituacao };
export interface EventoOnboarding {
  id: string; ordem: number; ordemInicial?: number; em: string; autor: { email: string; nome: string; papel: PapelOnboarding };
  pedido: PedidoOnboarding;
}
export interface DadosOnboarding {
  conta: { email: string; nome: string; inicio: string | null; upline: string | null; faturacao: number | null; fichaAtualizadaEm: string | null };
  papel: PapelOnboarding; atorEmail: string;
  feitos: number[]; tarefas: TarefaOnboarding[]; ultimoPontoTP: EventoOnboarding | null;
  eventos: EventoOnboarding[]; proximoCursor: number | null;
}
export class ErroOnboarding extends Error { constructor(mensagem: string, public status = 400) { super(mensagem); } }
export function uuidOnboarding(valor: unknown): valor is string { return typeof valor === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(valor); }
export function validarPedidoOnboarding(valor: unknown): PedidoOnboarding {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) throw new ErroOnboarding("Pedido inválido.");
  const v = valor as Record<string, unknown>;
  if (!uuidOnboarding(v.idPedido)) throw new ErroOnboarding("Identificador do pedido inválido. Atualiza a página.");
  if (["faturacao", "vendas", "reservas", "inicio", "autor", "papel"].some(c => c in v)) throw new ErroOnboarding("A faturação, a data de entrada e as permissões vêm dos dados importados.");
  if (v.acao === "tarefa") {
    if (!TAREFAS_ONBOARDING.some(t => t.id === v.tarefa) || typeof v.concluido !== "boolean") throw new ErroOnboarding("Escolhe uma tarefa válida.");
    return { acao: "tarefa", idPedido: v.idPedido, tarefa: v.tarefa as TarefaOnboarding, concluido: v.concluido };
  }
  if (v.acao !== "registo" || !uuidOnboarding(v.registoId) || !Number.isSafeInteger(v.versao) || Number(v.versao) < 1) throw new ErroOnboarding("Registo inválido.");
  const p = v.ponto as Record<string, unknown> | undefined;
  if (!p || typeof p !== "object" || Array.isArray(p) || typeof p.pedirApoio !== "boolean") throw new ErroOnboarding("Preenche o ponto de situação.");
  const campo = (chave: string) => {
    if (typeof p[chave] !== "string" || p[chave].length > 2000) throw new ErroOnboarding("Cada campo pode ter até 2.000 caracteres.");
    return p[chave].trim();
  };
  const ponto = { duvidas: campo("duvidas"), bloqueios: campo("bloqueios"), proximosPassos: campo("proximosPassos"), pedirApoio: p.pedirApoio };
  if (!ponto.duvidas && !ponto.bloqueios && !ponto.proximosPassos && !ponto.pedirApoio) throw new ErroOnboarding("Regista uma dúvida, um bloqueio ou o próximo passo.");
  return { acao: "registo", idPedido: v.idPedido, registoId: v.registoId, versao: Number(v.versao), ponto };
}
/** A ausência de dados é distinta de zero. Não soma a equipa nem usa valores declarados nos check-ins. */
export function faturacaoOnboarding(valor: unknown): number | null {
  if (valor === null || valor === undefined || (typeof valor === "string" && !valor.trim())) return null;
  const n = typeof valor === "number" || typeof valor === "string" ? Number(valor) : NaN;
  return Number.isFinite(n) && Math.abs(n) <= 1e12 ? Math.round(n * 100) / 100 : null;
}
export function progressoOnboarding(faturacao: number | null) {
  return { inicialAtingida: faturacao !== null && faturacao >= META_INICIAL_ONBOARDING,
    metaAtingida: faturacao !== null && faturacao >= META_ONBOARDING,
    percentagem: faturacao === null ? null : Math.max(0, Math.min(100, faturacao / META_ONBOARDING * 100)),
    faltam: faturacao === null ? null : Math.max(0, Math.round((META_ONBOARDING - faturacao) * 100) / 100) };
}
