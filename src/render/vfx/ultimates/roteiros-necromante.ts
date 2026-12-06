// Os roteiros das 15 ultimates do Necromante (marco 59, 05/12/2026, D-214). O círculo já traz os ossos e a alma que
// gira (circulo.ts); aqui ficam as almas que voam, as foices, os véus, as piras, as mãos que rompem o chão e os portões.

import { toqueDoEstilo } from './estilo-no-circulo';
import { abrigo, almas, aos, brotos, corte, coroa, correntes, explosao, giro, leque, ondas, orbe } from './gestos';
import { aFrente, anel, cadaEtapa, pontosEm, quantas, type PalcoUltimate, type Roteiro } from './palco';

/** As almas que sobem do círculo e rodam a cabeça do Necromante durante a conjuração. */
const chamarAlmas = (p: PalcoUltimate): void => { giro(p, 0, () => p.origem(), 0.7, p.conjuraMs, 'alma', 4, 2); };

/** A revoada de almas que sai de `de` para pontos do cone à frente. */
const revoada = (p: PalcoUltimate, ms: number, de: () => { x: number; y: number }, n: number): void => {
  const total = quantas(p, n, n + 4);
  const alvos = Array.from({ length: total }, (_, i) => aFrente(p, 2.5 + (i % 3), (i / Math.max(1, total - 1) - 0.5) * 4));
  almas(p, ms, de, alvos);
};

/** O que rompe o chão: mãos de osso e lápides. */
const levante = (p: PalcoUltimate, ms: number, centro: { x: number; y: number }, raio: number, n: number): void => {
  brotos(p, ms, pontosEm(centro, raio, quantas(p, n, n + 3)), 'mao_ossea', 1, 0xece4d0);
  ondas(p, ms, () => centro, raio, 1, 'choque');
};

