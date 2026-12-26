import { consultarCriativoSara } from "@/lib/calendario-criativo-sara-servidor";
import { ErroIndividual } from "@/lib/percursos-individuais";
import { origemPedidoValida } from "@/lib/http-piloto";
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  if (!["consultar", "marcar"].includes(c?.acao)) return Response.json({ erro: "Pedido inválido." }, { status: 400, headers });
  try { return Response.json(await consultarCriativoSara(email, c.acao === "marcar" ? { id: c.id, publicado: c.publicado } : undefined), { headers }); }
  catch (e) { return Response.json({ erro: e instanceof ErroIndividual ? e.message : "Não foi possível atualizar o calendário. A última consulta mantém-se." }, { status: e instanceof ErroIndividual ? e.status : 503, headers }); }
}
