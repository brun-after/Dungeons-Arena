// Marco 19 (17/10/2026): memória limitada de ações confirmadas; só dados, clonável e autoritativa.
import type { EfeitoCanonico } from './registro-efeitos';

export interface EtapaTatica {
  id: string;
  acaoId: number;
  tick: number;
  x: number;
  y: number;
  miraX: number;
  miraY: number;
  alvos: string[];
  fatos: string[];
  preparado: string | null;
  concluidos: string[];
}
export interface MemoriaTatica {
  etapas: EtapaTatica[];
  aparou: { tick: number; atacante: string } | null;
  esquivou: number;
  fluxoAte: number;
  respostaConsumida?: boolean;
}
export interface CampoTatico {
  acaoId?: number;
  habilidadeId?: string;
  id: number;
  pantano?: boolean;
  /** Contato ininterrupto medido em pulsos deste campo. */
  doses?: Record<string, number>;
  /** 13/12/2026 (D-226): `amaldicoado` é o chão que o círculo do Alquimista deixa ao liberar (combat/circulos/chao.ts). */
  tipo: 'muralha' | 'cura' | 'veneno' | 'amaldicoado';
  /** O elemento do chão amaldiçoado (o desenho e o estado vêm dele). */
  elemento?: import('./elementos').Elemento;
  donoId: string;
  equipe: string;
  x: number;
  y: number;
  raio: number;
  ateTick: number;
  proximoPulso: number;
  intervaloTicks: number;
  efeito: EfeitoCanonico | null;
  /** Marco 63 (23/12/2026, D-236): a parede de um construto plantado (o corpo dele); os aliados do dono passam por ela. */
  construto?: string;
}
export function novaMemoria(): MemoriaTatica {
  return { etapas: [], aparou: null, esquivou: -99999, fluxoAte: 0 };
}
