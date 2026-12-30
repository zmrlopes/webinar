import { origemPedidoValida } from "@/lib/http-piloto";
import { segredoZoomValido } from "@/lib/zoom-webhook";
import { estadoWebhookZoom, guardarSegredoWebhookZoom } from "@/lib/zoom-webhook-servidor";
import { credenciaisContaZoomValidas, ErroContaZoom } from "@/lib/zoom-conta";
import { sincronizarContaZoom } from "@/lib/zoom-conta-servidor";
export const maxDuration = 60;

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null);
  if (!["consultar", "guardar", "ligar", "sincronizar"].includes(c?.acao)) return Response.json({ erro: "Pedido inválido." }, { status: 400, headers });
  if (c.acao === "guardar" && !segredoZoomValido(c.secretToken)) return Response.json({ erro: "Cola o Secret Token completo do Zoom, sem espaços." }, { status: 400, headers });
  try {
    if (c.acao === "ligar" && !credenciaisContaZoomValidas(c.credenciais)) return Response.json({ erro: "Preenche Account ID, Client ID e Client Secret com os valores completos da aplicação Zoom." }, { status: 400, headers });
    if (c.acao === "guardar") {
      if (process.env.ZOOM_WEBHOOK_SECRET_TOKEN) return Response.json({ erro: "O Secret Token está definido no alojamento. Atualiza-o aí." }, { status: 409, headers });
      await guardarSegredoWebhookZoom(c.secretToken);
    }
    const resultado = c.acao === "ligar" ? await sincronizarContaZoom({ credenciais: c.credenciais }) : c.acao === "sincronizar" ? await sincronizarContaZoom() : undefined;
    if (resultado && "ocupado" in resultado && resultado.ocupado) return Response.json({ erro: "Já está a decorrer uma atualização do Zoom. Tenta novamente daqui a pouco." }, { status: 409, headers });
    return Response.json({ ...await estadoWebhookZoom(), ...(resultado ? { resultado } : {}) }, { headers });
  } catch (e) {
    return Response.json({ erro: e instanceof ErroContaZoom ? e.message : "Não foi possível atualizar a ligação ao Zoom." }, { status: e instanceof ErroContaZoom ? e.status : 503, headers });
  }
}
