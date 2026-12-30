import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const EVENTOS_WEBHOOK_ZOOM = ["meeting.created", "meeting.updated", "meeting.deleted"] as const;
export const LIMITE_WEBHOOK_ZOOM = 128 * 1024;

export function segredoZoomValido(segredo: unknown): segredo is string {
  return typeof segredo === "string" && /^[\x21-\x7e]{16,512}$/.test(segredo);
}

export function respostaValidacaoZoom(token: unknown, segredo: string) {
  if (typeof token !== "string" || !/^[\x20-\x7e]{1,256}$/.test(token)) return null;
  return { plainToken: token, encryptedToken: createHmac("sha256", segredo).update(token).digest("hex") };
}

export function assinaturaZoomValida(corpo: string, headers: Headers, segredo: string, agora = Date.now()) {
  const tempo = headers.get("x-zm-request-timestamp") ?? "", assinatura = headers.get("x-zm-signature") ?? "";
  if (!/^\d{10,11}$/.test(tempo) || Math.abs(agora / 1000 - Number(tempo)) > 300 || !/^v0=[a-f0-9]{64}$/.test(assinatura)) return false;
  const esperada = createHmac("sha256", segredo).update(`v0:${tempo}:${corpo}`).digest();
  return timingSafeEqual(esperada, Buffer.from(assinatura.slice(3), "hex"));
}

export interface AvisoZoomRecebido {
  evento: typeof EVENTOS_WEBHOOK_ZOOM[number];
  emZoom: number;
  recebidoEm: string;
  contaId: string;
  reuniaoId: string;
  ocorrenciaId?: string;
}

/** A fila guarda só referências; títulos, participantes e links privados não são copiados. */
export function referenciaEventoZoom(corpo: unknown, agora = new Date()): AvisoZoomRecebido | null {
  if (!corpo || typeof corpo !== "object") return null;
  const c = corpo as Record<string, unknown>, payload = c.payload as Record<string, unknown> | undefined;
  const objeto = payload?.object as Record<string, unknown> | undefined;
  const id = typeof objeto?.id === "string" ? objeto.id : Number.isSafeInteger(objeto?.id) ? String(objeto!.id) : "";
  if (!EVENTOS_WEBHOOK_ZOOM.includes(c.event as AvisoZoomRecebido["evento"]) || !Number.isSafeInteger(c.event_ts) || Number(c.event_ts) < 0
    || typeof payload?.account_id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(payload.account_id) || !/^\d{5,20}$/.test(id)) return null;
  const ocorrencia = objeto?.occurrence_id;
  if (ocorrencia !== undefined && (typeof ocorrencia !== "string" || !/^\d{1,30}$/.test(ocorrencia))) return null;
  return { evento: c.event as AvisoZoomRecebido["evento"], emZoom: Number(c.event_ts), recebidoEm: agora.toISOString(), contaId: payload.account_id, reuniaoId: id, ...(ocorrencia ? { ocorrenciaId: ocorrencia as string } : {}) };
}

export function chaveEventoZoom(aviso: AvisoZoomRecebido) {
  const identidade = JSON.stringify([aviso.evento, aviso.emZoom, aviso.contaId, aviso.reuniaoId, aviso.ocorrenciaId ?? null]);
  return `zoom:webhook:entrada:v1:${createHash("sha256").update(identidade).digest("hex")}`;
}
