// Os roteiros das 15 ultimates do Arqueiro (marco 59, 05/12/2026, D-214). O círculo já traz a mira e as flechas
// apontadas para dentro (circulo.ts); aqui ficam o arco que se retesa, as flechas que atravessam o círculo de pé, as
// chuvas do céu, os olhos e as miras que travam.

import { tween } from '../blocos';
import { sai } from '../pincel';
import { toqueDoEstilo } from './estilo-no-circulo';
import { aos, chuva, coroa, correntes, explosao, feixeLargo, leque, olho, ondas, orbe } from './gestos';
import { aFrente, anel, cadaEtapa, pontaDaLinha, pontosEm, quantas, type PalcoUltimate, type Roteiro } from './palco';

/** O arco que se retesa: luz que se junta na ponta da flecha durante a conjuração. */
const retesar = (p: PalcoUltimate): void => { orbe(p, 0, () => aFrente(p, 0.5), p.conjuraMs, 0.6, 0.6); };

/** Uma flecha de luz de `de` até `ate`. */
const flecha = (p: PalcoUltimate, ms: number, de: () => { x: number; y: number }, ate: () => { x: number; y: number }, tamanho = 1.2): void => {
  aos(p, ms, () => {
    const a = de();
    const b = ate();
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    tween(p.c, { textura: 'flecha', de: a, para: b, s: [tamanho, tamanho], a: [1, 1], rot: [ang + Math.PI / 2, ang + Math.PI / 2], cor: p.clara, aditivo: true, ms: 200, curva: sai });
  });
};

/** A chuva de flechas sobre a área, inclinada. */
const salva = (p: PalcoUltimate, ms: number, centro: { x: number; y: number }, raio: number, n = 8): void => {
  chuva(p, ms - 220, centro, raio, n, 320, { textura: 'flecha', tamanho: 0.9, inclinacao: 0.3, estouro: false });
};

