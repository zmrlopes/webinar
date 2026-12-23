import { NextResponse } from "next/server";
import { ErroOnboarding } from "@/lib/onboarding-tp";
import { consultarOnboarding, guardarOnboarding } from "@/lib/onboarding-tp-servidor";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";

// Protegida pela autenticação de administrador de /api/admin em proxy.ts.
export async function POST(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "private, no-store" };
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== new URL(request.url).host) throw Error(); }
    catch { return NextResponse.json({ erro: "Pedido inválido." }, { status: 403, headers }); }
  }
  const corpo = await request.json().catch(() => null);
  if (corpo?.tpEmail !== undefined && corpo.tpEmail !== EMAIL_PAINEL_DEMONSTRACAO) return NextResponse.json({ erro: "Esta entrega acompanha apenas a conta de teste." }, { status: 403, headers });
  try {
    if (corpo?.acao !== "consultar") await guardarOnboarding({ admin: true }, corpo);
    return NextResponse.json(await consultarOnboarding({ admin: true }, corpo?.acao === "consultar" ? corpo.cursor : undefined), { headers });
  } catch (erro) {
    if (erro instanceof ErroOnboarding) return NextResponse.json({ erro: erro.message }, { status: erro.status, headers });
    return NextResponse.json({ erro: "Não foi possível carregar o Onboarding. Tenta novamente." }, { status: 503, headers });
  }
}
