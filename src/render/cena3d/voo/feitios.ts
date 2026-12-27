// De que é feito e como se comporta cada corpo que voa (27/12/2026, D-255). Nada aqui olha o id da skill: a forma vem do nome
// que o jogador lê ("Seta estrondosa de relâmpago" voa como seta), a matéria vem do elemento dela, e o tamanho, da entrega.
// Assim as comuns, as de livro gerado, as fusões e as que ainda não existem caem no mesmo desenho.

import type { Habilidade } from '../../../combat/habilidades';
import type { PontaElemental } from '../../../progression/vinculo';
import type { Tinta } from '../../vfx/grimorio/arte';
import { formaDe } from '../../vfx/grimorio/formas';
import { JEITOS, type MateriaMarcial } from '../guerreiro/materia';
import type { FormaDoCorpo } from './corpos';
import type { Feitio } from './fisica';

export interface FeitioDoVoo extends Feitio {
  forma: FormaDoCorpo;
  materia: MateriaMarcial;
  liga: MateriaMarcial | null;
  raio: number;
  /** Radianos por segundo no próprio eixo; `tomba`: de ponta-cabeça, como a lâmina atirada. */
  gira: number;
  tomba: number;
  /** Quanto pesa no ar: o arco que faz da mão ao alvo (0: luz; 1: pedra). */
  peso: number;
  /** Os fios em volta do corpo (positivo salta, negativo se enrola) e quantos. */
  fios: number;
  trama: number;
  aura: number;
  /** A esteira que a cauda deixa no ar. */
  esteira: number;
  esteiraMs: number;
}

type Base = Pick<FeitioDoVoo, 'comprimento' | 'raio' | 'rigidez' | 'freio' | 'gira' | 'tomba'>;

const BASES: Readonly<Record<FormaDoCorpo, Base>> = {
  lanca: { comprimento: 1.4, raio: 0.1, rigidez: 420, freio: 15, gira: 6, tomba: 0 },
  seta: { comprimento: 1, raio: 0.092, rigidez: 460, freio: 14, gira: 11, tomba: 0 },
  agulha: { comprimento: 0.92, raio: 0.085, rigidez: 620, freio: 18, gira: 14, tomba: 0 },
  estaca: { comprimento: 0.86, raio: 0.155, rigidez: 1500, freio: 40, gira: 4, tomba: 0 },
  cristal: { comprimento: 0.86, raio: 0.125, rigidez: 1500, freio: 40, gira: 5, tomba: 0 },
  lamina: { comprimento: 0.78, raio: 0.15, rigidez: 1500, freio: 40, gira: 0, tomba: 17 },
  esfera: { comprimento: 0.82, raio: 0.165, rigidez: 300, freio: 13, gira: 4, tomba: 0 },
  alma: { comprimento: 1.05, raio: 0.15, rigidez: 170, freio: 9, gira: 2, tomba: 0 },
  fio: { comprimento: 1, raio: 0.03, rigidez: 300, freio: 12, gira: 0, tomba: 0 },
};

interface DaMateria { reserva: FormaDoCorpo; peso: number; fios: number; trama: number; aura: number; esteira: number; esteiraMs: number }

/** O que cada matéria põe no voo; a `reserva` é a forma de quem não a diz no nome. */
const MATERIAS: Readonly<Record<MateriaMarcial, DaMateria>> = {
  fisico: { reserva: 'seta', peso: 0.7, fios: 0, trama: 0, aura: 0.35, esteira: 0.035, esteiraMs: 150 },
  fogo: { reserva: 'esfera', peso: 0.35, fios: 0, trama: 0, aura: 1.7, esteira: 0.12, esteiraMs: 230 },
  gelo: { reserva: 'cristal', peso: 0.55, fios: 0, trama: 0, aura: 0.7, esteira: 0.06, esteiraMs: 240 },
  raio: { reserva: 'seta', peso: 0, fios: 3, trama: 0.13, aura: 1, esteira: 0.05, esteiraMs: 170 },
  veneno: { reserva: 'esfera', peso: 0.75, fios: 0, trama: 0, aura: 0.7, esteira: 0.065, esteiraMs: 260 },
  psiquico: { reserva: 'agulha', peso: 0, fios: 2, trama: -0.13, aura: 1.2, esteira: 0.06, esteiraMs: 260 },
  terra: { reserva: 'estaca', peso: 1, fios: 0, trama: 0, aura: 0.25, esteira: 0.09, esteiraMs: 240 },
  trevas: { reserva: 'alma', peso: 0, fios: 2, trama: -0.1, aura: 1.5, esteira: 0.1, esteiraMs: 330 },
  sagrado: { reserva: 'lanca', peso: 0, fios: 2, trama: -0.09, aura: 1.3, esteira: 0.065, esteiraMs: 250 },
  vento: { reserva: 'agulha', peso: 0.1, fios: 3, trama: -0.15, aura: 1.1, esteira: 0.09, esteiraMs: 270 },
  ira: { reserva: 'seta', peso: 0.5, fios: 0, trama: 0, aura: 0.9, esteira: 0.06, esteiraMs: 260 },
};