export const ROTEIROS_NECROMANTE: Readonly<Record<string, Roteiro>> = {
  ult_revoada_de_almas: (p) => {
    chamarAlmas(p);
    const L = p.conjuraMs;
    revoada(p, L, () => aFrente(p, 1.1), 7);
    toqueDoEstilo(p, aFrente(p, 3), 2, L + 300);
    cadaEtapa(p, 1, (ms) => { coroa(p, ms, p.origem(), 2, 'olho', 5, 900); });
    cadaEtapa(p, 2, (ms) => { revoada(p, ms, () => aFrente(p, 1.1), 6); });
  },
  ult_foice_de_almas: (p) => {
    chamarAlmas(p);
    const L = p.conjuraMs;
    corte(p, L, () => p.origem(), () => aFrente(p, 2.2), 3.4, 1);
    revoada(p, L + 60, () => aFrente(p, -0.4), 5);
    toqueDoEstilo(p, aFrente(p, 2.5), 2, L);
    cadaEtapa(p, 1, (ms) => {
      corte(p, ms, () => p.origem(), () => aFrente(p, 2.2), 3.4, -1);
      almas(p, ms + 150, () => aFrente(p, 2.5), [p.origem(), p.origem()]);
    });
  },
  ult_mortalha_viva: (p) => {
    const L = p.conjuraMs;
    abrigo(p, L - 200, () => p.origem(), 1400, 1.2);
    giro(p, L, () => p.origem(), 1.1, 1100, 'fumaca', 8, 1.2);
    cadaEtapa(p, 2, (ms) => {
      almas(p, ms, () => p.origem(), anel(p.origem(), 4, quantas(p, 8, 14)));
      explosao(p, ms, p.origem(), 2, 'leve');
      toqueDoEstilo(p, p.origem(), 3, ms);
    });
  },
  ult_pira_de_almas: (p) => {
    chamarAlmas(p);
    const L = p.conjuraMs;
    almas(p, L - 300, () => p.origem(), pontosEm(p.mira, p.raio, quantas(p, 5, 9)));
    coroa(p, L, p.mira, p.raio, 'cranio', 6, 1200);
    cadaEtapa(p, 1, (ms) => { almas(p, ms - 200, () => aFrente(p, 0, 0, p.mira), pontosEm(p.mira, 0.6, 4)); });
    cadaEtapa(p, 2, (ms) => { orbe(p, ms - 350, () => p.mira, 350, 1.6); explosao(p, ms, p.mira, p.raio + 0.5); toqueDoEstilo(p, p.mira, p.raio + 0.5, ms); });
  },
  ult_portao_dos_lamentos: (p) => {
    chamarAlmas(p);
    const L = p.conjuraMs;
    revoada(p, L, () => aFrente(p, 1.1), 8);
    toqueDoEstilo(p, aFrente(p, 3), 2, L + 300);
    cadaEtapa(p, 1, (ms) => { almas(p, ms - 200, () => aFrente(p, 1.1), anel(p.origem(), 1.2, 2)); levante(p, ms, p.origem(), 1.2, 2); });
  },
  ult_ceifa_ordenada: (p) => {
    const L = p.conjuraMs;
    giro(p, L, () => p.origem(), 2.6, 600, 'arco_golpe', 3, 1.5);
    ondas(p, L, () => p.origem(), 3, 2, 'choque');
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, (ms) => { coroa(p, ms, p.origem(), 2, 'olho', 6, 800); });
    cadaEtapa(p, 2, (ms) => { giro(p, ms, () => p.origem(), 2.6, 600, 'arco_golpe', 3, -1.5); });
  },
  ult_guarda_de_ossos: (p) => {
    const L = p.conjuraMs;
    levante(p, L - 300, p.origem(), 1.6, 4);
    coroa(p, L, p.origem(), 1.6, 'osso', 8, 1500);
    ondas(p, L, () => p.origem(), 2.2, 1);
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, p.origem(), 2.2, 'leve'); toqueDoEstilo(p, p.origem(), 2, ms); });
  },
  ult_marcha_explosiva: (p) => {
    const L = p.conjuraMs;
    const passos = pontosEm(p.mira, p.raio, 3);
    levante(p, L - 400, p.mira, p.raio, 3);
    explosao(p, L, passos[0] ?? p.mira, 1.4);
    cadaEtapa(p, 1, (ms) => { explosao(p, ms, passos[1] ?? p.mira, 1.4); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, passos[2] ?? p.mira, 1.8); toqueDoEstilo(p, p.mira, p.raio, ms); });
  },
  ult_legiao_sepulcral: (p) => {
    chamarAlmas(p);
    const L = p.conjuraMs;
    ondas(p, L, () => p.origem(), p.raio + 0.5, 2, 'circulo_runico');
    for (let fila = 0; fila < 3; fila++) levante(p, L + fila * 160, p.origem(), 1.5 + fila * 0.8, 3);
    toqueDoEstilo(p, p.origem(), p.raio, L);
    cadaEtapa(p, 2, (ms) => { coroa(p, ms, p.origem(), 2.2, 'olho', 8, 900); });
  },
  ult_inverno_da_alma: (p) => {
    const L = p.conjuraMs;
    giro(p, 0, () => p.origem(), 2.2, L + 1300, 'floco', 10, 1);
    corte(p, L, () => p.origem(), () => aFrente(p, 2), 3.2, 1);
    giro(p, L, () => p.origem(), 2.6, 500, 'arco_golpe', 2, 1.4);
    almas(p, L + 200, () => aFrente(p, 2.5), [p.origem(), p.origem(), p.origem()]);
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, (ms) => { abrigo(p, ms, () => p.origem(), 1000, 1.1); });
    cadaEtapa(p, 2, (ms) => { ondas(p, ms, () => p.origem(), 3, 2, 'choque'); });
  },
  ult_colheita_rubra: (p) => {
    const L = p.conjuraMs;
    corte(p, L, () => aFrente(p, -1.5, 0, p.mira), () => p.mira, 3.6, 1);
    correntes(p, L, p.mira, anel(p.mira, p.raio, quantas(p, 4, 7)), 400);
    cadaEtapa(p, 1, (ms) => { orbe(p, ms - 450, () => p.mira, 450, 1.4); explosao(p, ms, p.mira, 2); toqueDoEstilo(p, p.mira, 2, ms); });
  },
  ult_seara_dos_mortos: (p) => {
    const L = p.conjuraMs;
    corte(p, L, () => aFrente(p, -1.5, 0, p.mira), () => p.mira, 3.2, -1);
    almas(p, L + 120, () => p.mira, pontosEm(p.mira, p.raio, quantas(p, 4, 7)));
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 2, (ms) => { levante(p, ms - 100, p.mira, p.raio, 4); });
    cadaEtapa(p, 1, (ms) => { levante(p, ms, p.origem(), 1.2, 3); });
  },
  ult_ossario_ardente: (p) => {
    const L = p.conjuraMs;
    coroa(p, L - 300, p.origem(), 1.2, 'osso', 10, 1400);
    abrigo(p, L, () => p.origem(), 1200, 1.2);
    cadaEtapa(p, 2, (ms) => {
      leque(p, ms, () => p.origem(), 3.5, Math.PI * 2, 'osso', 10);
      explosao(p, ms, p.origem(), 3);
      toqueDoEstilo(p, p.origem(), 3, ms);
    });
  },
  ult_cripta: (p) => {
    const L = p.conjuraMs;
    coroa(p, L - 200, p.origem(), 2.4, 'cranio', 6, 1800);
    ondas(p, L, () => p.origem(), p.raio + 0.5, 1);
    toqueDoEstilo(p, p.origem(), p.raio, L);
    cadaEtapa(p, 1, (ms) => { almas(p, ms, () => p.origem(), anel(p.origem(), 1.3, 2)); });
    cadaEtapa(p, 2, (ms) => { abrigo(p, ms, () => p.origem(), 1200, 1.8); giro(p, ms, () => p.origem(), 2.2, 1400, 'alma', 4, 1); });
  },
  ult_cemiterio_desperto: (p) => {
    const L = p.conjuraMs;
    coroa(p, L - 300, p.mira, p.raio, 'cranio', 6, 1200);
    levante(p, L, p.mira, p.raio, 5);
    explosao(p, L, p.mira, 1.2);
    cadaEtapa(p, 1, (ms) => { for (const q of pontosEm(p.mira, p.raio + 1, quantas(p, 3, 5))) explosao(p, ms, q, 1, 'leve'); toqueDoEstilo(p, p.mira, p.raio + 1, ms); });
    cadaEtapa(p, 2, (ms) => { aos(p, ms, () => { coroa(p, 0, p.origem(), 1.2, 'olho', 2, 700); }); });
  },
};
