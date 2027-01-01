import "./_piloto";
import assert from "node:assert/strict";
import { ACESSOS_RAPIDOS_2027, MENU_DASHBOARD_2027, avisosAtuaisDashboard, temDashboard2027, type ItemMenu2027 } from "../src/lib/dashboard-tp-2027";
import { seccaoEntradaNovaArea } from "../src/lib/consultor-navegacao";
import type { AvisoInicio } from "../src/lib/consultor-nova-area";
import { EMAIL_PAINEL_DEMONSTRACAO } from "../src/lib/demo";

const demo = EMAIL_PAINEL_DEMONSTRACAO;
assert(temDashboard2027(` ${demo.toUpperCase()} `));
for (const email of ["", "apensarnaproxima@gmail.com", "tp@example.com", `${demo}.example.com`]) assert(!temDashboard2027(email));

const avisos: AvisoInicio[] = [
  { id: "hotel", categoria: "evento", icone: "hotel", titulo: "Quarto", texto: "", href: "/consultor/hotel", eventoFim: "2026-11-14" },
  { id: "equipa", categoria: "equipa", icone: "questionario", titulo: "Equipa", texto: "", href: "/consultor/questionario/equipa" },
  { id: "futuro", categoria: "sondagem", icone: "questionario", titulo: "Evento", texto: "", href: "/consultor/nova-area?seccao=eventos-presenciais", eventoFim: "2027-04-29" },
];
const copia = structuredClone(avisos);
assert.deepEqual(avisosAtuaisDashboard(demo, avisos, new Date("2026-11-14T23:59:59Z")), avisos, "O evento permanece durante o último dia");
assert.deepEqual(avisosAtuaisDashboard(demo, avisos, new Date("2026-11-15T00:00:00Z")), avisos.slice(1));
assert.deepEqual(avisosAtuaisDashboard(demo, avisos, new Date("2027-04-29T22:59:59Z")), avisos.slice(1));
assert.deepEqual(avisosAtuaisDashboard(demo, avisos, new Date("2027-04-29T23:00:00Z")), [avisos[1]], "Expira à meia-noite em Lisboa durante a hora de verão");
assert.deepEqual(avisosAtuaisDashboard("tp@example.com", avisos, new Date("2027-05-01T00:00:00Z")), avisos, "A publicação continua limitada ao piloto");
assert.deepEqual(avisos, copia, "A filtragem não apaga nem modifica os dados de origem");

function destinos(itens: ItemMenu2027[]): ItemMenu2027[] {
  return itens.flatMap(item => item.itens ? destinos(item.itens) : [item]);
}
const folhas = destinos(MENU_DASHBOARD_2027);
assert(!folhas.some(item => item.destino === "destino-dia"));
assert.equal(seccaoEntradaNovaArea("?seccao=destino-dia", false, true), "inicio");
assert.equal(seccaoEntradaNovaArea("?seccao=destino-dia", false), "destino-dia");
for (const item of [...folhas, ...ACESSOS_RAPIDOS_2027]) {
  assert(item.destino);
  assert.equal(seccaoEntradaNovaArea(`?seccao=${item.destino}`, false, true), item.destino, "Mantém destinos e favoritos existentes no piloto");
}
assert.equal(seccaoEntradaNovaArea("?seccao=incentivos", false), "inicio", "Os incentivos só abrem na nova versão");
assert.equal(seccaoEntradaNovaArea("?seccao=marketing", false), "inicio", "A nova área de marketing não abre fora do piloto");
for (const seccao of ["inicio", "comeca-aqui", "calendario", "comunicados", "calendario-criativo", "leads", "mentor-checklist", "proximo-webinar", "proximas-formacoes", "formacoes-gravadas", "testemunhos", "assistente", "documentos", "eventos-presenciais", "calculadoras", "core-rank", "reservas", "travel-planner", "propostas", "operadores", "negocio", "orcamentos"]) {
  assert(folhas.some(item => item.destino === seccao), `A ferramenta ${seccao} continua acessível`);
}
assert.deepEqual(folhas.filter(item => item.destino === "negocio").map(item => item.vista).sort(), ["mapas", "patamar"], "Mapas e próximo patamar continuam acessíveis separadamente");
console.log("OK: piloto exclusivo, expiração dos avisos em Lisboa, origem preservada e todas as ferramentas/favoritos acessíveis no novo menu.");
