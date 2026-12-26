// Os miniorangos com asas de fadinha (26/12/2026, D-248). Na Revoada o Orango não tem corpo: ele é o bando, e cada
// passarinho é um miniorango. Quando o corvo é o doador de uma quimera, quatro deles rondam o corpo.

import * as THREE from 'three';
import { ciclo, mat, pivo, suave, type EstadoFera } from '../../feras-vivas';
import { Escultura } from '../escultura';
import { vidroDeFada } from './aura';

/** Quantos são o corpo da Revoada e quantos rondam quando o corvo é o doador. */
const NO_BANDO = 11, NA_RONDA = 4;
const LARANJA = 0xd8621f, CLARO = 0xf08a3a, ROSTO = 0x6a605c;

/** O corpinho: cabeçudo, de barba, com os bracinhos abertos e as perninhas penduradas. */
function corpinho(): THREE.BufferGeometry {
  const a = new Escultura();
  a.volume(LARANJA, 0, 0, 0, 0.044, 0.05, 0.04);
  a.volume(LARANJA, 0, 0.072, 0.008, 0.048, 0.045, 0.046);
  a.volume(ROSTO, 0, 0.068, 0.036, 0.034, 0.032, 0.022);
  a.volume(0x8a7f7a, 0, 0.054, 0.05, 0.022, 0.015, 0.016);
  for (const s of [-1, 1]) {
    a.volume(0x120d0c, s * 0.014, 0.078, 0.055, 0.007, 0.008, 0.005);
    a.arco(CLARO, [s * 0.036, 0.022, 0], [s * 0.08, 0.034, 0.018], [s * 0.1, 0.068, 0.034], 0.015, 0.014, 0.75, 1);
    a.arco(LARANJA, [s * 0.022, -0.035, 0], [s * 0.034, -0.07, 0.01], [s * 0.03, -0.098, -0.008], 0.016, 0.015, 0.7, 1);
    a.arco(CLARO, [s * 0.026, 0.05, 0.034], [s * 0.026, 0.022, 0.046], [s * 0.008, 0.004, 0.044], 0.014, 0.009);
  }
  for (let i = 0; i < 7; i++) {
    const s = Math.sin(i * 2.4), c = Math.cos(i * 2.4);
    a.arco(i % 2 ? CLARO : LARANJA, [s * 0.012, 0.108, c * 0.01], [s * 0.034, 0.122, c * 0.026 - 0.008], [s * 0.05, 0.088, c * 0.03 - 0.026], 0.014, 0.009);
  }
  const g = a.montar(new THREE.Group()).geometry;
  g.scale(1.25, 1.25, 1.25);
  return g;
}

/** Um par de asas de um lado (a de cima, comprida, e a de baixo, redonda), com a raiz na origem. */
function asinha(lado: number): THREE.BufferGeometry {
  const a = new Escultura();
  a.arco(0xffffff, [0, 0, 0], [lado * 0.1, 0.1, -0.012], [lado * 0.17, 0.135, -0.02], 0.036, 0.004, 0.25, 0.12, true);
  a.arco(0xffffff, [0, -0.006, 0], [lado * 0.075, -0.035, -0.01], [lado * 0.115, -0.07, -0.014], 0.027, 0.004, 0.3, 0.12, true);
  return a.montar(new THREE.Group()).geometry;
}

interface Mini { voo: THREE.Group; asas: [THREE.Group, THREE.Group] }

/** O bando inteiro no lugar do corpo (a Revoada), ou a ronda de poucos em volta dele (o corvo como doador). */
export class Bando {
  private readonly minis: Mini[];

  constructor(pai: THREE.Object3D, private readonly papel: 'bando' | 'ronda') {
    // Um corpo e duas asas para todos: só o lugar de cada um muda.
    const pele = mat(0xffffff, { vertexColors: true, roughness: 0.85, emissive: 0x4a1a06, emissiveIntensity: 0.35 });
    const corpo = corpinho(), asas = [asinha(-1), asinha(1)] as const, vidro = vidroDeFada();
    this.minis = Array.from({ length: papel === 'bando' ? NO_BANDO : NA_RONDA }, (_, i) => {
      const voo = pivo(`mini${String(i)}`, pai);
      voo.add(new THREE.Mesh(corpo, pele));
      const par = ([0, 1] as const).map((k) => {
        const g = pivo(`mini${String(i)}asa${k ? 'D' : 'E'}`, voo, 0, 0.035, -0.045);
        g.add(new THREE.Mesh(asas[k], vidro));
        return g;
      }) as [THREE.Group, THREE.Group];
      return { voo, asas: par };
    });
  }

