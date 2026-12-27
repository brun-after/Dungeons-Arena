// 27/12/2026 (D-256): os movimentos dos dragões. O peso manda: o corpo recolhe antes do bote, a pata pisa e fica, a cauda
// atrasa em relação ao tronco e as asas acompanham o esforço. Três golpes que se alternam: a mordida, a patada e a cauda.

import { PERFIL_PADRAO } from '../../../quadros-personagem';
import { V } from '../../sombrio-base';
import { ciclo, suave, type EstadoFera } from '../kit';
import { CAUDA, LADOS, NECK, nomeDoLado, type Esqueleto, type JeitoDaAsa } from './esqueleto';

type Giro = readonly [number, number, number];
interface Pose {
  corpo?: Giro; giro?: Giro; peito?: Giro; pescoco?: (i: number) => Giro; cabeca?: Giro; boca?: number; bafo?: number; folego?: number;
  cauda?: (i: number) => Giro; asa?: JeitoDaAsa | ((l: 1 | -1) => JeitoDaAsa);
  /** Cada pata: o desvio do lugar dela e quanto o calcanhar sobe. */
  frente?: (l: 1 | -1) => readonly [number, number, number, number]; tras?: (l: 1 | -1) => readonly [number, number, number, number];
  raiz?: { p?: Giro; r?: Giro };
}
const { PI } = Math;
const faixa = (f: number, a: number, b: number): number => suave((f - a) / (b - a));
/** Sobe de `a` a `b`, fica até `c` e desce até `d`. */
const janela = (f: number, a: number, b: number, c: number, d: number): number => faixa(f, a, b) * (1 - faixa(f, c, d));
/** O pescoço estendido para o bote, a partir do S do molde. */
const BOTE = [0.62, 0.34, 0.24, 0.04, -0.24, -0.34], RECUO = [-0.34, -0.2, 0.02, 0.18, 0.26, 0.2];
const de = (t: readonly number[], i: number): number => t[i] ?? 0;

function aplicar(e: Esqueleto, p: Pose): void {
  e.repouso();
  const { raiz, pontos } = e;
  raiz.position.set(...(p.raiz?.p ?? [0, 0, 0]));
  raiz.rotation.set(...(p.raiz?.r ?? [0, 0, 0]));
  const apoio = e.get('apoio');
  apoio.position.add(V(...(p.corpo ?? [0, 0, 0])));
  apoio.rotation.set(...(p.giro ?? [0, 0, 0]));
  e.get('peito').rotation.set(...(p.peito ?? [0, 0, 0]));
  e.get('folego').scale.setScalar(1 + (p.folego ?? 0));
  for (let i = 0; i < NECK; i++) e.get(`pescoco${String(i)}`).rotation.set(...(p.pescoco?.(i) ?? [0, 0, 0]));
  e.get('cabeca').rotation.set(...(p.cabeca ?? [0, 0, 0]));
  e.get('mandibula').rotation.set(p.boca ?? 0.04, 0, 0);
  e.get('bafo').scale.setScalar(Math.max(0.01, p.bafo ?? 0.01));
  for (let i = 0; i < CAUDA; i++) e.get(`cauda${String(i)}`).rotation.set(...(p.cauda?.(i) ?? [0, 0, 0]));
  for (const l of LADOS) {
    const n = nomeDoLado(l), f = p.frente?.(l) ?? [0, 0, 0, 0], t = p.tras?.(l) ?? [0, 0, 0, 0];
    e.asa(l, typeof p.asa === 'function' ? p.asa(l) : p.asa ?? { dobrada: 1 });
    e.pata([`braco_${n}`, `ante_${n}`, `mao_${n}`], pontos.frente[l], V(f[0], f[1], f[2]), f[3], false);
    e.pata([`coxa_${n}`, `canela_${n}`, `pe_${n}`], pontos.tras[l], V(t[0], t[1], t[2]), t[3], true);
  }
}

/** A volta de uma pata: fica no chão enquanto o corpo passa por cima, e depois avança pelo ar. */
function passo(f: number, largo: number, alto: number): readonly [number, number, number, number] {
  const x = ((f % 1) + 1) % 1, NO_CHAO = 0.64;
  if (x < NO_CHAO) { const t = x / NO_CHAO; return [0, 0.06 * Math.max(0, t - 0.8) * 5, largo * (0.5 - t), 0.55 * Math.max(0, t - 0.75) * 4]; }
  const t = (x - NO_CHAO) / (1 - NO_CHAO);
  return [0, alto * Math.sin(t * PI) + 0.06 * (1 - t), largo * (suave(t) - 0.5), 0.55 * (1 - t) - 0.3 * Math.sin(t * PI)];
}

