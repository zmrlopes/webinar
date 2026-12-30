import type { DestinoPesquisa } from "./pesquisa-global";
export interface InformacaoPiloto {
  id: string; titulo: string; descricao: string; destino: DestinoPesquisa; revisao: string; expiraEm?: string;
  resposta?: { referencia: string; url: string };
}
export interface AvisoInformacaoPiloto {
  id: string; fonte: string; itemId: string | null; titulo: string; descricao: string; destino: DestinoPesquisa; em: string; lidoEm: string | null;
  revisao?: string; ordem?: number; resposta?: InformacaoPiloto["resposta"];
}
export interface EstadoInformacoesPiloto { ativo: boolean; onboardingConcluido: boolean; acessoCore: boolean }
export interface DadosInformacoesPiloto extends EstadoInformacoesPiloto {
  avisos: AvisoInformacaoPiloto[]; naoLidos: number; pendentes: number; fontesIndisponiveis: string[];
}

/** Notícias e frase continuam no sino, sem abrir pop-up ou impedir navegação. */
export function exigePopupInformacao(aviso: Pick<AvisoInformacaoPiloto, "fonte">): boolean {
  return aviso.fonte !== "noticia" && aviso.fonte !== "frase";
}
