// O círculo de conjuração das ultimates (marco 59, 05/12/2026, D-214). Toda ultimate nasce dele: no chão (sob quem
// conjura ou sob o alvo), de pé (um portal à frente, um halo nas costas, uma moldura sobre o alvo) ou deitado no alto
// (o céu que se abre). Ele se escreve runa a runa durante a conjuração, estoura em luz no lançamento e fica aceso,
// mais fraco, enquanto as etapas saem.
// - O rank (o nível) soma camadas: o anel interno no 2, o hexagrama no 3, os pilares de luz no 4 e o segundo círculo no 5.
// - A classe dá o desenho: os glifos arcanos do Mago, as lâminas cravadas do Guerreiro, as flechas e a mira do Arqueiro,
//   os crânios e ossos do Necromante, as penas, pedras e garras do Aventureiro.
// - O estilo mais forte põe o enfeite dele, na força da faixa (estilo-no-circulo.ts).
// Só desenho; as posições em células, o desenho em px.

import type { P } from '../cena';
import { entra, pico, sai, type NomeTextura, type Pincel } from '../pincel';
import { PX } from '../blocos';
import { centroDoCirculo, raioDoCirculo, type PalcoUltimate } from './palco';
import { enfeitesDoEstilo } from './estilo-no-circulo';
import type { ClasseComRuna } from '../manifestacao-runa';

/** A geometria do círculo num quadro: o centro em px e como um ângulo vira ponto no plano dele. */
export interface Geometria {
  centro: P;
  /** Raio em px. */
  r: number;
  /** O ponto do anel de raio `rr` (px) no ângulo `a`. */
  em: (a: number, rr: number) => P;
  /** Escalas do sprite deitado no plano (o anel inteiro). */
  sx: number;
  sy: number;
  vertical: boolean;
}

const ALTO_DO_CEU = 3.2;

/** Quanto o círculo de pé se estreita quando a mira está de lado na tela (visto de perfil). */
function larguraDePe(p: PalcoUltimate): number {
  const a = p.c.tela({ x: 0, y: 0 });
  const b = p.c.tela({ x: p.dir.x, y: p.dir.y });
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const comp = Math.hypot(dx, dy) || 1;
  return 0.32 + 0.68 * Math.abs(dy / comp);
}

export function geometria(p: PalcoUltimate, centroCel: P, raioCel: number): Geometria {
  const c = p.c;
  const r = raioCel * PX;
  const chao = c.chao(centroCel);
  if (p.plano === 'vertical') {
    const w = larguraDePe(p);
    const centro = { x: chao.x, y: chao.y - r - 6 };
    return { centro, r, em: (a, rr) => ({ x: centro.x + Math.cos(a) * rr * w, y: centro.y - Math.sin(a) * rr }), sx: w, sy: 1, vertical: true };
  }
  const achatar = c.iso ? 0.5 : 1;
  const alto = p.onde === 'alto' ? ALTO_DO_CEU * PX : 0;
  const centro = { x: chao.x, y: chao.y - alto };
  return { centro, r, em: (a, rr) => ({ x: centro.x + Math.cos(a) * rr, y: centro.y + Math.sin(a) * rr * achatar }), sx: 1, sy: achatar, vertical: false };
}

/** Os glifos que correm no anel, por classe. */
const GLIFOS: Readonly<Record<ClasseComRuna, readonly NomeTextura[]>> = {
  mago: ['runa0', 'runa1', 'runa2', 'runa3'],
  guerreiro: ['runa3', 'runa_guerreiro', 'runa1'],
  arqueiro: ['runa2', 'flecha', 'runa0'],
  necromante: ['cranio', 'runa1', 'osso', 'runa3'],
  aventureiro: ['pena', 'runa2', 'folha', 'garra'],
  // Marco 59 (06/12/2026): o Alquimista escreve com os sinais da transmutação.
  alquimista: ['runa_alquimista', 'runa1', 'frasco', 'runa3'],
  // Marco 63 (23/12/2026, D-239): as runas da tecnomagia correm no aro como numa engrenagem.
  tecnoartifice: ['tec_canhao', 'engrenagem', 'tec_barreira', 'tec_bobina', 'engrenagem', 'tec_fole', 'tec_braco', 'engrenagem', 'tec_serra', 'tec_lente'],
};

