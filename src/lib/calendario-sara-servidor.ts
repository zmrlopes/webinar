import { db } from "./db";
import { temDashboard2027 } from "./dashboard-tp-2027";
import { acontecimentosSessoes, type SessaoCalendario } from "./calendario-consultor-servidor";
/** Uma sessão cancelada na fonte não reaparece como sugestão do PDF. */
export async function retiradasCalendarioSara(email: string) {
  if (!temDashboard2027(email)) return [];
  const { rows } = await db().query<SessaoCalendario>(`select w.id, w.titulo, w.tipo, w.publico_para_leads, w.sessao_externa_em, w.duracao_minutos, false as inscrito
    from webinars w where w.cancelada_em is not null and (w.destinatarios_emails is null or $1 = any(w.destinatarios_emails))
      and w.sessao_externa_em >= '2027-01-01'::date and w.sessao_externa_em < '2027-04-01'::date`, [email]);
  return acontecimentosSessoes(rows);
}
