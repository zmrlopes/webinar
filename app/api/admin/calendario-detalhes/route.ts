import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "@/lib/demo";
import { obterAcontecimentosFuturos } from "@/lib/calendario-consultor-servidor";
import { guardarDetalhesCalendario, historicoDetalhesCalendario, lerDetalhesCalendario } from "@/lib/calendario-detalhes-servidor";
import { idDetalhesCalendario, validarPedidoDetalhesCalendario, ErroDetalhesCalendario } from "@/lib/calendario-detalhes";
import { origemPedidoValida } from "@/lib/http-piloto";
export const maxDuration = 60;
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null);
  if (c?.tpEmail !== undefined && c.tpEmail !== demo) return Response.json({ erro: "Esta entrega é exclusiva da conta de teste." }, { status: 403, headers });
  if (!["consultar", "guardar"].includes(c?.acao)) return Response.json({ erro: "Pedido inválido." }, { status: 400, headers });
  try {
    let atividades = await obterAcontecimentosFuturos(demo);
    let unicas = [...new Map(atividades.map(a => [idDetalhesCalendario(a), a])).entries()];
    if (c.acao === "guardar") {
      const pedido = validarPedidoDetalhesCalendario(c);
      if (!unicas.some(([id]) => id === pedido.id)) throw new ErroDetalhesCalendario("A atividade já não está disponível para a conta de teste. Atualiza o calendário.", 409);
      await guardarDetalhesCalendario(pedido);
      atividades = await obterAcontecimentosFuturos(demo);
      unicas = [...new Map(atividades.map(a => [idDetalhesCalendario(a), a])).entries()];
    }
    const [detalhes, historico] = await Promise.all([lerDetalhesCalendario(unicas.map(([id]) => id)), typeof c.id === "string" ? historicoDetalhesCalendario(c.id) : []]);
    return Response.json({ atividades: unicas.map(([referencia, a]) => ({ ...a, referencia, detalhes: detalhes.get(referencia) ?? null })), historico }, { headers });
  } catch (e) { return Response.json({ erro: e instanceof ErroDetalhesCalendario ? e.message : "Não foi possível carregar o calendário. Os detalhes guardados mantêm-se." }, { status: e instanceof ErroDetalhesCalendario ? e.status : 503, headers }); }
}
