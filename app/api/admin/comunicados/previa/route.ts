import { NextResponse } from "next/server";
import { obterPreviaLink } from "@/lib/previa-link";

export const maxDuration = 30;

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  const link = typeof corpo?.link === "string" ? corpo.link.trim() : "";
  if (!/^https?:\/\//i.test(link)) return NextResponse.json({ erro: "Indica um link válido." }, { status: 400 });
  try {
    const previa = await obterPreviaLink(link);
    return NextResponse.json({
      titulo: previa.titulo,
      descricao: previa.descricao,
      imagemBase64: previa.imagem ? previa.imagem.bytes.toString("base64") : null,
      imagemTipo: previa.imagem?.tipo ?? null,
    });
  } catch (erro) {
    console.error("falha ao obter pré-visualização do link:", erro);
    return NextResponse.json(
      { erro: erro instanceof Error ? erro.message : "Não foi possível obter a pré-visualização." },
      { status: 502 },
    );
  }
}
