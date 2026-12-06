// Os roteiros das 15 ultimates do Mago (marco 59, 05/12/2026, D-214). O círculo já se escreve sozinho
// (circulo.ts); aqui fica o que cada ultimate faz a partir dele, do acúmulo na conjuração à última etapa. As etapas
// são as do dado (`_1`, `_2`...), e `cadaEtapa` também desenha a repetição do rank 5.

import { relampago } from '../blocos';
import { toqueDoEstilo } from './estilo-no-circulo';
import { abrigo, almas, aos, chuva, coluna, coroa, correntes, explosao, feixeLargo, giro, leque, ondas, orbe } from './gestos';
import { aFrente, anel, cadaEtapa, centroDoCirculo, pontaDaLinha, pontosEm, quantas, type Roteiro } from './palco';

/** O acúmulo da conjuração: faíscas que correm do círculo até a mão do Mago. */
const acumular: Roteiro = (p) => {
  const passos = quantas(p, 3, 6);
  for (let i = 0; i < passos; i++) aos(p, (p.conjuraMs * i) / passos, () => { relampago(p.c, () => centroDoCirculo(p), () => p.origem(), p.clara, 180, 0.4); });
};

export const ROTEIROS_MAGO: Readonly<Record<string, Roteiro>> = {
  ult_lanca_do_firmamento: (p) => {
    acumular(p);
    const L = p.conjuraMs;
    feixeLargo(p, L, () => aFrente(p, 1.1), () => pontaDaLinha(p, 9), 2.2, 640);
    explosao(p, L + 200, pontaDaLinha(p, 9), 1);
    toqueDoEstilo(p, pontaDaLinha(p, 9), 1.5, L + 150);
    cadaEtapa(p, 1, (ms) => {
      const fim = pontaDaLinha(p, 9);
      almas(p, ms - 120, () => fim, pontosEm(fim, 2.4, quantas(p, 5, 10)), 'cintilar');
    });
    cadaEtapa(p, 2, (ms) => { feixeLargo(p, ms, () => aFrente(p, 1.1), () => pontaDaLinha(p, 9), 0.8, 360); });
  },
  ult_sentenca_runica: (p) => {
    const L = p.conjuraMs;
    correntes(p, L, p.mira, anel(p.mira, p.raio + 0.5, quantas(p, 4, 8)), 900);
    ondas(p, L, () => p.mira, p.raio + 0.5, 2, 'circulo_runico');
    cadaEtapa(p, 1, (ms) => { coluna(p, ms - 260, p.mira, 1.1, 620); explosao(p, ms, p.mira, 1.2); toqueDoEstilo(p, p.mira, 1.2, ms); });
    cadaEtapa(p, 2, (ms) => { for (const q of anel(p.mira, p.raio + 0.5, 6)) relampagoEm(p, ms, p.mira, q); });
  },
  ult_coroa_de_descargas: (p) => {
    acumular(p);
    const L = p.conjuraMs;
    abrigo(p, L, () => p.origem(), 1400, 1.1);
    leque(p, L, () => p.origem(), 4.5, 1.0, 'feixe', 4);
    toqueDoEstilo(p, aFrente(p, 3), 2, L);
    cadaEtapa(p, 1, (ms) => { leque(p, ms, () => p.origem(), 4.5, 1.2, 'feixe', 5); });
    cadaEtapa(p, 2, (ms) => { leque(p, ms, () => p.origem(), 5, 1.4, 'feixe', 6); explosao(p, ms + 120, aFrente(p, 3.5), 1.4, 'leve'); });
  },
  ult_juizo_celeste: (p) => {
    const L = p.conjuraMs;
    orbe(p, 0, () => p.mira, L, 1.4, 3.2);
    coluna(p, L - 200, p.mira, 1.6 + p.n * 0.5, 700);
    explosao(p, L, p.mira, p.raio);
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { ondas(p, ms, () => p.mira, p.raio + 1.2, 3); });
  },
  ult_nucleo_perfurado: (p) => {
    const L = p.conjuraMs;
    orbe(p, 0, () => aFrente(p, 1.1), L + 300, 1, 1.4);
    feixeLargo(p, L, () => aFrente(p, 1.1), () => pontaDaLinha(p, 8), 1.6, 520);
    cadaEtapa(p, 1, (ms) => { orbe(p, ms - 450, () => pontaDaLinha(p, 8), 450, 1.6); explosao(p, ms, pontaDaLinha(p, 8), 2); toqueDoEstilo(p, pontaDaLinha(p, 8), 2, ms); });
    cadaEtapa(p, 2, (ms) => { chuva(p, ms, pontaDaLinha(p, 8), 3, 7, 300, { textura: 'estilhaco', inclinacao: 0.1 }); });
  },
  ult_constelacao_cativa: (p) => {
    const L = p.conjuraMs;
    const estrelas = anel(p.mira, p.raio + 0.3, quantas(p, 4, 8));
    correntes(p, L, p.mira, estrelas, 1200);
    giro(p, L, () => p.mira, p.raio + 0.3, 1600, 'estrela', 5, 1.2);
    for (const n of [1, 2, 3]) cadaEtapa(p, n, (ms) => {
      for (const s of estrelas) almas(p, ms - 120, () => s, pontosEm(p.mira, p.raio, 1), 'cintilar');
      if (n === 3) { explosao(p, ms, p.mira, p.raio, 'leve'); toqueDoEstilo(p, p.mira, p.raio, ms); }
    });
  },
  ult_corpo_de_estrelas: (p) => {
    acumular(p);
    const L = p.conjuraMs;
    abrigo(p, L, () => p.origem(), 1200, 0.9);
    giro(p, 0, () => p.origem(), 0.8, L + 1400, 'estrela', 6, 3);
    const onda = (ms: number) => { almas(p, ms, () => p.origem(), pontosEm(p.origem(), 4, quantas(p, 6, 12)), 'cintilar'); };
    onda(L);
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, onda);
    cadaEtapa(p, 2, (ms) => { onda(ms); ondas(p, ms, () => p.origem(), 4, 2); });
  },
  ult_chuva_de_cometas: (p) => {
    const L = p.conjuraMs;
    const onda = (ms: number, final = false) => {
      chuva(p, ms - 220, p.mira, p.raio, 6, 380, { tamanho: 1.1, inclinacao: 0.55 });
      if (final) { explosao(p, ms + 200, p.mira, p.raio); toqueDoEstilo(p, p.mira, p.raio, ms + 200); }
    };
    onda(L);
    cadaEtapa(p, 1, (ms) => { onda(ms); });
    cadaEtapa(p, 2, (ms) => { onda(ms, true); });
  },
  ult_orbita_instavel: (p) => {
    const L = p.conjuraMs;
    const tres = anel(p.mira, 1.2, 3);
    tres.forEach((q) => { orbe(p, L - 300, () => q, 900, 0.7); });
    giro(p, L, () => p.mira, 1.2, 1400, 'brilho', 3, 1.5);
    almas(p, L, () => p.origem(), tres, 'cintilar');
    cadaEtapa(p, 1, (ms) => { explosao(p, ms, tres[0] ?? p.mira, 1, 'leve'); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, tres[1] ?? p.mira, 1.2, 'leve'); explosao(p, ms + 120, tres[2] ?? p.mira, 1.2, 'leve'); });
    cadaEtapa(p, 3, (ms) => { orbe(p, ms - 400, () => p.mira, 400, 1.8); explosao(p, ms, p.mira, p.raio + 0.5); toqueDoEstilo(p, p.mira, p.raio, ms); });
  },
  ult_dominio_elemental: (p) => {
    const L = p.conjuraMs;
    ondas(p, L, () => p.origem(), p.raio + 0.5, 3, 'circulo_runico');
    coroa(p, L, p.origem(), p.raio, 'runa2', 8, 1600);
    toqueDoEstilo(p, p.origem(), p.raio, L);
    cadaEtapa(p, 1, (ms) => { abrigo(p, ms, () => p.origem(), 1000, 1.2); });
    cadaEtapa(p, 2, (ms) => { correntes(p, ms, p.origem(), anel(p.origem(), p.raio, quantas(p, 4, 8)), 700); explosao(p, ms + 150, p.origem(), p.raio, 'leve'); });
  },
  ult_selo_do_fim: (p) => {
    const L = p.conjuraMs;
    correntes(p, L, p.mira, anel(p.mira, p.raio + 0.5, quantas(p, 6, 10)), 1100);
    coroa(p, L, p.mira, p.raio + 0.4, 'runa3', 8, 1100);
    orbe(p, L, () => p.mira, 900, 2.2, 3.4);
    cadaEtapa(p, 1, (ms) => { coluna(p, ms - 250, p.mira, 2.4 + p.n * 0.6, 800); explosao(p, ms, p.mira, p.raio + 0.5); toqueDoEstilo(p, p.mira, p.raio + 0.5, ms); });
  },
  ult_prisao_de_esferas: (p) => {
    const L = p.conjuraMs;
    correntes(p, L, p.mira, anel(p.mira, p.raio + 0.3, quantas(p, 4, 7)), 800);
    orbe(p, L, () => p.mira, 1000, 1.4);
    cadaEtapa(p, 1, (ms) => { ondas(p, ms, () => p.mira, p.raio + 1, 2, 'circulo_runico'); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, p.mira, 1.5); toqueDoEstilo(p, p.mira, 1.5, ms); });
  },
  ult_ascensao: (p) => {
    acumular(p);
    const L = p.conjuraMs;
    abrigo(p, L, () => p.origem(), 1000, 1);
    const anelDeCeu = (ms: number, r: number) => { for (const q of anel(p.origem(), r, quantas(p, 5, 9))) coluna(p, ms - 200, q, 0.6, 420); ondas(p, ms, () => p.origem(), r, 1); };
    anelDeCeu(L, 2);
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, (ms) => { anelDeCeu(ms, 3); });
    cadaEtapa(p, 2, (ms) => { anelDeCeu(ms, 4); explosao(p, ms + 100, p.origem(), 3); });
  },
  ult_sol_interior: (p) => {
    const L = p.conjuraMs;
    orbe(p, 0, () => p.origem(), L + 650, 1.6, 0.5);
    ondas(p, L, () => p.origem(), 3, 2, 'circulo_runico');
    cadaEtapa(p, 1, (ms) => { explosao(p, ms, p.origem(), 3); toqueDoEstilo(p, p.origem(), 3, ms); });
    cadaEtapa(p, 2, (ms) => { giro(p, ms, () => p.origem(), 0.9, 1500, 'brilho', 5, 2); abrigo(p, ms, () => p.origem(), 1000, 1); });
  },
  ult_singularidade: (p) => {
    const L = p.conjuraMs;
    orbe(p, 0, () => p.mira, L + 950, 2, 1.5);
    ondas(p, L, () => p.mira, p.raio + 1, 3, 'choque');
    cadaEtapa(p, 1, (ms) => { giro(p, ms, () => p.mira, p.raio, 600, 'brilho', 8, -1.5); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, p.mira, p.raio + 1); toqueDoEstilo(p, p.mira, p.raio + 1, ms); });
  },
};

/** Um raio curto de um ponto a outro no instante `ms`. */
function relampagoEm(p: Parameters<Roteiro>[0], ms: number, de: { x: number; y: number }, ate: { x: number; y: number }): void {
  aos(p, ms, () => { relampago(p.c, () => de, () => ate, p.clara, 220, 0.6); });
}
