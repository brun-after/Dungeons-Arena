import type { Celula } from '../../core/comandos';
import { aleatorio, criarRng, inteiro } from '../../core/rng';
import { ticksDe } from '../../core/tempo';

// O desenho e a colisão partem da mesma semente. A rede transporta só a origem e o relógio.
export interface ZonaControle extends Celula {
  dono: string;
  dimensao: string;
  hostil: boolean;
  inicio: number;
  fim: number;
  semente: number;
  nivel: number;
  saltoAte?: number;
  raio: number;
  gelo?: Record<string, Celula & { desde: number; atingiu?: boolean }>;
}

// Das três espécies de cada dimensão, só a de maior nível de entrada mantém a zona.
export const CONJURADORES: ReadonlySet<string> = new Set([
  'fornalheiro', 'escultor_de_geada', 'para_raios',
  'enxame_putrido', 'faminto', 'marionetista',
  'obelisco_vigia', 'guardiao_de_marmore', 'ciclonista',
]);

export function vigiaZona(e: { nivel: number; preset: string; arquetipo: string; semConjuracaoZona?: boolean }): boolean {
  return e.arquetipo === 'boss' ? e.nivel >= 15 : !e.semConjuracaoZona && e.nivel >= 25 && CONJURADORES.has(e.preset);
}

export function forcaZona(z: ZonaControle): number {
  return 1 + Math.max(0, Math.min(1, (z.nivel - 15) / 85)) * 0.8;
}

export function ritmoZona(nivel: number, chefe: boolean) {
  const minimo = chefe ? 15 : 25;
  const progresso = Math.min(1, Math.max(0, (nivel - minimo) / (100 - minimo)));
  const raio = 10;
  const inicial = chefe ? 30000 : 45000;
  const recarga = Math.round(inicial - (inicial - 20000) * progresso);
  const distanciaMinima = Math.round((2 * raio - (2 * raio - 3) * progresso) * 10) / 10;
  return { minimo, raio, distanciaMinima, duracao: Math.round(10000 + 6000 * progresso), recarga };
}

export const CICLO = ticksDe(2000);
export const VOO = ticksDe(600);
export const VENTO = ticksDe(3200);
export const TERRA = ticksDe(2500);
export const ANTECIPACAO = ticksDe(1000);
export const dentro = (z: ZonaControle, x: number, y: number) => (x - z.x) ** 2 + (y - z.y) ** 2 <= z.raio ** 2;

interface Jato { a: Celula; b: Celula; atraso: number }
export interface Corredor { a: Celula; b: Celula; dx: number; dy: number; atraso: number }
interface Mapa {
  jatos: Jato[];
  trilhas: Celula[][];
  paredes: Celula[];
  ventos: Corredor[];
}
const cache = new Map<string, Mapa>();
const TAU = Math.PI * 2;

export function desenhoZona(z: ZonaControle, rodada = 0): Mapa {
  const chave = [z.dimensao, z.x, z.y, z.raio, z.semente, rodada].join('/');
  const salvo = cache.get(chave);
  if (salvo) return salvo;
  const rng = criarRng(z.semente ^ Math.imul(rodada, 7919));
  const mapa: Mapa = { jatos: [], trilhas: [], paredes: [], ventos: [] };
  const sorte = () => aleatorio(rng);
  const angulo = sorte() * TAU;
  const polar = (a: number, r: number) => ({ x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r });
  if (z.dimensao === 'ignarea') {
    // Um par por setor, defasados por uma fração aleatória do período.
    for (let i = 0; i < 6; i++) {
      const a = angulo + (i + sorte() * 0.6) * TAU / 6;
      mapa.jatos.push({ a: polar(a, 6 + sorte() * 2.6), b: polar(a + 0.7, 1 + sorte() * 4.3),
        atraso: Math.floor((i + sorte() * 0.8) * CICLO / 6) });
    }
  } else if (z.dimensao === 'oniria') {
    // Duas espirais de Arquimedes intercaladas, com passagem contínua de duas células.
    for (const fase of [0, Math.PI]) {
      const pontos: Celula[] = [];
      for (let i = 0; i <= 96; i++) pontos.push(polar(angulo + fase + i * TAU / 64, 1.2 + i * (z.raio - 2.2) / 96));
      mapa.trilhas.push(pontos);
    }
  } else if (z.dimensao === 'litia') {
    for (let i = 0; i < 3; i++) {
      const centro = polar(angulo + i * TAU / 3, sorte() * 6);
      const virar = sorte() < 0.5, curva = inteiro(rng, 0, 2), largura = inteiro(rng, 1, 2), n = inteiro(rng, 3, 6);
      for (let u = 0; u < n; u++) for (let v = 0; v < largura; v++) {
        const x = u - Math.floor(n / 2);
        const y = v + (curva === 1 ? Math.abs(x) : curva === 2 ? Math.max(0, x) : 0);
        const p = { x: Math.round(centro.x) + (virar ? y : x), y: Math.round(centro.y) + (virar ? x : y) };
        if (dentro(z, p.x, p.y) && !mapa.paredes.some(q => q.x === p.x && q.y === p.y)) mapa.paredes.push(p);
      }
    }
  } else if (z.dimensao === 'zefiria') {
    for (let i = 0; i < 4; i++) {
      const a = angulo + TAU * (i + sorte()) / 4;
      const dx = Math.cos(a), dy = Math.sin(a);
      const deslocamento = (sorte() - 0.5) * 12;
      const c = polar(a + Math.PI / 2, deslocamento), r = Math.sqrt((z.raio - 1) ** 2 - deslocamento ** 2);
      mapa.ventos.push({ a: { x: c.x - r * dx, y: c.y - r * dy }, b: { x: c.x + r * dx, y: c.y + r * dy },
        dx, dy, atraso: inteiro(rng, 0, ticksDe(650)) });
    }
  }
  if (cache.size >= 96) cache.clear();
  cache.set(chave, mapa);
  return mapa;
}

export function naFaixa(a: Celula, b: Celula, x: number, y: number): boolean {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
  return (a.x + dx * t - x) ** 2 + (a.y + dy * t - y) ** 2 <= 1;
}

export function trilha(z: ZonaControle, x: number, y: number): number {
  const trilhas = desenhoZona(z).trilhas;
  for (const [i, pontos] of trilhas.entries()) {
    for (let k = 1; k < pontos.length; k++) {
      const a = pontos[k - 1], b = pontos[k];
      if (a && b && Math.abs(a.x - x) < 2 && Math.abs(a.y - y) < 2 && naFaixa(a, b, x, y)) return i ? -40 : 40;
    }
  }
  return 0;
}

export function fantasma(z: ZonaControle, t: number, i: number): Celula {
  const a = (z.semente % 360) + i * TAU / 3 + t * 0.019;
  const r = 4.4 + 3.8 * Math.sin(a * 1.7 + i);
  return { x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r };
}
