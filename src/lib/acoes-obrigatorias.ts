export const TIPOS_ACAO = { leitura: "Comunicado / leitura", questionario: "Questionário interno", sondagem: "Sondagem de evento", formacao: "Formação interna", externa: "Formulário externo" } as const;
export type TipoAcao = keyof typeof TIPOS_ACAO;
export interface DadosAcaoObrigatoria {
  tipo: TipoAcao; titulo: string; descricao: string; referencia: string; link: string;
  inicio: string; fim: string; prioridade: number; ativa: boolean; cancelada: boolean;
  formacaoOpcional: boolean; responsavel: string;
}
export interface AcaoObrigatoria extends DadosAcaoObrigatoria {
  id: string; versao: number; revisao: number; criadoEm: string; atualizadoEm: string;
  historico: { em: string; autor: "admin"; versao: number; revisao: number; dados: DadosAcaoObrigatoria }[];
}
export interface FonteAcao {
  disponivel: boolean; concluida: boolean; concluidaEm?: string; url?: string;
  texto?: string; motivo?: string;
  formacao?: { id: string; titulo: string; comecaEm: string; terminaEm: string | null; local: string; inscrito: boolean };
}
export interface ConclusaoAcao {
  id: string; versao: number; email: string; concluidoEm: string;
  origem: "leitura" | "fonte" | "autodeclaracao" | "decisao";
  resposta?: "participar" | "indisponivel";
}
export type SituacaoAcao = "rascunho" | "agendada" | "ativa" | "expirada" | "cancelada" | "indisponivel";
export interface AcaoPendente extends DadosAcaoObrigatoria { id: string; versao: number; fonte: FonteAcao }
export interface EstadoAcaoAdmin { acao: AcaoObrigatoria; situacao: SituacaoAcao; fonte: FonteAcao; conclusao: ConclusaoAcao | null; historicoConclusoes?: ConclusaoAcao[]; lembreteEm?: string }
export interface OpcaoFonteAcao { tipo: TipoAcao; referencia: string; titulo: string }

export class ErroAcaoObrigatoria extends Error {
  constructor(mensagem: string, public status = 400) { super(mensagem); }
}
export function validarIdAcao(valor: unknown): string {
  if (typeof valor !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(valor)) throw new ErroAcaoObrigatoria("Ação inválida.");
  return valor.toLowerCase();
}
export function validarDadosAcao(valor: unknown): DadosAcaoObrigatoria {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) throw new ErroAcaoObrigatoria("Dados inválidos.");
  const v = valor as Record<string, unknown>;
  if (typeof v.tipo !== "string" || !Object.hasOwn(TIPOS_ACAO, v.tipo)) throw new ErroAcaoObrigatoria("Escolhe o tipo de ação.");
  const campo = (nome: string, max: number, obrigatorio = false) => {
    const texto = v[nome] ?? "";
    if (typeof texto !== "string" || texto.trim().length > max || (obrigatorio && !texto.trim())) throw new ErroAcaoObrigatoria(`Preenche ${nome} (máximo ${max} caracteres).`);
    return texto.trim();
  };
  const data = (nome: string) => {
    const dia = campo(nome, 10, true);
    if (!/^20\d{2}-(0[1-9]|1[0-2])-\d{2}$/.test(dia) || !Number.isFinite(Date.parse(`${dia}T12:00:00Z`)) || new Date(`${dia}T12:00:00Z`).toISOString().slice(0, 10) !== dia) throw new ErroAcaoObrigatoria(`Escolhe uma data válida para ${nome}.`);
    return dia;
  };
  const inicio = data("inicio"), fim = data("fim");
  if (fim < inicio) throw new ErroAcaoObrigatoria("O fim não pode ser anterior ao início.");
  if (!Number.isInteger(v.prioridade) || Number(v.prioridade) < 1 || Number(v.prioridade) > 10) throw new ErroAcaoObrigatoria("A prioridade deve ser de 1 a 10.");
  for (const nome of ["ativa", "cancelada", "formacaoOpcional"]) if (typeof v[nome] !== "boolean") throw new ErroAcaoObrigatoria(`Estado inválido: ${nome}.`);
  const tipo = v.tipo as TipoAcao, referencia = campo("referencia", 120), link = tipo === "externa" ? campo("link", 2000, true) : "";
  if (["questionario", "sondagem", "formacao"].includes(tipo) && !referencia) throw new ErroAcaoObrigatoria("Escolhe o conteúdo associado.");
  if (tipo === "externa") {
    try { const url = new URL(link); if (url.protocol !== "https:" || url.username || url.password) throw Error(); } catch { throw new ErroAcaoObrigatoria("O formulário externo precisa de uma ligação HTTPS válida."); }
  }
  return { tipo, titulo: campo("titulo", 160, true), descricao: campo("descricao", 4000, true), referencia: tipo === "externa" ? "" : referencia, link,
    inicio, fim, prioridade: Number(v.prioridade), ativa: v.ativa === true && v.cancelada !== true, cancelada: v.cancelada === true,
    formacaoOpcional: tipo === "formacao" && v.formacaoOpcional === true, responsavel: campo("responsavel", 120) };
}
export function situacaoAcao(acao: DadosAcaoObrigatoria, hoje: string, disponivel = true): SituacaoAcao {
  if (acao.cancelada) return "cancelada";
  if (!acao.ativa) return "rascunho";
  if (hoje > acao.fim) return "expirada";
  if (hoje < acao.inicio) return "agendada";
  return disponivel ? "ativa" : "indisponivel";
}
export function ordenarAcoes<T extends Pick<AcaoObrigatoria, "prioridade" | "fim" | "criadoEm" | "id">>(acoes: T[]): T[] {
  return [...acoes].sort((a, b) => b.prioridade - a.prioridade || a.fim.localeCompare(b.fim) || a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id));
}
