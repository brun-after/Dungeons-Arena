import { areaVoa } from '../../../combat/entrega/tipos';
import { planejarTiros, rotaDe } from '../../../combat/entrega/projetil';
import { pontoEm } from '../../../combat/entrega/rota';
import type { Habilidade } from '../../../combat/habilidades';
import { BALANCE_PADRAO } from '../../../core/contexto';
import { CELULA_PX } from '../../camera-calculo';
import type { CenaVfx, P } from '../cena';
import { canal, voo } from './continuos';
import { formaDe } from './formas';
import { soma, TAU } from './tracos';

/** Apenas a galeria não recebe uma lista de projéteis do jogo. Reconstrói o
 * plano com a regra oficial e comprime o tempo de voo para a revisão. */
export function previaDeVoo(c: CenaVfx, h: Habilidade, origem: P, mira: P, atrasoMs: number): number {
  const f = formaDe(h);
  const e = h.entrega;
  const regras = BALANCE_PADRAO.entrega;
  const simples = c.reduzido || c.particulas.limite === 0;
  const duracao = 420;
  if (e && f.cadencia === 'feixe') {
    c.tocar({ atrasoMs, ms: Math.max(duracao, e.duracaoMs), desenhar(t, _ms, p) {
      canal(p, f, c.tela(origem), c.tela(mira), t, simples);
      return undefined;
    } });
    return 0;
  }
  if (h.politicaImpacto !== 'projetil' && !(e && h.politicaImpacto === 'area' && areaVoa(e))) return 0;
  const tiros = e ? planejarTiros(e, regras, origem, mira, 1, h.raioArea) : [];
  const rotas = tiros.map((tiro, i) => ({ rota: rotaDe(tiro, regras, i + 1), atraso: tiro.saiEmMs }));
  const fim = duracao + Math.max(0, ...rotas.map(r => r.atraso));
  c.tocar({ atrasoMs, ms: fim, desenhar(_t, ms, p) {
    for (const r of rotas.length ? rotas : [null]) {
      const t = (ms - (r?.atraso ?? 0)) / duracao;
      if (t < 0 || t > 1) continue;
      const pontos: P[] = [];
      const n = simples ? 1 : 5;
      for (let i = n; i >= 0; i--) {
        const u = t - Math.min(t, 0.32) * i / n;
        const ponto = r ? pontoEm(r.rota, u) : {
          x: origem.x + (mira.x - origem.x) * u, y: origem.y + (mira.y - origem.y) * u,
          z: f.trajetoria === 'parabola' ? Math.sin(u * Math.PI) * 2 : 0,
        };
        pontos.push(soma(c.tela(ponto), 0, -ponto.z * CELULA_PX * 0.6));
      }
      voo(p, f, pontos, t * TAU, simples);
    }
    return undefined;
  } });
  return duracao;
}
