import type { CenaVfx, P } from '../cena';
import { fogo } from './reacao';
import { polar, type Tela } from './tracos';

/** A mão livre acumula calor e termina o preparo apontada para a mira. */
function maoDoFagulheiro(de: P, em: P, recuo: number): P {
  const angulo = Math.atan2(em.y - de.y, em.x - de.x);
  return polar(de, angulo - recuo * 0.7, 15 - recuo * 4);
}

export function acenderMao(p: Tela, de: P, em: P, t: number, simples: boolean): void {
  const mao = maoDoFagulheiro(de, em, simples ? 0 : 1 - t * t);
  p.desenhar(fogo(simples ? 0 : t), mao.x, mao.y - 4, { sx: 0.31 + 0.48 * t, alpha: 0.65 + 0.35 * t });
  if (simples) return;
  for (let i = 0; i < 3; i++) {
    const u = (t * 1.8 + i / 3) % 1;
    p.desenhar('brasa', mao.x + (i - 1) * u * 9, mao.y - u * 18, {
      sx: 0.35, cor: 0xffbe55, alpha: 1 - u, aditivo: true,
    });
  }
}

function trajetoria(mao: P, fim: P, altura: number, u: number): P {
  return {
    x: mao.x + (fim.x - mao.x) * u,
    y: mao.y + (fim.y - mao.y) * u - 4 * altura * u * (1 - u),
  };
}

/** Cada fagulha percorre uma parábola curta até uma célula real do cone.
 * A ponta apaga onde cai, sem prolongar o golpe para além da área. */
export function jorrarFagulhas(p: Tela, c: CenaVfx, de: P, em: P, t: number, celulas: readonly P[]): void {
  const simples = c.reduzido || !c.particulas.limite;
  const mao = maoDoFagulheiro(de, em, 0);
  if (t < 0.45) {
    p.desenhar(fogo(simples ? 0 : t), mao.x, mao.y - 4, { sx: 0.79, alpha: 1 - t / 0.45 });
  }
  const n = Math.min(celulas.length, simples ? 7 : 18);
  for (let i = 0; i < n; i++) {
    const celula = celulas[Math.round(i * (celulas.length - 1) / Math.max(1, n - 1))];
    if (!celula) continue;
    const atraso = ((i * 3) % 7) * 0.03;
    if (t < atraso) continue;
    const fim = c.chao(celula);
    const chegada = atraso + 0.44 + (i % 5) * 0.04;
    if (t >= chegada) {
      const esfria = (t - chegada) / (1 - chegada);
      p.desenhar(fogo(simples ? 0 : t + i * 0.13), fim.x, fim.y - 5, {
        sx: 0.45 - esfria * 0.23, sy: 0.58 - esfria * 0.4, alpha: 1 - esfria,
      });
      continue;
    }
    const u = (t - atraso) / (chegada - atraso);
    const altura = simples ? 0 : 6 + (i % 4) * 3;
    const no = trajetoria(mao, fim, altura, u);
    if (!simples) p.esticar('cauda', trajetoria(mao, fim, altura, Math.max(0, u - 0.13)), no, 9, { cor: 0xff8329, aditivo: true });
    p.desenhar('brasa', no.x, no.y, { sx: 0.53 + (i % 3) * 0.09, cor: 0xffde84, aditivo: true });
  }
}
