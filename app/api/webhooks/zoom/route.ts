import { assinaturaZoomValida, EVENTOS_WEBHOOK_ZOOM, LIMITE_WEBHOOK_ZOOM, referenciaEventoZoom, respostaValidacaoZoom } from "@/lib/zoom-webhook";
import { guardarAvisoWebhookZoom, lerSegredoWebhookZoom } from "@/lib/zoom-webhook-servidor";
import { after } from "next/server";
import { processarAvisoContaZoom } from "@/lib/zoom-conta-servidor";

export const runtime = "nodejs";
export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };

export function GET() {
  return Response.json({ servico: "Zoom webhook", metodo: "POST" }, { headers });
}

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > LIMITE_WEBHOOK_ZOOM) return Response.json({ erro: "Pedido demasiado grande." }, { status: 413, headers });
  const texto = await request.text().catch(() => "");
  if (Buffer.byteLength(texto) > LIMITE_WEBHOOK_ZOOM) return Response.json({ erro: "Pedido demasiado grande." }, { status: 413, headers });
  let corpo;
  try { corpo = JSON.parse(texto); } catch { return Response.json({ erro: "JSON inválido." }, { status: 400, headers }); }
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return Response.json({ erro: "Pedido inválido." }, { status: 400, headers });
  try {
    const segredo = await lerSegredoWebhookZoom();
    if (!segredo) return Response.json({ erro: "Configura o Secret Token em /admin/zoom antes de validar." }, { status: 503, headers });
    // O desafio CRC não é um aviso de reunião e não altera dados.
    if (corpo.event === "endpoint.url_validation") {
      const resposta = respostaValidacaoZoom(corpo.payload?.plainToken, segredo);
      return resposta ? Response.json(resposta, { headers }) : Response.json({ erro: "Desafio inválido." }, { status: 400, headers });
    }
    if (!assinaturaZoomValida(texto, request.headers, segredo)) return Response.json({ erro: "Assinatura inválida." }, { status: 401, headers });
    if (!EVENTOS_WEBHOOK_ZOOM.includes(corpo.event)) return new Response(null, { status: 204, headers });
    const aviso = referenciaEventoZoom(corpo);
    if (!aviso) return Response.json({ erro: "Evento inválido." }, { status: 400, headers });
    // Só confirma a entrega depois de guardar a referência de forma idempotente.
    await guardarAvisoWebhookZoom(aviso);
    // A confirmação não espera pelo Zoom. A fila e o cron permitem repetir se necessário.
    try { after(() => processarAvisoContaZoom(aviso).then(() => {})); } catch { /* Sem contexto HTTP: a referência permanece na fila. */ }
    return new Response(null, { status: 204, headers });
  } catch {
    return Response.json({ erro: "Não foi possível receber o aviso do Zoom. Tenta novamente." }, { status: 503, headers });
  }
}