const parada = (f: number): Pose => ({
  corpo: [0, 0.012 * ciclo(f), 0], folego: 0.035 * ciclo(f), peito: [-0.015 * ciclo(f), 0, 0],
  pescoco: (i) => [0.02 * ciclo(f, -i * 0.35), 0.055 * ciclo(f, -i * 0.25), 0], cabeca: [0.1 + 0.03 * ciclo(f, 1), 0.1 * ciclo(f, -1.4), 0.03 * ciclo(f)],
  boca: 0.07 + 0.04 * ciclo(f), cauda: (i) => [0, 0.05 + 0.07 * ciclo(f, -i * 0.55), 0], asa: { dobrada: 0.72 + 0.04 * ciclo(f), aberta: 0.28, erguida: 0.16 },
});

function andando(f: number, correr: boolean): Pose {
  const largo = correr ? 1 : 0.8, alto = correr ? 0.3 : 0.2;
  return {
    corpo: [0.025 * ciclo(f), 0.02 * ciclo(f * 2, 0.6) - 0.03, 0], giro: [0.015 * ciclo(f * 2), 0.05 * ciclo(f), 0.035 * ciclo(f, 0.4)], peito: [0, -0.1 * ciclo(f), -0.05 * ciclo(f, 0.4)],
    pescoco: (i) => [i < 2 ? 0.12 : i > 3 ? -0.08 : 0, 0.02 * ciclo(f, -0.4), 0], cabeca: [0.02 + 0.03 * ciclo(f * 2), 0.04 * ciclo(f), 0], boca: 0.08,
    cauda: (i) => [0.01, 0.12 * ciclo(f, -0.6 - i * 0.6), 0], asa: { dobrada: 0.84, aberta: 0.16 + 0.03 * ciclo(f * 2), erguida: 0.08 },
    tras: (l) => passo(f + (l > 0 ? 0.5 : 0), largo, alto), frente: (l) => passo(f + (l > 0 ? 0.25 : 0.75), largo, alto),
  };
}

/** A mordida: o pescoço recolhe num S fechado e estala à frente; a boca fecha no alvo. */
function mordida(f: number): Pose {
  const r = janela(f, 0, 0.32, 0.36, 0.5), b = janela(f, 0.36, 0.52, 0.62, 1);
  return {
    corpo: [0, -0.07 * r - 0.05 * b, -0.16 * r + 0.24 * b], giro: [-0.06 * r + 0.1 * b, 0, 0], peito: [-0.05 * r + 0.08 * b, 0, 0],
    pescoco: (i) => [de(RECUO, i) * r + de(BOTE, i) * b, 0, 0], cabeca: [0.1 - 0.1 * r - 0.3 * b, 0, 0.1 * b],
    boca: 0.07 + 0.62 * janela(f, 0.1, 0.36, 0.52, 0.58) + 0.12 * janela(f, 0.62, 0.7, 0.8, 1), bafo: 0.7 * janela(f, 0.15, 0.35, 0.5, 0.6),
    cauda: (i) => [0.05 * r - 0.04 * b, 0.06 * Math.sin(f * 6 - i * 0.5), 0], asa: { dobrada: 0.8 - 0.4 * r, erguida: 0.1 + 0.6 * r, aberta: 0.25 + 0.35 * b },
  };
}

/** A patada: ergue a garra da frente, com o corpo pesando para o outro lado, e a derruba arrastando. */
function patada(f: number): Pose {
  const s = janela(f, 0, 0.36, 0.4, 0.54), b = janela(f, 0.4, 0.54, 0.66, 1);
  return {
    corpo: [-0.12 * s - 0.04 * b, 0.07 * s - 0.08 * b, -0.06 * s + 0.16 * b], giro: [-0.13 * s + 0.08 * b, 0.12 * s - 0.2 * b, 0.1 * s - 0.06 * b], peito: [-0.1 * s + 0.08 * b, 0.1 * s - 0.2 * b, 0],
    pescoco: (i) => [0.45 * de(RECUO, i) * s + 0.35 * de(BOTE, i) * b, 0.05 * s, 0], cabeca: [0.15, 0, 0], boca: 0.1 + 0.4 * s + 0.25 * b,
    frente: (l) => (l > 0 ? [0.12 * s - 0.24 * b, 0.86 * s, 0.34 * s + 0.4 * b, -0.7 * s] : [0, 0, 0, 0]),
    cauda: (i) => [0, -0.1 * s + 0.12 * b * Math.cos(i * 0.4), 0], asa: (l) => ({ dobrada: 0.6 - 0.3 * s, aberta: 0.3 + 0.4 * (l < 0 ? s : b), erguida: 0.6 * s }),
  };
}

