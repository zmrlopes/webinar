import { SQL_DEMO_NOVO_TP } from "./demo-novo-tp";
import type { PoolClient } from "pg";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { META_ONBOARDING } from "./onboarding-tp";

export const CHAVE_CONCLUSAO_ONBOARDING = `dashboard2027:onboarding:${demo}:conclusao`;
export interface ConclusaoOnboarding { em: string; faturacao: number; fichaAtualizadaEm: string; nome: string }
/** Conclusão persistente baseada só nas vendas próprias importadas. Não envia comunicações externas. */
export async function sincronizarConclusaoOnboarding(q: Pick<PoolClient, "query"> = db()): Promise<ConclusaoOnboarding | null> {
  const { rows } = await q.query<{ valor: ConclusaoOnboarding }>(`with nova as (
    insert into dashboard_config (chave, valor)
    select $1, jsonb_build_object('em', now(), 'faturacao', tp.vendas, 'fichaAtualizadaEm', tp.atualizado_em, 'nome', tp.nome)
      from equipa_afiliados tp where tp.email = $2 and tp.vendas >= $3 and tp.atualizado_em is not null
      and coalesce((${SQL_DEMO_NOVO_TP})->>'ativo', 'false') <> 'true'
    on conflict (chave) do nothing returning valor
  ) select valor from nova union all select valor from dashboard_config where chave = $1 and coalesce((${SQL_DEMO_NOVO_TP})->>'ativo', 'false') <> 'true' limit 1`, [CHAVE_CONCLUSAO_ONBOARDING, demo, META_ONBOARDING]);
  return rows[0]?.valor ?? null;
}
