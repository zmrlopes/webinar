import { temAcessoZoomCalendario } from "./calendario-consultor";

/** Referência imutável das sessões que já existiam ao ligar o calendário. */
export const CHAVE_SESSOES_INICIAIS_ZOOM = "zoom:conta:sessoes-iniciais:v1";

export interface CredenciaisContaZoom { accountId: string; clientId: string; clientSecret: string }
export interface SessaoContaZoom { referencia: string; reuniaoId: string; titulo: string; comecaEm: string; duracao: number; link: string }
export class ErroContaZoom extends Error {
  constructor(mensagem: string, readonly status = 503) { super(mensagem); }
}
export function credenciaisContaZoomValidas(v: unknown): v is CredenciaisContaZoom {
  if (!v || typeof v !== "object") return false;
  const c = v as Record<string, unknown>;
  return typeof c.accountId === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(c.accountId)
    && typeof c.clientId === "string" && /^[a-zA-Z0-9_-]{1,256}$/.test(c.clientId)
    && typeof c.clientSecret === "string" && /^[\x21-\x7e]{12,512}$/.test(c.clientSecret);
}
export function prefixoContaZoom(accountId: string) { return `zoom-proprio:${accountId}:`; }
const identificador = (v: unknown) => typeof v === "string" && /^\d{5,20}$/.test(v) ? v : typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? String(v) : null;

/** Uma ocorrência por sessão, sempre com data e acesso reais do Zoom. */
export function sessoesDaContaZoom(conta: string, valor: unknown, agora = new Date()): { sessoes: SessaoContaZoom[]; semData: boolean } {
  const m = valor as Record<string, unknown> | null, id = identificador(m?.id);
  if (!m || !id || !Number.isInteger(m.type)) throw new ErroContaZoom("O Zoom devolveu uma reunião incompleta.");
  if (m.type === 3) return { sessoes: [], semData: true };
  if (m.type !== 2 && m.type !== 8) return { sessoes: [], semData: false };
  if (typeof m.topic !== "string" || !m.topic.trim() || m.topic.length > 1000 || typeof m.join_url !== "string"
    || !temAcessoZoomCalendario({ url: m.join_url } as Parameters<typeof temAcessoZoomCalendario>[0])) throw new ErroContaZoom("O Zoom devolveu uma reunião sem título ou acesso válido.");
  const ocorrencias: Record<string, unknown>[] = m.type === 8
    ? Array.isArray(m.occurrences) ? m.occurrences : (() => { throw new ErroContaZoom("O Zoom não devolveu as ocorrências da reunião."); })()
    : [{ start_time: m.start_time, duration: m.duration }];
  const sessoes: SessaoContaZoom[] = [], vistas = new Set<string>();
  for (const o of ocorrencias) {
    if (!o || typeof o !== "object") throw new ErroContaZoom("Ocorrência Zoom incompleta.");
    if (o.status === "deleted") continue;
    const inicio = o.start_time, duracao = o.duration ?? m.duration, ocorrencia = m.type === 8 ? o.occurrence_id : "unica";
    if (typeof inicio !== "string" || !/(Z|[+-]\d{2}:\d{2})$/.test(inicio) || !Number.isFinite(Date.parse(inicio))
      || typeof duracao !== "number" || !Number.isSafeInteger(duracao) || duracao < 0 || duracao > 10080
      || typeof ocorrencia !== "string" || !/^(unica|\d{1,30})$/.test(ocorrencia) || vistas.has(ocorrencia)) throw new ErroContaZoom("O Zoom devolveu uma data, duração ou ocorrência inválida.");
    vistas.add(ocorrencia);
    if (Date.parse(inicio) + duracao * 60000 < agora.getTime()) continue;
    sessoes.push({ referencia: `${prefixoContaZoom(conta)}${id}:${ocorrencia}`, reuniaoId: id, titulo: m.topic.trim(), comecaEm: new Date(inicio).toISOString(), duracao, link: m.join_url });
  }
  return { sessoes, semData: false };
}
