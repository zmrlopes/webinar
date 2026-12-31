import type { EstadoIntegracao } from "./integracao-tp";
import { tarefaOrientada } from "./integracao-orientada";
import { LINK_CURSO_TRAVEL_PARTNER } from "./consultor-nova-area";
import type { SeccaoNovaArea } from "./consultor-navegacao";

export const META_MISSAO_15K = 15_000;
export interface RecursoJornada { titulo: string; seccao?: SeccaoNovaArea; url?: string }
export interface ModeloTarefaJornada {
  id: string; titulo: string; instrucao: string; recursos?: RecursoJornada[];
  /** Modelos de mensagem já publicados, mostrados só no momento em que são precisos. */
  mensagens?: string[];
  /** Tarefas do acompanhamento do mentor com o mesmo critério. Só equivalências explícitas. */
  equivale?: string[];
  tipo?: "compromisso" | "reuniao";
}
export interface ModeloEtapaJornada { id: string; titulo: string; objetivo: string; marco?: number; tarefas: ModeloTarefaJornada[] }
const curso = { titulo: "Abrir o curso", url: LINK_CURSO_TRAVEL_PARTNER };
/** Percurso do novo TP. Construção de equipa pertence ao Core Rank; a gestão da integração, ao mentor. */
export const ETAPAS_JORNADA: ModeloEtapaJornada[] = [
  { id: "primeiros-passos", titulo: "Primeiros passos", objetivo: "Prepara os acessos e combina o arranque com o teu mentor.", tarefas: [
    { id: "acessos", titulo: "Instalar a app e ativar as notificações", instrucao: "No telemóvel, abre esta página e usa o menu do navegador para a adicionar ao ecrã principal.", equivale: ["preparacao:dashboard", "preparacao:app"] },
    { id: "compromisso", titulo: "Definir o meu objetivo e disponibilidade", instrucao: "Três respostas curtas, partilhadas com o teu mentor. Podes ajustá-las mais tarde.", equivale: ["preparacao:questionario"], tipo: "compromisso" },
    { id: "reuniao", titulo: "Combinar a primeira reunião com o mentor", instrucao: "Indica dois horários que te deem jeito. O mentor escolhe um e tu confirmas.", tipo: "reuniao" },
  ] },
  { id: "ferramentas", titulo: "Conhecer as ferramentas", objetivo: "Fica a saber onde está o que vais usar todas as semanas.", tarefas: [
    { id: "myoffice", titulo: "Entrar no MyOffice e encontrar o meu site", instrucao: "É no MyOffice que pesquisas, reservas e acompanhas as tuas vendas.", recursos: [{ titulo: "Abrir o MyOffice", url: "https://myoffice.icligo.com" }], equivale: ["preparacao:myoffice"] },
    { id: "calendario", titulo: "Escolher a minha próxima formação", instrucao: "Abre o calendário e escolhe uma sessão a que possas assistir.", recursos: [{ titulo: "Abrir o calendário", seccao: "calendario" }], equivale: ["reuniao-1:formacao-evento"] },
  ] },
  { id: "aprender-reservas", titulo: "Aprender a fazer reservas", objetivo: "Aprende a pesquisar e a montar uma proposta antes de falares com clientes.", tarefas: [
    { id: "curso", titulo: "Concluir o curso Be a Travel Partner", instrucao: "É obrigatório antes de fazeres orçamentos ou vendas.", recursos: [curso] },
    { id: "pesquisa", titulo: "Praticar uma pesquisa e comparar opções", instrucao: "Vê o vídeo e compara duas ou três opções para um fim de semana a dois, sem reservar.", recursos: [{ titulo: "Ver o vídeo de pesquisa", url: "https://www.youtube.com/watch?v=a3jGS4XTC2Q" }], equivale: ["reuniao-2:demonstracao", "reuniao-2:comparar"] },
    { id: "treino", titulo: "Apresentar uma proposta de treino ao mentor", instrucao: "Escolhe a melhor opção, explica porquê e ouve o que podes melhorar.", recursos: [{ titulo: "Criar proposta", seccao: "propostas" }], equivale: ["reuniao-2:recomendar"] },
    { id: "operadores", titulo: "Ver onde posso vender um destino", instrucao: "Escreve um destino que conheças e vê os operadores e as regras.", recursos: [{ titulo: "Onde posso vender?", seccao: "operadores" }] },
  ] },
  { id: "primeiros-clientes", titulo: "Conseguir os primeiros clientes", objetivo: "Diz às pessoas o que fazes e prepara a primeira proposta real.", tarefas: [
    { id: "apresentacao", titulo: "Publicar a minha apresentação", instrucao: "Usa as redes que já tens. Conta o que fazes e como podes ajudar.", recursos: [{ titulo: "Materiais prontos", seccao: "marketing" }], equivale: ["social-perfil", "social-apresentacao"] },
    { id: "conversas", titulo: "Falar com as primeiras pessoas sobre viagens", instrucao: "Faz uma lista tua de contactos e começa por quem já está a pensar viajar.", mensagens: ["abordagem"] },
    { id: "proposta", titulo: "Enviar a primeira proposta e combinar quando voltam a falar", instrucao: "Se tiveres dúvidas, revê a proposta com o mentor antes de enviar.", recursos: [{ titulo: "Criar proposta", seccao: "propostas" }], mensagens: ["followup"] },
  ] },
  { id: "primeira-reserva", titulo: "Realizar a primeira reserva", objetivo: "Fecha a primeira venda com o apoio do teu mentor.", marco: 0.01, tarefas: [
    { id: "condicoes", titulo: "Confirmar as condições antes de reservar", instrucao: "Documentos, pagamento, alterações e cancelamento. Na dúvida, pergunta antes de confirmar.", recursos: [{ titulo: "Regras dos operadores", seccao: "operadores" }], equivale: ["checkin-21:regras"] },
    { id: "reservar", titulo: "Fazer a reserva no MyOffice", instrucao: "A etapa fica concluída quando a venda aparecer nos dados do MyOffice.", recursos: [{ titulo: "Abrir o MyOffice", url: "https://myoffice.icligo.com" }] },
  ] },
  { id: "5k", titulo: "Alcançar os 5.000 €", objetivo: "Mantém as propostas em movimento.", marco: 5_000, tarefas: [
    { id: "retomar", titulo: "Retomar as propostas sem resposta", instrucao: "Volta a falar com quem recebeu uma proposta e ainda não decidiu.", mensagens: ["followup"] },
    { id: "rotina", titulo: "Combinar uma rotina semanal com o mentor", instrucao: "Escolham um número realista de conversas e propostas por semana." },
  ] },
  { id: "10k", titulo: "Alcançar os 10.000 €", objetivo: "Repete o que já resultou.", marco: 10_000, tarefas: [
    { id: "recomendacoes", titulo: "Pedir uma recomendação a quem já viajou contigo", instrucao: "Um cliente satisfeito pode apresentar-te ao próximo." },
    { id: "rever", titulo: "Rever com o mentor o que resultou", instrucao: "Escolham o que repetir e o que deixar de fazer." },
  ] },
  { id: "15k", titulo: "Concluir a Missão 15K", objetivo: "Falta a última parte.", marco: META_MISSAO_15K, tarefas: [
    { id: "fecho", titulo: "Escolher com o mentor as propostas a fechar", instrucao: "Vejam o que está em aberto e por onde começar." },
  ] },
];
const TAREFAS = ETAPAS_JORNADA.flatMap(e => e.tarefas);
export const tarefaJornadaValida = (id: unknown): id is string => TAREFAS.some(t => t.id === id);
export const equivalentesJornada = (id: string) => TAREFAS.find(t => t.id === id)?.equivale ?? [];

