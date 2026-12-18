import type { P } from '../cena';
import type { Pincel } from '../pincel';
import type { TexturaRica } from '../texturas';
import { PALETA, type Tinta } from './arte';
import type { Forma } from './formas';

export type Tela = Pick<Pincel, 'desenhar' | 'esticar'> & Partial<Pick<Pincel, 'espaco'>>;
export const TAU = 2 * Math.PI;
export const porte = { graos: 0.55, medio: 1.04, grande: 1.44 };
export const soma = (a: P, x: number, y: number): P => ({ x: a.x + x, y: a.y + y });
export const polar = (a: P, ang: number, r: number, k = 1): P => soma(a, Math.cos(ang) * r, Math.sin(ang) * r * k);

export function tons(f: Forma, cor: number): readonly [number, number] {
  const visual = f.visual;
  if (!visual) return [cor, 0xfff4db];
  if (visual.tinta === 'raio') return PALETA.raio;
  const [principal, luz] = PALETA[visual.tinta];
  return [principal, visual.reflexo ? PALETA[visual.reflexo][0] : luz];
}

const pecas: Partial<Record<Tinta, TexturaRica>> = {
  gelo: 'faceta', arco: 'dardo', fisico: 'lamina', osso: 'osso', fogo: 'labareda', sangue: 'gota_viva',
  terra: 'basalto', raio: 'voltaico', psiquico: 'dobra', sagrado: 'sol', vento: 'rajada_de_ar', trevas: 'espectro', veneno: 'resina',
};

/** A ponta e o reflexo são duas camadas da mesma peça. A cor escura
 * continua legível mesmo quando o chão embaixo já está muito claro. */
export function ponta(p: Tela, f: Forma, em: P, ang: number, cor: number, luz: number,
  tamanho: number, alpha: number, simples = false): void {
  const tinta = f.visual?.tinta;
  const material = tinta === 'fogo' ? 'labareda' : tinta && f.visual?.figura !== 'bicho' && !['elo', 'elo_lado', 'caco', 'chama3', 'frasco', 'folha', 'olho', 'cranio'].includes(f.textura)
    ? pecas[tinta] ?? f.textura : f.textura;
  const nome = f.identidade?.ponta ?? material;
  const rot = nome === 'labareda' ? 0 : ang;
  p.desenhar(nome, em.x, em.y, { cor, rot, sx: tamanho, alpha });
  if (tinta === 'trevas' || tinta === 'psiquico' || tinta === 'terra' || tinta === 'veneno' || tinta === 'fogo') return;
  if (!simples) {
    const brilho = nome === 'faceta' || nome === 'dardo' ? nome : 'estrela';
    p.desenhar(brilho, em.x, em.y, { cor: luz, rot, sx: tamanho * 0.76, sy: tamanho * 0.36, alpha, aditivo: true });
  }
}

export function glifo(p: Tela, em: P, raio: number, k: number, cor: number, luz: number,
  fase: number, alpha: number, vertical = false, simples = false): void {
  const s = raio / 14.5;
  alpha *= 0.72;
  const sx = vertical ? s * k : s, sy = vertical ? s : s * k;
  p.desenhar('glifo', em.x, em.y, { sx, sy, cor, alpha, aditivo: true });
  if (!simples) p.desenhar('glifo_interno', em.x, em.y, {
    sx: sx * 0.48, sy: sy * 0.48, rot: fase, cor: luz, alpha, aditivo: true,
  });
}

/** O rastro cresce até a posição já alcançada. Nunca usa o destino previsto
 * para prolongar um disparo que ainda pode colidir no caminho. */
export function rastro(p: Tela, a: P, b: P, cor: number, luz: number, tamanho: number, alpha: number, simples: boolean): void {
  p.esticar('cauda', a, b, 21 * tamanho, { cor, alpha, aditivo: true });
  if (!simples) p.esticar('feixe', a, b, 4 * tamanho, { cor: luz, alpha: 0.81 * alpha, aditivo: true });
}

/** A posição angular, o comprimento da cauda e o brilho da borda seguem
 * a varredura do palco. A rotação ocorre no plano do chão. */
export function varrer(p: Tela, centro: P, ang: number, r: number, k: number,
  cor: number, luz: number, alpha: number, simples: boolean): void {
  const borda = polar(centro, ang, r, k);
  const escala = r / 14;
  p.desenhar('arco_luz', centro.x, centro.y, { sx: escala, sy: escala, cor, rot: ang, plano: k, alpha, aditivo: true });
  if (!simples) p.desenhar('arco_luz', centro.x, centro.y, { sx: escala * 0.9, sy: escala * 0.9, cor: luz, rot: ang - 0.16, plano: k, alpha: alpha * 0.67, aditivo: true });
  p.desenhar('estrela', borda.x, borda.y, { sx: 0.69, cor: luz, alpha, aditivo: true });
}
