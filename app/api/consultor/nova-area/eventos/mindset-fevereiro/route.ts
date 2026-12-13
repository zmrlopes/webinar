import { NextResponse } from "next/server";
import { temAcessoNovaArea } from "@/lib/consultor-nova-area-servidor";
import { buscarMembroEquipa } from "@/lib/equipa";
import { guardarRespostaMindsetFevereiro, lerRespostaMindsetFevereiro } from "@/lib/questionario-mindset-fevereiro-servidor";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  if (!corpo || !["consultar", "responder"].includes(corpo.acao)) {
    return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  const email = typeof corpo.email === "string" ? corpo.email.trim().toLowerCase() : "";
  // Em preparação: só a conta de teste vê e responde a este questionário por agora.
  if (email !== EMAIL_PAINEL_DEMONSTRACAO) {
    return NextResponse.json({ erro: "Este questionário ainda está em preparação." }, { status: 403 });
  }
  try {
    if (!(await temAcessoNovaArea(email))) return NextResponse.json({ erro: "Acesso reservado à equipa." }, { status: 403 });
    const membro = await buscarMembroEquipa(email);
    if (!membro) return NextResponse.json({ erro: "Não encontrámos esta conta na equipa." }, { status: 403 });
    const resposta = corpo.acao === "responder"
      ? await guardarRespostaMindsetFevereiro(email, corpo.resposta)
      : await lerRespostaMindsetFevereiro(email);
    return NextResponse.json({ resposta }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (erro) {
    if (erro instanceof Error && corpo.acao === "responder") return NextResponse.json({ erro: erro.message }, { status: 400 });
    console.error("Falha no questionário do Mindset de fevereiro:", erro);
    return NextResponse.json({ erro: "Não foi possível concluir o pedido. Tenta novamente." }, { status: 500 });
  }
}
