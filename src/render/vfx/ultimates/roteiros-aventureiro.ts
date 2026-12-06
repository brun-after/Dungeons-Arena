// Os roteiros das 21 ultimates do Aventureiro (marco 59, 05/12/2026, D-214). O círculo é de pedras de pé, com penas
// que giram (circulo.ts); aqui ficam o companheiro que grita, agarra, mergulha e corre, as armadilhas que brotam, as
// cópias da fera que saltam das pedras e o abrigo de penas.

import { toqueDoEstilo } from './estilo-no-circulo';
import { abrigo, aos, brotos, chuva, coroa, correntes, explosao, fenda, giro, investida, mergulho, ondas } from './gestos';
import { aFrente, anel, cadaEtapa, pontaDaLinha, pontosEm, quantas, type PalcoUltimate, type Roteiro } from './palco';

type Ponto = { x: number; y: number };

/** O companheiro rodando no alto durante a conjuração (a sombra das asas sobre o círculo). */
const sobrevoar = (p: PalcoUltimate, centro: () => Ponto): void => { giro(p, 0, centro, 1.4, p.conjuraMs, 'pena', 3, 1.5); };

/** O grito: ondas de som saindo de um ponto. */
const grito = (p: PalcoUltimate, ms: number, em: () => Ponto, raio: number): void => { ondas(p, ms, em, raio, 3, 'onda_som'); };

/** As garras que se fecham nos pontos. */
const garras = (p: PalcoUltimate, ms: number, pontos: readonly Ponto[]): void => { brotos(p, ms, pontos, 'garra', 1, p.clara, true); };

/** As mandíbulas das armadilhas brotando nos pontos. */
const armadilhas = (p: PalcoUltimate, ms: number, pontos: readonly Ponto[]): void => { brotos(p, ms, pontos, 'espinho', 0.9, 0xc8b890); };

/** As cópias da fera saltando das pedras do círculo. */
const feras = (p: PalcoUltimate, ms: number, centro: Ponto, n: number): void => {
  const destinos = anel(centro, 1.4, quantas(p, n, n + 2));
  for (const q of destinos) investida(p, ms, centro, q, 'garra');
  ondas(p, ms, () => centro, 1.6, 1);
};

/** A carga do companheiro em linha. */
const carga = (p: PalcoUltimate, ms: number, de: Ponto, alcance: number): void => {
  investida(p, ms, de, aFrente(p, alcance, 0, de), 'garra');
  for (let i = 1; i <= alcance; i += 2) aos(p, ms + i * 30, () => { p.c.marca('asa', aFrente(p, i, 0, de).x, aFrente(p, i, 0, de).y, p.escura, 1, 2500); });
};

/** O abrigo de penas sobre quem conjura. */
const ninho = (p: PalcoUltimate, ms: number, dur = 1200): void => { abrigo(p, ms, () => p.origem(), dur, 1.1); giro(p, ms, () => p.origem(), 1, dur, 'pena', 6, 1.2); };

