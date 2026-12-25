import { dataLisboa, somarDias, TAREFAS_CORE, type EstadoTarefa } from "./core-rank";
import { uuidOnboarding, type PapelOnboarding } from "./onboarding-tp";

export const DIAS_PERCURSO_CORE = 60;
export const META_VENDAS_PERCURSO_CORE = 5_000;
export const META_TPS_PERCURSO_CORE = 2;
export const CAMPOS_CHECKIN_CORE = [
  ["contactos", "Contactos"], ["convites", "Convites"], ["sessoes", "Sessões assistidas"],
  ["followups", "Follow-ups"], ["propostas", "Propostas"], ["reservas", "Reservas"],
  ["vendas", "Vendas declaradas (€)"], ["novosTPs", "Novos TPs declarados"],
] as const;
export type AtividadeCheckinCore = Record<typeof CAMPOS_CHECKIN_CORE[number][0], number | null>;
export interface CheckinPercursoCore {
  dia: string; atividade: AtividadeCheckinCore; tarefas: Record<string, EstadoTarefa>; duvidas: string; bloqueios: string; proximosPassos: string; pedirApoio: boolean;
}
export type PedidoPercursoCore =
  | { acao: "iniciar"; idPedido: string; anteriorId: string | null }
  | { acao: "registo"; idPedido: string; percursoId: string; registoId: string; versao: number; ponto: CheckinPercursoCore };
