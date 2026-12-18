import { alturaDoArco, ehFrasco } from '../../frasco-em-voo';
import { areaVoa } from '../../../combat/entrega/tipos';
import { planejarTiros, rotaDe } from '../../../combat/entrega/projetil';
import { pontoEm } from '../../../combat/entrega/rota';
import type { Habilidade } from '../../../combat/habilidades';
import { BALANCE_PADRAO } from '../../../core/contexto';
import { CELULA_PX } from '../../camera-calculo';
import type { CenaVfx, P } from '../cena';
import { espacarSalva, ritmoDoCanal } from '../../../combat/entrega/cadencias';
import { avisoDeQueda, canal, formaDoPulso, seloDeSaida, voo } from './continuos';
import { formaDe } from './formas';
import { soma, TAU } from './tracos';

/** Apenas a galeria não recebe uma lista de projéteis do jogo. Reconstrói o
 * plano com a regra oficial e comprime o tempo de voo para a revisão. */
export function previaDeVoo(c: CenaVfx, h: Habilidade, origem: P, mira: P, atrasoMs: number): number {
  const f = formaDe(h);
  const e = h.entrega;
  const regras = BALANCE_PADRAO.entrega;
  const simples = c.reduzido || c.particulas.limite === 0;
  const ritmo = ritmoDoCanal(h, regras);
  const rajada = e?.cadencia === 'rajada' && ritmo;
  const duracao = h.id === 'fragmentos_fogo' ? regras.ceu.quedaMs
    : rajada ? Math.max(1, 1000 * Math.hypot(mira.x - origem.x, mira.y - origem.y) / (h.velocidadeProjetil || 12)) : 420;
  if (e && f.cadencia === 'feixe') {
    c.tocar({ atrasoMs, ms: Math.max(duracao, e.duracaoMs), desenhar(t, _ms, p) {
      canal(p, f, c.tela(origem), c.tela(mira), t, simples);
      return undefined;
    } });
    return 0;
  }
  if (!rajada && h.politicaImpacto !== 'projetil' && !(e && h.politicaImpacto === 'area' && areaVoa(e))) return 0;
  const tiros = rajada && e ? Array.from({ length: rajada.quantidade }, (_, i) => ({
    de: origem, para: mira, tipo: e.trajetoria, lado: 1 as const, desvio: 0, mult: 1, saiEmMs: i * rajada.intervaloMs,
  })) : e ? planejarTiros(e, regras, origem, mira, 1, h.raioArea) : [];
  espacarSalva(h.id, tiros);
  const rotas = tiros.map((tiro, i) => ({ rota: rotaDe(tiro, regras, i + 1), atraso: tiro.saiEmMs }));
  // As armas sem entrega em sete eixos usam o leque e o recuo de projeteis.ts.
  const multiplos = h.variacao?.multiplos;
  const nTiros = multiplos?.quantidade ?? 1;
  const dx = mira.x - origem.x, dy = mira.y - origem.y;
  const distancia = Math.hypot(dx, dy);
  const altura = ehFrasco(h.id) ? alturaDoArco(distancia) : f.trajetoria === 'parabola' || h.variacao?.porCima ? Math.min(48, 11 * distancia) : 0;
  const basicos = Array.from({ length: nTiros }, (_, i) => {
    const a = nTiros > 1 && multiplos ? (i / (nTiros - 1) - 0.5) * multiplos.aberturaGraus * Math.PI / 180 : 0;
    return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a),
      atraso: (multiplos?.recuo ?? 0) * i * 1000 / Math.max(1, h.velocidadeProjetil) };
  });
  const planos = rotas.length ? rotas : basicos;
  const fim = duracao + Math.max(0, ...planos.map(r => r.atraso));
  c.tocar({ atrasoMs, ms: fim, desenhar(_t, ms, p) {
    if (h.id === 'fragmentos_fogo') avisoDeQueda(p, c.tela(mira), planos.filter(r => ms < duracao + r.atraso).length);
    for (const [iPulso, r] of planos.entries()) {
      const t = (ms - r.atraso) / duracao;
      if (t < 0 || t > 1) continue;
      const pontos: P[] = [];
      const n = simples ? 1 : 5;
      for (let i = n; i >= 0; i--) {
        const u = t - Math.min(t, 0.32) * i / n;
        const ponto = 'rota' in r ? pontoEm(r.rota, u) : {
          x: origem.x + r.x * u, y: origem.y + r.y * u,
          z: altura * Math.sin(u * Math.PI) / (CELULA_PX * 0.6),
        };
        pontos.push(soma(c.tela(ponto), 0, -ponto.z * CELULA_PX * 0.6));
      }
      if ('rota' in r && (e?.origem === 'circulos_atras' || e?.origem === 'circulos_frente')) {
        seloDeSaida(p, f, c.tela({ x: r.rota.ox, y: r.rota.oy }), t, simples);
      }
      voo(p, formaDoPulso(f, h.id, iPulso + 1), pontos, t * TAU, simples);
    }
    return undefined;
  } });
  return duracao;
}
