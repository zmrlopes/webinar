import { SQL_DEMO_NOVO_TP } from "./demo-novo-tp";
import type { PoolClient } from "pg";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { META_ONBOARDING } from "./onboarding-tp";

export const chaveConclusaoOnboarding = (tp: string) => `dashboard2027:onboarding:${tp}:conclusao`;
export const CHAVE_CONCLUSAO_ONBOARDING = chaveConclusaoOnboarding(demo);
/** A simulação de novo TP só trava a conclusão da conta de teste. */
const semSimulacao = (coluna: string) => `(${coluna} <> '${demo}' or coalesce((${SQL_DEMO_NOVO_TP})->>'ativo', 'false') <> 'true')`;
export interface ConclusaoOnboarding { em: string; faturacao: number; fichaAtualizadaEm: string; nome: string }
/** Conclusão persistente baseada só nas vendas próprias importadas. Não envia comunicações externas. */
export async function sincronizarConclusaoOnboarding(q: Pick<PoolClient, "query"> = db(), tp = demo): Promise<ConclusaoOnboarding | null> {
  const { rows } = await q.query<{ valor: ConclusaoOnboarding }>(`with nova as (
    insert into dashboard_config (chave, valor)
    select $1, jsonb_build_object('em', now(), 'faturacao', tp.vendas, 'fichaAtualizadaEm', tp.atualizado_em, 'nome', tp.nome)
      from equipa_afiliados tp where tp.email = $2 and tp.vendas >= $3 and tp.atualizado_em is not null
      and ${semSimulacao("tp.email")}
    on conflict (chave) do nothing returning valor
  ) select valor from nova union all select valor from dashboard_config where chave = $1 and ${semSimulacao("$2::text")} limit 1`, [chaveConclusaoOnboarding(tp), tp, META_ONBOARDING]);
  return rows[0]?.valor ?? null;
}
/** Regista de uma vez quem já chegou à meta e devolve as conclusões da própria conta e dos seus diretos atuais. */
export async function conclusoesDaConta(email: string, q: Pick<PoolClient, "query"> = db()): Promise<{ email: string; valor: ConclusaoOnboarding }[]> {
  await sincronizarConclusoesEquipa(q, email);
  return (await q.query<{ email: string; valor: ConclusaoOnboarding }>(`select tp.email, c.valor from equipa_afiliados tp
    join dashboard_config c on c.chave = 'dashboard2027:onboarding:' || tp.email || ':conclusao'
    where (tp.email = $1 or tp.upline_email = $1) and ${semSimulacao("tp.email")}`, [email])).rows;
}
export async function sincronizarConclusoesEquipa(q: Pick<PoolClient, "query"> = db(), email: string | null = null): Promise<void> {
  await q.query(`insert into dashboard_config (chave, valor)
    select 'dashboard2027:onboarding:' || tp.email || ':conclusao', jsonb_build_object('em', now(), 'faturacao', tp.vendas, 'fichaAtualizadaEm', tp.atualizado_em, 'nome', tp.nome)
    from equipa_afiliados tp where tp.vendas >= $1 and tp.atualizado_em is not null and ($2::text is null or tp.email = $2 or tp.upline_email = $2) and ${semSimulacao("tp.email")}
    on conflict (chave) do nothing`, [META_ONBOARDING, email]);
}
