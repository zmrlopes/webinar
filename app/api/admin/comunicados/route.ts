import { NextResponse } from "next/server";
import { ErroComunicado } from "@/lib/comunicados";
import { criarComunicado, listarComunicadosAdmin } from "@/lib/comunicados-servidor";

export const maxDuration = 60;

async function campoFicheiro(dados: FormData, nome: string): Promise<{ nome: string; tipo: string; bytes: Buffer } | null> {
  const ficheiro = dados.get(nome);
  if (!(ficheiro instanceof File) || ficheiro.size === 0) return null;
  return { nome: ficheiro.name, tipo: ficheiro.type || "application/octet-stream", bytes: Buffer.from(await ficheiro.arrayBuffer()) };
}

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json({ comunicados: await listarComunicadosAdmin() });
  } catch (erro) {
    console.error("falha ao listar comunicados:", erro);
    return NextResponse.json({ erro: "Não foi possível carregar os comunicados." }, { status: 500 });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const dados = await request.formData();
    const imagem = await campoFicheiro(dados, "imagem");
    const comunicado = await criarComunicado(
      { titulo: dados.get("titulo"), texto: dados.get("texto"), link: dados.get("link"), visivel: dados.get("visivel") !== "false" },
      imagem,
    );
    return NextResponse.json({ comunicado });
  } catch (erro) {
    if (erro instanceof ErroComunicado) return NextResponse.json({ erro: erro.message }, { status: erro.status });
    console.error("falha ao criar comunicado:", erro);
    return NextResponse.json({ erro: "Não foi possível guardar o comunicado." }, { status: 500 });
  }
}
