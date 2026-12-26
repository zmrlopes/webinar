import { consultarMarketingPiloto, ErroMarketing } from "@/lib/marketing-piloto-servidor";
import { origemPedidoValida } from "@/lib/http-piloto";
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  try { return Response.json(await consultarMarketingPiloto(email), { headers }); }
  catch (e) { return Response.json({ erro: e instanceof ErroMarketing ? e.message : "Não foi possível carregar os materiais. Tenta novamente." }, { status: e instanceof ErroMarketing ? e.status : 503, headers }); }
}
