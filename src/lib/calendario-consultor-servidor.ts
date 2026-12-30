import { db } from "./db";
import { type AcontecimentoCalendario, diaEmPortugal } from "./calendario-consultor";
import { juntarFormacoesIcligo, linguaDaFormacao, tituloSemBandeira } from "./formacoes-forum-icligo";
import { listarFormacoesForumFuturas } from "./forum-icligo";
import { eventosEquipa2027, eventosPresenciais2027 } from "./eventos-equipa-2027";
import { proximosCompromissos } from "./calendario-dashboard";
import { TITULO_WEBINAR_PUBLICO, TITULO_WELCOME_ABOARD } from "./webinars";
import { aplicarDetalhesCalendario } from "./calendario-detalhes-servidor";
import { complementarCalendarioSara } from "./calendario-sara-2027";
import { retiradasCalendarioSara } from "./calendario-sara-servidor";
import { temDashboard2027 } from "./dashboard-tp-2027";
import { reunioesAcompanhamentoCalendario } from "./integracao-agenda-servidor";

export interface SessaoCalendario {
  id: string; titulo: string; tipo: string; publico_para_leads: boolean;
  sessao_externa_em: Date; duracao_minutos: number | null; inscrito: boolean;
  tem_acesso_zoom?: boolean;
  zoom_proprio?: boolean;
  zoom_reuniao_id?: string | null;
}
export interface ExternaCalendario { id: string; titulo: string; sessao_externa_em: Date; link: string }

/** Referências usadas só na deduplicação do servidor, nunca no JSON enviado ao TP. */
export function semIdentificadoresZoom(atividades: AcontecimentoCalendario[]): AcontecimentoCalendario[] {
  return atividades.map(({ zoomReuniaoId: _referencia, ...atividade }) => atividade);
}

export function acontecimentosSessoes(sessoes: SessaoCalendario[]): AcontecimentoCalendario[] {
  return sessoes.map(s => ({
    id: `sessao-${s.id}`, titulo: s.titulo,
    categoria: s.titulo === TITULO_WELCOME_ABOARD ? "welcome" : s.titulo === TITULO_WEBINAR_PUBLICO || s.publico_para_leads ? "webinar" : "formacao",
    comecaEm: s.sessao_externa_em.toISOString(),
    terminaEm: s.duracao_minutos && s.duracao_minutos > 0 ? new Date(s.sessao_externa_em.getTime() + s.duracao_minutos * 60000).toISOString() : null,
    diaInteiro: false, local: "Online", url: null, webinarId: s.id, inscrito: s.inscrito,
    criadaPeloAdmin: s.tipo === "formacao" && !s.zoom_proprio,
    ...(s.tem_acesso_zoom !== undefined ? { temAcessoZoom: s.tem_acesso_zoom } : {}),
    ...(s.zoom_proprio ? { zoomProprio: true } : {}),
    ...(s.zoom_reuniao_id && /^\d{5,20}$/.test(s.zoom_reuniao_id) ? { zoomReuniaoId: s.zoom_reuniao_id } : {}),
  }));
}
export function acontecimentosExternas(externas: ExternaCalendario[]): AcontecimentoCalendario[] {
  return externas.map(f => ({
    id: `icligo-${f.id}`, titulo: tituloSemBandeira(f.titulo), categoria: "icligo", lingua: linguaDaFormacao(f.titulo) ?? "pt",
    comecaEm: f.sessao_externa_em.toISOString(), terminaEm: null, diaInteiro: false, local: "Online · iCliGo", url: f.link,
  }));
}

/** Mesmas fontes e destinatários do calendário completo, sem depender do mês escolhido. */
export async function obterProximosCompromissos(email: string, forumDoMes: AcontecimentoCalendario[], agora = new Date(), todos = false): Promise<AcontecimentoCalendario[]> {
  const [sessoes, externas, forum, retiradas, reunioes] = await Promise.all([
    db().query<SessaoCalendario>(
      `select w.id, w.titulo, w.tipo, w.publico_para_leads, w.sessao_externa_em, w.duracao_minutos,
         starts_with(coalesce(w.sessao_externa_id,''), 'zoom-proprio:') as zoom_proprio,
         case when starts_with(coalesce(w.sessao_externa_id,''),'zoom-proprio:') then split_part(w.sessao_externa_id,':',3)
           else substring(w.link_zoom from '/j/([0-9]+)') end as zoom_reuniao_id,
         ((w.tipo = 'sincronizado' and nullif(btrim(w.sessao_externa_id), '') is not null)
           or (w.tipo = 'formacao' and nullif(btrim(w.link_zoom), '') is not null)) as tem_acesso_zoom,
         exists(select 1 from registrations r where r.webinar_id = w.id
           and r.email = $1 and r.cancelada_em is null and r.link_pessoal is not null) as inscrito
       from webinars w where w.cancelada_em is null
         and (w.destinatarios_emails is null or $1 = any(w.destinatarios_emails))
         and w.sessao_externa_em + greatest(coalesce(w.duracao_minutos, 0), 0) * interval '1 minute' >= $2::timestamptz
       order by w.sessao_externa_em, w.id${todos ? "" : " limit 8"}`, [email, agora.toISOString()]),
    db().query<ExternaCalendario>(
      `select id, titulo, sessao_externa_em, link from formacoes_externas
       where sessao_externa_em >= $1::timestamptz order by sessao_externa_em, id`, [agora.toISOString()]),
    listarFormacoesForumFuturas(true, agora.getTime()),
    retiradasCalendarioSara(email),
    reunioesAcompanhamentoCalendario(email),
  ]);
  const encontros = eventosPresenciais2027(diaEmPortugal(agora));
  const online = Array.from({ length: 12 }, (_, i) => eventosEquipa2027(`2027-${String(i + 1).padStart(2, "0")}`))
    .flat().filter(a => !a.local?.startsWith("Presencial"));
  const importadas = [...new Map([...forum, ...forumDoMes].map(a => [a.id, a])).values()];
  return aplicarDetalhesCalendario(email, semIdentificadoresZoom(proximosCompromissos(complementarCalendarioSara(email, [
    ...acontecimentosSessoes(sessoes.rows),
    ...juntarFormacoesIcligo(acontecimentosExternas(externas.rows), importadas, temDashboard2027(email)),
    ...encontros, ...online, ...reunioes,
  ], { retiradas }), agora, todos ? Number.MAX_SAFE_INTEGER : 4)));
}

/** A pesquisa usa as mesmas fontes e destinatários, sem o limite dos quatro destaques. */
export async function obterAcontecimentosFuturos(email: string, agora = new Date()): Promise<AcontecimentoCalendario[]> {
  return obterProximosCompromissos(email, [], agora, true);
}

/** Na grelha cada dia mantém o seu lugar; o detalhe pode mostrar o intervalo completo. */
export function comIntervaloCompleto(a: AcontecimentoCalendario): AcontecimentoCalendario {
  if (!a.diaInteiro || a.categoria !== "evento") return a;
  const dia = a.comecaEm.slice(0, 10);
  const encontro = eventosPresenciais2027("2027-01-01").find(e => e.titulo === a.titulo && e.local === a.local && dia >= e.comecaEm && dia <= (e.diaFim ?? e.comecaEm));
  return encontro ? { ...a, diaInicio: encontro.comecaEm, diaFim: encontro.diaFim ?? encontro.comecaEm, idCalendario: encontro.id } : a;
}
