import { NextResponse } from "next/server";
import { temAcessoNovaArea } from "@/lib/consultor-nova-area-servidor";
import { buscarMembroEquipa } from "@/lib/equipa";
import { atualizarPassoConsultor, importarProgressoConsultor } from "@/lib/progresso-consultor";
import { TOTAL_PRIMEIROS_PASSOS } from "@/lib/primeiros-passos";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";

/** "Começa aqui" voltou a ser exclusivo da conta de teste. */
async function guardar(request: Request, importar: boolean): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  if (email !== EMAIL_PAINEL_DEMONSTRACAO) return NextResponse.json({ erro: "Esta página ainda não está disponível para esta conta." }, { status: 403 });
  if (!(await temAcessoNovaArea(email))) return NextResponse.json({ erro: "Esta área ainda está em preparação." }, { status: 403 });
  if (corpo?.versao !== 2) return NextResponse.json({ erro: "Atualiza a página para usar os novos primeiros passos." }, { status: 400 });
  const passoValido = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= TOTAL_PRIMEIROS_PASSOS;
  if (importar ? !Array.isArray(corpo?.feitos) || corpo.feitos.length > TOTAL_PRIMEIROS_PASSOS || !corpo.feitos.every(passoValido)
    : !passoValido(corpo?.passo) || typeof corpo?.concluido !== "boolean") {
    return NextResponse.json({ erro: "Escolhe um passo válido." }, { status: 400 });
  }
  try {
    if (!await buscarMembroEquipa(email)) return NextResponse.json({ erro: "Conta não encontrada." }, { status: 403 });
    const feitos = importar ? await importarProgressoConsultor(email, corpo.feitos)
      : await atualizarPassoConsultor(email, corpo.passo, corpo.concluido);
    return NextResponse.json({ feitos }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (erro) {
    console.error("falha ao guardar primeiros passos:", erro);
    return NextResponse.json({ erro: "Não foi possível guardar este passo. Tenta novamente." }, { status: 500 });
  }
}

export async function POST(request: Request) { return guardar(request, true); }
export async function PATCH(request: Request) { return guardar(request, false); }
