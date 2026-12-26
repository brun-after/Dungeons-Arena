// As peças do Guerreiro juntas (26/12/2026, D-254) e o que todas usam: o relógio, o que só acontece uma vez, o que se repete
// a cada tanto e os ecos (o que segue na tela depois que a regra já acabou).

import type * as THREE from 'three';
import type { Peca } from '../../pecas-de-cenario';
import type { AlturaDoChao3d } from '../chao-elemental3d';
import type { Destrocos3d } from '../destrocos3d';
import { Arcos } from './arcos';
import { Escudos } from './escudos';
import { Fitas } from './fitas';
import { Laminas } from './laminas';
import type { MateriaMarcial, Relogio } from './materia';
import { Rachaduras } from './rachaduras';
import { Sopros } from './sopros';

/** Entre 0 e 1, com a chegada macia. */
export const entre = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Dispara e assenta. */
export const solta = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** Um acaso que se repete para a mesma chave (0 a 1). */
export function sorte(chave: string): number {
  let h = 2166136261;
  for (let i = 0; i < chave.length; i++) h = Math.imul(h ^ chave.charCodeAt(i), 16777619);
  return ((h >>> 0) % 9973) / 9973;
}

interface Eco { nasce: number; vida: number; desenhar: (t: number, ms: number) => void }

export class Oficina {
  readonly sopros: Sopros;
  readonly fitas: Fitas;
  readonly arcos: Arcos;
  readonly escudos: Escudos;
  readonly laminas: Laminas;
  readonly rachaduras: Rachaduras;
  agora = 0;
  reduzido = false;
  private readonly relogio: Relogio = { uT: { value: 0 }, uDia: { value: 1 } };
  private inicio: number | null = null;
  private readonly vezes = new Map<string, number>();
  private ecos: Eco[] = [];

  constructor(cena: THREE.Object3D, readonly altura: AlturaDoChao3d, private readonly destrocos: Pick<Destrocos3d, 'desenhar'>) {
    this.sopros = new Sopros(cena, this.relogio);
    this.fitas = new Fitas(cena, this.relogio);
    this.arcos = new Arcos(cena, this.relogio);
    this.escudos = new Escudos(cena, this.relogio);
    this.laminas = new Laminas(cena, this.relogio);
    this.rachaduras = new Rachaduras(cena, this.relogio, altura);
  }

  /** `escuro`: de 0 (dia) a 1. O relógio do shader conta daqui, para não perder a casa dos milésimos. */
  comecar(agora: number, reduzido: boolean, escuro: number): void {
    this.inicio ??= agora;
    this.relogio.uT.value = (agora - this.inicio) / 1000;
    this.relogio.uDia.value = 1 - 0.55 * escuro;
    this.agora = agora;
    this.reduzido = reduzido;
    if (this.vezes.size > 600) for (const [chave, ms] of this.vezes) if (agora - ms > 12_000) this.vezes.delete(chave);
  }

  /** Só na primeira vez que `chave` aparece. */
  primeira(chave: string): boolean {
    const nova = !this.vezes.has(chave);
    this.vezes.set(chave, this.agora);
    return nova;
  }

  /** De `ms` em `ms` (com menos movimento, três vezes mais raro). */
  vez(chave: string, ms: number): boolean {
    if (this.agora - (this.vezes.get(chave) ?? -Infinity) < (this.reduzido ? ms * 3 : ms)) return false;
    this.vezes.set(chave, this.agora);
    return true;
  }

  eco(vida: number, desenhar: Eco['desenhar'], espera = 0): void {
    if (this.ecos.length < 90) this.ecos.push({ nasce: this.agora + espera, vida, desenhar });
  }

  /** O chão no ponto, em células. */
  chao(x: number, y: number): number {
    return this.altura(x, y);
  }

  /** As pedras que o golpe arranca: sobem, caem e somem no chão. */
  pedras(x: number, y: number, materia: MateriaMarcial, n: number, forca: number, vida = 900): void {
    const gelo = materia === 'gelo', s = sorte(`${x}/${y}/${this.agora}`);
    const cor = gelo ? 0x92e2ff : materia === 'terra' ? 0x8a6d4c : materia === 'fogo' ? 0x7a4a38 : 0x857d76;
    this.eco(vida, (t) => {
      const seg = (t * vida) / 1000;
      for (let i = 0; i < (this.reduzido ? Math.ceil(n / 3) : n); i++) {
        const a = i * 2.399 + s * 6.283, k = 0.55 + 0.45 * Math.abs(Math.sin(i * 7.3 + s * 9)), v = forca * k;
        const d = 0.15 + v * seg, alto = Math.max(0.02, (1.5 + 1.6 * k) * forca * 0.75 * seg - 4.9 * seg * seg);
        const p: Peca = { modelo: gelo ? 'prisma' : 'bloco', cor, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, altura: alto, rumo: a, giro: a + seg * 9 * k,
          tamanho: (0.35 + 0.4 * k) * (1 - entre(0.7, 1, t)), comprimento: 1 };
        this.destrocos.desenhar(p);
      }
    });
  }

  /** O choque de dois corpos ou de um golpe no chão. */
  estouro(x: number, y: number, z: number, materia: MateriaMarcial, raio: number, alfa = 1): void {
    const s = sorte(`${x},${z},${this.agora}`), n = this.reduzido ? 3 : 6;
    this.sopros.rajada(x, y, z, materia, n, 0.9 + raio * 0.7, 0.42 + raio * 0.14, 520, 0.8 * alfa);
    this.sopros.estilhacos(x, y, z, materia, this.reduzido ? 4 : 7 + Math.round(raio * 3), 2.2 + raio * 0.6);
    const chao = this.chao(x - 0.5, z - 0.5);
    this.eco(360, (t) => { this.arcos.crista(x, chao + 0.03, z, 0.18 + raio * 0.8 * solta(t), 0.42 - 0.2 * t, materia, 0.85 * alfa, t, s); });
  }

  /** Por último no quadro: os ecos e o envio de tudo que se juntou. */
  terminar(): void {
    this.ecos = this.ecos.filter((e) => {
      const ms = this.agora - e.nasce;
      if (ms >= 0 && ms < e.vida) e.desenhar(ms / e.vida, ms);
      return ms < e.vida;
    });
    for (const p of [this.sopros, this.fitas, this.arcos, this.escudos, this.laminas, this.rachaduras]) p.quadro();
  }

  destruir(): void {
    this.ecos = [];
    this.vezes.clear();
    for (const p of [this.sopros, this.fitas, this.arcos, this.escudos, this.laminas, this.rachaduras]) p.destruir();
  }
}
