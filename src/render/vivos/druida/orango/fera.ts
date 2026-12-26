// As formas do Orango (26/12/2026, D-248): o mesmo orangotango, com as poses (poses.ts) e a aura (aura-pecas.ts) de cada
// animal. A Revoada é a exceção: só o bando de miniorangos, sem o corpo grande. A quimera e a Forma Primordial ficam em
// pé (poses-quimera.ts), com o corpo na aura de um animal e as peças de luz do outro.
// Vira clipes por `assar`, como as outras feras (feras-vivas.ts).

import * as THREE from 'three';
import type { Animal } from '../../../../combat/druida/dados';
import { pivo, type Fera } from '../../feras-vivas';
import { asaDeAura, cabecaDeAura, cascoDeAura, caudaDeAura, cintasDeAura, galhadaDeAura, garrasDoPe, haloDe, linguaDeAura, olhosDeSapo, orelhasDeAura, papoDeAura, pataDeAura } from './aura-pecas';
import { Bando } from './bando';
import { MEDIDAS } from './medidas';
import { Esqueleto } from './esqueleto';
import { fumacaDoCorvo } from './fumaca';
import { vestirPele } from './pelagem';
import { JEITOS, poseDoOrango } from './poses';
import { auraDoada, JEITOS_DE_PE } from './poses-quimera';

/** O halo: a casca de luz em volta do tronco e da cabeça (na aura do corpo) e dos membros (na do doador). */
function halos(s: Esqueleto, animal: Animal, dosMembros: Animal): void {
  const em = (nome: string, pai: THREE.Object3D) => pivo(`halo_${nome}`, pai);
  haloDe(em('tronco', s.tronco), animal, 0.2, 0.42, 0.46, 0.38, -0.02);
  haloDe(em('cabeca', s.cabeca), animal, 0.12, 0.27, 0.3, 0.28);
  for (const i of [0, 1] as const) {
    const m = s.bracos[i];
    haloDe(em(`braco${String(i)}`, m.alto), dosMembros, -MEDIDAS.braco * 0.5, 0.2, 0.3, 0.2);
    haloDe(em(`antebraco${String(i)}`, m.baixo), dosMembros, -MEDIDAS.antebraco * 0.6, 0.19, 0.32, 0.19);
    haloDe(em(`coxa${String(i)}`, s.pernas[i].alto), dosMembros, -0.14, 0.2, 0.3, 0.2);
  }
}

/** O par de asas nas costas (`nome` separa as do corpo das doadas). */
function parDeAsas(s: Esqueleto, animal: Animal, escala: number, nome = ''): void {
  for (const [lado, l] of [[-1, 'E'], [1, 'D']] as const) {
    const asa = s.peca(nome ? `${nome}Asa${l}` : `asa${l}`, s.tronco, lado * 0.1, MEDIDAS.tronco - 0.02, -0.2);
    asaDeAura(asa, s.peca(nome ? `${nome}Ponta${l}` : `ponta${l}`, asa, lado * 0.42 * escala, 0.14 * escala, -0.1 * escala), lado, escala, animal);
  }
}

/** As peças de aura de cada corpo, presas nos pivôs que a pose conhece pelo nome. */
const PECAS: Readonly<Record<Animal, (s: Esqueleto) => void>> = {
  urso: (s) => { garras(s, 'urso', 1.15); espirito(s, 'urso', 2.3, 1.2); },
  lobo: (s) => {
    garras(s, 'lobo', 1.1);
    orelhasDeAura(s.peca('orelhas', s.cabeca));
    caudaDeAura(s.peca('cauda', s.bacia, 0, 0.02, -0.16), 'lobo');
    const g = s.peca('presas', s.cabeca, 0, 0.12, 0.08);
    cabecaDeAura(g, 'lobo', 1.22, s.peca('presasQueixo', g));
    espirito(s, 'lobo', 2.1, 1.05);
  },
  falcao: (s) => {
    parDeAsas(s, 'falcao', 1.1);
    for (const i of [0, 1] as const) garrasDoPe(s.peca(`garraPe${i ? 'D' : 'E'}`, s.pernas[i].ponta, 0, -0.02, 0.06));
    cabecaDeAura(s.peca('bico', s.cabeca, 0, 0.1, 0.07), 'falcao', 1.2);
    espirito(s, 'falcao', 1.9, 1.1);
  },
  cervo: (s) => {
    galhadaDeAura(s.peca('galhada', s.cabeca), 0.95);
    for (const i of [0, 1] as const) cascoDeAura(s.peca(`casco${i ? 'D' : 'E'}`, s.bracos[i].ponta));
  },
  sapo: (s) => {
    olhosDeSapo(s.peca('olhos', s.cabeca));
    papoDeAura(s.peca('papo', s.cabeca, 0, -0.03, 0.15));
    linguaDeAura(s.peca('lingua', s.cabeca, 0, 0.04, 0.17));
    espirito(s, 'sapo', 2.4, 0.9);
  },
  tatu: (s) => {
    cintasDeAura(s.peca('cintas', s.tronco));
    caudaDeAura(s.peca('cauda', s.bacia, 0, -0.02, -0.17), 'tatu');
    garras(s, 'tatu', 1.05);
  },
  revoada: (s) => {
    parDeAsas(s, 'revoada', 1);
    for (const i of [0, 1] as const) {
      // A cabeça do corvo sai do punho: a frente dela acompanha os dedos.
      const punho = s.peca(`bico${i ? 'D' : 'E'}`, s.bracos[i].ponta, 0, -0.06, 0), g = new THREE.Group();
      g.rotation.x = Math.PI / 2;
      punho.add(g);
      cabecaDeAura(g, 'revoada', 1.1);
    }
    espirito(s, 'revoada', 2, 1.15);
  },
};

