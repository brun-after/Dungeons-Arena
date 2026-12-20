import type { Celula } from '../../core/comandos';
import type { FonteDeDano } from '../dano';
import type { CapturaVisual, Formula } from './tipos';

// O ID pertence ao par do catálogo legado. Esta chave curta é compartilhada pela simulação e pelos roteiros.
export const FENOMENOS = {
  ult_prisma_condensado: 'supernova',
  ult_jardim_de_cristal: 'horizonte',
  ult_luz_invertida: 'orbita',
  ult_estilhaco_errante: 'disco',
  ult_galeria_de_espelhos: 'errante',
  ult_espectro_das_naturezas: 'eclipse',
  ult_coracao_de_pedra: 'pavio',
  ult_destilado_vital: 'demolicao',
  ult_golpe_transposto: 'estrada',
  ult_gota_de_mercurio: 'ariete',
  ult_essencia_pura: 'fornalha',
  ult_estatuas_de_sal: 'estufa',
  ult_troca_petrea: 'prensa',
  ult_estatua_espelhada: 'cama',
  ult_fossil_vivo: 'colmeia',
  ult_balanca_invertida: 'geleira',
  ult_reflexo_purificador: 'galeria',
  ult_natureza_invertida: 'coroa',
  ult_portal_de_mercurio: 'pista',
  ult_semente_errante: 'serpente',
  ult_mar_de_mercurio: 'matilha',
} as const;
export type Fenomeno = typeof FENOMENOS[keyof typeof FENOMENOS];
export function fenomenoDe(id: string): Fenomeno | undefined {
  return Object.hasOwn(FENOMENOS, id) ? FENOMENOS[id as keyof typeof FENOMENOS] : undefined;
}

export function buracoNegro(id:string) {
  const tipo = fenomenoDe(id);
  return tipo==='horizonte' || tipo==='supernova' || tipo==='orbita' || tipo==='disco' || tipo==='errante' || tipo==='eclipse';
}


export interface UltimateAlquimica extends Celula {
  id: number;
  tipo: Fenomeno;
  a: Formula;
  b: Formula;
  chave: string;
  fonte: FonteDeDano;
  inicio: number;
  fim: number;
  repetir?: number;
  repetida?: boolean;
  raio: number;
  raioDano?: number;
  atracaoPct?: number;
  origem: Celula;
  mira: Celula;
  rumo: Celula;
  dir: Celula;
  hospedeiro?: string;
  alvo?: string;
  /** Reservas da singularidade. As peças saem das pilhas e os tiros comuns saem da lista uma única vez. */
  detritos: number;
  tiros: number;
  capturasVisuais?: CapturaVisual[];
  capturados: string[];
  /** Caminho, fios, placas e cápsulas mantêm só posições e IDs. */
  pontos: Celula[];
  nos: string[];
  abertos: number[];
  atingidos: string[];
  ultimoEvento?: number;
  ultimoTick?: number;
  refletiu?: boolean;
  volta?: boolean;
  cruzou?: boolean;
}
export function clonarUltimateAlquimica(u: UltimateAlquimica): UltimateAlquimica {
  return { ...u, fonte: { ...u.fonte }, origem: { ...u.origem }, mira: { ...u.mira },
    ...(u.capturasVisuais && {capturasVisuais: u.capturasVisuais.map(c=>({...c}))}),
    dir: { ...u.dir }, rumo: { ...u.rumo }, capturados: [...u.capturados], pontos: u.pontos.map(p => ({ ...p })),
    nos: [...u.nos], abertos: [...u.abertos], atingidos: [...u.atingidos] };
}
export function eter(u: UltimateAlquimica): boolean { return u.a === 'eter' || u.b === 'eter'; }
export function projetar(p: Celula, d: Celula, frente: number, lado = 0): Celula {
  return { x: p.x + d.x * frente - d.y * lado, y: p.y + d.y * frente + d.x * lado };
}
