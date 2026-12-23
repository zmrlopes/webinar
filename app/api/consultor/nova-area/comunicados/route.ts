import { NextResponse } from "next/server";
import { temAcessoNovaArea } from "@/lib/consultor-nova-area-servidor";
import { listarComunicadosPublicados, obterComunicadoPublicado } from "@/lib/comunicados-servidor";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  if (!(await temAcessoNovaArea(email))) {
    return NextResponse.json({ erro: "Esta área ainda está em preparação." }, { status: 403 });
  }
  try {
    const comunicados = await listarComunicadosPublicados();
    if (temDashboard2027(email) && Number.isSafeInteger(corpo?.comunicadoId) && corpo.comunicadoId > 0) {
      const selecionado = await obterComunicadoPublicado(corpo.comunicadoId);
      if (!selecionado) return NextResponse.json({ erro: "Este comunicado já não está publicado." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
      if (!comunicados.some(c => c.id === selecionado.id)) comunicados.unshift(selecionado);
    }
    return NextResponse.json({ comunicados }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (erro) {
    console.error("falha ao carregar os comunicados:", erro);
    return NextResponse.json({ erro: "Não foi possível carregar os comunicados. Tenta novamente." }, { status: 500 });
  }
}
