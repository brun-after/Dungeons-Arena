// Os roteiros das 15 ultimates do Guerreiro (marco 59, 05/12/2026, D-214). O círculo de guerra já se risca sozinho
// (circulo.ts, com as lâminas cravadas em volta); aqui ficam os giros, as investidas, os gritos, a brasa e o chão.

import { toqueDoEstilo } from './estilo-no-circulo';
import { abrigo, aos, chuva, corte, coroa, correntes, explosao, fenda, giro, investida, laminaGigante, leque, ondas } from './gestos';
import { aFrente, anel, cadaEtapa, pontaDaLinha, quantas, type PalcoUltimate, type Roteiro } from './palco';

/** O fôlego antes do golpe: o ar treme em volta do Guerreiro durante a conjuração. */
const respirar = (p: PalcoUltimate): void => {
  const n = quantas(p, 2, 4);
  for (let i = 0; i < n; i++) ondas(p, (p.conjuraMs * i) / n, () => p.origem(), 0.9, 1, 'onda_som');
};

/** O grito: ondas de som saindo de quem grita. */
const grito = (p: PalcoUltimate, ms: number, raio: number): void => { ondas(p, ms, () => p.origem(), raio, 3, 'onda_som'); p.c.tremor('leve'); };

/** A investida em linha até `alcance`, com o pó atrás. */
const disparada = (p: PalcoUltimate, ms: number, alcance: number, textura: 'clarao' | 'lamina' | 'chama0' = 'clarao'): void => {
  const de = p.origem();
  investida(p, ms, de, aFrente(p, alcance, 0, de), textura);
};

