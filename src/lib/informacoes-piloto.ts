import type { DestinoPesquisa } from "./pesquisa-global";
export interface InformacaoPiloto {
  id: string; titulo: string; descricao: string; destino: DestinoPesquisa; revisao: string; expiraEm?: string;
  resposta?: { referencia: string; url: string };
  popup?: boolean;
  visivel?: boolean;
}
export interface AvisoInformacaoPiloto {
  id: string; fonte: string; itemId: string | null; titulo: string; descricao: string; destino: DestinoPesquisa; em: string; lidoEm: string | null;
  revisao?: string; ordem?: number; resposta?: InformacaoPiloto["resposta"];
  popup?: boolean;
  visivel?: boolean;
}
export interface EstadoInformacoesPiloto { ativo: boolean; onboardingConcluido: boolean; acessoCore: boolean }
export interface DadosInformacoesPiloto extends EstadoInformacoesPiloto {
  avisos: AvisoInformacaoPiloto[]; naoLidos: number; pendentes: number; fontesIndisponiveis: string[];
}

/** Informações sem pop-up continuam disponíveis no sino, sem impedir navegação. */
export function exigePopupInformacao(aviso: Pick<AvisoInformacaoPiloto, "fonte" | "popup">): boolean {
  return aviso.popup !== false && aviso.fonte !== "noticia" && aviso.fonte !== "frase";
}