/** Quanto tempo o círculo fica aceso depois do lançamento (até a última etapa, mais o apagar). */
export function duracaoDoCirculo(p: PalcoUltimate): number {
  return p.conjuraMs + Math.max(700, Math.max(0, ...p.etapas.map((e) => e.ms)) + 350);
}

/** Desenha o círculo do começo da conjuração até a última etapa. */
export function circuloDeConjuracao(p: PalcoUltimate): void {
  const c = p.c;
  const total = duracaoDoCirculo(p);
  const fixo = p.onde === 'conjurador' ? null : centroDoCirculo(p);
  // 07/12/2026: na mira, o círculo acompanha a área até 3,2 células de base (os enormes ficam um pouco menores).
  const raioCel = raioDoCirculo(p, p.onde === 'mira' || p.onde === 'alto' ? Math.min(3.2, Math.max(1.2, p.raio + 0.3)) : 1.25);
  const glifos = GLIFOS[p.classe];
  const nGlifos = 8 + 2 * (p.rank - 1);
  let ultimoMote = -1;
  c.tocar({
    ms: total,
    desenhar: (_t, ms, pincel) => {
      const g = geometria(p, fixo ?? centroDoCirculo(p), raioCel);
      // Forma (0 a 1 na conjuração), brilho do lançamento e o apagar no fim.
      const forma = Math.min(1, ms / Math.max(1, p.conjuraMs * 0.7));
      const lancou = ms - p.conjuraMs;
      const estouro = lancou >= 0 && lancou < 320 ? pico(lancou / 320, 0.2) : 0;
      const apaga = ms > total - 400 ? Math.max(0, (total - ms) / 400) : 1;
      const vivo = (lancou < 0 ? 0.55 + 0.45 * forma : 0.75) * apaga;
      const giro = ms * 0.0007;
      // 1. O anel de fora (a textura do círculo rúnico), que se abre.
      const s = (g.r * 2 * (0.6 + 0.4 * sai(forma))) / 32;
      pincel.desenhar('circulo_runico', g.centro.x, g.centro.y, { sx: s * g.sx, sy: s * g.sy, alpha: vivo * 0.9, cor: p.cor, aditivo: true });
      pincel.desenhar('choque', g.centro.x, g.centro.y, { sx: s * g.sx * 1.05, sy: s * g.sy * 1.05, alpha: vivo * 0.25 + estouro * 0.6, cor: p.clara, aditivo: true });
      // 2. Os glifos da classe se escrevem um a um e correm o anel.
      const escritos = Math.ceil(nGlifos * Math.min(1, forma * 1.15));
      for (let i = 0; i < escritos; i++) {
        const a = (i / nGlifos) * Math.PI * 2 + giro;
        const q = g.em(a, g.r * 0.86);
        const nome = glifos[i % glifos.length] ?? 'runa0';
        const nasce = Math.min(1, (forma * nGlifos - i) * 0.8);
        pincel.desenhar(nome, q.x, q.y, { sx: 0.42 * g.sx + 0.08, sy: 0.42 * g.sy + 0.08, alpha: vivo * Math.max(0, nasce), cor: p.clara, aditivo: true, rot: g.vertical ? a : 0 });
      }
      // 3. A runa da classe no centro, pulsando.
      const pulso = 1 + 0.08 * Math.sin(ms * 0.012);
      const sc = (g.r * 0.9) / 32 * pulso;
      pincel.desenhar(`runa_${p.classe}`, g.centro.x, g.centro.y, { sx: sc * g.sx, sy: sc * g.sy, alpha: vivo * entra(forma), cor: p.cor, aditivo: true });
      // 4. Rank 2: o anel de dentro, ao contrário.
      if (p.rank >= 2) anelDeDentro(pincel, g, p.cor, -giro * 1.6, vivo * forma);
      // 5. Rank 3: o hexagrama que liga os pontos do anel.
      if (p.rank >= 3) hexagrama(pincel, g, p.clara, giro * 0.5, vivo * Math.max(0, forma * 1.4 - 0.4));
      // 6. Rank 4: os pilares de luz nos quatro pontos.
      if (p.rank >= 4) pilares(pincel, g, p.cor, giro, vivo * Math.max(0, forma * 2 - 1) + estouro);
      // 7. Rank 5: o segundo círculo, maior, e as faíscas que sobem.
      if (p.rank >= 5) {
        const s2 = s * 1.3;
        pincel.desenhar('circulo_runico', g.centro.x, g.centro.y, { sx: s2 * g.sx, sy: s2 * g.sy, alpha: vivo * 0.5 * forma, cor: p.escura, aditivo: true });
        for (let i = 0; i < 12; i++) {
          const q = g.em((i / 12) * Math.PI * 2 - giro * 0.7, g.r * 1.3);
          pincel.desenhar('runa1', q.x, q.y, { sx: 0.3, sy: 0.3 * (g.vertical ? 1 : g.sy * 2), alpha: vivo * 0.7 * forma, cor: p.cor, aditivo: true });
        }
      }
      // 8. O desenho da classe por cima do anel.
      desenhoDaClasse(pincel, g, p, ms, vivo * forma);
      // 9. O estilo mais forte deixa o enfeite dele.
      enfeitesDoEstilo(pincel, g, p, ms, vivo * forma);
      // 10. O lançamento: o clarão no centro.
      if (estouro > 0) pincel.desenhar('clarao', g.centro.x, g.centro.y, { sx: (g.r / 18) * (0.6 + estouro), alpha: estouro, cor: p.clara, aditivo: true, rot: ms * 0.002 });
      // As faíscas que sobem do círculo durante a conjuração (a cada 140 ms).
      const mote = Math.floor(ms / 140);
      if (mote !== ultimoMote && lancou < 0 && !p.reduzido) {
        ultimoMote = mote;
        const q = g.em(Math.random() * Math.PI * 2, g.r * Math.random());
        pincel.desenhar('brilho', q.x, q.y, { sx: 0.5, alpha: 0.8, cor: p.clara, aditivo: true });
      }
      return undefined;
    },
  });
}