export const ROTEIROS_GUERREIRO: Readonly<Record<string, Roteiro>> = {
  ult_ciclone_de_aco: (p) => {
    respirar(p);
    const L = p.conjuraMs;
    disparada(p, L, 6, 'lamina');
    giro(p, L, () => p.origem(), 1, 500, 'lamina', 4, 3);
    cadaEtapa(p, 1, (ms) => { giro(p, ms, () => p.origem(), 2, 600, 'lamina', 6, 2.5); explosao(p, ms + 150, p.origem(), 2, 'leve'); toqueDoEstilo(p, p.origem(), 2, ms); });
    cadaEtapa(p, 2, (ms) => { ondas(p, ms, () => p.origem(), 2.5, 2, 'choque'); });
  },
  ult_tufao_de_guerra: (p) => {
    const L = p.conjuraMs;
    grito(p, 0, 2);
    const volta = (ms: number) => { giro(p, ms, () => p.origem(), 2, 420, 'lamina', 5, 1.2); coroa(p, ms, p.origem(), 3, 'hexagono', 4, 500); };
    volta(L);
    toqueDoEstilo(p, p.origem(), 2, L);
    cadaEtapa(p, 1, volta);
    cadaEtapa(p, 2, (ms) => { volta(ms); explosao(p, ms + 150, p.origem(), 2, 'leve'); });
  },
  ult_roda_em_brasa: (p) => {
    respirar(p);
    const L = p.conjuraMs;
    giro(p, L, () => p.origem(), 2, 420, 'chama0', 6, 1.2);
    cadaEtapa(p, 1, (ms) => { giro(p, ms, () => p.origem(), 2, 420, 'chama0', 6, 1.2); });
    cadaEtapa(p, 2, (ms) => {
      corte(p, ms, () => p.origem(), () => aFrente(p, 2.5), 3, 1);
      leque(p, ms + 60, () => p.origem(), 4, 1.1, 'chama0', 6);
      explosao(p, ms + 160, aFrente(p, 3), 1.5);
      toqueDoEstilo(p, aFrente(p, 3), 2, ms);
    });
  },
  ult_ceifa_do_carrasco: (p) => {
    const L = p.conjuraMs;
    correntes(p, L, p.origem(), anel(p.origem(), 3, quantas(p, 4, 7)), 400);
    giro(p, L + 200, () => p.origem(), 2.2, 450, 'lamina', 4, 1.3);
    cadaEtapa(p, 1, (ms) => {
      giro(p, ms - 100, () => p.origem(), 2, 500, 'arco_golpe', 3, 1.5);
      ondas(p, ms, () => p.origem(), 2.5, 2, 'choque');
      toqueDoEstilo(p, p.origem(), 2, ms);
    });
  },
  ult_olho_do_furacao: (p) => {
    const L = p.conjuraMs;
    explosao(p, L, p.origem(), 3);
    fenda(p, L, p.origem(), aFrente(p, 3, 1.5), 5);
    fenda(p, L, p.origem(), aFrente(p, -2, -2), 4);
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, (ms) => { giro(p, ms, () => p.origem(), 2.6, 520, 'rocha', 8, -1.6); ondas(p, ms, () => p.origem(), 3, 2, 'choque'); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, p.origem(), 2.5, 'leve'); });
  },
  ult_carga_da_vanguarda: (p) => {
    const L = p.conjuraMs;
    grito(p, L - 200, 4);
    disparada(p, L, 6);
    cadaEtapa(p, 1, (ms) => { coroa(p, ms, p.origem(), 3, 'asa', 5, 900); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, p.origem(), 2); toqueDoEstilo(p, p.origem(), 2, ms); });
  },
  ult_cometa_de_ferro: (p) => {
    respirar(p);
    const L = p.conjuraMs;
    disparada(p, L, 6, 'chama0');
    cadaEtapa(p, 1, (ms) => { corte(p, ms, () => p.origem(), () => aFrente(p, 2.5), 3); leque(p, ms + 50, () => p.origem(), 4, 1.1, 'chama0', 6); explosao(p, ms + 150, aFrente(p, 2.5), 1.6); toqueDoEstilo(p, aFrente(p, 2.5), 2, ms); });
    cadaEtapa(p, 2, (ms) => { chuva(p, ms, p.origem(), 2, 6, 300, { textura: 'brasa', estouro: false }); });
  },
  ult_sentenca_em_disparada: (p) => {
    const L = p.conjuraMs;
    disparada(p, L, 7, 'lamina');
    cadaEtapa(p, 1, (ms) => {
      corte(p, ms - 120, () => aFrente(p, -1, 0, p.mira), () => p.mira, 3.4, -1);
      explosao(p, ms, p.mira, 1.2);
      toqueDoEstilo(p, p.mira, 1.2, ms);
    });
  },
  ult_avalanche: (p) => {
    const L = p.conjuraMs;
    const de = p.origem();
    disparada(p, L, 6);
    fenda(p, L + 60, de, aFrente(p, 6, 0, de), 9);
    cadaEtapa(p, 1, (ms) => { explosao(p, ms, p.origem(), 2); toqueDoEstilo(p, p.origem(), 2, ms); });
    cadaEtapa(p, 2, (ms) => { ondas(p, ms, () => p.origem(), 3, 3, 'choque'); });
  },
  ult_rugido_de_brasa: (p) => {
    const L = p.conjuraMs;
    grito(p, L - 150, 1.5);
    leque(p, L, () => aFrente(p, 1.1), 4, 1.2, 'chama0', 7);
    explosao(p, L + 160, aFrente(p, 3), 1.3, 'leve');
    toqueDoEstilo(p, aFrente(p, 3), 2, L);
    cadaEtapa(p, 2, (ms) => { leque(p, ms, () => aFrente(p, 1.1), 4, 1.2, 'onda_som', 6); });
  },
  ult_desafio_do_campeao: (p) => {
    const L = p.conjuraMs;
    grito(p, L - 150, 3);
    coroa(p, L, p.origem(), 3, 'olho', 6, 1400);
    cadaEtapa(p, 1, (ms) => { abrigo(p, ms, () => p.origem(), 900, 1.4); });
    cadaEtapa(p, 2, (ms) => { corte(p, ms - 80, () => p.origem(), () => aFrente(p, 2), 3.2, -1); explosao(p, ms, aFrente(p, 2), 1.3); toqueDoEstilo(p, aFrente(p, 2), 1.5, ms); });
  },
  ult_rugido_da_terra: (p) => {
    const L = p.conjuraMs;
    grito(p, L - 200, 3);
    explosao(p, L, p.origem(), 3);
    coroa(p, L, p.origem(), 2.6, 'rocha', 8, 900);
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, (ms) => { abrigo(p, ms, () => p.origem(), 900, 1.3); });
    cadaEtapa(p, 2, (ms) => { ondas(p, ms, () => p.origem(), 4, 3, 'onda_som'); });
  },
  ult_lamina_do_juizo: (p) => {
    const L = p.conjuraMs;
    laminaGigante(p, L - 240, p.mira, 2.6);
    toqueDoEstilo(p, p.mira, 1.5, L);
    cadaEtapa(p, 1, (ms) => { chuva(p, ms, p.mira, 2, 8, 300, { textura: 'brasa', estouro: false }); ondas(p, ms, () => p.mira, 2.4, 2); });
  },
  ult_fenda_ardente: (p) => {
    respirar(p);
    const L = p.conjuraMs;
    const de = p.origem();
    explosao(p, L, de, 1, 'forte');
    fenda(p, L, de, pontaDaLinha(p, 6), 10);
    cadaEtapa(p, 1, (ms) => {
      fenda(p, ms, aFrente(p, 2, 0, de), aFrente(p, 5, 2, de), 6);
      fenda(p, ms, aFrente(p, 2, 0, de), aFrente(p, 5, -2, de), 6);
      toqueDoEstilo(p, aFrente(p, 4, 0, de), 2, ms);
    });
    cadaEtapa(p, 2, (ms) => { chuva(p, ms, aFrente(p, 4, 0, de), 2.5, 8, 400, { textura: 'chama0', estouro: true }); });
  },
  ult_tumulo_aberto: (p) => {
    const L = p.conjuraMs;
    fenda(p, L, aFrente(p, -1, -1, p.mira), aFrente(p, 1, 1, p.mira), 5);
    coroa(p, L, p.mira, 1.2, 'rocha', 6, 900);
    cadaEtapa(p, 1, (ms) => {
      aos(p, ms - 260, () => { investida(p, 0, p.origem(), p.mira, 'lamina'); });
      explosao(p, ms, p.mira, 2);
      toqueDoEstilo(p, p.mira, 2, ms);
    });
  },
};
