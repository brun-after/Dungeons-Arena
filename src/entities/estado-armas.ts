import type { Slot } from '../modos/modo';
import type { Elemento } from '../combat/elementos';

interface MarcaDeArma { cargas?: number; estrelas?: readonly {x:number; y:number}[]; item: string; peca: string; alvo: string; acertos: number; x: number; y: number }
export interface EstadoArmas {
  poderes?: Partial<Record<Slot, { invId: string; ate: number; acertos: number; acoes: number[] }>>;
  marcaPrincipal?: MarcaDeArma;
  marcaSecundaria?: MarcaDeArma;
  ritmo?: { item: string; peca: string; passos: number };
  /** Quantos básicos saíram desde o último pela mão secundária (o 3º sai por ela). */
  contador: number;
  /** Quantos básicos saíram no total (o giro do Montante e a órbita do Tomo orbital contam por ele). */
  golpes: number;
  /** O básico da arma da mão secundária, quando há uma arma lá. */
  secundario?: string;
  /** Marco 61 (D-223): o golpe de forma do Druida da vez (o básico dele em forma; combat/druida/formas.ts). */
  daForma?: string;
  /** Tomo de outra classe: o próximo básico sai com este elemento, até o tick. */
  elemento?: Elemento;
  elementoAteTick?: number;
  /** Rapieira: levar um golpe deixa o próximo básico crítico até o tick. */
  ripostaAteTick?: number;
}