function anelDeDentro(pincel: Pincel, g: Geometria, cor: number, giro: number, alpha: number): void {
  const s = (g.r * 1.15) / 32;
  pincel.desenhar('circulo_runico', g.centro.x, g.centro.y, { sx: s * g.sx, sy: s * g.sy, alpha: alpha * 0.7, cor, aditivo: true });
  for (let i = 0; i < 6; i++) {
    const q = g.em((i / 6) * Math.PI * 2 + giro, g.r * 0.5);
    pincel.desenhar('runa2', q.x, q.y, { sx: 0.32, sy: 0.32 * (g.vertical ? 1 : g.sy * 2), alpha: alpha * 0.9, cor, aditivo: true });
  }
}

function hexagrama(pincel: Pincel, g: Geometria, cor: number, giro: number, alpha: number): void {
  if (alpha <= 0) return;
  const pts = Array.from({ length: 6 }, (_, i) => g.em((i / 6) * Math.PI * 2 + giro, g.r * 0.78));
  for (let i = 0; i < 6; i++) {
    const a = pts[i];
    const b = pts[(i + 2) % 6];
    if (a && b) pincel.esticar('feixe', a, b, 4, { alpha: alpha * 0.8, cor, aditivo: true });
  }
}

function pilares(pincel: Pincel, g: Geometria, cor: number, giro: number, alpha: number): void {
  if (alpha <= 0) return;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + giro + Math.PI / 4;
    const base = g.em(a, g.r);
    // No chão, os pilares sobem; de pé, os raios saem para fora do aro.
    const fim = g.vertical ? g.em(a, g.r * 1.55) : { x: base.x, y: base.y - g.r * 1.2 };
    pincel.esticar('feixe', base, fim, 14, { alpha: Math.min(1, alpha) * 0.55, cor, aditivo: true });
    pincel.esticar('feixe', base, fim, 4, { alpha: Math.min(1, alpha), cor: 0xffffff, aditivo: true });
  }
}

