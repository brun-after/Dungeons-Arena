import type { Entidade, PontoVisual } from '../entities/entidade';
import type { DadosRede } from './diagnostico';

export interface QuadroCena {
  alpha: number;
  agoraMs: number;
  focoDaCamera?: PontoVisual; // Centro de observação opcional para acompanhar ações distantes em uma reprodução.
  posicao: (e: Entidade) => PontoVisual; // Onde desenhar cada entidade.
  aoRemover?: (id: string) => void;
  rede?: DadosRede;
}
