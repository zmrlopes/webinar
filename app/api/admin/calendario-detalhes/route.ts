import { diaEmPortugal } from "@/lib/calendario-consultor";
import { obterCalendarioAdmin } from "@/lib/calendario-consultor-servidor";
import { guardarDetalhesCalendario, mudarRetiradaCalendario } from "@/lib/calendario-detalhes-servidor";
import { atividadesDaSerie, ErroDetalhesCalendario, validarPedidoDetalhesCalendario } from "@/lib/calendario-detalhes";
import { obterCalendarioForum } from "@/lib/forum-icligo";
import { origemPedidoValida } from "@/lib/http-piloto";
export const maxDuration = 60;
/** Calendário da equipa no admin. A autenticação de /api/admin está em proxy.ts. */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null);
  if (!["consultar", "guardar", "retirar", "repor"].includes(c?.acao)) return Response.json({ erro: "Pedido inválido." }, { status: 400, headers });
  const mes = typeof c.mes === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(c.mes) ? c.mes : diaEmPortugal().slice(0, 7);
  try {
    const forum = await obterCalendarioForum(mes), ler = () => obterCalendarioAdmin(forum.formacoes);
    let dados = await ler(), alteradas: string[] = [];
    if (c.acao !== "consultar") {
      const atividade = dados.atividades.find(a => a.referencia === c.id);
      if (c.acao === "repor") {
        const conhecidas = new Set(dados.retiradas.map(r => r.id));
        if (!Array.isArray(c.ids) || !c.ids.length || c.ids.length > 400 || !c.ids.every((id: unknown) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,160}$/.test(id))) throw new ErroDetalhesCalendario("Escolhe as atividades a repor.");
        alteradas = await mudarRetiradaCalendario(c.ids.filter((id: string) => conhecidas.has(id)).map((id: string) => ({ id })), false);
      } else if (c.acao === "retirar") {
        // Repetir depois de uma resposta perdida: já está retirada, nada a mudar.
        if (atividade) alteradas = await mudarRetiradaCalendario((c.serie === true ? atividadesDaSerie(dados.atividades, atividade) : [atividade]).map(a => ({ id: a.referencia, atividade: a })), true);
        else if (!dados.retiradas.some(r => r.id === c.id)) throw new ErroDetalhesCalendario("Esta atividade já não está no calendário. Atualiza a página.", 409);
      } else {
        const pedido = validarPedidoDetalhesCalendario(c);
        if (!atividade) throw new ErroDetalhesCalendario("Esta atividade já não está no calendário. Atualiza a página.", 409);
        if (pedido.dia && !atividade.dataEditavel) throw new ErroDetalhesCalendario("A data desta atividade muda-se na origem.");
        if (pedido.dia && pedido.dia < diaEmPortugal()) throw new ErroDetalhesCalendario("Escolhe uma data a partir de hoje.");
        await guardarDetalhesCalendario(pedido, atividade);
      }
      dados = await ler();
    }
    return Response.json({ mes, hoje: diaEmPortugal(), ...dados, alteradas, aviso: forum.aviso ?? null }, { headers });
  } catch (e) {
    if (!(e instanceof ErroDetalhesCalendario)) console.error("Falha no calendário do admin:", e instanceof Error ? e.message : "erro");
    return Response.json({ erro: e instanceof ErroDetalhesCalendario ? e.message : "Não foi possível atualizar o calendário. Tenta novamente." }, { status: e instanceof ErroDetalhesCalendario ? e.status : 503, headers });
  }
}
