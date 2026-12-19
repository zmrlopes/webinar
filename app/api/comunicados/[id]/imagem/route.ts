import { buscarImagemComunicado } from "@/lib/comunicados-servidor";

/** Imagem de um comunicado publicado — nunca a de um rascunho oculto. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const imagem = Number.isInteger(Number(id)) ? await buscarImagemComunicado(Number(id)) : null;
  if (!imagem) return new Response("não encontrado", { status: 404 });

  return new Response(new Uint8Array(imagem.bytes), {
    headers: {
      "Content-Type": imagem.tipo,
      "Content-Disposition": `inline; filename="${imagem.nome.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