/** A rabada: o corpo gira de lado e a cauda chicoteia para a frente, osso a osso. */
function rabada(f: number): Pose {
  const a = janela(f, 0, 0.3, 0.34, 0.5), g = janela(f, 0.34, 0.6, 0.68, 1);
  return {
    raiz: { r: [0, 0.35 * a - 1.35 * g, 0] }, corpo: [0, -0.1 * g - 0.03 * a, 0], giro: [0, 0, 0.1 * g], peito: [0, 0.25 * g, 0],
    pescoco: (i) => [0.05, 0.17 * g - 0.04 * a + (i > 3 ? 0.06 * g : 0), 0], cabeca: [0.1, 0.16 * g, 0], boca: 0.12 + 0.35 * g,
    cauda: (i) => { const x = janela(f, 0.32 + i * 0.018, 0.56 + i * 0.022, 0.68, 1); return [i < 3 ? 0.03 : -0.02, 0.17 * a - 0.27 * x, 0]; },
    asa: { dobrada: 0.7, aberta: 0.3 + 0.4 * g, erguida: 0.35 * g },
  };
}

/**
 * O fôlego: peito erguido, asas no alto e a boca acesa, pulsando. O jogo repete este ciclo enquanto a magia carrega (e o
 * começo sai da pose parada, `conjuraEmCiclo`); quem despeja é o bote do lançamento.
 */
function sopro(f: number): Pose {
  const o = ciclo(f), k = 0.5 + 0.5 * o;
  return {
    corpo: [0, 0.11 + 0.012 * o, -0.12], giro: [-0.29 - 0.012 * o, 0, 0], peito: [-0.15 - 0.02 * o, 0, 0], folego: 0.09 + 0.06 * k,
    pescoco: (i) => [0.9 * de(RECUO, i) + 0.012 * ciclo(f, -i * 0.5), 0.012 * ciclo(f, -i * 0.7), 0], cabeca: [0.33 - 0.03 * o, 0, 0],
    boca: 0.3 + 0.08 * k, bafo: 0.75 + 0.45 * k,
    frente: (l) => [0, l > 0 ? 0.4 : 0.28, l > 0 ? 0.15 : 0.06, 0.5], tras: () => [0, 0, 0, 0],
    cauda: (i) => [0.04, 0.05 * ciclo(f, -i * 0.6), 0], asa: { dobrada: 0, erguida: 1.08 + 0.05 * o, aberta: 0.3 + 0.05 * k },
  };
}

/** A queda: as patas cedem, o corpo assenta de lado, o pescoço desce por último e as asas escorrem para o chão. */
function queda(f: number): Pose {
  const c = faixa(f, 0.08, 0.62), n = faixa(f, 0.2, 0.88), dor = janela(f, 0, 0.14, 0.2, 0.45), pulo = 0.05 * janela(f, 0.6, 0.68, 0.7, 0.8);
  const cai = [0.52, 0.34, 0.34, 0.2, -0.12, -0.34];
  return {
    corpo: [0.1 * c, 0.05 * dor - 0.55 * c + pulo, -0.05 * c], giro: [-0.08 * dor + 0.03 * c, 0.05 * c, -0.22 * c], peito: [0.06 * c, 0.06 * c, -0.06 * c],
    pescoco: (i) => [-0.2 * dor + de(cai, i) * n, 0.13 * n, 0.03 * n], cabeca: [-0.35 * dor - 0.3 * n, 0.12 * n, 0.24 * n], boca: 0.06 + 0.55 * dor + 0.28 * n, folego: -0.05 * c,
    frente: (l) => [l * 0.22 * c, 0.02 * c, 0.26 * c, 0.1 * c], tras: (l) => [l * 0.24 * c, 0.02 * c, 0.1 * c, 0.2 * c],
    cauda: (i) => [i < 3 ? -0.11 * c : 0.075 * c, 0.09 * n, 0], asa: (l) => ({ dobrada: 0.72 - 0.4 * c, aberta: 0.28 + 0.1 * c, erguida: 0.16 + 0.5 * dor - 0.16 * c, baixa: (l > 0 ? 1.5 : 1.1) * c }),
  };
}

/** Onde cada golpe acerta na pose e onde o jogo conta o acerto (`PERFIL_PADRAO.impacto`): o relógio da pose se ajusta. */
const ACERTO = { golpe: 0.53, golpe2: 0.54, golpe3: 0.6 } as const, ACERTO_DO_JOGO = PERFIL_PADRAO.impacto;
const noAcerto = (f: number, a: number): number => (f < ACERTO_DO_JOGO ? (f / ACERTO_DO_JOGO) * a : a + ((f - ACERTO_DO_JOGO) / (1 - ACERTO_DO_JOGO)) * (1 - a));

export function animarDragao(e: Esqueleto, estado: EstadoFera, f: number): void {
  switch (estado) {
    case 'parado': aplicar(e, parada(f)); break;
    case 'andar': aplicar(e, andando(f, false)); break;
    case 'correr': aplicar(e, andando(f, true)); break;
    case 'golpe': aplicar(e, mordida(noAcerto(f, ACERTO.golpe))); break;
    case 'golpe2': aplicar(e, patada(noAcerto(f, ACERTO.golpe2))); break;
    case 'golpe3': aplicar(e, rabada(noAcerto(f, ACERTO.golpe3))); break;
    case 'conjurar': aplicar(e, sopro(f)); break;
    case 'morte': aplicar(e, queda(f)); break;
  }
}
