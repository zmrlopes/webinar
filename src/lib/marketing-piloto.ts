import { normalizarPesquisa, type DestinoPesquisa } from "./pesquisa-global";
export const CATEGORIAS_MARKETING = { promocoes: "Promoções e campanhas", materiais: "Materiais de marketing", guioes: "Guiões e scripts", formacoes: "Formações e tutoriais" } as const;
export type CategoriaMarketing = keyof typeof CATEGORIAS_MARKETING;
export interface RecursoMarketing {
  id: string; titulo: string; resumo: string; categoria: CategoriaMarketing; fonte: "documentos" | "comunicados" | "formacoes";
  caminho: string; publicadoEm: string | null; destino: DestinoPesquisa;
}
export interface DadosMarketing { itens: RecursoMarketing[]; fontesIndisponiveis: RecursoMarketing["fonte"][] }
/** Classifica conteúdos publicados por evidência no título, pasta, categoria ou resumo. */
export function categoriaMarketing(texto: string, formacao = false): CategoriaMarketing | null {
  const t = normalizarPesquisa(texto);
  if (!/\b(marketing|promoc(?:ao|oes)|promos?|promocional|promocionais|campanhas?|canva|instagram|facebook|linkedin|tiktok|templates?|stories|story|reels?|redes sociais|social media|conteudos? digitais?|gui(?:ao|oes) de convite|scripts? de convite)\b/.test(t)) return null;
  if (formacao) return "formacoes";
  if (/\b(promoc(?:ao|oes)|promos?|promocional|promocionais|campanhas?)\b/.test(t)) return "promocoes";
  if (/\b(guiao|guioes|scripts?|mensagens?|convites?)\b/.test(t)) return "guioes";
  return "materiais";
}
export function juntarMarketing(anteriores: DadosMarketing | null, novos: DadosMarketing): DadosMarketing {
  const preservados = anteriores?.itens.filter(i => novos.fontesIndisponiveis.includes(i.fonte)) ?? [];
  return { ...novos, itens: [...new Map([...preservados, ...novos.itens].map(i => [i.id, i])).values()] };
}
export function filtrarMarketing(itens: RecursoMarketing[], consulta: string, categoria = ""): RecursoMarketing[] {
  const termos = normalizarPesquisa(consulta).split(" ").filter(Boolean);
  return itens.filter(i => (!categoria || categoria === i.categoria) && termos.every(t => normalizarPesquisa(`${i.titulo} ${i.resumo} ${i.caminho}`).includes(t)));
}
