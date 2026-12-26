import type { AcontecimentoCalendario } from "./calendario-consultor";
import { uuidOnboarding } from "./onboarding-tp";
export interface DetalhesCalendario {
  id: string; descricao: string; responsavel: string; local: string; formato: "" | "online" | "presencial" | "hibrido";
  revisao: number; atualizadoEm: string; idPedido: string;
}
export type PedidoDetalhesCalendario = Omit<DetalhesCalendario, "atualizadoEm">;
export class ErroDetalhesCalendario extends Error { constructor(mensagem: string, public status = 400) { super(mensagem); } }
/** Um encontro de vários dias tem os mesmos detalhes na grelha, lista e pesquisa. */
export function idDetalhesCalendario(a: Pick<AcontecimentoCalendario, "id" | "idCalendario">): string {
  const encontro = /^(?:equipa|presencial)-2027-(\d{2}-\d{2})(?:-\d{4}-\d{2}-\d{2})?$/.exec(a.id);
  return encontro ? `encontro-2027-${encontro[1]}` : a.idCalendario ?? a.id;
}
export function validarPedidoDetalhesCalendario(valor: unknown): PedidoDetalhesCalendario {
  const v = valor as Record<string, unknown> | null;
  if (!v || Array.isArray(v) || typeof v.id !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(v.id) || !uuidOnboarding(v.idPedido)
    || !Number.isSafeInteger(v.revisao) || Number(v.revisao) < 0) throw new ErroDetalhesCalendario("Atualiza a atividade antes de guardar os detalhes.");
  if (["inicio", "fim", "comecaEm", "terminaEm", "url", "webinarId", "destinatarios", "inscrito"].some(k => k in v)) throw new ErroDetalhesCalendario("Datas, acessos, destinatários e inscrições são geridos na atividade original.");
  const campo = (id: string, max: number) => { if (typeof v[id] !== "string" || v[id].length > max) throw new ErroDetalhesCalendario(`Preenche ${id}, até ${max} caracteres.`); return v[id].trim(); };
  if (!["", "online", "presencial", "hibrido"].includes(String(v.formato))) throw new ErroDetalhesCalendario("Escolhe um formato válido.");
  return { id: v.id, descricao: campo("descricao", 4000), responsavel: campo("responsavel", 200), local: campo("local", 300), formato: v.formato as DetalhesCalendario["formato"], revisao: Number(v.revisao), idPedido: v.idPedido };
}
export function comDetalhesCalendario(a: AcontecimentoCalendario, d?: DetalhesCalendario): AcontecimentoCalendario {
  if (!d) return a;
  return { ...a, ...(d.descricao ? { descricao: d.descricao } : {}), ...(d.responsavel ? { responsavel: d.responsavel } : {}),
    ...(d.local ? { local: d.local } : {}), ...(d.formato ? { formato: d.formato } : {}), detalhesRevisao: d.revisao, detalhesAtualizadosEm: d.atualizadoEm };
}
