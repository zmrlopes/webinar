import { consultarComunidadesPiloto } from "@/lib/comunidades-piloto-servidor";
import { ErroComunidades } from "@/lib/comunidades-piloto";
import { origemPedidoValida } from "@/lib/http-piloto";
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  try { return Response.json(await consultarComunidadesPiloto(email), { headers }); }
  catch (e) { return Response.json({ erro: e instanceof ErroComunidades ? e.message : "Não foi possível consultar os grupos." }, { status: e instanceof ErroComunidades ? e.status : 503, headers }); }
}
