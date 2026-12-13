import { db } from "./db";
import { validarRespostaMindsetFevereiro, type EntradaRespostaMindsetFevereiro, type RespostaMindsetFevereiro } from "./questionario-mindset-fevereiro";

const PREFIXO = "eventos:mindset-fevereiro:2027:questionario:";
const chaveResposta = (email: string) => `${PREFIXO}${email.trim().toLowerCase()}`;

export async function lerRespostaMindsetFevereiro(email: string): Promise<RespostaMindsetFevereiro | null> {
  const { rows } = await db().query<{ valor: RespostaMindsetFevereiro }>(
    "select valor from dashboard_config where chave = $1", [chaveResposta(email)],
  );
  return rows[0]?.valor ?? null;
}

/** Uma chave por conta: voltar a responder substitui a resposta anterior, sem duplicar. */
export async function guardarRespostaMindsetFevereiro(email: string, corpo: unknown): Promise<RespostaMindsetFevereiro> {
  const entrada: EntradaRespostaMindsetFevereiro = validarRespostaMindsetFevereiro(corpo);
  const resposta: RespostaMindsetFevereiro = { email: email.trim().toLowerCase(), ...entrada, atualizadoEm: new Date().toISOString() };
  await db().query(`insert into dashboard_config (chave, valor) values ($1, $2::jsonb)
    on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`,
  [chaveResposta(email), JSON.stringify(resposta)]);
  return resposta;
}