/** O que cada classe põe por cima do anel. */
function desenhoDaClasse(pincel: Pincel, g: Geometria, p: PalcoUltimate, ms: number, alpha: number): void {
  if (alpha <= 0) return;
  const giro = ms * 0.0007;
  const n = 4 + p.rank;
  switch (p.classe) {
    case 'mago': {
      // Três luas de mana orbitando o centro.
      for (let i = 0; i < 3; i++) {
        const q = g.em((i / 3) * Math.PI * 2 - giro * 2.4, g.r * 0.32);
        pincel.desenhar('brilho', q.x, q.y, { sx: 0.7, alpha, cor: p.clara, aditivo: true });
      }
      break;
    }
    case 'guerreiro': {
      // Lâminas cravadas em volta, de ponta para o chão (de pé: para o centro).
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const q = g.em(a, g.r * 1.02);
        const rot = g.vertical ? -a + Math.PI / 2 : Math.PI;
        pincel.desenhar('lamina', q.x, q.y - (g.vertical ? 0 : 10), { sx: 0.7, sy: 0.9, rot, alpha, cor: 0xe8eef4 });
      }
      break;
    }
    case 'arqueiro': {
      // A mira no centro, fechando, e flechas apontadas para dentro.
      const fecha = 1.4 - 0.4 * Math.min(1, ms / 900);
      pincel.desenhar('mira_alvo', g.centro.x, g.centro.y, { sx: (g.r / 24) * fecha * g.sx, sy: (g.r / 24) * fecha * (g.vertical ? 1 : g.sy * 2), alpha, cor: p.clara, aditivo: true, rot: g.vertical ? giro : 0 });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + giro;
        const q = g.em(a, g.r * 1.08);
        const centro = g.centro;
        pincel.desenhar('flecha', q.x, q.y, { sx: 0.55, rot: Math.atan2(centro.y - q.y, centro.x - q.x) + Math.PI / 2, alpha: alpha * 0.9, cor: p.clara });
      }
      break;
    }
    case 'necromante': {
      // Ossos como raios e névoa que gira.
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - giro;
        const q = g.em(a, g.r * 0.68);
        pincel.desenhar('osso', q.x, q.y, { sx: 0.5, rot: a, alpha: alpha * 0.8, cor: 0xece4d0 });
      }
      const q = g.em(giro * 3, g.r * 0.4);
      pincel.desenhar('alma', q.x, q.y, { sx: 0.6, alpha: alpha * 0.7, cor: p.clara, aditivo: true });
      break;
    }
    case 'aventureiro': {
      // As pedras de pé em volta (um círculo de totens) e penas que giram.
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const q = g.em(a, g.r * 1.08);
        pincel.desenhar('rocha', q.x, q.y - 8, { sx: 0.55, sy: 0.85, alpha, cor: 0x9a8468 });
      }
      for (let i = 0; i < 3; i++) {
        const q = g.em((i / 3) * Math.PI * 2 + giro * 2, g.r * 0.55);
        pincel.desenhar('pena', q.x, q.y, { sx: 0.6, rot: giro * 4 + i, alpha, cor: p.clara });
      }
      break;
    }
    case 'tecnoartifice': {
      // Marco 63 (D-239): a engrenagem grande gira por dentro e as pequenas, presas nela, giram ao contrário.
      pincel.desenhar('engrenagem', g.centro.x, g.centro.y, { sx: (g.r / 30) * g.sx, sy: (g.r / 30) * (g.vertical ? 1 : g.sy * 2), rot: giro * 1.2, alpha: alpha * 0.55, cor: p.clara });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const q = g.em(a, g.r * 1.08);
        pincel.desenhar('engrenagem', q.x, q.y, { sx: 0.42, sy: 0.42 * (g.vertical ? 1 : g.sy * 2), rot: -giro * 4 + a, alpha: alpha * 0.9, cor: 0xe0b070 });
      }
      break;
    }
    case 'alquimista': {
      // Marco 59 (06/12/2026): o círculo de transmutação por dentro, girando ao contrário, e frascos nas pontas.
      pincel.desenhar('circulo_alquimico', g.centro.x, g.centro.y, { sx: (g.r / 30) * g.sx, sy: (g.r / 30) * (g.vertical ? 1 : g.sy * 2), rot: -giro * 1.5, alpha: alpha * 0.85, cor: p.clara, aditivo: true });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + giro;
        const q = g.em(a, g.r * 1.06);
        pincel.desenhar('frasco', q.x, q.y - (g.vertical ? 0 : 6), { sx: 0.5, alpha, cor: p.clara });
      }
      break;
    }
  }
}
