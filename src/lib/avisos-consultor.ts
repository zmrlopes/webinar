import { precisaResponderTeambuilding } from "./teambuilding";
import { precisaResponderTrofeus } from "./trofeus";
import { precisaResponderHotel } from "./hotel";
import { questionariosPendentes } from "./questionarios";
import type { AvisoInicio } from "./consultor-nova-area";
import { lerVotoBeARock } from "./be-a-rock-servidor";
import { lerVotoCruzeiroTropaElite } from "./cruzeiro-tropa-elite-servidor";
import { lerRespostaMindsetFevereiro } from "./questionario-mindset-fevereiro-servidor";
import { avisoSondagemBeARock, avisoSondagemCruzeiro, avisoSondagemMindsetFevereiro } from "./sondagens-eventos";
import { avisosAtuaisDashboard } from "./dashboard-tp-2027";

export async function obterAvisosConsultor(email: string, agora = new Date()): Promise<AvisoInicio[]> {
  const [teambuilding, trofeus, hotel, questionarios, beARock, cruzeiro, mindsetFevereiro] = await Promise.all([
    precisaResponderTeambuilding(email), precisaResponderTrofeus(email),
    precisaResponderHotel(email), questionariosPendentes(email),
    lerVotoBeARock(email), lerVotoCruzeiroTropaElite(email), lerRespostaMindsetFevereiro(email),
  ]);
  const avisos: AvisoInicio[] = [];
  if (teambuilding) avisos.push({ id: "teambuilding", categoria: "evento", icone: "questionario",
    titulo: "Preparação do Teambuilding", texto: "Conta-nos o que esperas do dia e as formações que gostarias de ter.",
    href: "/consultor/teambuilding", eventoFim: "2026-11-14" });
  if (trofeus) avisos.push({ id: "trofeus", categoria: "evento", icone: "trofeu",
    titulo: "Troféus a entregar", texto: "Indica os troféus que queres receber e os que já tens.",
    href: "/consultor/trofeus", eventoFim: "2026-11-14" });
  if (hotel) avisos.push({ id: "hotel", categoria: "evento", icone: "hotel",
    titulo: "Quarto no hotel", texto: "Diz-nos se precisas de quarto, o tipo e as noites da tua estadia.",
    href: "/consultor/hotel", eventoFim: "2026-11-14" });
  avisos.push(...questionarios.map(q => ({ id: q.slug, categoria: "equipa" as const, icone: "questionario" as const,
    titulo: q.titulo, texto: q.chamada, href: `/consultor/questionario/${q.slug}`, anonimo: true })));
  for (const aviso of [avisoSondagemBeARock(beARock, agora), avisoSondagemCruzeiro(cruzeiro, agora), avisoSondagemMindsetFevereiro(mindsetFevereiro, agora)]) {
    if (aviso) avisos.push(aviso);
  }
  return avisosAtuaisDashboard(email, avisos, agora);
}
