import { diaAtividadeVazio, indicadoresDiaIndividual, MARCOS_CORE_INDIVIDUAL, REUNIOES_SUGERIDAS, type ConfiguracaoPercursos, type DiaAtividadeIndividual } from "./percursos-individuais";
import { somarDias } from "./core-rank";

export const TAREFAS_CORE_DIA = [
  { id: "stories", titulo: "Publicar stories", ajuda: "Partilha um momento, uma ideia ou uma experiência de viagem. Usa os materiais disponíveis e respeita a privacidade de outras pessoas." },
  { id: "convites", titulo: "Convidar para conhecer o negócio", ajuda: "Conversa com quem mostrou interesse e faz um convite personalizado. Explica o próximo passo sem prometer ganhos." },
  { id: "contactos", titulo: "Fazer contactos", ajuda: "Começa por quem reagiu aos teus stories. Pergunta qual é a próxima viagem que têm em mente." },
  { id: "followups", titulo: "Fazer follow-ups", ajuda: "Retoma as conversas e propostas no momento combinado. Esclarece dúvidas e define o próximo passo." },
  { id: "propostas", titulo: "Trabalhar uma proposta", ajuda: "Clarifica o pedido, compara alternativas e confirma preço, condições e disponibilidade nas fontes oficiais." },
  { id: "qualificados", titulo: "Qualificar potenciais clientes", ajuda: "Percebe destino, datas, orçamento e preferências antes de avançar. Não guardes dados de clientes neste acompanhamento." },
] as const;
export type IndicadorCoreDia = typeof TAREFAS_CORE_DIA[number]["id"];
export type TipoFormularioCoreDia = "reserva" | "adesao" | "apoio" | "completa";
export function diaCoreParaGuardar(atual: DiaAtividadeIndividual | undefined, hoje: string) {
  if (atual && atual.dia !== hoje) throw Error("Atualiza o registo do dia antes de guardar.");
  const dia = structuredClone(atual ?? diaAtividadeVazio(hoje));
  if (!dia.proximoPasso) dia.proximoPasso = "Continuar o plano de atividade e rever o próximo passo com o mentor.";
  return dia;
}
export function adicionarResultadoCoreDia(atual: DiaAtividadeIndividual | undefined, hoje: string, tipo: "reserva" | "adesao", referencia: string, valor: number | null) {
  const dia = diaCoreParaGuardar(atual, hoje), ref = referencia.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._/-]{1,63}$/.test(ref)) throw Error("Indica uma referência interna válida, sem nomes ou dados pessoais.");
  if (dia.referencias.some(r => r.tipo === tipo && r.referencia.toUpperCase() === ref)) throw Error("Esta referência já está registada neste dia. Podes corrigi-la no histórico.");
  if (tipo === "reserva" && (valor === null || !Number.isFinite(valor) || valor < 0 || valor > 100000000 || Math.abs(valor * 100 - Math.round(valor * 100)) > .00001)) throw Error("Indica o valor da reserva em euros.");
  dia.resultadosInformados = true;
  dia.referencias.push({ tipo, referencia: ref, valor: tipo === "reserva" ? valor : null, cancelada: false });
  return dia;
}
export function pedirApoioCoreDia(atual: DiaAtividadeIndividual | undefined, hoje: string, problema: string, apoio: string) {
  if (!problema.trim() || !apoio.trim() || problema.trim().length > 1000 || apoio.trim().length > 1000) throw Error("Descreve o problema e o apoio de que precisas.");
  return { ...diaCoreParaGuardar(atual, hoje), bloqueio: true, problema: problema.trim(), apoio: apoio.trim() };
}
export function indicadoresCoreDia(config: ConfiguracaoPercursos, dia?: DiaAtividadeIndividual) {
  const indicadores = indicadoresDiaIndividual(dia, config);
  return TAREFAS_CORE_DIA.map(t => ({ ...indicadores.find(i => i.id === t.id)!, ...t }));
}
/** Altera só o indicador escolhido no registo diário partilhado, preservando a revisão e os restantes campos. */
export function alterarIndicadorCoreDia(atual: DiaAtividadeIndividual | undefined, hoje: string, id: IndicadorCoreDia, valor: number): DiaAtividadeIndividual {
  if (!TAREFAS_CORE_DIA.some(t => t.id === id) || !Number.isInteger(valor) || valor < 0 || valor > (id === "stories" ? 1 : 1000000)) throw Error("Escolhe uma quantidade válida.");
  const dia = diaCoreParaGuardar(atual, hoje);
  if (id === "stories") dia.stories = valor === 1; else dia.numeros[id] = valor;
  return dia;
}
export function prepararAtividadeCoreDia(atual: DiaAtividadeIndividual | undefined, hoje: string, tipo?: TipoFormularioCoreDia) {
  const dia = structuredClone(atual ?? diaAtividadeVazio(hoje));
  if (tipo === "reserva" || tipo === "adesao") {
    dia.resultadosInformados = true;
    dia.referencias.push({ tipo, referencia: "", valor: tipo === "reserva" ? 0 : null, cancelada: false });
  }
  if (tipo === "apoio") dia.bloqueio = true;
  return dia;
}
export function marcosCoreDia(inicio: string | null) {
  return MARCOS_CORE_INDIVIDUAL.map(m => ({ ...m, data: inicio ? somarDias(inicio, m.dia - 1) : null }));
}
export function conversaSugeridaCoreDia(inicio: string | null, hoje: string) {
  if (!inicio) return null;
  const dia = REUNIOES_SUGERIDAS.find(d => d > 1 && somarDias(inicio, d - 1) > hoje);
  return dia ? { dia, data: somarDias(inicio, dia - 1) } : null;
}
