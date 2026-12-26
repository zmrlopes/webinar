import type { EventoPercursoCore } from "./core-rank-acompanhamento";
import { estadoIndividual, totaisDeclarados, type EventoIndividual } from "./percursos-individuais";
/** Projeção de leitura: o mesmo dia substitui a declaração antiga, nunca se soma outra vez. */
export function atividadePartilhadaCore(legados: EventoPercursoCore[], individuais: EventoIndividual[], percursoId: string, inicio: string, fim: string) {
  const estado = estadoIndividual(individuais), dias = estado.dias.filter(d => d.dia >= inicio && d.dia <= fim), datas = new Set(dias.map(d => d.dia));
  const manter = legados.filter(e => e.pedido.acao !== "registo" || (e.pedido.ponto.dia >= inicio && e.pedido.ponto.dia <= fim && !(e.autor.papel === "tp" && datas.has(e.pedido.ponto.dia))));
  const projetados: EventoPercursoCore[] = dias.map(d => {
    const origem = [...individuais].sort((a, b) => b.ordem - a.ordem).find(e => e.pedido.acao === "atividade" && e.pedido.dias.some(a => a.dia === d.dia))!;
    const totais = totaisDeclarados([d]);
    return { id: `individual:${origem.id}:${d.dia}`, percursoId, ordem: Date.parse(origem.em), ordemInicial: Date.parse(`${d.dia}T12:00:00Z`), em: origem.em,
      autor: { email: origem.autor.email, nome: origem.autor.nome, papel: "tp" }, pedido: { acao: "registo", idPedido: origem.id, percursoId, registoId: `individual:${d.dia}`, versao: d.revisao,
        ponto: { dia: d.dia, atividade: { contactos: d.numeros.contactos, convites: d.numeros.convites, sessoes: d.numeros.sessoes, followups: d.numeros.followups, propostas: d.numeros.propostas,
          reservas: totais.informado ? totais.reservas : null, vendas: totais.informado ? totais.vendas : null, novosTPs: totais.informado ? totais.tps : null }, tarefas: {}, duvidas: "", bloqueios: d.problema, proximosPassos: d.proximoPasso, pedirApoio: d.bloqueio } } };
  });
  // Os timestamps só ordenam a projeção; os eventos e as ordens originais não são escritos.
  const originais = manter.map(e => ({ ...e, ordemInicial: e.pedido.acao === "registo" ? Date.parse(`${e.pedido.ponto.dia}T12:00:00Z`) : e.ordemInicial }));
  return [...originais, ...projetados];
}
