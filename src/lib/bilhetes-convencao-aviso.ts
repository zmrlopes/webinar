import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO } from "./demo";
import type { EmailSender } from "./email";
import { notificarPush } from "./push";

/**
 * Aviso único (email + notificação da app) a quem já tem bilhete comprado
 * ou pedido para a Convenção Nacional iCligo, sobre o prazo de pagamento.
 * Disparado à mão em /admin/bilhetes-convencao-aviso. Mesmo desenho de
 * src/lib/formacoes-aviso.ts.
 */

const PRAZO_TEXTO = "26 de dezembro de 2026";
const BASE = process.env.SITE_BASE_URL ?? "https://webinar.viajareviver.net";
const URL_CONVENCAO = `${BASE}/consultor/nova-area?seccao=eventos-presenciais`;

function mensagemPrazoConvencao(nome: string): { assunto: string; corpoTexto: string } {
  return {
    assunto: "⏳ Convenção Nacional iCligo — o prazo de pagamento é dia 26 de dezembro",
    corpoTexto:
      `Olá${nome ? ` ${nome}` : ""},\n\n` +
      `Tens bilhete comprado ou pedido para a Convenção Nacional iCligo 2027 (13 de março, TGV).\n\n` +
      `O prazo para enviares o comprovativo de pagamento — ou da primeira parte, se escolheste pagar em duas vezes — ` +
      `é já no dia ${PRAZO_TEXTO}.\n\n` +
      `Envia o comprovativo no teu painel:\n${URL_CONVENCAO}\n\n` +
      `Qualquer dúvida, fala connosco.\nEquipa Viajar é Viver`,
  };
}

const AVISO_PUSH = {
  titulo: "Convenção — prazo de pagamento",
  corpo: `O prazo de pagamento do teu bilhete para a Convenção é já a ${PRAZO_TEXTO}.`,
  url: "/consultor/nova-area?seccao=eventos-presenciais",
};

export interface ResultadoAvisoPrazoConvencao {
  enviados: number;
  falhas: number;
  /** Quantos destinatários faltam avisar — 0 quando o aviso ficou completo. */
  restantes: number;
}

const chaveEmail = (email: string) => email.trim().toLowerCase();

/** Quantos destinatários (um por pedido de bilhete) ainda não foram avisados. */
export async function contarPorAvisarPrazoConvencao(): Promise<number> {
  const { rows } = await db().query<{ restantes: string }>(
    `select count(*) as restantes from pedidos_bilhete_convencao
     where email <> ''
       and not exists (
         select 1 from avisos_bilhetes_convencao_prazo a where a.destinatario = lower(trim(pedidos_bilhete_convencao.email))
       )`,
  );
  return Number(rows[0]?.restantes ?? 0);
}

/** Quantos já foram avisados (com sucesso / com falha). */
export async function resumoAvisosPrazoConvencao(): Promise<{ sucesso: number; falhas: number }> {
  const { rows } = await db().query<{ sucesso: string; falhas: string }>(
    `select count(*) filter (where sucesso) as sucesso, count(*) filter (where not sucesso) as falhas
     from avisos_bilhetes_convencao_prazo`,
  );
  return { sucesso: Number(rows[0]?.sucesso ?? 0), falhas: Number(rows[0]?.falhas ?? 0) };
}

/**
 * Com `teste`, vai só ao painel de demonstração e não fica registado. Sem
 * `teste`, avisa até `limite` destinatários (um por pedido de bilhete) que
 * ainda não estejam em avisos_bilhetes_convencao_prazo — o painel chama
 * isto em lotes até `restantes` chegar a zero, e voltar a chamar nunca
 * repete o aviso a quem já o recebeu.
 */
export async function avisarPrazoPagamentoConvencao(
  sender: EmailSender,
  { teste, limite }: { teste: boolean; limite: number },
): Promise<ResultadoAvisoPrazoConvencao> {
  const destinatarios = teste
    ? (
        await db().query<{ email: string; nome: string | null }>(
          `select $1::text as email, (select nome from equipa_afiliados where email = $1) as nome`,
          [EMAIL_PAINEL_DEMONSTRACAO],
        )
      ).rows
    : (
        await db().query<{ email: string; nome: string }>(
          `select email, nome from pedidos_bilhete_convencao
           where email <> ''
             and not exists (
               select 1 from avisos_bilhetes_convencao_prazo a where a.destinatario = lower(trim(pedidos_bilhete_convencao.email))
             )
           order by email
           limit $1`,
          [limite],
        )
      ).rows;

  let enviados = 0;
  let falhas = 0;

  for (const d of destinatarios) {
    // Fora do try do email: um email falhado não pode levar atrás a
    // notificação de quem tem a app instalada.
    await notificarPush(d.email, AVISO_PUSH).catch((erroPush) =>
      console.error(`falha ao enviar push a ${d.email}:`, erroPush),
    );

    let erro: string | null = null;
    try {
      await sender.enviar({ destinatario: d.email, ...mensagemPrazoConvencao(d.nome ?? "") });
      enviados += 1;
    } catch (e) {
      erro = e instanceof Error ? e.message : String(e);
      falhas += 1;
      console.error(`falha ao avisar ${d.email} sobre o prazo da Convenção:`, e);
    }

    if (!teste) {
      await db().query(
        `insert into avisos_bilhetes_convencao_prazo (destinatario, sucesso, erro) values ($1, $2, $3)
         on conflict (destinatario) do nothing`,
        [chaveEmail(d.email), erro === null, erro],
      );
    }
  }

  return { enviados, falhas, restantes: teste ? 0 : await contarPorAvisarPrazoConvencao() };
}
