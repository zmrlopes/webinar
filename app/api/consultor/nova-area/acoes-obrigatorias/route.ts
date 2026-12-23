import { NextResponse } from "next/server";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";
import { buscarMembroEquipa } from "@/lib/equipa";
import { ErroAcaoObrigatoria } from "@/lib/acoes-obrigatorias";
import { confirmarAcaoObrigatoria, obterAcoesPendentes } from "@/lib/acoes-obrigatorias-servidor";

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  if (!temDashboard2027(email)) return NextResponse.json({ erro: "Acesso reservado à conta de teste." }, { status: 403 });
  try {
    if (!(await buscarMembroEquipa(email))) return NextResponse.json({ erro: "Não encontrámos esta conta na equipa." }, { status: 403 });
    if (corpo?.acao === "concluir") await confirmarAcaoObrigatoria(email, corpo);
    else if (corpo?.acao !== "consultar") throw new ErroAcaoObrigatoria("Pedido inválido.");
    return NextResponse.json({ pendentes: await obterAcoesPendentes(email) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (erro) {
    if (erro instanceof ErroAcaoObrigatoria) return NextResponse.json({ erro: erro.message }, { status: erro.status });
    console.error("falha nas ações obrigatórias:", erro);
    return NextResponse.json({ erro: "Não foi possível verificar as ações pendentes. Tenta novamente." }, { status: 500 });
  }
}
