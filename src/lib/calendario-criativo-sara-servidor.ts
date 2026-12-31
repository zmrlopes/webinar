import { db } from "./db";
import { temDashboard2027 } from "./dashboard-tp-2027";
import { ErroIndividual } from "./percursos-individuais";
import { publicacaoSaraValida, publicadosSara } from "./calendario-criativo-sara";
export const chaveCriativoSara = (email: string) => `dashboard2027:criativo-janeiro:${email}`;
export async function consultarCriativoSara(email: string, marcar?: { id: unknown; publicado: unknown }) {
  if (!temDashboard2027(email)) throw new ErroIndividual("O calendário de janeiro está em teste nesta conta.", 403);
  if (!(await db().query("select email from equipa_afiliados where email = $1", [email])).rows.length) throw new ErroIndividual("Conta não encontrada na equipa.", 403);
  if (marcar && (!publicacaoSaraValida(marcar.id) || typeof marcar.publicado !== "boolean")) throw new ErroIndividual("Escolhe uma publicação válida.");
  const { rows } = marcar ? await db().query<{ valor: unknown }>(`insert into dashboard_config (chave, valor)
    values ($1, case when $3 then jsonb_build_array($2::text) else '[]'::jsonb end)
    on conflict (chave) do update set valor = (select coalesce(jsonb_agg(id order by id), '[]'::jsonb) from (
      select v.id from jsonb_array_elements_text(dashboard_config.valor) v(id) where v.id <> $2
      union select $2::text where $3) atuais), atualizado_em = now() returning valor`, [chaveCriativoSara(email), marcar.id, marcar.publicado])
    : await db().query<{ valor: unknown }>("select valor from dashboard_config where chave = $1", [chaveCriativoSara(email)]);
  return { publicados: publicadosSara(rows[0]?.valor) };
}
/** Consultores com publicações de janeiro assinaladas, para o admin. */
export async function listarRankingCriativoSara(): Promise<{ email: string; nome: string; total: number }[]> {
  const { rows } = await db().query<{ email: string; nome: string; valor: unknown }>(`select tp.email, tp.nome, c.valor from dashboard_config c
    join equipa_afiliados tp on c.chave = 'dashboard2027:criativo-janeiro:' || tp.email`);
  return rows.map(r => ({ email: r.email, nome: r.nome, total: publicadosSara(r.valor).length })).filter(r => r.total).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, "pt"));
}
