import type { SeccaoNovaArea } from "./consultor-navegacao";

export const CATEGORIAS_PESQUISA = {
  ferramentas: "Ferramentas e secções", formacoes: "Formações e vídeos", documentos: "Documentos e tutoriais",
  eventos: "Calendário e eventos", comunicados: "Comunicados", operadores: "Operadores e FAQ",
} as const;
export type CategoriaPesquisa = keyof typeof CATEGORIAS_PESQUISA;
export type DestinoPesquisa =
  | { tipo: "seccao"; seccao: SeccaoNovaArea; vista?: "mapas" | "patamar"; consulta?: string; comunicadoId?: number; ancora?: string }
  | { tipo: "calendario"; mes: string; dia: string; acontecimentoId: string }
  | { tipo: "recurso"; url: string };
export interface ItemPesquisa {
  id: string; titulo: string; categoria: CategoriaPesquisa; descricao: string; caminho: string;
  palavras?: string; texto?: string; destino: DestinoPesquisa;
}
export type ResultadoPesquisaGlobal = Omit<ItemPesquisa, "palavras" | "texto">;
export interface RespostaPesquisaGlobal {
  consulta: string; resultados: ResultadoPesquisaGlobal[]; total: number;
  contagens: Record<CategoriaPesquisa, number>; sugestoes: string[]; fontesIndisponiveis: string[];
}
export function normalizarPesquisa(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
const IGNORAR = new Set(["a", "as", "o", "os", "de", "da", "do", "das", "dos", "e", "em", "na", "no", "nas", "nos", "para", "por", "um", "uma", "como", "que", "meu", "minha"]);
// Alternativas só aproximam a pesquisa; nunca criam recursos nem alteram regras.
const SINONIMOS = [
  ["comissao", "comissoes", "remuneracao"], ["transfer", "transfers", "translado", "traslado", "transporte"],
  ["instagram", "social", "sociais"], ["template", "templates", "publicacao", "publicacoes"],
  ["onboarding", "arranque", "integracao"], ["formacao", "formacoes", "curso", "cursos"],
  ["gravacao", "gravacoes", "gravada", "gravadas", "video", "videos"], ["documento", "documentos", "pdf"],
  ["orcamento", "orcamentos", "cotacao"], ["proposta", "propostas"], ["evento", "eventos", "encontro", "encontros"],
  ["comunicado", "comunicados", "aviso", "avisos"], ["patamar", "patamares", "carreira", "nivel"],
  ["tp", "tps", "consultor", "consultores"], ["faq", "procedimento", "procedimentos"],
];
export function gruposPesquisa(consulta: string): string[][] {
  return [...new Set(normalizarPesquisa(consulta).split(" ").filter(p => p && !IGNORAR.has(p)))].slice(0, 10)
    .map(p => [p, ...(SINONIMOS.find(g => g.includes(p)) ?? []).filter(s => s !== p)]);
}
/** Distância curta, incluindo a troca de duas letras seguidas. */
export function distanciaPesquisa(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const linhas = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) linhas[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    linhas[i]![j] = Math.min(linhas[i - 1]![j]! + 1, linhas[i]![j - 1]! + 1, linhas[i - 1]![j - 1]! + Number(a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) linhas[i]![j] = Math.min(linhas[i]![j]!, linhas[i - 2]![j - 2]! + 1);
  }
  return linhas[a.length]![b.length]!;
}
function correspondencia(palavras: string[], termo: string, aproximar: boolean): number {
  if (palavras.includes(termo)) return 1;
  if (termo.length >= 2 && palavras.some(p => p.startsWith(termo))) return .8;
  if (aproximar && termo.length >= 4 && palavras.some(p => p.length >= 4 && distanciaPesquisa(termo, p) <= (termo.length >= 8 ? 2 : 1))) return .45;
  return 0;
}
function limparTexto(texto: string): string { return texto.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); }
export function resumoPesquisa(texto: string, consulta: string): string {
  const limpo = limparTexto(texto);
  const normal = normalizarPesquisa(limpo);
  const posicoes = gruposPesquisa(consulta).flat().map(t => normal.indexOf(t)).filter(i => i >= 0);
  const inicio = posicoes.length ? Math.max(0, Math.min(...posicoes) - 45) : 0;
  return `${inicio ? "…" : ""}${limpo.slice(inicio, inicio + 190)}${limpo.length > inicio + 190 ? "…" : ""}`;
}
export function classificarPesquisa(itens: ItemPesquisa[], consulta: string, categoria?: CategoriaPesquisa): Omit<RespostaPesquisaGlobal, "fontesIndisponiveis"> {
  const grupos = gruposPesquisa(consulta);
  const normal = normalizarPesquisa(consulta);
  const contagens = Object.fromEntries(Object.keys(CATEGORIAS_PESQUISA).map(c => [c, 0])) as Record<CategoriaPesquisa, number>;
  const vistos = new Set<string>();
  const classificados = grupos.length ? itens.flatMap(item => {
    if (vistos.has(item.id)) return [];
    vistos.add(item.id);
    const titulo = normalizarPesquisa(item.titulo), palavrasTitulo = titulo.split(" ");
    const palavrasChave = normalizarPesquisa(`${item.palavras ?? ""} ${item.caminho} ${item.descricao}`).split(" ");
    const corpo = normalizarPesquisa(item.texto ?? "").split(" ");
    const valores = grupos.map(grupo => Math.max(...grupo.map((termo, i) => {
      const peso = i ? .6 : 1;
      return peso * Math.max(100 * correspondencia(palavrasTitulo, termo, true), 60 * correspondencia(palavrasChave, termo, true), 24 * correspondencia(corpo, termo, false));
    })));
    if (valores.some(v => !v)) return [];
    const pontuacao = valores.reduce((a, b) => a + b, 0) + (titulo === normal ? 240 : titulo.includes(normal) ? 100 : 0);
    return [{ item, pontuacao }];
  }).sort((a, b) => b.pontuacao - a.pontuacao || a.item.titulo.localeCompare(b.item.titulo, "pt")) : [];
  for (const { item } of classificados) contagens[item.categoria]++;
  const filtrados = classificados.filter(({ item }) => !categoria || item.categoria === categoria);
  const resultados = filtrados.slice(0, 30).map(({ item }) => ({
    id: item.id, titulo: item.titulo, categoria: item.categoria, caminho: item.caminho, destino: item.destino,
    descricao: resumoPesquisa(item.texto || item.descricao, consulta),
  }));
  const dicionario = [...new Set(itens.flatMap(item => normalizarPesquisa(item.titulo).split(" ")).filter(p => p.length >= 4 && !IGNORAR.has(p)))];
  const termos = normal.split(" ");
  const sugestoes = !filtrados.length ? [...new Set(termos.flatMap(termo => dicionario
    .filter(p => p !== termo && termo.length >= 4 && distanciaPesquisa(termo, p) <= 2)
    .sort((a, b) => distanciaPesquisa(termo, a) - distanciaPesquisa(termo, b) || a.localeCompare(b, "pt"))
    .slice(0, 2).map(p => termos.map(t => t === termo ? p : t).join(" "))))].slice(0, 3) : [];
  return { consulta, resultados, total: filtrados.length, contagens, sugestoes };
}

export function urlRecursoPesquisa(url: string): string | null {
  try {
    const u = new URL(url);
    return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}