export const ROTEIROS_AVENTUREIRO: Readonly<Record<string, Roteiro>> = {
  ult_grito_do_abismo: (p) => {
    sobrevoar(p, () => p.mira);
    const L = p.conjuraMs;
    grito(p, L, () => p.mira, 1.6);
    cadaEtapa(p, 1, (ms) => { mergulho(p, ms - 230, p.mira, 'garra', 1.8); explosao(p, ms, p.mira, 1.2); toqueDoEstilo(p, p.mira, 1.2, ms); });
    cadaEtapa(p, 2, (ms) => { ondas(p, ms, () => p.mira, 2.2, 2); });
  },
  ult_garras_do_eco: (p) => {
    const L = p.conjuraMs;
    grito(p, L, () => p.mira, p.raio + 0.5);
    cadaEtapa(p, 1, (ms) => { garras(p, ms, pontosEm(p.mira, p.raio, quantas(p, 4, 7))); toqueDoEstilo(p, p.mira, p.raio, ms); });
    cadaEtapa(p, 2, (ms) => { grito(p, ms, () => p.mira, p.raio + 1); });
  },
  ult_campo_de_alerta: (p) => {
    const L = p.conjuraMs;
    const covas = pontosEm(p.mira, p.raio, quantas(p, 4, 7));
    armadilhas(p, L - 200, covas);
    chuva(p, L, p.mira, p.raio, 6, 300, { textura: 'folha', estouro: false });
    cadaEtapa(p, 1, (ms) => { grito(p, ms, () => p.mira, p.raio + 1); });
    cadaEtapa(p, 2, (ms) => { garras(p, ms, covas); explosao(p, ms, p.mira, p.raio, 'leve'); toqueDoEstilo(p, p.mira, p.raio, ms); });
  },
  ult_rasante_estridente: (p) => {
    const L = p.conjuraMs;
    carga(p, L, aFrente(p, 1.1), 7);
    grito(p, L + 120, () => aFrente(p, 4), 1.6);
    toqueDoEstilo(p, aFrente(p, 4), 1.5, L);
    cadaEtapa(p, 1, (ms) => { investida(p, ms, pontaDaLinha(p, 8), aFrente(p, 1), 'pena'); grito(p, ms + 150, () => aFrente(p, 3), 1.4); });
  },
  ult_chamado_selvagem: (p) => {
    sobrevoar(p, () => p.origem());
    const L = p.conjuraMs;
    grito(p, L, () => p.origem(), 4);
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, (ms) => { feras(p, ms, p.origem(), 3); });
  },
  ult_grito_de_retirada: (p) => {
    const L = p.conjuraMs;
    ninho(p, L - 200);
    grito(p, L, () => p.origem(), 3);
    explosao(p, L, p.origem(), 2, 'leve');
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 2, (ms) => { grito(p, ms, () => p.origem(), 4); });
  },
  ult_presa_abatida: (p) => {
    sobrevoar(p, () => p.mira);
    const L = p.conjuraMs;
    garras(p, L, anel(p.mira, 0.5, 3));
    correntes(p, L, aFrente(p, 0, 0, p.mira), [p.mira], 600);
    cadaEtapa(p, 1, (ms) => { mergulho(p, ms - 230, p.mira); });
    cadaEtapa(p, 2, (ms) => { mergulho(p, ms - 230, p.mira, 'garra', 1.7); explosao(p, ms, p.mira, 1); toqueDoEstilo(p, p.mira, 1, ms); });
  },
  ult_emboscada_alada: (p) => {
    sobrevoar(p, () => p.mira);
    const L = p.conjuraMs;
    armadilhas(p, L, pontosEm(p.mira, p.raio, quantas(p, 4, 7)));
    cadaEtapa(p, 1, (ms) => { mergulho(p, ms - 230, p.mira, 'garra', 1.9); explosao(p, ms, p.mira, p.raio); toqueDoEstilo(p, p.mira, p.raio, ms); });
  },
  ult_voo_da_morte: (p) => {
    const L = p.conjuraMs;
    carga(p, L, aFrente(p, 1.1), 7);
    cadaEtapa(p, 1, (ms) => { mergulho(p, ms - 230, pontaDaLinha(p, 7), 'garra', 1.8); explosao(p, ms, pontaDaLinha(p, 7), 1.4); toqueDoEstilo(p, pontaDaLinha(p, 7), 1.4, ms); });
  },
  ult_revoada_feroz: (p) => {
    const L = p.conjuraMs;
    mergulho(p, L - 230, p.mira);
    cadaEtapa(p, 1, (ms) => { mergulho(p, ms - 230, aFrente(p, 0, 0.4, p.mira)); });
    cadaEtapa(p, 2, (ms) => { mergulho(p, ms - 230, p.mira, 'garra', 1.7); explosao(p, ms, p.mira, 1.5); toqueDoEstilo(p, p.mira, 1.5, ms); });
    cadaEtapa(p, 3, (ms) => { feras(p, ms, p.mira, 2); });
  },
  ult_ultimo_recurso: (p) => {
    const L = p.conjuraMs;
    ninho(p, L - 300, 1600);
    const volta = (ms: number) => { for (const q of pontosEm(p.origem(), 2.5, quantas(p, 1, 3))) mergulho(p, ms - 230, q); };
    volta(L);
    cadaEtapa(p, 2, volta);
    cadaEtapa(p, 3, (ms) => { volta(ms); toqueDoEstilo(p, p.origem(), 2.5, ms); });
  },
  ult_laco_do_cacador: (p) => {
    const L = p.conjuraMs;
    correntes(p, L, p.mira, anel(p.mira, p.raio + 0.5, quantas(p, 5, 8)), 700);
    cadaEtapa(p, 1, (ms) => { garras(p, ms, anel(p.mira, 0.6, 4)); toqueDoEstilo(p, p.mira, 1.2, ms); });
    cadaEtapa(p, 2, (ms) => { explosao(p, ms, p.mira, 1, 'leve'); });
  },
  ult_arrastao: (p) => {
    const L = p.conjuraMs;
    carga(p, L, aFrente(p, 1.1), 7);
    garras(p, L + 100, [aFrente(p, 2.5), aFrente(p, 4), aFrente(p, 5.5)]);
    cadaEtapa(p, 1, (ms) => { explosao(p, ms, pontaDaLinha(p, 7), 2); toqueDoEstilo(p, pontaDaLinha(p, 7), 2, ms); });
  },
  ult_matilha_que_segura: (p) => {
    sobrevoar(p, () => p.origem());
    const L = p.conjuraMs;
    garras(p, L, pontosEm(p.origem(), 3, quantas(p, 4, 7)));
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, (ms) => { feras(p, ms, p.origem(), 2); });
    cadaEtapa(p, 2, (ms) => { ondas(p, ms, () => p.origem(), 4, 2); });
  },
  ult_guarda_feroz: (p) => {
    const L = p.conjuraMs;
    ninho(p, L - 200);
    garras(p, L, anel(p.origem(), 1.6, quantas(p, 4, 7)));
    toqueDoEstilo(p, p.origem(), 2, L);
    cadaEtapa(p, 2, (ms) => { garras(p, ms, anel(p.origem(), 2.4, quantas(p, 5, 8))); });
  },
  ult_trilha_minada: (p) => {
    const L = p.conjuraMs;
    const de = p.origem();
    carga(p, L, de, 7);
    cadaEtapa(p, 1, (ms) => { armadilhas(p, ms, [1, 2.5, 4, 5.5, 7].map((d) => aFrente(p, d, 0, de))); });
    cadaEtapa(p, 2, (ms) => { fenda(p, ms, de, aFrente(p, 7, 0, de), 7); toqueDoEstilo(p, aFrente(p, 4, 0, de), 2, ms); });
  },
  ult_toca_da_matilha: (p) => {
    const L = p.conjuraMs;
    armadilhas(p, L, pontosEm(p.mira, p.raio, quantas(p, 4, 7)));
    cadaEtapa(p, 1, (ms) => { feras(p, ms, p.mira, 3); });
    cadaEtapa(p, 2, (ms) => { garras(p, ms, pontosEm(p.mira, p.raio, quantas(p, 3, 6))); toqueDoEstilo(p, p.mira, p.raio, ms); });
  },
  ult_refugio: (p) => {
    const L = p.conjuraMs;
    coroa(p, L - 300, p.origem(), p.raio, 'folha', 10, 1800);
    toqueDoEstilo(p, p.origem(), p.raio, L);
    cadaEtapa(p, 1, (ms) => { ninho(p, ms, 1400); chuva(p, ms, p.origem(), 2.5, 6, 600, { textura: 'gota_viva', estouro: false }); });
    cadaEtapa(p, 2, (ms) => { armadilhas(p, ms, anel(p.origem(), p.raio, quantas(p, 6, 10))); });
  },
  ult_estouro_da_manada: (p) => {
    const L = p.conjuraMs;
    for (const lado of [-0.6, 0, 0.6]) investida(p, L, aFrente(p, 1.1, lado), aFrente(p, 7, lado), 'garra');
    ondas(p, L, () => aFrente(p, 3), 2, 2);
    cadaEtapa(p, 1, (ms) => { for (const lado of [-0.4, 0.4]) investida(p, ms, aFrente(p, 1.1, lado), aFrente(p, 7, lado), 'garra'); toqueDoEstilo(p, aFrente(p, 4), 2, ms); });
    cadaEtapa(p, 2, (ms) => { feras(p, ms, aFrente(p, 2), 2); });
  },
  ult_fuga_selvagem: (p) => {
    const L = p.conjuraMs;
    ninho(p, L - 300, 900);
    const de = p.origem();
    carga(p, L, de, 6);
    investida(p, L, aFrente(p, 0, 0.7, de), aFrente(p, 6, 0.7, de), 'pena');
    cadaEtapa(p, 2, (ms) => { ondas(p, ms, () => p.origem(), 2.5, 2); chuva(p, ms, p.origem(), 2, 6, 300, { textura: 'folha', estouro: false }); toqueDoEstilo(p, p.origem(), 2, ms); });
  },
  ult_alcateia_protetora: (p) => {
    const L = p.conjuraMs;
    grito(p, L, () => p.origem(), 3);
    toqueDoEstilo(p, p.origem(), 3, L);
    cadaEtapa(p, 1, (ms) => { feras(p, ms, p.origem(), 2); });
    cadaEtapa(p, 2, (ms) => { ninho(p, ms, 1300); coroa(p, ms, p.origem(), 3, 'folha', 8, 1200); });
  },
};
