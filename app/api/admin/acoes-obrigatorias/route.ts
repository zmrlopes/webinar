import { NextResponse } from "next/server";
import { ErroAcaoObrigatoria } from "@/lib/acoes-obrigatorias";
import { guardarAcaoObrigatoria, lembrarAcaoObrigatoria, listarFontesAcoes, obterAcoesObrigatoriasAdmin } from "@/lib/acoes-obrigatorias-servidor";

export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store" };
export async function GET(): Promise<Response> {
  try {
    const [acoes, fontes] = await Promise.all([obterAcoesObrigatoriasAdmin(true), listarFontesAcoes()]);
    return NextResponse.json({ acoes, fontes }, { headers });
  } catch (erro) {
    console.error("falha ao consultar ações obrigatórias no admin:", erro);
    return NextResponse.json({ erro: "Não foi possível carregar as ações obrigatórias." }, { status: 500 });
  }
}
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== new URL(request.url).host) throw Error(); }
    catch { return NextResponse.json({ erro: "Pedido inválido." }, { status: 403 }); }
  }
  try {
    const corpo = await request.json().catch(() => null);
    if (corpo?.acao === "guardar") return NextResponse.json({ acao: await guardarAcaoObrigatoria(corpo) }, { headers });
    if (corpo?.acao === "lembrar") return NextResponse.json({ lembrete: await lembrarAcaoObrigatoria(corpo.id, corpo.versao) }, { headers });
    throw new ErroAcaoObrigatoria("Pedido inválido.");
  } catch (erro) {
    if (erro instanceof ErroAcaoObrigatoria) return NextResponse.json({ erro: erro.message }, { status: erro.status });
    console.error("falha ao guardar ação obrigatória:", erro);
    return NextResponse.json({ erro: "Não foi possível concluir este pedido." }, { status: 500 });
  }
}
