import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { temAcessoNovaArea } from "@/lib/consultor-nova-area-servidor";
import { diaDoAcontecimento, diaEmPortugal, mudarMes, type AcontecimentoCalendario } from "@/lib/calendario-consultor";
import { EVENTO_TITULO, EVENTO_LOCAL, estaoInscricoesAbertas } from "@/lib/eventos";
import { obterCalendarioForum } from "@/lib/forum-icligo";
import { juntarFormacoesIcligo } from "@/lib/formacoes-forum-icligo";
import { eventosEquipa2027, eventosPresenciais2027 } from "@/lib/eventos-equipa-2027";
import { acontecimentosSessoes, acontecimentosExternas, comIntervaloCompleto, obterProximosCompromissos, semIdentificadoresZoom, type SessaoCalendario, type ExternaCalendario } from "@/lib/calendario-consultor-servidor";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";
import { lerAjustesCalendario } from "@/lib/calendario-detalhes-servidor";
import { ajusteDaAtividade, aplicarAjustesCalendario, dataEditavel } from "@/lib/calendario-detalhes";
import { complementarCalendarioSara } from "@/lib/calendario-sara-2027";
import { retiradasCalendarioSara } from "@/lib/calendario-sara-servidor";
import { reunioesAcompanhamentoCalendario } from "@/lib/integracao-agenda-servidor";

