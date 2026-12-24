import type { Graphics } from 'pixi.js';
import type { OrigemDeDestrocos } from '../combat/telecinese';
import type { Celula } from '../core/comandos';
import type { LoteDestrocos } from './lote-destrocos';
import { CELULA_PX } from './camera-calculo';
import { COS_ELEVACAO } from './cena3d/escala';

export interface Peca extends Celula {
  modelo: 'tala' | 'caco' | 'prisma' | 'bloco' | 'engrenagem';
  cor: number;
  altura: number;
  rumo: number;
  giro: number;
  tamanho: number;
  comprimento: number;
}

export type Projetar = (x: number, y: number) => Celula;
export const ALTURA_PX = CELULA_PX * COS_ELEVACAO;

/** Marco 63 (23/12/2026, D-239): a sucata dos construtos é latão, tingido pelo elemento que ela guarda. */
const LATAO: Partial<Record<NonNullable<OrigemDeDestrocos['reacao']>, number>> = {
  fogo: 0xbf6d39, gelo: 0x7b9fa6, raio: 0xbda251, terra: 0x9a7f4c, veneno: 0x8b9947, trevas: 0x7c627f, sagrado: 0xc9ab63, psiquico: 0xa5708a, vento: 0x909f7b,
};

export function materialDaPeca(forma: string, reacao: OrigemDeDestrocos['reacao']) {
  if (forma === 'engrenagem') return { modelo: 'engrenagem' as const, cor: (reacao && LATAO[reacao]) ?? 0xae8547 };
  const vegetal = forma === 'arbusto' || forma === 'cogumelo';
  const modelo: Peca['modelo'] = forma === 'cristal' || reacao === 'gelo' ? 'prisma'
    : forma === 'vaso' || vegetal ? 'caco' : forma === 'minerio' || forma === 'pedra' ? 'bloco' : 'tala';
  const cor = reacao === 'gelo' ? 0x92e2ff : reacao === 'fogo' ? 0x884330 : reacao === 'trevas' ? 0x855275
    : reacao === 'sagrado' ? 0xffdf91 : reacao === 'raio' ? 0xc69960 : forma === 'vaso' ? 0xd97349
    : forma === 'cogumelo' ? 0xd25b46 : vegetal ? 0x88aa47 : forma === 'cristal' ? 0x74cadb
    : modelo === 'bloco' ? 0x99a2b4 : forma === 'livros' ? 0xd6ad6f : 0xbc8043;
  return { modelo, cor };
}

/** Mesmo índice, material e posição ao quebrar, repousar e soltar do chão. */
export function pecaDaPilha(o: Celula, i: number, material: Pick<Peca, 'modelo' | 'cor'>, q = 1): Peca {
  const a = i * 2.4 + (o.x * 3 + o.y * 5) % 13;
  const r = 0.06 + q * (i === 0 ? 0.05 : 0.25 + i * 0.036);
  const tamanho = 0.91 + (i * 7 % 5) * 0.062;
  const apoio = material.modelo === 'bloco' ? 0.116 : material.modelo === 'prisma' ? 0.087 : 0.066;
  return { ...material, x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r,
    altura: apoio * tamanho + (1 - q) * (0.32 + 4 * q * (0.43 + i * 0.046)),
    rumo: a + 1.1 + (1 - q) * 3, giro: (1 - q) * (4 + i), tamanho, comprimento: 1 };
}

function sombra(g: Graphics): void {
  g.ellipse(0, 0, 9, 4).fill({ color: 0x1e1724, alpha: 0.34 });
  g.ellipse(0, 0, 6, 2).fill({ color: 0x16131a, alpha: 0.26 });
}

/** A engrenagem deitada: os dentes, a face clara e o furo. */
function engrenagemNoPixi(lote: LoteDestrocos, p: Peca, base: Celula, a: number): void {
  const s = p.tamanho, dentes = (r: number, R: number) => Array.from({ length: 32 }, (_, i) => {
    const f = i * Math.PI / 16, k = i % 4 < 2 ? R : r;
    return [k * Math.cos(f), k * Math.sin(f)];
  }).flat();
  lote.usar('sombra-peca', base.x, base.y, sombra, 0, s / (1 + p.altura * 0.4));
  // O achatamento da vista é da escala no y; o giro fica por dentro, no desenho de três posições.
  const giro = Math.floor(((a % (Math.PI / 4)) + Math.PI / 4) * 12 / Math.PI) % 3;
  lote.usar(`engrenagem${String(p.cor)}/${String(giro)}`, base.x, base.y - ALTURA_PX * p.altura, g => {
    const v = dentes(6.4, 8.6).map((_, i, t) => {
      const j = i - i % 2, x = t[j] ?? 0, y = t[j + 1] ?? 0, f = giro * Math.PI / 12;
      return i % 2 ? x * Math.sin(f) + y * Math.cos(f) : x * Math.cos(f) - y * Math.sin(f);
    });
    g.poly(v.map((n, i) => i % 2 ? n + 2.4 : n)).fill(0x3a2a20);
    g.poly(v).fill(p.cor).stroke({ color: 0x271b22, width: 1 });
    g.circle(-0.6, -0.8, 4.3).fill({ color: 0xfff2cb, alpha: 0.3 });
    g.circle(0, 0, 2.3).fill(0x271b22);
  }, 0, s, s * (0.62 + 0.3 * Math.cos(p.giro * 2)));
}

/** Nos dispositivos sem a cena Three, cada material tem silhueta, face de corte e sombra próprias. */
export function pecaNoPixi(lote: LoteDestrocos, p: Peca, proj: Projetar): void {
  const base = proj(p.x, p.y);
  const frente = proj(p.x + Math.cos(p.rumo), p.y + Math.sin(p.rumo));
  const a = Math.atan2(frente.y - base.y, frente.x - base.x);
  if (p.modelo === 'engrenagem') {
    engrenagemNoPixi(lote, p, base, a);
    return;
  }
  const s = p.tamanho;
  lote.usar('sombra-peca', base.x, base.y, sombra, 0, s / (1 + p.altura * 0.4));
  lote.usar(p.modelo + String(p.cor), base.x, base.y - ALTURA_PX * p.altura, g => {
    const tala = p.modelo === 'tala', prisma = p.modelo === 'prisma';
    const x = tala || prisma ? 11 : 8, h = tala ? 4 : p.modelo === 'bloco' ? 7 : 5;
    const b = prisma ? 1 : p.modelo === 'caco' ? -3 : x - 3;
    g.poly([-x, -2, -x + 4, -h, b, -h + 1, x, 0, b, h, -x + 2, h - 1])
      .fill(p.cor).stroke({ color: 0x271b22, width: 1.2 });
    g.poly([-x, -2, -x + 4, -h, b, -h + 1, x, 0, b - 2, -1]).fill({ color: 0xfff2cb, alpha: 0.53 });
    g.poly([-x, -2, -x + 2, h - 1, b, h, x, 0, b - 2, 1]).fill({ color: 0x160f24, alpha: 0.46 });
    g.poly([b - 2, 1, x, 0, b, h]).fill({ color: 0xffe5bc, alpha: 0.4 });
  }, a, s * p.comprimento, s * (0.84 + 0.16 * Math.cos(p.giro * 2)));
}
