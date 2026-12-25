export const GRUPOS_PILOTO = [
  { id: "onboarding", titulo: "Onboarding", descricao: "Primeiros passos e autonomia nas reservas, até aos 15.000 € de vendas próprias." },
  { id: "core-rank", titulo: "Core Rank", descricao: "Construir equipa, partilhar atividade e pedir apoio durante o percurso." },
  { id: "marketing", titulo: "Promoções e Marketing", descricao: "Um único canal para promoções, conteúdos e recursos de marketing." },
  { id: "travel-partner", titulo: "Travel Partner", descricao: "Comunidade geral e partilhas da equipa." },
  { id: "leaders", titulo: "Leaders", descricao: "Acompanhamento e partilhas para os responsáveis de equipa." },
] as const;
export type IdGrupoPiloto = typeof GRUPOS_PILOTO[number]["id"];
export interface GrupoPiloto { id: IdGrupoPiloto; titulo: string; descricao: string; link: string; atualizadoEm: string | null; versao: number }
export interface DadosComunidades { grupos: GrupoPiloto[]; revisao: number; atualizadoEm: string | null }
export class ErroComunidades extends Error { constructor(mensagem: string, public status = 400) { super(mensagem); } }
export function validarLinkComunidade(v: unknown): string {
  if (v === "") return "";
  if (typeof v !== "string" || v.length > 1000) throw new ErroComunidades("Indica um convite válido do WhatsApp.");
  try {
    const u = new URL(v.trim());
    if (u.protocol !== "https:" || u.hostname !== "chat.whatsapp.com" || u.username || u.password || !/^\/[a-zA-Z0-9_-]{10,100}\/?$/.test(u.pathname)) throw Error();
    return u.href;
  } catch { throw new ErroComunidades("O convite deve ser uma ligação HTTPS de chat.whatsapp.com."); }
}
