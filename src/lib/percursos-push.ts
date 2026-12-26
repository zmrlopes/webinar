import { randomUUID } from "node:crypto";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { somarDias } from "./core-rank";
import { consultarIndividual } from "./percursos-individuais-servidor";
import { ErroIndividual } from "./percursos-individuais";
import { enviarPushComResultado, type AvisoPush, type ResultadoPush } from "./push";

export const PREFIXO_PUSH_PERCURSOS = "dashboard2027:resumo-push:";
/** O cron corre em UTC; a janela real é sempre domingo às 10h de Lisboa. */
export function janelaResumoPercursos(agora = new Date()): { domingo: string; inicio: string } | null {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(agora);
  const valor = (tipo: string) => partes.find(p => p.type === tipo)!.value;
  const domingo = `${valor("year")}-${valor("month")}-${valor("day")}`;
  if (new Date(`${domingo}T12:00:00Z`).getUTCDay() !== 0 || valor("hour") !== "10") return null;
  return { domingo, inicio: somarDias(domingo, -6) };
}
export async function destinatariosResumoPercursos(mentor: string | null): Promise<string[]> {
  const { rows } = await db().query<{ email: string }>(`with recursive linha as (
    select email, upline_email, array[email]::text[] as caminho from equipa_afiliados where email = $1
    union all select e.email, e.upline_email, l.caminho || e.email from equipa_afiliados e join linha l on e.email = l.upline_email where not e.email = any(l.caminho)
  ) select email from linha union select email from equipa_afiliados where email = $2 order by email`, [demo, mentor]);
  return [...new Set(rows.map(r => r.email))];
}
type ContextoPush = Pick<Awaited<ReturnType<typeof consultarIndividual>>, "configuracao" | "mentor" | "papel">;
export async function processarResumoPushPercursos({ agora = new Date(), enviar = enviarPushComResultado, consultar = consultarIndividual, duracaoMs = 40000 }: {
  agora?: Date; enviar?: (email: string, aviso: AvisoPush) => Promise<ResultadoPush>;
  consultar?: (ator: Parameters<typeof consultarIndividual>[0], formacoes: boolean) => Promise<ContextoPush>; duracaoMs?: number;
} = {}) {
  const janela = janelaResumoPercursos(agora);
  if (!janela) return { estado: "fora-do-horario", enviadas: 0, falhas: 0 };
  const ficha = await consultar({ admin: true }, false);
  if (!ficha.configuracao.pushResumo) return { estado: "desativado", enviadas: 0, falhas: 0 };
  const candidatos = await destinatariosResumoPercursos(ficha.mentor), limite = Date.now() + duracaoMs;
  let enviadas = 0, falhas = 0;
  for (const email of candidatos) {
    if (Date.now() >= limite) break;
    const chave = `${PREFIXO_PUSH_PERCURSOS}${janela.domingo}:${email}`;
    await db().query(`insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do nothing`, [chave, JSON.stringify({ email, domingo: janela.domingo, estado: "pendente", tentativas: 0 })]);
    const token = randomUUID();
    const { rows } = await db().query<{ valor: { tentativas: number } }>(`update dashboard_config set valor = valor || jsonb_build_object(
      'estado', 'a-enviar', 'token', $2::text, 'reservaAte', now() + interval '2 minutes'), atualizado_em = now()
      where chave = $1 and coalesce((valor->>'tentativas')::int, 0) < 3
        and (valor->>'estado' = 'pendente' or (valor->>'estado' = 'a-enviar' and (valor->>'reservaAte')::timestamptz < now())) returning valor`, [chave, token]);
    if (!rows.length) continue;
    let estado = "enviado";
    try {
      // A relação atual é verificada também depois de reservar o envio.
      const atual = await consultar({ email }, false);
      if (!atual.configuracao.pushResumo) estado = "cancelado";
      else {
        const resultado = await enviar(email, { titulo: "Resumo semanal · Tropa de Elite", corpo: "O resumo dos percursos e os pontos a acompanhar estão disponíveis no dashboard.",
          url: email === demo ? "/consultor/nova-area?seccao=core-rank" : "/consultor/nova-area?seccao=mentor-checklist", tag: `resumo-percursos-${janela.domingo}` });
        if (!resultado.configurado || resultado.falhas) throw Error("Entrega por concluir");
        if (resultado.enviadas) enviadas++; else estado = "sem-subscricao";
      }
    } catch (e) {
      if (e instanceof ErroIndividual && e.status === 403) estado = "cancelado";
      else { estado = "pendente"; falhas++; }
    }
    await db().query(`update dashboard_config set valor = (valor - 'token' - 'reservaAte') || jsonb_build_object(
      'estado', $3::text, 'tentativas', coalesce((valor->>'tentativas')::int, 0) + 1, 'atualizadoEm', $4::text), atualizado_em = now()
      where chave = $1 and valor->>'token' = $2`, [chave, token, estado, agora.toISOString()]);
  }
  return { estado: falhas ? "pendente" : "processado", enviadas, falhas };
}
