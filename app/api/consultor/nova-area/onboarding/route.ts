import { NextResponse } from "next/server";
import { tpDoPedido } from "@/lib/dashboard-tp-2027";
import { ErroOnboarding } from "@/lib/onboarding-tp";
import { consultarOnboarding, guardarOnboarding } from "@/lib/onboarding-tp-servidor";

export async function POST(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "private, no-store" };
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== new URL(request.url).host) throw Error(); }
    catch { return NextResponse.json({ erro: "Pedido inválido." }, { status: 403, headers }); }
  }
  const corpo = await request.json().catch(() => null);
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  const tp = tpDoPedido(corpo?.tpEmail, email);
  if (!email.includes("@") || email.length > 254 || !tp) return NextResponse.json({ erro: "Acompanhamento indisponível para esta conta." }, { status: 403, headers });
  try {
    if (corpo?.acao !== "consultar") await guardarOnboarding({ email }, corpo, tp);
    return NextResponse.json(await consultarOnboarding({ email }, corpo?.acao === "consultar" ? corpo.cursor : undefined, tp), { headers });
  } catch (erro) {
    if (erro instanceof ErroOnboarding) return NextResponse.json({ erro: erro.message }, { status: erro.status, headers });
    return NextResponse.json({ erro: "Não foi possível atualizar o acompanhamento. Os dados guardados mantêm-se. Tenta novamente." }, { status: 503, headers });
  }
}
