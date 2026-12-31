import { randomUUID } from "node:crypto";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { dashboard2027ParaTodos } from "./dashboard-tp-2027";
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
export async function destinatariosResumoPercursos(mentor: string | null, tp = demo): Promise<string[]> {
  const { rows } = await db().query<{ email: string }>(`with recursive linha as (
    select email, upline_email, array[email]::text[] as caminho from equipa_afiliados where email = $1
    union all select e.email, e.upline_email, l.caminho || e.email from equipa_afiliados e join linha l on e.email = l.upline_email where not e.email = any(l.caminho)
  ) select email from linha union select email from equipa_afiliados where email = $2 order by email`, [tp, mentor]);
  return [...new Set(rows.map(r => r.email))];
}
/** O resumo só existe para quem o admin o ativou; abrir a área não ativa envios. */
async function tpsComResumo(): Promise<string[]> {
  if (!dashboard2027ParaTodos()) return [demo];
  const { rows } = await db().query<{ tp: string }>(`select tp from (select distinct on (split_part(chave, ':', 3)) split_part(chave, ':', 3) as tp, valor->'pedido'->'configuracao'->>'pushResumo' as ativo
    from dashboard_config where starts_with(chave, 'dashboard2027:individual:') and split_part(chave, ':', 4) = 'evento' and valor->'pedido'->>'acao' = 'configurar'
    order by split_part(chave, ':', 3), (valor->>'ordem')::bigint desc) c where ativo = 'true' order by tp`);
  return rows.map(r => r.tp);
}
type ContextoPush = Pick<Awaited<ReturnType<typeof consultarIndividual>>, "configuracao" | "mentor" | "papel">;
export async function processarResumoPushPercursos({ agora = new Date(), enviar = enviarPushComResultado, consultar = consultarIndividual, duracaoMs = 40000 }: {
  agora?: Date; enviar?: (email: string, aviso: AvisoPush) => Promise<ResultadoPush>;
  consultar?: (ator: Parameters<typeof consultarIndividual>[0], formacoes: boolean, tp?: string) => Promise<ContextoPush>; duracaoMs?: number;
} = {}) {
  const janela = janelaResumoPercursos(agora);
  if (!janela) return { estado: "fora-do-horario", enviadas: 0, falhas: 0 };
  const limite = Date.now() + duracaoMs, candidatos = new Map<string, string>();
  let ativo = false;
  for (const tp of await tpsComResumo()) {
    const ficha = await consultar({ admin: true }, false, tp);
    if (!ficha.configuracao.pushResumo) continue;
    ativo = true;
    // Quem acompanha várias pessoas recebe um único resumo por semana.
    for (const email of await destinatariosResumoPercursos(ficha.mentor, tp)) if (!candidatos.has(email) || email === tp) candidatos.set(email, tp);
  }
  if (!ativo) return { estado: "desativado", enviadas: 0, falhas: 0 };
  let enviadas = 0, falhas = 0;
  for (const [email, tp] of candidatos) {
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
      const atual = await consultar({ email }, false, tp);
      if (!atual.configuracao.pushResumo) estado = "cancelado";
      else {
        const resultado = await enviar(email, { titulo: "Resumo semanal · Tropa de Elite", corpo: "O resumo dos percursos e os pontos a acompanhar estão disponíveis no dashboard.",
          url: email === tp ? "/consultor/nova-area?seccao=core-rank" : "/consultor/nova-area?seccao=mentor-checklist", tag: `resumo-percursos-${janela.domingo}` });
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
