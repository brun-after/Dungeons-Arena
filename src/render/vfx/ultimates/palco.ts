// O palco de uma ultimate (marco 59, 05/12/2026, D-214): tudo o que o círculo de conjuração e o roteiro de cada
// ultimate precisam para desenhar do começo da conjuração à última etapa. Os tempos vêm da skill compilada (a
// conjuração e as etapas), as posições são vivas (quem conjura pode andar no salto) e o tamanho e a complexidade crescem
// pelo rank (o nível) e pelo estilo de quem lança. Só desenho.

import type { Animal } from '../../../combat/druida/dados';
import type { Eixo } from '../../../combat/eixos';
import type { LugarCirculo, PlanoCirculo } from '../../../combat/ultimates';
import type { CenaVfx, P } from '../cena';
import { clarear, escurecer, PX } from '../blocos';
import { COR_DA_RUNA, type ClasseComRuna, type Runa } from '../manifestacao-runa';
import type { NomeTextura } from '../pincel';
import { QUADROS_CHAMA, type TexturaRica } from '../texturas';

export interface EstiloNoPalco {
  id: string;
  eixo: Eixo;
  /** 0 a 10: a faixa do estilo (a força com que ele aparece). */
  faixa: number;
}

export interface PalcoUltimate {
  c: CenaVfx;
  classe: ClasseComRuna;
  atorId: string;
  /** Onde quem conjura está agora (célula, com o deslize). */
  origem: () => P;
  /** Onde a ultimate mira (a célula do alvo ou a pedida). */
  mira: P;
  /** A direção da mira, em células (unitária; para quem conjura parado, a frente dele). */
  dir: P;
  runa: Runa;
  cor: number;
  clara: number;
  escura: number;
  /** O raio da área principal (células), já com o rank e as leituras. */
  raio: number;
  /** O rank (1 a 5) e a mesma coisa de 0 a 1: o nível deixa a ultimate maior e mais complexa. */
  rank: number;
  n: number;
  /** O estilo mais forte (null: nenhum) e todos os que têm faixa. */
  estilo: EstiloNoPalco | null;
  estilos: readonly EstiloNoPalco[];
  /**
   * Quanto falta até o lançamento (ms) e quando cada etapa sai depois dele: `n` é o número da etapa (`<id>_n`), `ms`
   * o tempo depois do lançamento. A mesma etapa pode sair duas vezes (o rank 5 a repete).
   */
  conjuraMs: number;
  etapas: readonly { n: number; ms: number }[];
  plano: PlanoCirculo;
  onde: LugarCirculo;
  reduzido: boolean;
  /** Marco 61 (D-222): o animal que a Forma Primordial do Druida deixa gigante (e o doador da quimera); null fora dela. */
  forma: { corpo: Animal; doador: Animal | null } | null;
}

export type Roteiro = (p: PalcoUltimate) => void;

/** O instante (ms desde o começo da conjuração) da primeira saída da etapa `n`; sem ela, o lançamento mais `reserva`. */
export function quando(p: PalcoUltimate, n: number, reserva = 600): number {
  return p.conjuraMs + (p.etapas.find((e) => e.n === n)?.ms ?? reserva);
}

/** Chama `fn` com o instante de cada saída da etapa `n` (a do rank 5 também). */
export function cadaEtapa(p: PalcoUltimate, n: number, fn: (ms: number, vez: number) => void): void {
  p.etapas.filter((e) => e.n === n).forEach((e, vez) => { fn(p.conjuraMs + e.ms, vez); });
}

/** Um ponto a `d` células da origem, na direção da mira (e de lado, `lado` células). */
export function aFrente(p: PalcoUltimate, d: number, lado = 0, de: P = p.origem()): P {
  return { x: de.x + p.dir.x * d - p.dir.y * lado, y: de.y + p.dir.y * d + p.dir.x * lado };
}

/** A ponta da linha de alcance `alcance` a partir da origem. */
export const pontaDaLinha = (p: PalcoUltimate, alcance: number): P => aFrente(p, alcance);

/** Onde o círculo de conjuração fica, pelo lugar da ultimate. */
export function centroDoCirculo(p: PalcoUltimate): P {
  switch (p.onde) {
    case 'conjurador': return p.plano === 'vertical' ? aFrente(p, -0.35) : p.origem();
    case 'frente': return aFrente(p, 1.1);
    case 'mira': case 'alto': return p.mira;
  }
}

