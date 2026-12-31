import type { Celula } from '../../core/comandos';
import type { Entidade } from '../../entities/entidade';
import type { FonteDeDano } from '../dano';

// As chaves antigas continuam válidas em personagens, livros, barras e replays.
const CHAVES = {
  eter: 'circulo_refracao', resina: 'circulo_petrificacao', fulminato: 'circulo_condensacao',
  cristal: 'circulo_inversao', oleo: 'circulo_transposicao', mercurio: 'circulo_espelho', enxofre: 'circulo_natureza',
} as const;
export type Formula = keyof typeof CHAVES;
export const FORMULAS = Object.keys(CHAVES) as Formula[];
const POR_ID = new Map<string, Formula>(FORMULAS.map(f => [CHAVES[f], f]));
export const formulaDe = (id: string) => POR_ID.get(id);
export const idFormula = (f: Formula): string => CHAVES[f];
export const alquimista = (e: Entidade) => (e.bolsa?.classeId ?? e.classeId) === 'alquimista';
export interface Preparo { a: Formula; b?: Formula }
export const potenciaMistura = (p: Pick<Preparo, 'b'>) => p.b ? 1.2 : 1;
export const contem = (p: Preparo, f: Formula) => p.a === f || p.b === f;
export const par = (p: Preparo, a: Formula, b: Formula) => contem(p, a) && contem(p, b);
export interface Dose extends Preparo, FocoDeCaptura {
  ateTick: number;
  rumoX?: number; rumoY?: number; quicou?: number; presa?: string; armadura?: number;
}
export interface Uso extends Preparo {
  beber?: boolean; aliado?: string; comando?: 'detonar' | 'atrair' | 'repelir';
  limiteBombas?: typeof LIMITE.bombas | typeof LIMITE.extras;
}
export interface CuraDaBebida extends Preparo { inicioTick: number; ateTick: number }
export interface Retorta {
  gesto?: { tipo: 'atrair' | 'repelir'; inicio: number; fim: number; angulo: number };
  reacao?: { id: string; tick: number };
  oficio?: import('./oficio').OficioNaBomba;
  circuito?: { id: string; tick: number };
  pavio?: { id: string; tick: number };
  preparo?: Preparo;
  pressao: number;
  rupturaAte?: number;
  mutacoes?: Dose[];
  /** Uma cura por uso de Beber, independente das mutações que a receita produz. */
  curas?: CuraDaBebida[];
  imbuida?: Dose & { donoId: string; cargas: number; acao?: number; acoes?: number[]; avisou?: boolean };
  anterior?: Celula;
  tocados?: string[];
  escudoCacos?: number;
}
export interface Bomba extends Celula, Preparo, FocoDeCaptura {
  ajusteRaio?:number; impactosIrmaos?:string[];
  rumoX?: number; rumoY?: number; impulsoInicial?: number; acionarEm?: number;
  mina?: boolean; pousada?: boolean;
  /** Cada comando só conta ao deslocar a carga, mesmo se o voo durar muitos ticks. */
  instabilidade?: number;
  impulsoPendente?: boolean;
  controle?: 'atrair' | 'repelir'; controleAte?: number; reagente?: number;
  orbita?: number; polo?: number; trilha?: number; ressoou?: boolean; herdou?: boolean;
  oficio?: import('./oficio').OficioNaBomba;
  id: number; donoId: string; desdeTick: number; ateTick: number; chegada: number;
  vx: number; vy: number; alvoX: number; alvoY: number;
  presa?: string; transportada?: boolean; fixada?: boolean; captura?: number; detonar?: boolean; fragmento?: boolean;
  aderidos?: { id: string; de?: string }[];
  aliadoXp?: string;
  arrastar?: 'atrair' | 'repelir';
  quicou: number; ultimo?: string; sequencia?: boolean; combo?: string; alvo?: string;
  fonte: FonteDeDano; chave: string; manipulada?: boolean; geracao?: number;
  movida?: boolean; viaX?: number; viaY?: number; alvos?: string[];
  adesivo?: number; pedraX?: number; pedraY?: number; faixa?: number;
  origem?: number; fila?: number; secundarias?: number;
}
export interface CapturaVisual extends Celula {
  tick: number;
  tipo: 'pedra' | 'tiro' | 'bomba';
  /** Ausente quando a matéria foi consumida. O render acompanha os demais pelo ID. */
  id?: number;
}
export const MAX_CAPTURAS_VISUAIS = 18;
export const DURACAO_CAPTURA_VISUAL = 33;
export interface FocoDeCaptura {
  capturasVisuais?: CapturaVisual[];
  choquesDePedra?: string[];
  detritos?: number;
}

