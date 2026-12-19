import { NextResponse } from "next/server";
import { ErroComunicado } from "@/lib/comunicados";
import { apagarComunicado, atualizarComunicado } from "@/lib/comunicados-servidor";

export const maxDuration = 60;

async function campoFicheiro(dados: FormData, nome: string): Promise<{ nome: string; tipo: string; bytes: Buffer } | null> {
  const ficheiro = dados.get(nome);
  if (!(ficheiro instanceof File) || ficheiro.size === 0) return null;
  return { nome: ficheiro.name, tipo: ficheiro.type || "application/octet-stream", bytes: Buffer.from(await ficheiro.arrayBuffer()) };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  try {
    const dados = await request.formData();
    const novaImagem = await campoFicheiro(dados, "imagem");
    const comunicado = await atualizarComunicado(
      id,
      { titulo: dados.get("titulo"), texto: dados.get("texto"), link: dados.get("link"), visivel: dados.get("visivel") !== "false" },
      novaImagem ?? undefined,
    );
    return NextResponse.json({ comunicado });
  } catch (erro) {
    if (erro instanceof ErroComunicado) return NextResponse.json({ erro: erro.message }, { status: erro.status });
    console.error("falha ao atualizar comunicado:", erro);
    return NextResponse.json({ erro: "Não foi possível guardar as alterações." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  try {
    await apagarComunicado(id);
    return NextResponse.json({ ok: true });
  } catch (erro) {
    if (erro instanceof ErroComunicado) return NextResponse.json({ erro: erro.message }, { status: erro.status });
    console.error("falha ao apagar comunicado:", erro);
    return NextResponse.json({ erro: "Não foi possível apagar o comunicado." }, { status: 500 });
  }
}
