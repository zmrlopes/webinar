import calendario from "./calendario-criativo-sara.json";
export const CALENDARIO_CRIATIVO_SARA = calendario;
export const DIAS_CRIATIVOS_SARA = calendario.dias;
export type DiaCriativoSara = typeof DIAS_CRIATIVOS_SARA[number];
export type ConteudoCriativoSara = DiaCriativoSara["conteudos"][number];
export const TOTAL_CRIATIVO_SARA = DIAS_CRIATIVOS_SARA.reduce((n, d) => n + d.conteudos.length, 0);
const ids = new Set(DIAS_CRIATIVOS_SARA.flatMap(d => d.conteudos.map(c => c.id)));
export function publicacaoSaraValida(id: unknown): id is string { return typeof id === "string" && ids.has(id); }
export function publicadosSara(valor: unknown): string[] { return Array.isArray(valor) ? [...new Set(valor.filter(publicacaoSaraValida))].sort() : []; }
export function filtrarCriativoSara(consulta: string, formato: string) {
  const normalizar = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const termos = normalizar(consulta).split(/\s+/).filter(Boolean);
  return DIAS_CRIATIVOS_SARA.flatMap(d => d.conteudos.filter(c => (!formato || c.formato === formato) && termos.every(t => normalizar(`${d.tema} ${c.titulo} ${c.instrucao} ${c.objetivo}`).includes(t))).map(c => ({ ...c, data: d.data, tema: d.tema, pagina: d.pagina })));
}
