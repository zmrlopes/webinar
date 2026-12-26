import { dataLisboa, somarDias } from "./core-rank";
import type { EventoPercursoCore } from "./core-rank-acompanhamento";
import type { Periodo } from "./dashboard-sincronizar";
export const PREFIXO_RESULTADO_TARDIO = "dashboard2027:core-tardio:";
/** Recolha suplementar identificada: nunca altera o resultado fechado ao dia 60. */
export function periodosCoreForaPrazo(eventos: EventoPercursoCore[], hoje: string): Periodo[] {
  const inicios = [...eventos].filter(e => e.pedido.acao === "iniciar").sort((a, b) => b.ordem - a.ordem);
  return inicios.flatMap((e, i) => {
    const inicio = dataLisboa(new Date(e.em)), prazo = somarDias(inicio, 59), fim = i > 0 ? somarDias(dataLisboa(new Date(inicios[i - 1]!.em)), -1) : hoje;
    const resultado = [...eventos].sort((a, b) => b.ordem - a.ordem).find(r => r.percursoId === e.id && r.pedido.acao === "resultados")?.pedido;
    if (fim <= prazo || hoje <= prazo || (resultado?.acao === "resultados" && resultado.resultados.vendas >= 5000 && resultado.resultados.novosTPs !== null && resultado.resultados.novosTPs >= 2)) return [];
    return [{ chave: `core-rank-tardio-${e.id}`, inicio, fim: fim > hoje ? hoje : fim }];
  });
}