export const ROTEIROS_ARQUEIRO: Readonly<Record<string, Roteiro>> = {
  ult_flecha_estelar: (p) => {
    retesar(p);
    const L = p.conjuraMs;
    flecha(p, L, () => aFrente(p, 1.1), () => ({ x: aFrente(p, 2).x, y: aFrente(p, 2).y - 4 }), 1.4);
    salva(p, L, p.mira, p.raio, 6);
    cadaEtapa(p, 1, (ms) => { salva(p, ms, p.mira, p.raio, 10); explosao(p, ms, p.mira, p.raio, 'leve'); toqueDoEstilo(p, p.mira, p.raio, ms); });
    cadaEtapa(p, 2, (ms) => { salva(p, ms, p.mira, p.raio + 1, 12); });
  },
  ult_leque_de_relampagos: (p) => {
    retesar(p);
    const L = p.conjuraMs;
    leque(p, L, () => aFrente(p, 1.1), 5.5, 1.1, 'feixe', 7);
    toqueDoEstilo(p, aFrente(p, 4), 2.5, L);
    cadaEtapa(p, 1, (ms) => { leque(p, ms, () => aFrente(p, 1.1), 5.5, 1.3, 'cintilar', 9); });
  },
  ult_olho_do_ceu: (p) => {
    const L = p.conjuraMs;
    olho(p, 0, aFrente(p, 1.1), L + 400, 1.2, 1.4);
    retesar(p);
    feixeLargo(p, L, () => aFrente(p, 1.1), () => pontaDaLinha(p, 10), 1.4, 700);
    flecha(p, L, () => aFrente(p, 1.1), () => pontaDaLinha(p, 10), 1.6);
    explosao(p, L + 200, pontaDaLinha(p, 10), 1, 'forte');
    toqueDoEstilo(p, pontaDaLinha(p, 10), 1.5, L + 200);
    cadaEtapa(p, 2, (ms) => { feixeLargo(p, ms, () => aFrente(p, 1.1), () => pontaDaLinha(p, 10), 0.6, 380); });
  },
  ult_tiro_de_contencao: (p) => {
    retesar(p);
    const L = p.conjuraMs;
    flecha(p, L, () => aFrente(p, 1.1), () => pontaDaLinha(p, 9), 1.4);
    feixeLargo(p, L, () => aFrente(p, 1.1), () => pontaDaLinha(p, 9), 0.9, 600);
    for (let i = 2; i <= 8; i += 2) coroa(p, L + i * 25, aFrente(p, i), 0.4, 'espinho', 3, 900);
    cadaEtapa(p, 1, (ms) => { explosao(p, ms, pontaDaLinha(p, 9), 2); ondas(p, ms, () => pontaDaLinha(p, 9), 2.5, 2, 'onda_som'); toqueDoEstilo(p, pontaDaLinha(p, 9), 2, ms); });
  },
  ult_predador: (p) => {
    const L = p.conjuraMs;
    olho(p, 0, p.mira, L + 1200, 1.6, 1.2);
    coroa(p, L, p.mira, 0.1, 'mira_alvo', 1, 1300);
    flecha(p, L, () => aFrente(p, 0.8), () => p.mira);
    for (const n of [1, 2, 3]) cadaEtapa(p, n, (ms) => {
      flecha(p, ms - 200, () => aFrente(p, 0.8), () => p.mira, 1.3 + 0.2 * n);
      explosao(p, ms, p.mira, 0.6 + 0.3 * n, n === 3 ? 'forte' : 'leve');
      if (n === 3) toqueDoEstilo(p, p.mira, 1.2, ms);
    });
  },
  ult_tempestade_de_aco: (p) => {
    const L = p.conjuraMs;
    const cortina = (ms: number, lado: number) => { chuva(p, ms - 220, aFrente(p, lado, 0, p.mira), p.raio, 10, 350, { textura: 'flecha', inclinacao: 0.5 * lado, estouro: false }); };
    cortina(L, -1);
    cadaEtapa(p, 1, (ms) => { cortina(ms, 1); });
    cadaEtapa(p, 2, (ms) => { cortina(ms, 0); explosao(p, ms, p.mira, p.raio, 'leve'); toqueDoEstilo(p, p.mira, p.raio, ms); });
  },
  ult_firmamento_vigilante: (p) => {
    const L = p.conjuraMs;
    olho(p, 0, p.mira, L + 1400, 3.2, 1.8);
    salva(p, L, p.mira, p.raio, 8);
    cadaEtapa(p, 2, (ms) => { salva(p, ms, p.mira, p.raio, 9); });
    cadaEtapa(p, 3, (ms) => { salva(p, ms, p.mira, p.raio, 12); explosao(p, ms, p.mira, p.raio); toqueDoEstilo(p, p.mira, p.raio, ms); });
  },
  ult_ceu_calado: (p) => {
    const L = p.conjuraMs;
    const pavios = (ms: number, n: number) => {
      salva(p, ms, p.mira, p.raio, n);
      for (const q of pontosEm(p.mira, p.raio, quantas(p, 3, 6))) explosao(p, ms + 60, q, 0.8, 'leve');
    };
    pavios(L, 8);
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { ondas(p, ms, () => p.mira, p.raio + 0.5, 3, 'fumaca'); });
    cadaEtapa(p, 2, (ms) => { pavios(ms, 5); });
  },
  ult_ceu_cacador: (p) => {
    const L = p.conjuraMs;
    const presas = pontosEm(p.mira, p.raio, quantas(p, 4, 7));
    presas.forEach((q, i) => { coroa(p, L + i * 40, q, 0.1, 'mira_alvo', 1, 1600); });
    cadaEtapa(p, 1, (ms) => { for (const q of presas) chuva(p, ms - 220, q, 0.4, 2, 200, { textura: 'flecha', inclinacao: 0.1, estouro: false }); });
    cadaEtapa(p, 2, (ms) => { for (const q of presas) chuva(p, ms - 220, q, 0.4, 3, 200, { textura: 'flecha', inclinacao: 0.1 }); explosao(p, ms, p.mira, p.raio, 'leve'); toqueDoEstilo(p, p.mira, p.raio, ms); });
  },
  ult_mil_olhos: (p) => {
    const L = p.conjuraMs;
    for (const q of anel(aFrente(p, -0.4), 0.9, quantas(p, 4, 8))) olho(p, 0, q, L + 900, 1.6, 0.5);
    const leva = (ms: number, abertura: number) => { leque(p, ms, () => p.origem(), 4.5, abertura, 'flecha', 7); };
    leva(L, 0.9);
    cadaEtapa(p, 2, (ms) => { leva(ms, 1.1); });
    cadaEtapa(p, 3, (ms) => { leva(ms, 1.3); toqueDoEstilo(p, aFrente(p, 4), 2, ms); });
  },
  ult_barragem: (p) => {
    retesar(p);
    const L = p.conjuraMs;
    leque(p, L, () => aFrente(p, 1.1), 4, 1.2, 'flecha', 7);
    cadaEtapa(p, 1, (ms) => {
      for (let i = 0; i < 5; i++) explosao(p, ms + i * 70, aFrente(p, 3.2, -2 + i), 0.9, i === 2 ? 'forte' : 'leve');
      toqueDoEstilo(p, aFrente(p, 3.2), 2, ms);
    });
    cadaEtapa(p, 2, (ms) => { ondas(p, ms, () => aFrente(p, 3), 2.5, 2, 'fumaca'); });
  },
  ult_matilha_de_flechas: (p) => {
    retesar(p);
    const L = p.conjuraMs;
    leque(p, L, () => aFrente(p, 1.1), 4, 1.1, 'flecha', 6);
    const presas = [-1.5, -0.5, 0.5, 1.5].map((lado) => aFrente(p, 3.4, lado));
    presas.forEach((q, i) => { coroa(p, L + 100 + i * 40, q, 0.1, 'mira_alvo', 1, 1200); });
    cadaEtapa(p, 1, (ms) => { for (const q of presas) chuva(p, ms - 220, q, 0.3, 2, 160, { textura: 'flecha', inclinacao: -0.6 }); toqueDoEstilo(p, aFrente(p, 3.4), 2, ms); });
    cadaEtapa(p, 2, (ms) => { for (const q of presas) explosao(p, ms, q, 0.6, 'leve'); });
  },
  ult_zona_morta: (p) => {
    const L = p.conjuraMs;
    olho(p, 0, p.origem(), L + 1600, 0.4, 1.2);
    ondas(p, L, () => p.origem(), p.raio + 0.5, 3, 'onda_som');
    coroa(p, L, p.origem(), p.raio, 'flecha', 8, 1400);
    toqueDoEstilo(p, p.origem(), p.raio, L);
    cadaEtapa(p, 2, (ms) => { for (const q of anel(p.origem(), p.raio, quantas(p, 5, 9))) explosao(p, ms, q, 0.7, 'leve'); });
  },
  ult_sentenca_do_cacador: (p) => {
    const L = p.conjuraMs;
    olho(p, 0, p.mira, L + 1100, 1.6, 1.5);
    flecha(p, L - 150, () => aFrente(p, 0.8), () => p.mira);
    cadaEtapa(p, 2, (ms) => { flecha(p, ms - 180, () => aFrente(p, 0.8), () => p.mira, 1.4); explosao(p, ms, p.mira, 0.8, 'leve'); });
    cadaEtapa(p, 3, (ms) => { flecha(p, ms - 180, () => aFrente(p, 0.8), () => p.mira, 2); explosao(p, ms, p.mira, 1.4); toqueDoEstilo(p, p.mira, 1.4, ms); });
  },
  ult_cerco: (p) => {
    const L = p.conjuraMs;
    const borda = anel(p.mira, p.raio + 0.3, quantas(p, 6, 10));
    borda.forEach((q, i) => { chuva(p, L - 200 + i * 40, q, 0.1, 1, 60, { textura: 'flecha', inclinacao: 0, estouro: false }); });
    cadaEtapa(p, 1, (ms) => { borda.forEach((q, i) => { explosao(p, ms + i * 30, q, 0.7, 'leve'); }); correntes(p, ms, p.mira, borda, 500); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, p.mira, 1.4); toqueDoEstilo(p, p.mira, 1.4, ms); });
  },
};
