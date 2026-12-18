import { NextResponse } from "next/server";
import { criarEmailSender } from "@/lib/email";
import { avisarPrazoPagamentoConvencao } from "@/lib/bilhetes-convencao-aviso";

export const maxDuration = 60;

/** Mesmo ritmo de /api/admin/formacoes-avisar: a Vercel chama isto em lotes a partir do browser. */
const POR_LOTE = 20;

export async function POST(request: Request): Promise<Response> {
  const corpo = (await request.json().catch(() => null)) as { teste?: unknown } | null;
  const teste = corpo?.teste === true;

  try {
    const resultado = await avisarPrazoPagamentoConvencao(criarEmailSender(), { teste, limite: POR_LOTE });
    return NextResponse.json(resultado);
  } catch (erro) {
    console.error("falha ao avisar sobre o prazo de pagamento da Convenção:", erro);
    return NextResponse.json(
      { erro: erro instanceof Error ? erro.message : "não foi possível enviar" },
      { status: 500 },
    );
  }
}