/** Data em que o próprio percurso já responde a uma tarefa do acompanhamento do mentor. */
export function reporteJornada(s: EstadoIntegracao, idIntegracao: string): string | null {
  const t = TAREFAS.find(t => t.equivale?.includes(idIntegracao)); if (!t) return null;
  return s.jornada?.[t.id]?.em ?? (t.tipo === "compromisso" ? s.orientacao?.compromisso?.em ?? null : null);
}
function estadoTarefa(s: EstadoIntegracao, t: ModeloTarefaJornada) {
  const agenda = s.orientacao?.agenda["reuniao-1"];
  const iguais = s.tarefas.filter(v => t.equivale?.includes(v.id)), corrigir = iguais.find(v => v.estado === "a-corrigir");
  const confirmada = !!iguais.length && iguais.length === t.equivale!.length && iguais.every(v => ["validada", "na"].includes(v.estado));
  const pelaFonte = t.tipo === "compromisso" ? !!s.orientacao?.compromisso?.confirmado
    // O TP não fica parado à espera do mentor: conta quando já fez a sua parte.
    : t.tipo === "reuniao" ? !!agenda && (agenda.estado === "disponibilidade" ? agenda.autor === agenda.participantes[0] : ["proposta", "confirmada"].includes(agenda.estado)) || !!s.reunioes["reuniao-1"] || !!s.guioes15k?.["1"]?.concluidaEm : false;
  return { ...t, feita: !corrigir && (confirmada || pelaFonte || !!s.jornada?.[t.id]), marcada: !!s.jornada?.[t.id], confirmada, correcao: corrigir?.motivo ?? null };
}
/** Ausência de vendas importadas é desconhecida, nunca zero. Só o MyOffice conclui os marcos em euros. */
export function jornadaMissao(s: EstadoIntegracao, vendas: number | null, agora = new Date()) {
  const etapas = ETAPAS_JORNADA.map(e => {
    const tarefas = e.tarefas.map(t => estadoTarefa(s, t));
    return { ...e, tarefas, completa: e.marco === undefined ? tarefas.every(t => t.feita) : vendas !== null && vendas >= e.marco };
  });
  // Uma venda confirmada não deixa o TP preso em tarefas anteriores por assinalar.
  const ultimoMarco = etapas.reduce((n, e, i) => e.marco !== undefined && e.completa ? i : n, -1);
  const indice = etapas.findIndex((e, i) => i > ultimoMarco && !e.completa), atual = etapas[indice] ?? null;
  const acordadas = s.tarefas.filter(t => t.personalizada && t.responsavel !== "mentor" && !/^(social-|lideranca-)/.test(t.id) && !["validada", "na", "reportada"].includes(t.estado)
    && !s.etapas[t.etapa]?.concluidaEm && (t.etapa === "continuidade" || !s.pausada && !s.concluidaEm) && tarefaOrientada(s, t).disponivel)
    .map(t => ({ id: t.id, titulo: t.titulo, instrucao: t.instrucao, prazo: t.prazo, correcao: t.estado === "a-corrigir" ? t.motivo : null }));
  const tarefa = atual?.tarefas.find(t => t.correcao !== null) ?? atual?.tarefas.find(t => !t.feita);
  const porConfirmar = Object.values(s.orientacao?.agenda ?? {}).some(a => a.estado === "proposta" && a.aceitaPor === "mentor" && !!a.proposta && Date.parse(a.proposta) > agora.getTime());
  const proxima = porConfirmar ? { titulo: "Confirmar a reunião com o mentor", instrucao: "O mentor propôs um horário. Vê se te dá jeito e confirma." } : tarefa ? { titulo: tarefa.titulo, instrucao: tarefa.instrucao } : acordadas[0] ? { titulo: acordadas[0].titulo, instrucao: acordadas[0].instrucao }
    : atual ? { titulo: atual.titulo, instrucao: "Continua a acompanhar as tuas propostas. A etapa conclui-se com os dados do MyOffice." } : null;
  return { vendas, meta: META_MISSAO_15K, concluida: !atual, atual: atual ? { id: atual.id, titulo: atual.titulo } : null, tarefaAtual: tarefa?.id ?? null, proxima, acordadas,
    etapas: etapas.map((e, i) => ({ ...e, situacao: i === indice ? "atual" as const : e.completa || i < indice || indice < 0 ? "concluida" as const : "seguinte" as const })) };
}
export type JornadaMissao15K = ReturnType<typeof jornadaMissao>;
/** Leitura simples para a lista do mentor, sem criar outro estado de acompanhamento. */
export function situacaoMentor(cor: string): { nome: string; atencao: boolean } {
  if (["ajuda", "atrasado", "novo"].includes(cor)) return { nome: "Requer atenção", atencao: true };
  return { nome: cor === "pausado" ? "Pausado" : cor === "historico" ? "Histórico" : "Em dia", atencao: false };
}
