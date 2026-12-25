import { EMAIL_PAINEL_DEMONSTRACAO } from "./demo";
import { ErroPercursoCore } from "./core-rank-acompanhamento";
import { consultarPercursoCore, guardarPercursoCore } from "./core-rank-acompanhamento-servidor";
import { origemPedidoValida } from "./http-piloto";

export async function responderPercursoCore(request: Request, admin = false): Promise<Response> {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  if ((!admin && (!email.includes("@") || email.length > 254)) || (c?.tpEmail !== undefined && c.tpEmail !== EMAIL_PAINEL_DEMONSTRACAO)) return Response.json({ erro: "Acompanhamento indisponível." }, { status: 403, headers });
  const ator = admin ? { admin: true as const } : { email };
  try {
    if (c?.acao !== "consultar") await guardarPercursoCore(ator, c);
    return Response.json(await consultarPercursoCore(ator, c?.acao === "consultar" ? c.cursor : undefined, c?.percursoId), { headers });
  } catch (e) {
    return Response.json({ erro: e instanceof ErroPercursoCore ? e.message : "Não foi possível atualizar o Core Rank. Os dados guardados mantêm-se. Tenta novamente." }, { status: e instanceof ErroPercursoCore ? e.status : 503, headers });
  }
}
