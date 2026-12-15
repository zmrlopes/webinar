/**
 * Questionário de preparação do evento Mindset de fevereiro de 2027 (Fátima).
 * Fonte: TPS_Questionario_Mindset_2027.md, fornecido pelo utilizador em 2026-12-13.
 * Não é uma inscrição nem implica qualquer compromisso financeiro.
 */
export const QUESTIONARIO_MINDSET_FEVEREIRO = {
  titulo: "Evento Mindset",
  subtitulo: "Questionário de preparação",
  data: "2027-02-20",
  dataTexto: "20 de fevereiro de 2027 (sábado)",
  local: "Fátima",
  formato: "Evento presencial de dia inteiro",
  introducao: "No dia 20 de fevereiro vamos juntar duas equipas num evento presencial em Fátima, inteiramente dedicado ao mindset e ao desenvolvimento pessoal e profissional. Queremos construir um evento que vá ao encontro das tuas necessidades: a tua resposta é importante para nós.",
  nota: "Este questionário não constitui uma inscrição nem implica qualquer compromisso financeiro.",
} as const;

export const OPCOES_INTERESSE = [
  "Sim, quero estar presente!",
  "Sim, dependendo do valor da inscrição.",
  "Tenho interesse, mas dependo da logística familiar ou profissional.",
  "Ainda não sei.",
  "Não vou conseguir estar presente.",
] as const;
export type OpcaoInteresse = typeof OPCOES_INTERESSE[number];
export const INTERESSE_AUSENTE: OpcaoInteresse = "Não vou conseguir estar presente.";

export const OPCOES_FAMILIA = [
  "Não, vou sozinho/a.",
  "Sim, vou com acompanhante adulto.",
  "Sim, vou com filhos.",
  "Sim, vou com acompanhante e filhos.",
  "Ainda não sei.",
] as const;
export type OpcaoFamilia = typeof OPCOES_FAMILIA[number];
function familiaIncluiAcompanhante(f: OpcaoFamilia): boolean {
  return f === "Sim, vou com acompanhante adulto." || f === "Sim, vou com acompanhante e filhos.";
}
function familiaIncluiFilhos(f: OpcaoFamilia): boolean {
  return f === "Sim, vou com filhos." || f === "Sim, vou com acompanhante e filhos.";
}

export const OPCOES_BABYSITTING = [
  "Sim, seria fundamental para conseguir estar presente.",
  "Sim, dependendo do preço e das condições.",
  "Não necessito.",
] as const;
export type OpcaoBabysitting = typeof OPCOES_BABYSITTING[number];

export const OPCOES_TEMAS = [
  "Mentalidade de empregado vs. empreendedor",
  "Medo do julgamento e da exposição",
  "Síndrome do impostor",
  "Disciplina e consistência",
  "Mentalidade financeira",
  "Rejeição e medo de vender",
  "Autossabotagem e procrastinação",
  "Inteligência emocional",
  "Gestão do tempo e prioridades",
  "Ambição e culpa",
  "Influência do ambiente",
  "Liderança pessoal",
  "Comparação e autoconfiança",
  "Resiliência perante a falta de resultados",
  "Identidade e objetivos",
] as const;
export type OpcaoTema = typeof OPCOES_TEMAS[number];
export const MAXIMO_TEMAS = 5;

export const OPCOES_DINAMICAS = [
  "Formações com especialistas",
  "Talk shows e testemunhos reais",
  "Exercícios de reflexão individual",
  "Dinâmicas de grupo",
  "Workshops práticos",
  "Momentos de networking",
  "Construção de um plano de ação",
] as const;
export type OpcaoDinamica = typeof OPCOES_DINAMICAS[number];

export interface RespostaMindsetFevereiro {
  email: string;
  nome: string;
  interesse: OpcaoInteresse;
  motivoAusencia: string | null;
  familia: OpcaoFamilia | null;
  acompanhantesAdultos: number | null;
  numCriancas: number | null;
  idadesCriancas: string | null;
  babysitting: OpcaoBabysitting | null;
  temas: OpcaoTema[];
  bloqueio: string | null;
  dinamicas: OpcaoDinamica[];
  orador: string | null;
  sugestao: string | null;
  atualizadoEm: string;
}

export type EntradaRespostaMindsetFevereiro = Omit<RespostaMindsetFevereiro, "email" | "nome" | "atualizadoEm">;

function textoOuNulo(valor: unknown, maximo: number): string | null {
  if (typeof valor !== "string") return null;
  const texto = valor.trim();
  return texto ? texto.slice(0, maximo) : null;
}

function numeroOuNulo(valor: unknown, minimo: number, maximo: number): number | null {
  const n = Number(valor);
  if (!Number.isFinite(n)) return null;
  return Math.min(maximo, Math.max(minimo, Math.round(n)));
}

/** Valida e normaliza a entrada recebida do browser, aplicando a lógica condicional do questionário. */
export function validarRespostaMindsetFevereiro(corpo: unknown): EntradaRespostaMindsetFevereiro {
  const dados = (corpo ?? {}) as Record<string, unknown>;
  const interesse = OPCOES_INTERESSE.find(o => o === dados.interesse);
  if (!interesse) throw new Error("Indica se tens interesse em estar presente no evento.");

  if (interesse === INTERESSE_AUSENTE) {
    return {
      interesse, motivoAusencia: textoOuNulo(dados.motivoAusencia, 2000),
      familia: null, acompanhantesAdultos: null, numCriancas: null, idadesCriancas: null,
      babysitting: null, temas: [], bloqueio: null, dinamicas: [], orador: null, sugestao: null,
    };
  }

  const familia = OPCOES_FAMILIA.find(o => o === dados.familia);
  if (!familia) throw new Error("Indica se pretendes levar família contigo.");
  const incluiAcompanhante = familiaIncluiAcompanhante(familia);
  const incluiFilhos = familiaIncluiFilhos(familia);

  const babysitting = OPCOES_BABYSITTING.find(o => o === dados.babysitting);
  if (!babysitting) throw new Error("Indica se terias interesse num serviço de babysitting.");

  const temas = Array.isArray(dados.temas) ? dados.temas.filter((t): t is OpcaoTema => OPCOES_TEMAS.includes(t as OpcaoTema)) : [];
  if (temas.length > MAXIMO_TEMAS) throw new Error(`Escolhe no máximo ${MAXIMO_TEMAS} temas.`);
  const dinamicas = Array.isArray(dados.dinamicas) ? dados.dinamicas.filter((d): d is OpcaoDinamica => OPCOES_DINAMICAS.includes(d as OpcaoDinamica)) : [];

  return {
    interesse, motivoAusencia: null, familia,
    acompanhantesAdultos: incluiAcompanhante ? numeroOuNulo(dados.acompanhantesAdultos, 0, 20) ?? 0 : null,
    numCriancas: incluiFilhos ? numeroOuNulo(dados.numCriancas, 0, 20) ?? 0 : null,
    idadesCriancas: incluiFilhos ? textoOuNulo(dados.idadesCriancas, 300) : null,
    babysitting, temas, bloqueio: textoOuNulo(dados.bloqueio, 2000),
    dinamicas, orador: textoOuNulo(dados.orador, 2000), sugestao: textoOuNulo(dados.sugestao, 2000),
  };
}