export function clonarCapturas(f: FocoDeCaptura) {
  return {
    ...(f.choquesDePedra && {choquesDePedra: f.choquesDePedra.slice()}),
    ...(f.capturasVisuais && {capturasVisuais: f.capturasVisuais.map(c=>({...c}))}),
  };
}

export function expirarCapturas(foco: FocoDeCaptura, tick: number) {
  const lista = foco.capturasVisuais;
  if (!lista) return;
  while (lista[0] && tick - lista[0].tick >= DURACAO_CAPTURA_VISUAL) lista.shift();
  if (!lista.length) delete foco.capturasVisuais;
}

export function registrarCaptura(foco: FocoDeCaptura, origem: Celula, tick: number, tipo: CapturaVisual['tipo'], id?: number) {
  const lista = foco.capturasVisuais ??= [];
  if (lista.length >= MAX_CAPTURAS_VISUAIS || (id !== undefined && lista.some(c => c.tipo === tipo && c.id === id))) return;
  lista.push({ x:origem.x, y:origem.y, tick, tipo, ...(id !== undefined && {id}) });
}

export interface Residuo extends Celula, Dose {
  aliadoXp?: string;
  escorreAte?: Celula;
  aderidos?: { id: string; de?: string }[];
  desviosVisuais?: number[];
  vagasOcupadas?: number;
  caco?: boolean; trilhaDe?: number; enraizados?: string[]; deslizaram?: string[];
  frascoId?: number;
  rumoX?: number; rumoY?: number; rastreado?: string; elo?: string;
  oleoAnterior?: number; inflamou?: boolean; rastro?: number; endureceEm?: number; acendeEm?: number;
  donoId: string; raio: number; id: number; desdeTick: number; presa?: string;
  combo?: string; movido?: boolean; corpos?: string[]; ultimo?: number;
}
export const retorta = (e: Entidade): Retorta => e.retorta ??= { pressao: 0 };
export const PAVIO_ALIADO_MS = 6000;
export const livre = (b: Bomba) => !b.presa && !b.fixada && !b.detonar && b.captura === undefined;
// 21/12/2026: o dono move o frasco junto com as criaturas aderidas.
export const comPavio = (b: Bomba) => !!(b.fragmento || b.mina);
export const controlavel = (b: Bomba) => !b.transportada && b.captura === undefined && !b.detonar &&
  b.acionarEm === undefined && (!comPavio(b) || livre(b));
export const LIMITE = { bombas: 4, extras: 6, cacos: 8, campos: 3, gotas: 4, quicar: 4, cadeia: 3, secundarias: 12, detonar: 4, porPasso: 32 } as const;
export function clonarRetorta(r: Retorta): Retorta {
  return { ...r, ...(r.gesto && { gesto: { ...r.gesto } }), ...(r.reacao && { reacao: { ...r.reacao } }), ...(r.oficio && { oficio: { ...r.oficio, atingidos: r.oficio.atingidos.slice() } }),
    ...(r.circuito && { circuito: { ...r.circuito } }), ...(r.pavio && { pavio: { ...r.pavio } }),
    ...(r.preparo && { preparo: { ...r.preparo } }), ...(r.mutacoes && { mutacoes: r.mutacoes.map(m => ({ ...m, ...clonarCapturas(m) })) }),
    ...(r.curas && { curas: r.curas.map(c => ({ ...c })) }),
    ...(r.imbuida && { imbuida: { ...r.imbuida, ...clonarCapturas(r.imbuida), ...(r.imbuida.acoes && { acoes: r.imbuida.acoes.slice() }) } }), ...(r.anterior && { anterior: { ...r.anterior } }), ...(r.tocados && { tocados: [...r.tocados] }) };
}
