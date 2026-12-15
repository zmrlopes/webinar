import { db } from "./db";
import { CONDICAO_CONSULTOR_COM_PAINEL } from "./equipa";
import { notificarPush, type AvisoPush } from "./push";

const PREFIXO = "notificacao-novidade:v1:";

/**
 * Garante uma notificação push à equipa na primeira publicação de uma
 * sondagem ou comunicado novo — chamar isto (com um `id` fixo e estável
 * para essa novidade, ex: "sondagem-<evento>") a partir de um pedido que a
 * equipa visita com frequência pouco depois de a novidade entrar em
 * produção (ex: a rota da secção onde a sondagem vive) é o único passo
 * necessário sempre que se cria uma sondagem/comunicado — nunca a partir
 * de rotas documentadas como só-leitura (ex: os avisos do Início). O
 * registo em `dashboard_config` garante que só a primeira chamada a vencer
 * a corrida envia — as seguintes, mesmo que simultâneas ou meses depois,
 * não voltam a enviar nem a repetir o trabalho.
 */
export async function notificarNovidadeEquipa(
  id: string, aviso: AvisoPush, enviar: (email: string, aviso: AvisoPush) => Promise<void> = notificarPush,
): Promise<void> {
  const { rows } = await db().query<{ chave: string }>(
    `insert into dashboard_config (chave, valor) values ($1, $2::jsonb)
     on conflict (chave) do nothing returning chave`,
    [`${PREFIXO}${id}`, JSON.stringify({ enviadoEm: new Date().toISOString() })],
  );
  if (rows.length === 0) return;

  const { rows: destinatarios } = await db().query<{ email: string }>(
    `select distinct equipa_afiliados.email from equipa_afiliados
     where ${CONDICAO_CONSULTOR_COM_PAINEL}
       and exists (select 1 from push_subscriptions s where s.email = equipa_afiliados.email)`,
  );
  await Promise.all(destinatarios.map(d =>
    enviar(d.email, aviso).catch(erro => console.error(`falha ao enviar push de novidade (${id}) a ${d.email}:`, erro)),
  ));
}
