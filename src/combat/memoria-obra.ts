import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { obras } from '../progression/obras-forja';

export type Cena = {s: EstadoJogo; ctx: ContextoSimulacao; out: EventoSimulacao[]};
type Pegada = {x:number; y:number; alvo:string};
export interface MemoriaDeObra {
  vida: number;
  sequencia?:{tick:number;id:string;n:number};
  estaca?:number;
  apoioEstaca?:number;
  aposCombate?:boolean;
  aproximacao?:string;
  focos?:readonly string[];
  varreu?:boolean;
  distracao?:string;
  chegada?:number;
  alternou?:boolean;
  marca?: Celula & { ate: number; fase: string; item: string };
  elo?: { id: string; vida: number; ate: number };
  rastro?: readonly Celula[];
  rumo?: string;
  passos?: number;
  botina?: number;
  empurrao?: boolean;
  trinca?: readonly Pegada[];
  sol?: number;
  impactos?: readonly { tick:number; valor:number }[];
  frontal?: number;
  espiritos?: number;
  raiz?: boolean;
  imovel?: number;
  placas?: number;
  alvoCura?: string;
  vento?: number;
  linhaReta?: number;
  luz?: { id:string; ate:number };
  varredura?: number;
  coroa?: number;
  sentinelas?: number;
  rei?: number;
  cortejo?: number;
  acao?: number;
  tiros?: number;
  anterior?: Celula;
  movimento?: string;
  selo?: boolean;
  magias?: number;
  lua?: Celula & { ate: number };
  farol?: Celula & { ate: number };
  discos?: readonly number[];
  replica?: Celula & { ate: number };
  satelite?: Celula & { ate: number; par: boolean };
  parede?: { ate: number; pontos: Celula[]; cargas: number };
  reserva?: Celula & { id:number; alvo:string; ate:number; valor:number };
  espelho?: { id:number; pontos:Celula[]; ate:number; cargas:number; proximo:number };
  mascaras?: readonly string[];
  anteparo?: { f:number; pontos:Celula[]; ate:number; cargas:number; lenta:boolean };
  caminho?: readonly Celula[];
  punhos?: { f:number; ate:number; n:number };
  trilhaFogo?: number;
  curva?: string;
  parcelas?: {n:number;valor:number};
  couraca?: { f:number; ate:number; carga:number };
  camadas?: Readonly<Record<string,number>>;
  lente?: number;
  isca?: string;
  viuva?: Celula & { em: number };
  gotas?: number;
  pet?: { ate:number; alvo:string };
  nucleo?: number;
  residuos?: readonly string[];
  cacada?: {alvo:string;n:number};
  pulsos?: number;
  pulsosNucleo?: number;
}

export function memoria(j: Entidade) {
  if (j.guardia?.vida !== j.geracao) j.guardia = { vida: j.geracao };
  return j.guardia;
}

export function usar(j: Entidade, id: string, tick: number) {
  if ((j.recargasItens?.[id] ?? 0) > tick) return false;
  const ms = (obras.get(id)?.recarga ?? 0) * 1000;
  if (ms) (j.recargasItens ??= {})[id] = tick + ticksDe(ms);
  return true;
}