/** O corpo que a primeira palavra do nome promete. */
const PELO_NOME: readonly (readonly [RegExp, FormaDoCorpo])[] = [
  [/^(lanca|azagaia|pique|juizo)/, 'lanca'],
  [/^(seta|flecha|dardo|virote|tiro|saraivada|corrente)/, 'seta'],
  [/^(agulha|ferrao|espinho|picada|garoa|fuso|chuva de laminas|estilhac)/, 'agulha'],
  [/^(estaca|martelo|pedra|rocha|basalto|meteoro|chuva de meteoros)/, 'estaca'],
  [/^(caco|lasca|cristal|granizo|geada|sulco)/, 'cristal'],
  [/^(lamina|anel de laminas|foice|disco|fio cortante|rajada de penas|metal)/, 'lamina'],
  [/^(esfera|bola|bolha|orbe|cometa|missil|cuspe|semeadura|nuvem|orbita)/, 'esfera'],
];
const simples = (nome: string) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** O corpo que o nome promete; sem promessa, null. */
export function formaPeloNome(nome: string): FormaDoCorpo | null {
  const n = simples(nome);
  return PELO_NOME.find(([r]) => r.test(n))?.[1] ?? null;
}

/** As tintas do grimório que não são um elemento. */
const DA_TINTA: Readonly<Partial<Record<Tinta, MateriaMarcial>>> = { lua: 'psiquico', sangue: 'ira', verde: 'veneno', cura: 'vento', osso: 'terra' };

export function materiaDaSkill(h: Habilidade): MateriaMarcial {
  const el = h.runa ?? h.elemento;
  if (el) return el;
  const tinta = formaDe(h).visual?.tinta;
  if (!tinta) return 'fisico';
  return DA_TINTA[tinta] ?? (Object.hasOwn(JEITOS, tinta) ? (tinta as PontaElemental) : 'fisico');
}

const prontos = new WeakMap<Habilidade, FeitioDoVoo>();

export function feitioDoVoo(h: Habilidade): FeitioDoVoo {
  const antes = prontos.get(h);
  if (antes) return antes;
  const materia = materiaDaSkill(h), m = MATERIAS[materia], forma = formaPeloNome(h.nome) ?? m.reserva, b = BASES[forma], f = formaDe(h);
  const corpo = f.corpo === 'graos' ? 0.52 : f.corpo === 'grande' ? 1.5 : 1, k = corpo * (f.escala ?? 1);
  const feitio: FeitioDoVoo = { ...b, forma, materia, liga: h.elementosFusao?.find((e) => e !== materia) ?? null,
    comprimento: b.comprimento * (0.35 + 0.65 * k), raio: b.raio * k, peso: m.peso, fios: f.corpo === 'graos' ? Math.min(1, m.fios) : m.fios, trama: m.trama * k,
    aura: m.aura, esteira: m.esteira * k, esteiraMs: m.esteiraMs };
  prontos.set(h, feitio);
  return feitio;
}

/** O feitio de uma lança solta de uma matéria (a Lança Errante do Mago). */
export function lancaDe(materia: MateriaMarcial, tamanho: number): FeitioDoVoo {
  const b = BASES.lanca, m = MATERIAS[materia];
  return { ...b, forma: 'lanca', materia, liga: null, comprimento: b.comprimento * tamanho, raio: b.raio * tamanho, peso: 0, fios: Math.max(2, m.fios), trama: m.trama || -0.1,
    aura: m.aura, esteira: m.esteira * tamanho, esteiraMs: m.esteiraMs };
}
