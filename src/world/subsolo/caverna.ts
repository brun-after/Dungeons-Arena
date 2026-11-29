// Marco 57 (28/11/2026, D-210): o andar de caverna natural. A forma sai de um autômato de células (a rocha que se
// junta à rocha), só com a maior mancha de chão; o chão tem relevo: encostas suaves de um nível (o ruído largo) e
// plataformas que sobem de repente (o ruído mais largo passando do limiar), com a borda virando um pequeno penhasco
// que se escala ou se desce num pulo curto (D-191). As áreas para povoar são janelas de 7×7 espalhadas pelo chão.
// Puro e semeado.

import { aleatorio, inteiro, type EstadoRng } from '../../core/rng';
import { ruido } from '../geografia';
import { chao, gradeDeRocha, soAMaiorMancha, type Sala } from './esboco';

export interface ParametrosCaverna {
  /** O tamanho do miolo (sem a margem) e a margem de rocha em volta (onde as escadarias entram). */
  largura: number;
  altura: number;
  margem: number;
  /** A altura do chão médio. */
  base: number;
  /** Quanto o chão varia na encosta (níveis) e o degrau da plataforma (o penhasco). */
  encosta: number;
  degrau: number;
}

/** A forma da caverna (sem alturas): o autômato, refeito com menos rocha se o chão ficar pequeno demais. */
function formaDaCaverna(rng: EstadoRng, p: ParametrosCaverna): string[][] {
  const L = p.largura + p.margem * 2;
  const A = p.altura + p.margem * 2;
  let grade: string[][] = [];
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const enchimento = 0.47 - tentativa * 0.02;
    grade = gradeDeRocha(L, A, 0).grade;
    const dentro = (x: number, y: number) => x > p.margem && y > p.margem && x < L - p.margem - 1 && y < A - p.margem - 1;
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) if (dentro(x, y) && aleatorio(rng) >= enchimento) (grade[y] as string[])[x] = '.';
    // As primeiras passadas também erguem rocha no meio do vazio grande (as colunas e as ilhas de pedra); as
    // últimas só alisam.
    for (let passo = 0; passo < 7; passo++) {
      const nova = grade.map((l) => [...l]);
      for (let y = 0; y < A; y++) {
        for (let x = 0; x < L; x++) {
          if (!dentro(x, y)) continue;
          let perto = 0;
          let longe = 0;
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            if (chao(grade, x + dx, y + dy)) continue;
            longe++;
            if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx || dy)) perto++;
          }
          const rochaJa = !chao(grade, x, y);
          (nova[y] as string[])[x] = perto >= 5 || (rochaJa && perto >= 4) || (passo < 4 && longe <= 2) ? '#' : '.';
        }
      }
      grade = nova;
    }
    // As frestas de uma célula entre a rocha viram passagem de duas (não se fica preso num gargalo).
    for (let y = 0; y < A; y++) {
      for (let x = 0; x < L; x++) {
        if (!dentro(x, y) || chao(grade, x, y)) continue;
        const horizontal = chao(grade, x - 1, y) && chao(grade, x + 1, y) && !chao(grade, x, y - 1) && !chao(grade, x, y + 1);
        const vertical = chao(grade, x, y - 1) && chao(grade, x, y + 1) && !chao(grade, x - 1, y) && !chao(grade, x + 1, y);
        if ((horizontal || vertical) && aleatorio(rng) < 0.5) (grade[y] as string[])[x] = '.';
      }
    }
    const tamanho = soAMaiorMancha(grade, L, A);
    if (tamanho >= p.largura * p.altura * 0.32) break;
  }
  return grade;
}

/** O chão da caverna com as alturas e as áreas para povoar. */
export function gerarCaverna(rng: EstadoRng, p: ParametrosCaverna): { grade: string[][]; alturas: Uint8Array; salas: Sala[]; largura: number; altura: number } {
  const grade = formaDaCaverna(rng, p);
  const largura = grade[0]?.length ?? 0;
  const altura = grade.length;
  const alturas = new Uint8Array(largura * altura).fill(p.base);
  const n = Math.max(largura, altura);
  const encosta = ruido(rng, n, 9);
  const plataforma = ruido(rng, n, 15);
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (!chao(grade, x, y)) continue;
      const suave = Math.floor(encosta(x, y) * (p.encosta + 1)) - Math.floor(p.encosta / 2);
      const alto = plataforma(x, y) > 0.64 ? p.degrau : plataforma(x, y) < 0.22 ? -p.degrau : 0;
      alturas[y * largura + x] = Math.max(1, p.base + suave + alto);
    }
  }
  // As áreas para povoar: janelas de 7×7 com bastante chão, longe umas das outras.
  const salas: Sala[] = [];
  const centros: { x: number; y: number }[] = [];
  for (let t = 0; t < 600; t++) {
    const x = inteiro(rng, 4, largura - 5);
    const y = inteiro(rng, 4, altura - 5);
    if (!chao(grade, x, y) || centros.some((c) => Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) < 8)) continue;
    let pisos = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (chao(grade, x + dx, y + dy)) pisos++;
    if (pisos < 20) continue;
    centros.push({ x, y });
    salas.push({ x: x - 3, y: y - 3, l: 7, a: 7 });
  }
  return { grade, alturas, salas, largura, altura };
}
