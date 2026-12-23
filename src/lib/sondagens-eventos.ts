import { BE_A_ROCK, type ZonaBeARock } from "./be-a-rock";
import { CRUZEIRO_TROPA_ELITE, perguntaDividirCabine, type VotoCruzeiroTropaElite } from "./cruzeiro-tropa-elite";
import { QUESTIONARIO_MINDSET_FEVEREIRO, type RespostaMindsetFevereiro } from "./questionario-mindset-fevereiro";
import type { AvisoInicio } from "./consultor-nova-area";
import type { AvisoPush } from "./push";

export function eventoTerminou(fim: string, agora: Date): boolean {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
  return hoje > fim;
}

export function avisoSondagemBeARock(voto: ZonaBeARock | null, agora = new Date()): AvisoInicio | null {
  if (voto || eventoTerminou(BE_A_ROCK.fim, agora)) return null;
  return { id: "sondagem-be-a-rock", categoria: "sondagem", icone: "questionario",
    titulo: BE_A_ROCK.titulo, texto: "Como vais assistir ao Be a Rock? Responde à sondagem do encontro.",
    href: "/consultor/nova-area?seccao=eventos-presenciais", eventoFim: BE_A_ROCK.fim };
}

export function avisoSondagemCruzeiro(voto: VotoCruzeiroTropaElite | null, agora = new Date()): AvisoInicio | null {
  const faltaCabine = voto && perguntaDividirCabine(voto.opcao, voto.acompanhantes) && voto.dispostoDividirCabine === null;
  if ((voto && !faltaCabine) || eventoTerminou(CRUZEIRO_TROPA_ELITE.fim, agora)) return null;
  return { id: "sondagem-cruzeiro-tropa-elite", categoria: "sondagem", icone: "questionario",
    titulo: CRUZEIRO_TROPA_ELITE.titulo,
    texto: faltaCabine ? "Falta indicar se estás disposto a dividir uma cabine." : "Como queres participar? Responde à sondagem do cruzeiro e Barcelona.",
    href: "/consultor/nova-area?seccao=eventos-presenciais", eventoFim: CRUZEIRO_TROPA_ELITE.fim };
}

export function avisoSondagemMindsetFevereiro(resposta: RespostaMindsetFevereiro | null, agora = new Date()): AvisoInicio | null {
  if (resposta || eventoTerminou(QUESTIONARIO_MINDSET_FEVEREIRO.data, agora)) return null;
  return { id: "sondagem-mindset-fevereiro", categoria: "sondagem", icone: "questionario",
    titulo: `${QUESTIONARIO_MINDSET_FEVEREIRO.titulo} — ${QUESTIONARIO_MINDSET_FEVEREIRO.subtitulo}`,
    texto: "Ajuda-nos a preparar o evento de fevereiro: responde ao questionário.",
    href: "/consultor/nova-area?seccao=eventos-presenciais", eventoFim: QUESTIONARIO_MINDSET_FEVEREIRO.data };
}

export type AtualizarAvisoSondagem = (id: string, aviso: AvisoInicio | null) => void;

/**
 * Uma entrada por sondagem/comunicado da equipa, para a notificação push
 * automática da primeira publicação (ver `notificarNovidadeEquipa`). Ao
 * criar uma sondagem ou comunicado novo, a única coisa a fazer é
 * acrescentar aqui o `id` (estável, único) e o texto do aviso — nunca é
 * preciso disparar nada à mão.
 */
export const NOVIDADES_SONDAGENS: { id: string; fim: string; aviso: AvisoPush }[] = [
  { id: "sondagem-be-a-rock", fim: BE_A_ROCK.fim, aviso: {
    titulo: "Nova sondagem da equipa", corpo: `${BE_A_ROCK.titulo}: como vais assistir?`,
    url: "/consultor/nova-area?seccao=eventos-presenciais" } },
  { id: "sondagem-cruzeiro-tropa-elite", fim: CRUZEIRO_TROPA_ELITE.fim, aviso: {
    titulo: "Nova sondagem da equipa", corpo: `${CRUZEIRO_TROPA_ELITE.titulo}: como queres participar?`,
    url: "/consultor/nova-area?seccao=eventos-presenciais" } },
  { id: "sondagem-mindset-fevereiro", fim: QUESTIONARIO_MINDSET_FEVEREIRO.data, aviso: {
    titulo: "Novo questionário da equipa", corpo: `${QUESTIONARIO_MINDSET_FEVEREIRO.titulo}: ajuda-nos a preparar o evento de fevereiro.`,
    url: "/consultor/nova-area?seccao=eventos-presenciais" } },
];
