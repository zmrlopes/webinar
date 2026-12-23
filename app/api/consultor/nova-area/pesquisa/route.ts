import { NextResponse } from "next/server";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";
import { buscarMembroEquipa } from "@/lib/equipa";
import { CATEGORIAS_PESQUISA, gruposPesquisa, type CategoriaPesquisa } from "@/lib/pesquisa-global";
import { pesquisarDashboard } from "@/lib/pesquisa-global-servidor";

export async function POST(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "private, no-store" };
  const corpo = await request.json().catch(() => null);
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  if (!temDashboard2027(email)) return NextResponse.json({ erro: "Acesso reservado à conta de teste." }, { status: 403, headers });
  const consulta = typeof corpo?.consulta === "string" ? corpo.consulta.trim() : "";
  const categoria = corpo?.categoria;
  if (consulta.length < 2 || consulta.length > 120 || !gruposPesquisa(consulta).length || (categoria !== undefined && (typeof categoria !== "string" || !Object.hasOwn(CATEGORIAS_PESQUISA, categoria)))) {
    return NextResponse.json({ erro: "Escreve entre 2 e 120 caracteres e escolhe uma categoria válida." }, { status: 400, headers });
  }
  try {
    if (!(await buscarMembroEquipa(email))) return NextResponse.json({ erro: "Não encontrámos esta conta na equipa." }, { status: 403, headers });
    return NextResponse.json(await pesquisarDashboard(email, consulta, categoria as CategoriaPesquisa | undefined), { headers });
  } catch {
    return NextResponse.json({ erro: "Não foi possível pesquisar. Tenta novamente." }, { status: 503, headers });
  }
}
