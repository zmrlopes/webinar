import { tpDoPedido } from "./dashboard-tp-2027";
import { ErroPercursoCore } from "./core-rank-acompanhamento";
import { consultarPercursoCore, guardarPercursoCore, listarEquipaCore } from "./core-rank-acompanhamento-servidor";
import { origemPedidoValida } from "./http-piloto";

export async function responderPercursoCore(request: Request, admin = false): Promise<Response> {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  const tp = tpDoPedido(c?.tpEmail, email, admin);
  if ((!admin && (!email.includes("@") || email.length > 254)) || !tp) return Response.json({ erro: "Acompanhamento indisponível." }, { status: 403, headers });
  const ator = admin ? { admin: true as const } : { email };
  try {
    if (c?.acao === "listar-equipa") return Response.json(await listarEquipaCore(ator), { headers });
    if (c?.acao !== "consultar") await guardarPercursoCore(ator, c, tp);
    return Response.json(await consultarPercursoCore(ator, c?.acao === "consultar" ? c.cursor : undefined, c?.percursoId, tp), { headers });
  } catch (e) {
    return Response.json({ erro: e instanceof ErroPercursoCore ? e.message : "Não foi possível atualizar o Core Rank. Os dados guardados mantêm-se. Tenta novamente." }, { status: e instanceof ErroPercursoCore ? e.status : 503, headers });
  }
}
