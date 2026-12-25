import { consultarInformacoesPiloto, ErroInformacoes } from "@/lib/informacoes-piloto-servidor";
import { origemPedidoValida } from "@/lib/http-piloto";
export const maxDuration = 60;
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  if (!email.includes("@") || email.length > 254 || !["consultar", "ler"].includes(c?.acao)) return Response.json({ erro: "Pedido inválido." }, { status: 400, headers });
  try { return Response.json(await consultarInformacoesPiloto(email, c.acao === "ler" ? c.id : undefined), { headers }); }
  catch (e) { return Response.json({ erro: e instanceof ErroInformacoes ? e.message : "Não foi possível atualizar as informações. Tenta novamente." }, { status: e instanceof ErroInformacoes ? e.status : 503, headers }); }
}