/** Atividades de um mês nas fontes, antes dos ajustes do admin. */
async function lerMes(email: string, mes: string) {
  const inicio = `${mes}-01`, fim = `${mudarMes(mes, 1)}-01`;
  const [sessoes, externas, forum, retiradas, reunioes] = await Promise.all([
    db().query<SessaoCalendario>(
      `select w.id, w.titulo, w.tipo, w.publico_para_leads, w.sessao_externa_em, w.duracao_minutos,
         starts_with(coalesce(w.sessao_externa_id,''), 'zoom-proprio:') as zoom_proprio,
         case when starts_with(coalesce(w.sessao_externa_id,''),'zoom-proprio:') then split_part(w.sessao_externa_id,':',3)
           else substring(w.link_zoom from '/j/([0-9]+)') end as zoom_reuniao_id,
         ((w.tipo = 'sincronizado' and nullif(btrim(w.sessao_externa_id), '') is not null)
           or (w.tipo = 'formacao' and nullif(btrim(w.link_zoom), '') is not null)) as tem_acesso_zoom,
         exists(select 1 from registrations r where r.webinar_id = w.id
           and r.email = $3 and r.cancelada_em is null and r.link_pessoal is not null) as inscrito
       from webinars w where w.cancelada_em is null
         and (w.destinatarios_emails is null or $3 = any(w.destinatarios_emails))
         and sessao_externa_em >= ($1::date::timestamp at time zone 'Europe/Lisbon')
         and sessao_externa_em < ($2::date::timestamp at time zone 'Europe/Lisbon')
       order by sessao_externa_em`, [inicio, fim, email],
    ),
    db().query<ExternaCalendario>(
      `select id, titulo, sessao_externa_em, link from formacoes_externas
       where sessao_externa_em >= ($1::date::timestamp at time zone 'Europe/Lisbon')
         and sessao_externa_em < ($2::date::timestamp at time zone 'Europe/Lisbon')
       order by sessao_externa_em`, [inicio, fim],
    ),
    obterCalendarioForum(mes),
    retiradasCalendarioSara(email),
    reunioesAcompanhamentoCalendario(email, mes),
  ]);
  const acontecimentos: AcontecimentoCalendario[] = [
    ...reunioes,
    ...acontecimentosSessoes(sessoes.rows),
    ...juntarFormacoesIcligo(acontecimentosExternas(externas.rows), forum.formacoes, temDashboard2027(email)),
  ];
  // Eventos presenciais já anunciados na plataforma; a hora ainda não foi indicada.
  const hoje = diaEmPortugal();
  const teambuilding: AcontecimentoCalendario | null = mes === "2026-11" || hoje <= "2026-11-14" ? {
    id: "teambuilding-2026", titulo: EVENTO_TITULO, categoria: "evento", comecaEm: "2026-11-14",
    terminaEm: null, diaInteiro: true, local: EVENTO_LOCAL, url: null, inscricoesAbertas: await estaoInscricoesAbertas(),
  } : null;
  if (teambuilding && mes === "2026-11") acontecimentos.push(teambuilding);
  acontecimentos.push(...eventosEquipa2027(mes));
  acontecimentos.sort((a, b) => a.comecaEm.localeCompare(b.comecaEm) || a.titulo.localeCompare(b.titulo));
  const complementos = complementarCalendarioSara(email, temDashboard2027(email) ? acontecimentos.map(comIntervaloCompleto) : acontecimentos, { mes, retiradas });
  return { complementos, teambuilding, hoje, forum, retiradas };
}

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  // Publicado para todos os consultores da equipa (nova área e /consultor/calendario).
  if (!email.includes("@")) return NextResponse.json({ erro: "Identifica-te com o teu email de consultor." }, { status: 400 });
  try {
    if (!(await temAcessoNovaArea(email)) || (temDashboard2027(email) && !(await db().query("select email from equipa_afiliados where email = $1", [email])).rows.length)) {
      return NextResponse.json({ erro: "Conta não encontrada na equipa." }, { status: 403 });
    }
  } catch (erro) {
    console.error("falha ao confirmar o acesso ao calendário:", erro);
    return NextResponse.json({ erro: "Não foi possível carregar o calendário. Tenta novamente." }, { status: 500 });
  }
  const mes = corpo?.mes;
  if (typeof mes !== "string" || !/^(20\d{2})-(0[1-9]|1[0-2])$/.test(mes)) {
    return NextResponse.json({ erro: "Escolhe um mês válido." }, { status: 400 });
  }
  const compacto = corpo?.compacto === true;
  if (compacto && !temDashboard2027(email)) return NextResponse.json({ erro: "Este resumo ainda está em teste." }, { status: 403 });
  try {
    const [{ complementos, teambuilding, hoje, forum, retiradas }, ajustes] = await Promise.all([lerMes(email, mes), lerAjustesCalendario()]);
    // Vista "Eventos presenciais": todos os encontros presenciais a partir de hoje, sem depender do mês.
    const presenciais = [
      ...(teambuilding && hoje <= "2026-11-14" ? [teambuilding] : []),
      ...eventosPresenciais2027(hoje),
    ];
    const proximos = compacto ? await obterProximosCompromissos(email, forum.formacoes) : undefined;
    // Uma data mudada no admin tira a atividade do mês original e leva-a para o novo mês.
    const mudada = (a: AcontecimentoCalendario) => !!ajusteDaAtividade(ajustes, a)?.dia && dataEditavel(a);
    const origens = new Set(ajustes.filter(d => d.dia?.startsWith(mes) && !d.retirada && d.original && !d.original.comecaEm.startsWith(mes)).map(d => d.original!.comecaEm.slice(0, 7)));
    const vindas = (await Promise.all([...origens].map(m => lerMes(email, m)))).flatMap(m => m.complementos).filter(mudada);
    const atividadesComDetalhes = aplicarAjustesCalendario([...complementos, ...vindas], ajustes).filter(a => !mudada(a) || diaDoAcontecimento(a).startsWith(mes))
      .sort((a, b) => a.comecaEm.localeCompare(b.comecaEm) || a.titulo.localeCompare(b.titulo));
    const presenciaisComDetalhes = aplicarAjustesCalendario(complementarCalendarioSara(email, presenciais, { presenciais: true, retiradas }), ajustes)
      .filter(a => (a.diaFim ?? diaDoAcontecimento(a)) >= hoje).sort((a, b) => a.comecaEm.localeCompare(b.comecaEm));
    return NextResponse.json({ mes, acontecimentos: semIdentificadoresZoom(atividadesComDetalhes), presenciais: semIdentificadoresZoom(presenciaisComDetalhes), ...(compacto ? { proximos } : {}), forum: { atualizadoEm: forum.atualizadoEm, aviso: forum.aviso } }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (erro) {
    console.error("falha ao carregar o calendário:", erro);
    return NextResponse.json({ erro: "Não foi possível carregar o calendário. Tenta novamente." }, { status: 500 });
  }
}
