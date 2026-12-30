import { origemPedidoValida } from "@/lib/http-piloto";
import { segredoZoomValido } from "@/lib/zoom-webhook";
import { estadoWebhookZoom, guardarSegredoWebhookZoom } from "@/lib/zoom-webhook-servidor";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null);
  if (!["consultar", "guardar"].includes(c?.acao)) return Response.json({ erro: "Pedido inválido." }, { status: 400, headers });
  if (c.acao === "guardar" && !segredoZoomValido(c.secretToken)) return Response.json({ erro: "Cola o Secret Token completo do Zoom, sem espaços." }, { status: 400, headers });
  try {
    if (c.acao === "guardar") {
      if (process.env.ZOOM_WEBHOOK_SECRET_TOKEN) return Response.json({ erro: "O Secret Token está definido no alojamento. Atualiza-o aí." }, { status: 409, headers });
      await guardarSegredoWebhookZoom(c.secretToken);
    }
    return Response.json(await estadoWebhookZoom(), { headers });
  } catch {
    return Response.json({ erro: "Não foi possível atualizar a ligação ao Zoom." }, { status: 503, headers });
  }
}