  /** O bando na fração `f` do clipe: cada um no seu lugar, olhando para onde voa, com as asinhas batendo. */
  posar(estado: EstadoFera, f: number): void {
    const n = this.minis.length, volta = f * Math.PI * 2;
    this.minis.forEach((m, i) => {
      const lugar = this.papel === 'ronda' ? ronda(i, n, volta) : noBando(estado, f, i, n);
      // Nenhum do mesmo tamanho: o bando tem os miúdos e os parrudos.
      m.voo.position.set(...lugar.em);
      m.voo.rotation.set(lugar.inclina, lugar.rumo, 0.12 * ciclo(f, i));
      m.voo.scale.setScalar((this.papel === 'ronda' ? 0.85 : 1.55) * (0.88 + 0.16 * Math.sin(i * 4.1)) * lugar.tamanho);
      const bate = estado === 'morte' ? 0.9 : 0.5 + 0.55 * ciclo(f * 8, i * 1.9);
      m.asas[0].rotation.set(0, bate, 0);
      m.asas[1].rotation.set(0, -bate, 0);
    });
  }
}

interface Lugar { em: [number, number, number]; rumo: number; inclina: number; tamanho: number }

const ronda = (i: number, n: number, volta: number): Lugar => {
  const a = volta + i / n * Math.PI * 2;
  return { em: [Math.cos(a) * 0.62, 0.86 + 0.14 * Math.sin(a * 2 + i), Math.sin(a) * 0.62], rumo: -a, inclina: 0.12, tamanho: 1 };
};

/** O bando que é o corpo do Druida: gira frouxo parado, corre em fila, converge no golpe e sobe em espiral. */
function noBando(estado: EstadoFera, f: number, i: number, n: number): Lugar {
  const volta = f * Math.PI * 2, fase = i / n * Math.PI * 2;
  const raio = 0.24 + 0.26 * (0.5 + 0.5 * Math.sin(i * 1.7 + 0.6)), alto = 0.62 + 0.3 * Math.sin(i * 2.3);
  const anel = (a: number, r: number, y: number, z = 0, rumo = -a): Lugar => ({ em: [Math.cos(a) * r, y, Math.sin(a) * r + z], rumo, inclina: 0.12, tamanho: 1 });
  switch (estado) {
    case 'parado': return anel(fase + volta, raio, alto + 0.05 * Math.sin(volta * 2 + i));
    case 'andar': return { ...anel(fase + 0.35 * Math.sin(volta + i), raio * 0.8, alto + 0.05 * Math.sin(volta * 2 + i), 0, 0.3 * Math.cos(volta + i)), inclina: 0.4 };
    // A fila: o bando se estica no rumo da corrida.
    case 'correr': return { em: [0.24 * Math.sin(volta + i), 0.62 + 0.18 * Math.sin(volta * 2 + i * 1.3), 0.5 - i * 0.14], rumo: 0.16 * Math.cos(volta + i), inclina: 0.85, tamanho: 1 };
    case 'golpe': case 'golpe3': {
      // Todos se juntam à frente: no golpe, de frente; no terceiro, caindo de cima.
      const k = f < 0.3 ? 0 : Math.sin(Math.min(1, (f - 0.3) / 0.5) * Math.PI), sobe = estado === 'golpe3' ? (f < 0.3 ? suave(f / 0.3) : Math.max(0, 1 - (f - 0.3) / 0.15)) : 0;
      const a = fase + volta;
      return { ...anel(a, raio * (1 - 0.55 * k) * (1 - 0.3 * sobe), alto * (1 - k) + (0.48 + 0.12 * Math.sin(i * 2.6)) * k + 0.55 * sobe, 0.66 * k, -a * (1 - Math.max(k, sobe))), inclina: 0.12 + 0.8 * k };
    }
    // O redemoinho largo.
    case 'golpe2': { const k = Math.sin(f * Math.PI); return anel(fase + volta * 3, raio + (0.72 - raio) * k, alto * (1 - k) + (0.46 + 0.06 * Math.sin(i * 3)) * k); }
    case 'conjurar': return anel(fase + volta * 2, 0.42, 0.3 + i / n * 0.95);
    case 'morte': { const t = suave(f); return { ...anel(fase + 0.6 * t, raio + 0.4 * t, alto * (1 - t) + 0.07 * t), inclina: 1.3 * t }; }
  }
}
