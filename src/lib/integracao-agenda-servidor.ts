import type { PoolClient } from "pg";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { temDashboard2027 } from "./dashboard-tp-2027";
import type { AgendaAcompanhamento } from "./integracao-orientada";
import { ErroOrientacao } from "./integracao-orientada";
import type { AcontecimentoCalendario } from "./calendario-consultor";

/** Os eventos são projeções das mesmas reuniões da ficha, nunca cópias editáveis. */
export async function reunioesAcompanhamentoCalendario(email: string, mes?: string): Promise<AcontecimentoCalendario[]> {
  const { rows } = await db().query<{ nome: string; tp: string; mentor: string | null; agenda: Record<string, AgendaAcompanhamento> }>(`with configuracao as (
      select valor->'pedido'->'configuracao'->>'mentor' as mentor from dashboard_config
      where starts_with(chave, $3) and valor->'pedido'->>'acao'='configurar' order by (valor->>'ordem')::bigint desc limit 1
    ) select tp.nome,tp.email as tp,
      coalesce(case when tp.email=$2 then (select mentor from configuracao) end,ficha.valor->>'mentorAtribuido',tp.upline_email) as mentor,
      ficha.valor->'orientacao'->'agenda' as agenda
    from equipa_afiliados tp join dashboard_config ficha on ficha.chave='dashboard2027:integracao:' || tp.email || ':estado:v1'
    where ficha.valor->'orientacao'->'agenda' is not null and (tp.email=$2 or $4::boolean)
      and exists(select 1 from equipa_afiliados ator where ator.email=$1)
      and (tp.email=$1 or coalesce(case when tp.email=$2 then (select mentor from configuracao) end,ficha.valor->>'mentorAtribuido',tp.upline_email)=$1)
      and exists(select 1 from equipa_afiliados responsavel where responsavel.email=coalesce(case when tp.email=$2 then (select mentor from configuracao) end,ficha.valor->>'mentorAtribuido',tp.upline_email))`, [email, demo, `dashboard2027:individual:${demo}:evento:`, temDashboard2027(email)]);
  return rows.flatMap(r => Object.values(r.agenda ?? {}).flatMap(a => {
    if (!a.inicioConfirmado || ["cancelada", "faltou"].includes(a.estado) || a.mentor !== r.mentor || !a.participantes.includes(email)) return [];
    const comeca = new Date(a.inicioConfirmado);
    const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(comeca);
    if (mes && !dia.startsWith(mes)) return [];
    return [{ id: `acompanhamento-${a.id}`, titulo: `${a.tipo} · ${r.nome}`, categoria: "evento" as const, comecaEm: comeca.toISOString(), terminaEm: new Date(comeca.getTime() + a.minutos * 60_000).toISOString(), diaInteiro: false, local: a.local,
      url: `/consultor/nova-area?seccao=mentor-checklist&tp=${encodeURIComponent(r.tp)}&reuniao=${encodeURIComponent(a.etapa)}`, descricao: "Reunião de acompanhamento confirmada pelas duas partes. Guião e resumo na ficha autorizada.", responsavel: "Mentor responsável" }];
  }));
}

/** Só consulta intervalos ocupados; não devolve nomes nem notas de outras fichas. */
export async function verificarConflitoAgenda(q: Pick<PoolClient, "query">, agenda: AgendaAcompanhamento) {
  if (!agenda.proposta) throw new ErroOrientacao("Horário em falta.");
  await q.query("select pg_advisory_xact_lock(hashtext($1))", ["integracao:agenda:confirmacao:v1"]);
  const fim = new Date(Date.parse(agenda.proposta) + agenda.minutos * 60_000).toISOString();
  const { rows } = await q.query(`select 1 as conflito from dashboard_config ficha
    cross join lateral jsonb_each(coalesce(ficha.valor->'orientacao'->'agenda','{}'::jsonb)) reuniao
    where starts_with(ficha.chave,'dashboard2027:integracao:') and ficha.chave like '%:estado:v1'
      and reuniao.value->>'id' <> $1 and reuniao.value->>'inicioConfirmado' is not null
      and reuniao.value->>'estado' not in ('cancelada','faltou')
      and exists(select 1 from jsonb_array_elements_text(reuniao.value->'participantes') participante where participante=any($2::text[]))
      and (reuniao.value->>'inicioConfirmado')::timestamptz < $4::timestamptz
      and (reuniao.value->>'inicioConfirmado')::timestamptz + (reuniao.value->>'minutos')::int*interval '1 minute' > $3::timestamptz
    union all select 1 from webinars w where w.cancelada_em is null and w.sessao_externa_em < $4::timestamptz
      and w.sessao_externa_em + greatest(coalesce(w.duracao_minutos,0),0)*interval '1 minute' > $3::timestamptz
      and exists(select 1 from registrations r where r.webinar_id=w.id and r.cancelada_em is null and r.email=any($2::text[])) limit 1`, [agenda.id, agenda.participantes, agenda.proposta, fim]);
  if (rows.length) throw new ErroOrientacao("Este horário coincide com uma reunião ou inscrição já registada. Propõe outra opção.", 409);
}