/** O tamanho base do círculo (células de raio): cresce com o rank. */
// 07/12/2026: cresce 13% por rank (era 18%); com a cópia de 256 px, o círculo maior fica nítido sem passar do ponto.
export const raioDoCirculo = (p: PalcoUltimate, base = 1.2): number => base * (1 + 0.13 * (p.rank - 1));

/** Quantas peças desenhar: `min` no rank 1, `max` no 5 (metade com o movimento reduzido). */
export function quantas(p: PalcoUltimate, min: number, max: number): number {
  const n = Math.round(min + (max - min) * p.n);
  return p.reduzido ? Math.max(1, Math.ceil(n / 2)) : n;
}

/** Pontos sorteados dentro do raio em volta de `centro` (para chuvas, estouros e brotos). */
export function pontosEm(centro: P, raio: number, n: number, semente = 0): P[] {
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + semente + Math.random() * 0.6;
    const r = Math.sqrt(Math.random()) * raio;
    pts.push({ x: centro.x + Math.cos(a) * r, y: centro.y + Math.sin(a) * r });
  }
  return pts;
}

/** Os pontos de um anel de `n` peças. */
export function anel(centro: P, raio: number, n: number, giro = 0): P[] {
  return Array.from({ length: n }, (_, i) => ({ x: centro.x + Math.cos(giro + (i / n) * Math.PI * 2) * raio, y: centro.y + Math.sin(giro + (i / n) * Math.PI * 2) * raio }));
}

/** O ponto em px de tela `alto` px acima de uma célula (o que flutua: o círculo de pé, o do céu). */
export function noAlto(c: CenaVfx, em: P, alto: number): P {
  const q = c.chao(em);
  return { x: q.x, y: q.y - alto };
}

export const PX_CELULA = PX;

/** A matéria da runa nas peças das ultimates: o que a forma grande é feita (estilhaço, chama, alma...). */
export interface Materia {
  /** A peça que voa ou cai (o projétil da forma). */
  peca: NomeTextura;
  quadros?: readonly TexturaRica[];
  /** O que sobra no chão e o que sobe do impacto. */
  marca: TexturaRica;
  sobe: NomeTextura;
  /** O brilho do miolo. */
  miolo: number;
}

export function materiaDa(runa: Runa): Materia {
  switch (runa) {
    case 'fogo': return { peca: 'chama0', quadros: QUADROS_CHAMA, marca: 'queimado', sobe: 'brasa', miolo: 0xfff0c0 };
    case 'gelo': return { peca: 'gelo', marca: 'geada', sobe: 'floco', miolo: 0xf0fbff };
    case 'raio': return { peca: 'cintilar', marca: 'queimado', sobe: 'faisca', miolo: 0xf6f0ff };
    case 'veneno': return { peca: 'gota_viva', marca: 'poca_veneno', sobe: 'bolha', miolo: 0xe8ffd0 };
    case 'terra': return { peca: 'rocha', marca: 'rachadura', sobe: 'lasca', miolo: 0xf4e4c8 };
    case 'trevas': return { peca: 'alma', marca: 'queimado', sobe: 'fumaca', miolo: 0xe8d8ff };
    case 'sagrado': return { peca: 'estrela', marca: 'queimado', sobe: 'estrela', miolo: 0xffffff };
    case 'psiquico': return { peca: 'olho', marca: 'queimado', sobe: 'runa', miolo: 0xfff0fe };
    case 'vento': return { peca: 'pena', marca: 'rachadura', sobe: 'pena', miolo: 0xffffff };
    case 'fisico': return { peca: 'estilhaco', marca: 'rachadura', sobe: 'lasca', miolo: 0xffffff };
  }
}

/** As cores do palco pela runa (a cor da ultimate no dado só vale sem runa). */
export function coresDa(runa: Runa | undefined, reserva: number): { cor: number; clara: number; escura: number } {
  const cor = runa ? COR_DA_RUNA[runa] : reserva;
  return { cor, clara: clarear(cor, 0.55), escura: escurecer(cor, 0.55) };
}
