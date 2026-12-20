import type { Telecinese } from '../combat/telecinese';
import { msDe } from '../core/tempo';
import type { Destrocos3d } from './cena3d/destrocos3d';
import { coreografia, type PecaEmVoo } from './coreografia-telecinese';
import type { LoteDestrocos } from './lote-destrocos';
import { ALTURA_PX, pecaNoPixi, type Projetar } from './pecas-de-cenario';
import type { Pincel } from './vfx/pincel';

const RASTRO_MS = 42;

function tela(p: Pick<PecaEmVoo, 'x' | 'y' | 'altura'>, proj: Projetar) {
  const base = proj(p.x, p.y);
  return { x: base.x, y: base.y - p.altura * ALTURA_PX };
}

function rastro(pincel: Pincel, de: ReturnType<typeof tela>, ate: ReturnType<typeof tela>, tamanho: number): void {
  pincel.esticar('feixe', de, ate, 12 * tamanho, { cor: 0x9a57fa, alpha: 0.72, aditivo: true });
  pincel.esticar('feixe', de, ate, 3.5, { cor: 0xf6dfff, alpha: 0.87, aditivo: true });
}

export function desenharTelecinese(lote: LoteDestrocos, t: Telecinese, tick: number, proj: Projetar, reduzido: boolean,
  emCamera?: (x: number, y: number) => boolean, cena3d?: Destrocos3d): void {
  const ms = msDe(tick - t.inicio);
  const pecas = coreografia(t, ms, reduzido);
  const pincel = lote.pincel;
  // A ponta do rastro segue a curva real, inclusive a queda vertical da chuva.
  const anteriores = !reduzido && pincel ? new Map(coreografia(t, Math.max(0, ms - RASTRO_MS), false).map(p => [p.indice, p])) : null;
  const origem = proj(t.x, t.y);
  let ultima;
  for (const p of pecas) {
    if (emCamera && !emCamera(p.x, p.y)) continue;
    if (cena3d) cena3d.desenhar(p);
    else pecaNoPixi(lote, p, proj);
    if (!pincel || !p.carga) continue;
    const ponto = tela(p, proj);
    const anterior = anteriores?.get(p.indice);
    if (anterior) {
      let de = tela(anterior, proj);
      if (p.desvio && ms - p.desvio.ms < 110) {
        const idade = ms - p.desvio.ms;
        const contato = tela(p.desvio, proj);
        // No ricochete, o rastro dobra na colisão em vez de atravessar o canto.
        if (idade < RASTRO_MS) {
          rastro(pincel, de, contato, p.tamanho);
          de = contato;
        }
        pincel.desenhar('clarao', contato.x, contato.y, {
          sx: 1.5, cor: 0xffd794, alpha: 0.82 * (1 - idade / 110), aditivo: true,
        });
      }
      rastro(pincel, de, ponto, p.tamanho);
      if (!p.disparada && p.indice < 6) {
        pincel.esticar('feixe', { x: origem.x, y: origem.y - 32 }, ponto, 4,
          { cor: 0xc591ff, alpha: 0.48 * p.carga, aditivo: true });
      }
    }
    if (t.esperaAte === undefined && t.id === 'telecinese_lanca' && ultima) {
      pincel.esticar('feixe', ultima, ponto, 7, { cor: 0xe1b3ff, alpha: 0.8 * p.carga, aditivo: true });
    }
    if (t.esperaAte === undefined && t.id === 'telecinese_lanca' && p.indice === pecas.length - 1 && ms > 280) {
      const ponta = { ...p, modelo: 'prisma' as const, cor: 0xe2c9fc, comprimento: 1.52,
        tamanho: 1.72 * Math.min(1, (ms - 280) / 175) };
      const d = 0.18 * p.comprimento * p.tamanho + 0.14 * ponta.tamanho;
      ponta.x += Math.cos(p.rumo) * d;
      ponta.y += Math.sin(p.rumo) * d;
      if (cena3d) cena3d.desenhar(ponta);
      else pecaNoPixi(lote, ponta, proj);
    }
    ultima = ponto;
    pincel.desenhar('clarao', ponto.x, ponto.y, { sx: 1.19 * p.tamanho, cor: 0xaa62f9, alpha: 0.28 * p.carga, aditivo: true });
  }
}
