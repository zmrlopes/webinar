import { diaDoAcontecimento, type AcontecimentoCalendario } from "./calendario-consultor";
import { instanteLisboaSara, mesmaAtividade } from "./calendario-sara-2027";
import { uuidOnboarding } from "./onboarding-tp";
export type OriginalCalendario = Pick<AcontecimentoCalendario, "titulo" | "comecaEm" | "diaInteiro" | "categoria">;
export interface DetalhesCalendario {
  id: string; descricao: string; responsavel: string; local: string; formato: "" | "online" | "presencial" | "hibrido";
  /** Vazio ou ausente mantém o título e a data da fonte. Com dia, a hora vazia fica por confirmar. */
  titulo?: string; dia?: string; hora?: string;
  retirada?: boolean;
  /** Cópias da mesma atividade noutras fontes, que alguns TPs veem em vez desta. */
  equivalentes?: string[]; original?: OriginalCalendario;
  revisao: number; atualizadoEm: string; idPedido: string;
}
export type PedidoDetalhesCalendario = Omit<DetalhesCalendario, "atualizadoEm" | "retirada" | "equivalentes" | "original">;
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
  if (["inicio", "fim", "comecaEm", "terminaEm", "url", "webinarId", "destinatarios", "inscrito", "retirada", "equivalentes", "original"].some(k => k in v)) throw new ErroDetalhesCalendario("Datas, acessos, destinatários e inscrições são geridos na atividade original.");
  const campo = (id: string, max: number) => { if (typeof v[id] !== "string" || v[id].length > max) throw new ErroDetalhesCalendario(`Preenche ${id}, até ${max} caracteres.`); return v[id].trim(); };
  if (!["", "online", "presencial", "hibrido"].includes(String(v.formato))) throw new ErroDetalhesCalendario("Escolhe um formato válido.");
  const dia = v.dia === undefined ? undefined : campo("dia", 10), hora = v.hora === undefined ? undefined : campo("hora", 5);
  if (dia && (!/^20\d{2}-\d{2}-\d{2}$/.test(dia) || !Number.isFinite(Date.parse(`${dia}T12:00:00Z`)) || new Date(`${dia}T12:00:00Z`).toISOString().slice(0, 10) !== dia)) throw new ErroDetalhesCalendario("Escolhe uma data válida.");
  if (hora && (!dia || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora))) throw new ErroDetalhesCalendario("Escolhe uma hora válida.");
  return { id: v.id, descricao: campo("descricao", 4000), responsavel: campo("responsavel", 200), local: campo("local", 300), formato: v.formato as DetalhesCalendario["formato"],
    ...(v.titulo === undefined ? {} : { titulo: campo("titulo", 200) }), ...(dia === undefined ? {} : { dia }), ...(hora === undefined ? {} : { hora }), revisao: Number(v.revisao), idPedido: v.idPedido };
}
/** Sessões, Zoom, fórum e encontros de vários dias mudam de data na própria fonte, com inscrições e lembretes. */
export function dataEditavel(a: AcontecimentoCalendario): boolean {
  return !a.webinarId && !a.diaFim && /^(sara|equipa|presencial)-2027-/.test(a.id);
}
export function comDetalhesCalendario(a: AcontecimentoCalendario, d?: DetalhesCalendario): AcontecimentoCalendario {
  if (!d) return a;
  const mudaData = !!d.dia && dataEditavel(a), descricao = d.descricao || (mudaData ? a.descricao?.split("\n").filter(l => !l.startsWith("Horário")).join("\n") : "");
  return { ...a, ...(d.titulo ? { titulo: d.titulo } : {}), ...(descricao ? { descricao } : {}), ...(d.responsavel ? { responsavel: d.responsavel } : {}),
    ...(mudaData ? { comecaEm: d.hora ? instanteLisboaSara(d.dia!, d.hora) : d.dia!, diaInteiro: !d.hora, terminaEm: null, diaInicio: undefined } : {}),
    ...(d.local ? { local: d.local } : {}), ...(d.formato ? { formato: d.formato } : {}), detalhesRevisao: d.revisao, detalhesAtualizadosEm: d.atualizadoEm };
}
/** O registo da própria atividade prevalece sobre o de uma cópia equivalente. */
export function ajusteDaAtividade(ajustes: DetalhesCalendario[], a: AcontecimentoCalendario): DetalhesCalendario | undefined {
  const id = idDetalhesCalendario(a);
  return ajustes.find(d => d.id === id) ?? ajustes.find(d => d.equivalentes?.includes(id));
}
export function aplicarAjustesCalendario(atividades: AcontecimentoCalendario[], ajustes: DetalhesCalendario[]): AcontecimentoCalendario[] {
  if (!ajustes.length) return atividades;
  return atividades.flatMap(a => { const d = ajusteDaAtividade(ajustes, a); return d?.retirada ? [] : [comDetalhesCalendario(a, d)]; });
}
export interface AtividadeAdmin extends AcontecimentoCalendario {
  referencia: string; original: AcontecimentoCalendario; detalhes: DetalhesCalendario | null; equivalentes: string[];
  dataEditavel: boolean; fonte: { nome: string; gerir: { texto: string; url: string } | null };
}
const nome = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
/** A própria e as próximas com o mesmo nome, pela fonte: uma edição de título não separa a série. */
export function atividadesDaSerie(lista: AtividadeAdmin[], a: AtividadeAdmin): AtividadeAdmin[] {
  return lista.filter(b => b.referencia === a.referencia || nome(b.original.titulo) === nome(a.original.titulo) && b.categoria === a.categoria && b.comecaEm >= a.comecaEm);
}
function origem(a: AcontecimentoCalendario): AtividadeAdmin["fonte"] {
  if (a.zoomProprio) return { nome: "Zoom da equipa", gerir: null };
  if (a.webinarId) return a.criadaPeloAdmin ? { nome: "Sessão criada no admin", gerir: { texto: "Mudar a data ou cancelar a sessão", url: `/admin/formacoes/${a.webinarId}/editar` } } : { nome: "Sala do Patrick", gerir: null };
  if (a.id.startsWith("forum-icligo-")) return { nome: "Fórum iCliGo", gerir: null };
  if (a.id.startsWith("icligo-")) return { nome: "Formação iCliGo", gerir: { texto: "Gerir formações iCliGo", url: "/admin/formacoes-externas" } };
  return { nome: a.id.startsWith("sara-2027-") ? "Calendário da Sara" : "Eventos da equipa", gerir: null };
}
/**
 * Junta a vista do piloto à dos restantes TPs, para tudo o que alguém vê poder ser gerido.
 * Uma cópia que só os outros veem fica ligada à atividade mostrada e recebe o mesmo ajuste.
 */