export interface ResultadosPercursoCore {
  inicio: string; fim: string; vendas: number; novosTPs: number | null; atualizadoEm: string;
}
export interface EventoPercursoCore {
  id: string; percursoId: string; ordem: number; ordemInicial: number; em: string;
  autor: { email: string; nome: string; papel: PapelOnboarding };
  pedido: PedidoPercursoCore | { acao: "resultados"; resultados: ResultadosPercursoCore };
}
export interface DadosPercursoCore {
  conta: { email: string; nome: string }; papel: PapelOnboarding; atorEmail: string; hoje: string;
  inicio: string | null; iniciadoEm: string | null; fim: string | null;
  resultados: ResultadosPercursoCore | null; ultimoCheckin: EventoPercursoCore | null;
  atividade: AtividadeCheckinCore; eventos: EventoPercursoCore[]; proximoCursor: number | null;
  tarefasFeitas: number; tarefasAvaliadas: number;
  percursoId: string | null; atualId: string | null; podeIniciar: boolean;
  percursos: { id: string; inicio: string; fim: string; estado: string }[];
}
export class ErroPercursoCore extends Error { constructor(mensagem: string, public status = 400) { super(mensagem); } }
export function diaValidoCore(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
}
export function atividadeVaziaCore(): AtividadeCheckinCore {
  return Object.fromEntries(CAMPOS_CHECKIN_CORE.map(([id]) => [id, null])) as AtividadeCheckinCore;
}
export function validarPedidoPercursoCore(valor: unknown): PedidoPercursoCore {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) throw new ErroPercursoCore("Pedido inválido.");
  const v = valor as Record<string, unknown>;
  if (!uuidOnboarding(v.idPedido)) throw new ErroPercursoCore("Identificador do pedido inválido.");
  if (["inicio", "fim", "autor", "papel", "resultados", "faturacao"].some(k => k in v)) throw new ErroPercursoCore("As datas, os resultados importados e as permissões são verificados no servidor.");
  if (v.acao === "iniciar") {
    if (v.anteriorId !== null && !uuidOnboarding(v.anteriorId)) throw new ErroPercursoCore("Atualiza o percurso antes de iniciar.");
    return { acao: "iniciar", idPedido: v.idPedido, anteriorId: v.anteriorId };
  }
  if (v.acao !== "registo" || !uuidOnboarding(v.percursoId) || !uuidOnboarding(v.registoId) || !Number.isSafeInteger(v.versao) || Number(v.versao) < 1) throw new ErroPercursoCore("Registo inválido.");
  const p = v.ponto as Record<string, unknown> | undefined;
  if (!p || typeof p !== "object" || Array.isArray(p) || !diaValidoCore(p.dia) || typeof p.pedirApoio !== "boolean") throw new ErroPercursoCore("Preenche a data e o ponto de situação.");
  if (!p.atividade || typeof p.atividade !== "object" || Array.isArray(p.atividade)) throw new ErroPercursoCore("Atividade inválida.");
  const a = p.atividade as Record<string, unknown>;
  if (p.tarefas !== undefined && (!p.tarefas || typeof p.tarefas !== "object" || Array.isArray(p.tarefas))) throw new ErroPercursoCore("Tarefas inválidas.");
  const tarefas: Record<string, EstadoTarefa> = {};
  for (const [id, estado] of Object.entries(p.tarefas ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    if (!TAREFAS_CORE.some(t => t.id === id) || typeof estado !== "string" || !["", "done", "no", "na"].includes(estado)) throw new ErroPercursoCore("Tarefa ou estado inválido.");
    tarefas[id] = estado as EstadoTarefa;
  }
  const atividade = atividadeVaziaCore();
  for (const [id] of CAMPOS_CHECKIN_CORE) {
    const n = a[id];
    if (n === null) continue;
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > 100_000_000 || (id === "vendas" ? Math.abs(n * 100 - Math.round(n * 100)) > .00001 : !Number.isInteger(n))) throw new ErroPercursoCore("Indica quantidades válidas; campos vazios ficam sem informação.");
    atividade[id] = n;
  }
  const texto = (id: string) => {
    if (typeof p[id] !== "string" || p[id].length > 2000) throw new ErroPercursoCore("Cada nota admite até 2.000 caracteres.");
    return p[id].trim();
  };
  const ponto = { dia: p.dia, atividade, tarefas, duvidas: texto("duvidas"), bloqueios: texto("bloqueios"), proximosPassos: texto("proximosPassos"), pedirApoio: p.pedirApoio };
  if (!ponto.duvidas && !ponto.bloqueios && !ponto.proximosPassos && !ponto.pedirApoio && Object.values(atividade).every(n => n === null) && !Object.values(tarefas).some(Boolean)) throw new ErroPercursoCore("Regista atividade, uma tarefa, uma dúvida, um bloqueio ou o próximo passo.");
  return { acao: "registo", idPedido: v.idPedido, percursoId: v.percursoId, registoId: v.registoId, versao: Number(v.versao), ponto };
}
export function prazoPercursoCore(inicio: string, hoje = dataLisboa()) {
  const fim = somarDias(inicio, DIAS_PERCURSO_CORE - 1);
  const diasDecorridos = Math.max(0, Math.min(DIAS_PERCURSO_CORE, Math.floor((Date.parse(hoje) - Date.parse(inicio)) / 86_400_000) + 1));
  return { fim, ate: hoje < fim ? hoje : fim, diasDecorridos, expirado: hoje > fim };
}
/** Só a última versão de cada registo contribui. Vendas declaradas nunca validam as metas. */
export function resumirCheckinsCore(eventos: EventoPercursoCore[]) {
  const atuais = new Map<string, EventoPercursoCore>();
  for (const e of eventos) if (e.pedido.acao === "registo") {
    const anterior = atuais.get(e.pedido.registoId);
    if (!anterior || anterior.ordem < e.ordem) atuais.set(e.pedido.registoId, e);
  }
  const checkins = [...atuais.values()].filter(e => e.autor.papel === "tp").sort((a, b) => b.ordemInicial - a.ordemInicial);
  const atividade = atividadeVaziaCore();
  for (const [id] of CAMPOS_CHECKIN_CORE) {
    const valores = checkins.flatMap(e => e.pedido.acao === "registo" && e.pedido.ponto.atividade[id] !== null ? [e.pedido.ponto.atividade[id]!] : []);
    atividade[id] = valores.length ? Math.round(valores.reduce((s, n) => s + n, 0) * 100) / 100 : null;
  }
  const marcas = checkins.flatMap(e => e.pedido.acao === "registo" ? Object.values(e.pedido.ponto.tarefas ?? {}) : []);
  return { ultimoCheckin: checkins[0] ?? null, atividade, tarefasFeitas: marcas.filter(e => e === "done").length, tarefasAvaliadas: marcas.filter(e => e === "done" || e === "no").length };
}
export function estadoPercursoCore(d: Pick<DadosPercursoCore, "inicio" | "hoje" | "resultados" | "ultimoCheckin">) {
  if (!d.inicio) return "Por iniciar";
  if (d.resultados && d.resultados.vendas >= META_VENDAS_PERCURSO_CORE && d.resultados.novosTPs !== null && d.resultados.novosTPs >= META_TPS_PERCURSO_CORE) return "Concluído";
  const p = d.ultimoCheckin?.pedido;
  if (p?.acao === "registo" && (p.ponto.pedirApoio || p.ponto.bloqueios)) return "Precisa de apoio";
  if (prazoPercursoCore(d.inicio, d.hoje).expirado) return "Prazo terminado";
  return d.resultados ? "Em acompanhamento" : "A aguardar dados";
}