/** A peça de luz que cada doador empresta à quimera (as poses: `auraDoada`). */
const DOADAS: Readonly<Record<Animal, (s: Esqueleto) => void>> = {
  falcao: (s) => { parDeAsas(s, 'falcao', 1, 'doa'); },
  lobo: (s) => { orelhasDeAura(s.peca('doaOrelhas', s.cabeca)); caudaDeAura(s.peca('doaCauda', s.bacia, 0, 0.02, -0.16), 'lobo'); },
  urso: (s) => { for (const i of [0, 1] as const) pataDeAura(s.peca(`doaGarra${i ? 'D' : 'E'}`, s.bracos[i].ponta), 'urso', 1.15); },
  sapo: (s) => { olhosDeSapo(s.peca('doaOlhos', s.cabeca)); papoDeAura(s.peca('doaPapo', s.cabeca, 0, -0.03, 0.15)); },
  tatu: (s) => { cintasDeAura(s.peca('doaCintas', s.tronco)); },
  cervo: (s) => { galhadaDeAura(s.peca('doaGalhada', s.cabeca), 0.95); },
  revoada: () => { /* os miniorangos da ronda (Bando) */ },
};

const garras = (s: Esqueleto, animal: Animal, tamanho: number): void => {
  for (const i of [0, 1] as const) pataDeAura(s.peca(`garra${i ? 'D' : 'E'}`, s.bracos[i].ponta), animal, tamanho);
};

/** O espírito do bicho, enorme, por cima e atrás dele (o rugido, o uivo, o bramido). */
function espirito(s: Esqueleto, animal: Animal, escala: number, y: number): void {
  const g = s.peca('espirito', s.corpo, 0, y, -0.5);
  const queixo = animal === 'urso' || animal === 'lobo' ? s.peca('espiritoQueixo', g) : undefined;
  cabecaDeAura(g, animal, escala, queixo);
}

/** O queixo de uma cabeça de aura gira dentro dela: a escala é só a da cabeça. */
const QUEIXOS = { presasQueixo: 1, espiritoQueixo: 1 } as const;

/** A forma pura do animal: o Orango que o imita; na Revoada, só o bando. */
export function orangoFera(animal: Animal): Fera {
  if (animal === 'revoada') {
    const grupo = new THREE.Group(), bando = new Bando(pivo('raiz', grupo), 'bando');
    return { grupo, animar: (estado, f) => { bando.posar(estado, f); } };
  }
  const s = new Esqueleto();
  vestirPele(s.grupo, animal);
  halos(s, animal, animal);
  PECAS[animal](s);
  return { grupo: s.grupo, animar(estado, f) { const p = poseDoOrango(JEITOS[animal], estado, f); s.aplicar({ ...p, aura: { ...p.aura, ...QUEIXOS } }); } };
}

/** A quimera (o corpo e o doador) e a Forma Primordial (sem doador), em pé. O corpo de corvo leva a fumaça. */
export function orangoQuimera(corpo: Animal, doador: Animal | null): Fera {
  const s = new Esqueleto();
  vestirPele(s.grupo, corpo);
  halos(s, corpo, doador ?? corpo);
  PECAS[corpo](s);
  if (doador) DOADAS[doador](s);
  const ronda = doador === 'revoada' ? new Bando(s.raiz, 'ronda') : null;
  if (corpo === 'revoada') fumacaDoCorvo(s.raiz);
  return {
    grupo: s.grupo,
    animar(estado, f) {
      const p = poseDoOrango(JEITOS_DE_PE[corpo], estado, f);
      const d = doador && estado !== 'morte' ? auraDoada(doador, f) : null;
      s.aplicar({ ...p, aura: { ...p.aura, ...d?.aura, ...QUEIXOS }, giros: { ...p.giros, ...d?.giros } });
      ronda?.posar(estado, f);
    },
  };
}
