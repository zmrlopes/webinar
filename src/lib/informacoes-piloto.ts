import type { DestinoPesquisa } from "./pesquisa-global";
export interface InformacaoPiloto {
  id: string; titulo: string; descricao: string; destino: DestinoPesquisa; revisao: string; expiraEm?: string;
}
export interface AvisoInformacaoPiloto {
  id: string; fonte: string; itemId: string | null; titulo: string; descricao: string; destino: DestinoPesquisa; em: string; lidoEm: string | null;
}
export interface EstadoInformacoesPiloto { ativo: boolean; onboardingConcluido: boolean; acessoCore: boolean }
export interface DadosInformacoesPiloto extends EstadoInformacoesPiloto {
  avisos: AvisoInformacaoPiloto[]; naoLidos: number; pendentes: number; fontesIndisponiveis: string[];
}
