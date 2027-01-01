import { origemPedidoValida } from "@/lib/http-piloto";
import { consultarIncentivos, ErroIncentivos } from "@/lib/incentivos-2027-servidor";

/** Consulta privada do próprio TP. Não existe nenhuma escrita por aqui. */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  if (c?.acao !== "consultar" || !email) return Response.json({ erro: "Pedido inválido." }, { status: 400, headers });
  try { return Response.json(await consultarIncentivos(email, c.exemplo === true), { headers }); }
  catch (e) { return Response.json({ erro: e instanceof ErroIncentivos ? e.message : "Não foi possível atualizar os incentivos. Tenta novamente." }, { status: e instanceof ErroIncentivos ? e.status : 503, headers }); }
}
