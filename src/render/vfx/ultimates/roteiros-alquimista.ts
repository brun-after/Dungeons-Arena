// Os roteiros das 21 ultimates do Alquimista (marco 59, 06/12/2026, D-214; a classe é do marco 60, D-215). O círculo
// de transmutação já se escreve sozinho (circulo.ts); aqui fica o que cada ultimate faz a partir dele. A conjuração é
// sempre uma destilação: gotas e frascos correm para o círculo enquanto ele se escreve.

import { cair, circuloNoChao, ondaDeChoque, tween } from '../blocos';
import { sai } from '../pincel';
import { toqueDoEstilo } from './estilo-no-circulo';
import { abrigo, almas, aos, brotos, chuva, coluna, coroa, correntes, explosao, feixeLargo, investida, leque, ondas, orbe } from './gestos';
import { aFrente, anel, cadaEtapa, centroDoCirculo, pontaDaLinha, pontosEm, quantas, type PalcoUltimate, type Roteiro } from './palco';
import type { P } from '../cena';

/** A destilação: gotas do elemento sobem dos cantos e caem no centro do círculo durante a conjuração. */
const destilar: Roteiro = (p) => {
  const passos = quantas(p, 4, 8);
  for (let i = 0; i < passos; i++) {
    aos(p, (p.conjuraMs * i) / passos, () => {
      const centro = centroDoCirculo(p);
      const de = aFrente(p, 0, 0, { x: centro.x + Math.cos(i * 2.4) * 2, y: centro.y + Math.sin(i * 2.4) * 2 });
      tween(p.c, { textura: 'gota_viva', de, para: centro, s: [0.5, 0.3], a: [1, 0.4], cor: p.clara, aditivo: true, ms: 380, curva: sai, subir: -24 });
    });
  }
};

/** O frasco atirado em arco de `de` até `ate`, que quebra em cacos e respingos na chegada. */
function frasco(p: PalcoUltimate, ms: number, de: () => P, ate: P, aoQuebrar?: () => void): void {
  aos(p, ms, () => {
    tween(p.c, { textura: 'frasco', de: de(), para: ate, s: [0.6, 0.8], a: [1, 1], rot: [0, 6], cor: p.clara, ms: 360, curva: sai, subir: -46, aoFim: () => {
      ondaDeChoque(p.c, ate, p.cor, 1, 260);
      p.c.particulas.emitir('cristais', ate.x, ate.y, p.cor);
      aoQuebrar?.();
    } });
  });
}

/** O círculo de transmutação que se grava no chão num ponto, girando. */
function selo(p: PalcoUltimate, ms: number, em: P, raio: number, dur = 900, giro = 0.8): void {
  aos(p, ms, () => { circuloNoChao(p.c, () => em, 'circulo_alquimico', p.clara, raio * 2 * (1 + 0.15 * p.n), dur, giro); });
}

/** Cacos de cristal que voam do centro para fora. */
function cacos(p: PalcoUltimate, ms: number, de: P, raio: number, n = 8): void {
  almas(p, ms, () => de, anel(de, raio, quantas(p, n, n + 6), Math.random()), 'caco');
}

