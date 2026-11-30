import assert from "node:assert/strict";
import {compararEquipaEmpresaBF, obterHomologoBF, resumirVendasGlobaisBF, type MetricasGlobaisBF, type MetricasHomologasBF, type PaginaVendasGlobalBF} from "../src/lib/blackfriday-globais";
const linha = (id: string, salesVolume: number, bookingsCount = salesVolume > 0 ? 1 : 0) => ({userId: id, salesVolume, bookingsCount, currency: "EUR"});
const paginas: PaginaVendasGlobalBF[] = [
  {page: 0, size: 2, totalElements: 3, totalPages: 2, items: [linha("a", 100.01), linha("b", 0)]},
  {page: 1, size: 2, totalElements: 3, totalPages: 2, items: [linha("c", 50)]},
];
assert.deepEqual(resumirVendasGlobaisBF(paginas), {totalVendas: 150.01, vendasConsultoresComVendas: 150.01, consultoresComVendas: 2, mediaPorConsultor: 75.01, contasLidas: 3, paginasLidas: 2});
assert.throws(() => resumirVendasGlobaisBF(paginas.slice(0, 1)), /incompleta/);
assert.throws(() => resumirVendasGlobaisBF([...paginas].reverse()), /incompleta/);
assert.throws(() => resumirVendasGlobaisBF([paginas[0]!, {...paginas[1]!, totalElements: 4}]), /incompleta/);
assert.throws(() => resumirVendasGlobaisBF([paginas[0]!, {...paginas[1]!, items: [linha("A", 10)]}]), /incompleta/);
for (const invalida of [{...linha("c", 50), currency: "USD"}, linha("c", NaN), linha("c", 50, 0), {...linha("c", 50), bookingsCount: undefined}]) {
  assert.throws(() => resumirVendasGlobaisBF([paginas[0]!, {...paginas[1]!, items: [invalida as ReturnType<typeof linha>]}]), /incompleta/);
}
const zeros = resumirVendasGlobaisBF([{page: 0, size: 100, totalElements: 1, totalPages: 1, items: [linha("z", 0)]}]);
assert.equal(zeros.mediaPorConsultor, null);
assert.equal(zeros.consultoresComVendas, 0);
assert.equal(resumirVendasGlobaisBF([{page: 0, size: 100, totalElements: 0, totalPages: 0, items: []}]).totalVendas, 0);
const ajustes = resumirVendasGlobaisBF([{page: 0, size: 100, totalElements: 2, totalPages: 1, items: [linha("a", 100), linha("b", -10)]}]);
assert.equal(ajustes.totalVendas, 90);
assert.equal(ajustes.mediaPorConsultor, 100, "A média usa apenas os consultores com reservas e faturação positiva.");
console.log("OK: métricas globais, apenas vendedores na média, euros exatos e rejeição de listas incompletas, repetidas ou inconsistentes.");
const base: MetricasGlobaisBF = {inicio: "2026-11-13", fim: "2026-11-23", atualizadoEm: "2026-11-23T21:00:00Z", fonte: "myoffice-top-reservas", intravel: null,
  empresa: {totalVendas: 1000, vendasConsultoresComVendas: 1000, mediaPorConsultor: 100, consultoresComVendas: 10, contasLidas: 20, paginasLidas: 1},
  equipa: {inicio: "2026-11-13", fim: "2026-11-23", atualizadoEm: "2026-11-23T21:00:00Z", totalVendas: 400, vendasConsultoresComVendas: 400, mediaPorConsultor: 200, consultoresComVendas: 2, contasLidas: 5, paginasLidas: 1}};
const comparacao = compararEquipaEmpresaBF(base)!;
assert.equal(comparacao.percentagemVendas, 40);
assert.equal(comparacao.percentagemMedia, 200, "Uma média superior à da empresa pode ultrapassar 100%.");
assert.equal(comparacao.percentagemConsultores, 20);
assert.equal(compararEquipaEmpresaBF(null), null);
assert.equal(compararEquipaEmpresaBF({...base, equipa: undefined}), null);
assert.equal(compararEquipaEmpresaBF({...base, equipa: {...base.equipa!, inicio: "2026-11-09"}}), null, "Não compara o desafio de 09/11 com a campanha oficial.");
assert.equal(compararEquipaEmpresaBF({...base, equipa: {...base.equipa!, fim: "2026-11-22"}}), null);
assert.equal(compararEquipaEmpresaBF({...base, equipa: {...base.equipa!, atualizadoEm: "2026-11-23T20:00:00Z"}}), null, "Não apresenta recolhas de horas diferentes como a mesma recolha.");
const semBase = compararEquipaEmpresaBF({...base, empresa: {...base.empresa, totalVendas: 0, consultoresComVendas: 0, mediaPorConsultor: null}})!;
assert.equal(semBase.percentagemVendas, null);
assert.equal(semBase.percentagemMedia, null);
assert.equal(semBase.percentagemConsultores, null);
assert.equal(compararEquipaEmpresaBF({...base, equipa: {...base.equipa!, totalVendas: 0, consultoresComVendas: 0, mediaPorConsultor: null}})?.percentagemVendas, 0);
console.log("OK: percentagens da equipa, médias acima de 100%, ausência de dados e períodos incompatíveis.");

const anterior: MetricasHomologasBF = {
  inicio: "2025-11-13", fim: "2025-11-23", atualizadoEm: "2026-11-23T21:05:00Z", fonte: "myoffice-top-reservas",
  empresa: base.empresa, equipa: base.equipa!,
};
assert.equal(obterHomologoBF(base, anterior), anterior);
assert.equal(obterHomologoBF(base, undefined), undefined);
assert.equal(obterHomologoBF({...base, fim: "2026-11-24"}, anterior), undefined);
assert.equal(obterHomologoBF(base, {...anterior, inicio: "2025-11-15"}), undefined);
console.log("OK: o homólogo usa os mesmos dias do ano anterior.");