export function atividadesParaAdmin(piloto: AcontecimentoCalendario[], restantes: AcontecimentoCalendario[], ajustes: DetalhesCalendario[]): AtividadeAdmin[] {
  const base = new Map(piloto.filter(a => !a.id.startsWith("acompanhamento-")).map(a => [idDetalhesCalendario(a), a])), copias = new Map<string, string[]>();
  for (const b of restantes) {
    const id = idDetalhesCalendario(b); if (base.has(id) || b.id.startsWith("acompanhamento-")) continue;
    const igual = [...base].find(([, a]) => mesmaAtividade(a, b) || mesmaAtividade(b, a));
    if (igual) copias.set(igual[0], [...copias.get(igual[0]) ?? [], id]); else base.set(id, b);
  }
  return [...base].flatMap(([referencia, a]) => {
    const d = ajusteDaAtividade(ajustes, a); if (d?.retirada) return [];
    return [{ ...comDetalhesCalendario(a, d), referencia, original: a, detalhes: d ?? null, equivalentes: copias.get(referencia) ?? [], dataEditavel: dataEditavel(a), fonte: origem(a) }];
  }).sort((a, b) => diaDoAcontecimento(a).localeCompare(diaDoAcontecimento(b)) || a.comecaEm.localeCompare(b.comecaEm) || a.referencia.localeCompare(b.referencia));
}
