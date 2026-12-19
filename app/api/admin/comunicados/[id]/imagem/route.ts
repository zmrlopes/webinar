import { buscarImagemComunicadoAdmin } from "@/lib/comunicados-servidor";

/** Imagem de qualquer comunicado, incluindo rascunhos ocultos — protegido pela Basic Auth de /api/admin/:path* (ver proxy.ts). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const imagem = Number.isInteger(Number(id)) ? await buscarImagemComunicadoAdmin(Number(id)) : null;
  if (!imagem) return new Response("não encontrado", { status: 404 });

  return new Response(new Uint8Array(imagem.bytes), {
    headers: {
      "Content-Type": imagem.tipo,
      "Content-Disposition": `inline; filename="${imagem.nome.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