export const ROTEIROS_ALQUIMISTA: Readonly<Record<string, Roteiro>> = {
  ult_prisma_condensado: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    orbe(p, 0, () => aFrente(p, 1.1), L, 1.1, 1.2);
    feixeLargo(p, L, () => aFrente(p, 1.1), () => pontaDaLinha(p, 8), 1.8, 600);
    toqueDoEstilo(p, pontaDaLinha(p, 6), 1.5, L + 120);
    cadaEtapa(p, 1, (ms) => { leque(p, ms, () => aFrente(p, 4), 4, 1.1, 'feixe', 5); });
    cadaEtapa(p, 2, (ms) => { cacos(p, ms, pontaDaLinha(p, 8), 2.2); });
  },
  ult_jardim_de_cristal: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    chuva(p, L - 300, p.mira, p.raio, 7, 400, { textura: 'caco', tamanho: 0.7 });
    cadaEtapa(p, 1, (ms) => {
      brotos(p, ms - 250, anel(p.mira, p.raio * 0.8, quantas(p, 6, 10)), 'gelo', 1.1, p.clara, true);
      brotos(p, ms - 100, [p.mira], 'gelo', 1.6, p.clara, true);
      explosao(p, ms, p.mira, p.raio, 'leve');
      toqueDoEstilo(p, p.mira, p.raio, ms);
    });
  },
  ult_luz_invertida: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    ondas(p, L, () => p.origem(), p.raio, 2);
    cacos(p, L, p.origem(), p.raio, 8);
    toqueDoEstilo(p, p.origem(), p.raio, L);
    cadaEtapa(p, 1, (ms) => { coroa(p, ms, p.origem(), p.raio * 0.6, 'estrela', 6, 900); abrigo(p, ms, () => p.origem(), 900, 1.1); });
    cadaEtapa(p, 2, (ms) => { cacos(p, ms, p.origem(), p.raio + 0.5, 10); ondas(p, ms, () => p.origem(), p.raio + 0.5, 1); });
  },
  ult_estilhaco_errante: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    selo(p, 0, p.origem(), 1, L + 1400, -0.8);
    chuva(p, L - 250, p.mira, p.raio, 6, 350, { textura: 'caco' });
    explosao(p, L, p.mira, p.raio, 'leve');
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { almas(p, ms - 200, () => p.mira, pontosEm(p.origem(), 1.6, quantas(p, 5, 9)), 'caco'); cacos(p, ms, p.origem(), 2); });
    cadaEtapa(p, 2, (ms) => { almas(p, ms - 250, () => p.origem(), pontosEm(p.mira, p.raio, quantas(p, 5, 9)), 'caco'); explosao(p, ms, p.mira, p.raio); });
  },
  ult_galeria_de_espelhos: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    leque(p, L, () => p.origem(), 5, 1.2, 'clarao', 6);
    explosao(p, L + 150, aFrente(p, 3), 1.6, 'leve');
    toqueDoEstilo(p, aFrente(p, 3), 2, L);
    cadaEtapa(p, 1, (ms) => { abrigo(p, ms, () => p.origem(), 1800, 1.1); });
    cadaEtapa(p, 2, (ms) => { leque(p, ms, () => p.origem(), 5, 1.4, 'caco', 7); });
  },
  ult_espectro_das_naturezas: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    orbe(p, 0, () => p.mira, L, 1.3, 3);
    coluna(p, L - 150, p.mira, 1.4, 600);
    coroa(p, L, p.mira, p.raio * 0.8, 'runa_alquimista', 6, 1400);
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { chuva(p, ms, p.mira, p.raio, 8, 420, { textura: 'cintilar', estouro: false }); ondas(p, ms + 200, () => p.mira, p.raio + 0.5, 2); });
  },
  ult_coracao_de_pedra: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    orbe(p, 0, () => p.mira, L + 100, 1.2, 2.2);
    aos(p, L - 250, () => {
      cair(p.c, p.mira, 'rocha', p.clara, { altura: 160, ms: 250, tamanho: 1.4 * (1 + 0.2 * p.n), aoChegar: () => { explosao(p, 0, p.mira, 1.4); } });
    });
    toqueDoEstilo(p, p.mira, 1.2, L);
    cadaEtapa(p, 1, (ms) => { almas(p, ms - 100, () => p.mira, anel(p.mira, 2, quantas(p, 6, 10)), 'lasca'); ondas(p, ms, () => p.mira, 2.4, 1); });
  },
  ult_destilado_vital: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    orbe(p, 0, () => p.origem(), L, 0.9, 1.6);
    abrigo(p, L, () => p.origem(), 1000, p.raio * 0.4);
    coroa(p, L, p.origem(), p.raio * 0.7, 'gota_viva', 6, 900);
    toqueDoEstilo(p, p.origem(), p.raio, L);
    cadaEtapa(p, 1, (ms) => { ondas(p, ms, () => p.origem(), p.raio, 2, 'choque'); p.c.particulas.emitir('bolhas', p.origem().x, p.origem().y, p.escura); });
    cadaEtapa(p, 2, (ms) => { coroa(p, ms, p.origem(), p.raio * 0.5, 'estrela', 5, 700); });
  },
  ult_golpe_transposto: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    orbe(p, 0, () => aFrente(p, 1.1), L + 300, 1.2, 1.2);
    selo(p, L - 300, p.mira, 1.2, 1400, 1.4);
    cadaEtapa(p, 1, (ms) => { coluna(p, ms - 200, p.mira, 1.3, 520); explosao(p, ms, p.mira, 1.6); toqueDoEstilo(p, p.mira, 1.6, ms); });
  },
  ult_gota_de_mercurio: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    orbe(p, 0, () => p.mira, L, 1.5, 3.4);
    aos(p, L - 230, () => {
      cair(p.c, p.mira, 'gota_viva', 0xe0e6f0, { altura: 220, ms: 230, tamanho: 1.6 * (1 + 0.2 * p.n), aoChegar: () => { explosao(p, 0, p.mira, p.raio); } });
    });
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { ondas(p, ms, () => p.mira, p.raio + 1, 3); });
  },
  ult_essencia_pura: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    orbe(p, 0, () => aFrente(p, -0.35), L, 0.9, 1.4);
    frasco(p, L - 360, () => p.origem(), p.mira, () => { coroa(p, 0, p.mira, 0.6, 'runa_alquimista', 4, 800); });
    toqueDoEstilo(p, p.mira, 1, L);
    cadaEtapa(p, 1, (ms) => { frasco(p, ms - 360, () => p.origem(), p.mira, () => { explosao(p, 0, p.mira, 1.4); }); });
  },
  ult_estatuas_de_sal: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    selo(p, L - 200, p.mira, p.raio, 1600);
    brotos(p, L, pontosEm(p.mira, p.raio * 0.7, quantas(p, 4, 7)), 'gelo', 1, 0xf4f0e8);
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { almas(p, ms - 150, () => p.mira, pontosEm(p.origem(), 1.5, quantas(p, 4, 8)), 'cintilar'); });
    cadaEtapa(p, 2, (ms) => { cacos(p, ms, p.mira, p.raio, 10); explosao(p, ms, p.mira, p.raio, 'leve'); });
  },
  ult_troca_petrea: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    selo(p, L - 300, p.mira, 0.8, 900, -1.4);
    investida(p, L, p.origem(), p.mira, 'clarao');
    investida(p, L, p.mira, p.origem(), 'rocha');
    toqueDoEstilo(p, p.mira, 1, L);
    cadaEtapa(p, 1, (ms) => { explosao(p, ms, p.origem(), 2); ondas(p, ms, () => p.origem(), 2.2, 2); });
  },
  ult_estatua_espelhada: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    leque(p, L, () => p.origem(), 4, 1.1, 'clarao', 5);
    brotos(p, L + 150, pontosEm(aFrente(p, 2.5), 1.4, quantas(p, 3, 6)), 'rocha', 0.9);
    toqueDoEstilo(p, aFrente(p, 2.5), 1.6, L);
    cadaEtapa(p, 1, (ms) => { abrigo(p, ms, () => p.origem(), 2000, 1.1); });
    cadaEtapa(p, 2, (ms) => { leque(p, ms, () => p.origem(), 4, 1.3, 'lasca', 6); });
  },
  ult_fossil_vivo: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    correntes(p, L, p.mira, pontosEm(p.mira, p.raio, quantas(p, 3, 6)), 900);
    coroa(p, L, p.mira, p.raio * 0.7, 'runa_alquimista', 5, 1100);
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { brotos(p, ms - 200, pontosEm(p.mira, p.raio * 0.8, quantas(p, 5, 9)), 'rocha', 1.1); explosao(p, ms, p.mira, p.raio, 'leve'); });
  },
  ult_balanca_invertida: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    orbe(p, 0, () => aFrente(p, 0, 1.2), L, 0.8, 1.8);
    orbe(p, 0, () => aFrente(p, 0, -1.2), L, 0.8, 1.8);
    coroa(p, L, p.origem(), p.raio * 0.6, 'estrela', 6, 900);
    toqueDoEstilo(p, p.origem(), p.raio, L);
    cadaEtapa(p, 1, (ms) => { ondas(p, ms, () => p.origem(), p.raio, 2); p.c.particulas.emitir('bolhas', p.origem().x, p.origem().y, p.escura); });
    cadaEtapa(p, 2, (ms) => { abrigo(p, ms, () => p.origem(), 900, 1.2); });
  },
  ult_reflexo_purificador: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    abrigo(p, L, () => p.origem(), 900, 1);
    almas(p, L, () => p.origem(), [aFrente(p, 1.1)], 'fumaca');
    toqueDoEstilo(p, aFrente(p, 1.1), 1.2, L);
    cadaEtapa(p, 1, (ms) => { leque(p, ms, () => aFrente(p, 1.1), 4, 1.2, 'cintilar', 6); });
    cadaEtapa(p, 2, (ms) => { abrigo(p, ms, () => p.origem(), 1600, 1.1); });
  },
  ult_natureza_invertida: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    selo(p, L - 300, p.mira, p.raio, 1800, -1.2);
    coroa(p, L, p.mira, p.raio * 0.7, 'runa_alquimista', 6, 1200);
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { almas(p, ms, () => p.mira, pontosEm(p.origem(), 1.6, quantas(p, 4, 8)), 'brilho'); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, p.mira, p.raio); ondas(p, ms, () => p.mira, p.raio + 0.5, 2); });
  },
  ult_portal_de_mercurio: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    const inicio = p.origem();
    investida(p, L, inicio, pontaDaLinha(p, 5), 'gota_viva');
    selo(p, L, pontaDaLinha(p, 5), 1, 1400, 1.2);
    toqueDoEstilo(p, pontaDaLinha(p, 5), 1.2, L);
    cadaEtapa(p, 1, (ms) => { ondas(p, ms, () => p.origem(), 2.6, 3); explosao(p, ms, p.origem(), 2, 'leve'); });
  },
  ult_semente_errante: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    chuva(p, L - 300, p.mira, p.raio, 5, 300, { textura: 'brilho', estouro: false });
    brotos(p, L, pontosEm(p.mira, p.raio, quantas(p, 4, 7)), 'espinho', 1);
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { brotos(p, ms, pontosEm(p.mira, p.raio + 1, quantas(p, 5, 9)), 'espinho', 1.1); });
    cadaEtapa(p, 2, (ms) => { brotos(p, ms, [p.mira], 'folha', 1.6, p.clara, true); explosao(p, ms, p.mira, p.raio, 'leve'); });
  },
  ult_mar_de_mercurio: (p) => {
    destilar(p);
    const L = p.conjuraMs;
    selo(p, L - 400, p.mira, p.raio, 2000, 0.4);
    ondas(p, L, () => p.mira, p.raio, 2, 'circulo_alquimico');
    toqueDoEstilo(p, p.mira, p.raio, L);
    cadaEtapa(p, 1, (ms) => { ondas(p, ms, () => p.mira, p.raio + 1.5, 3); explosao(p, ms, p.mira, p.raio, 'leve'); });
  },
};
