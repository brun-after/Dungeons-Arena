// A Lança Errante do Mago (27/12/2026, D-255): forma-se da matéria do elemento junto ao ombro, boia com peso, bebe o elemento
// que lhe dão, gira para o alvo, atravessa um a um vergando a cada batida e no fim se parte. Era uma haste rígida que surgia
// pronta (encantos3d.ts).

import type { EstadoJogo } from '../../../core/estado';
import { DT_MS } from '../../../core/loop';
import type { Lanca } from '../../../combat/mago';
import { entre, sorte } from '../guerreiro/bancada';
import type { MateriaMarcial } from '../guerreiro/materia';
import type { P } from '../../vfx/cena';
import { bater, soltura, type Obra } from './batidas';
import { deixarRastro, perder, reunir, rumoEntre, vestir } from './esteiras';
import { lancaDe, type FeitioDoVoo } from './feitios';
import { Haste, Mola, Rumo, soma, unidade, type P3 } from './fisica';
import { Guia } from './guia';

const TAMANHO = 1.3;
const FORMA_MS = 760;
/** Antes do disparo ela já procura o alvo. */
const MIRA_MS = 520;
const ALTO_DO_VOO = 0.92;
/** Ao lado do dono na tela, fora da coluna da barra de vida. */
const AO_LADO = { x: 0.66, z: -0.66, y: 1.28 };

interface Viva {
  x: FeitioDoVoo;
  haste: Haste;
  rumo: Rumo;
  molas: [Mola, Mola, Mola];
  guia: Guia | null;
  nasceuMs: number;
  giro: number;
  semente: number;
  vitimas: number;
  bebeuMs: number;
  tick: number;
  chao: number;
}

export class LancasErrantes {
  private readonly vivas = new Map<number, Viva>();

  constructor(private readonly o: Obra, private readonly pes: (id: string) => P | undefined) {}

  quadro(estado: EstadoJogo, aVista: (p: P) => boolean, dt: number): void {
    const { f } = this.o, vistas = new Set<number>();
    for (const c of estado.encantos ?? []) {
      if (c.tipo !== 'lanca' || c.ateTick <= estado.tick || !aVista(c)) continue;
      vistas.add(c.id);
      this.uma(estado, c, dt);
    }
    for (const [id, v] of this.vivas) {
      if (vistas.has(id)) continue;
      this.vivas.delete(id);
      f.fitas.largar(`lanca/${id}`);
      if (estado.tick - v.tick < 12) this.partir(v, id);
    }
  }

  private nova(c: Lanca, em: P3, rumo: P3, tick: number): Viva {
    const x = lancaDe(c.elemento, TAMANHO), passou = Math.max(0, tick - c.inicio) * DT_MS;
    return { x, haste: new Haste(soma(em, rumo, x.comprimento * 0.6), rumo, x), rumo: new Rumo(rumo, 70, 11), molas: [new Mola(em.x, 70, 11), new Mola(em.y, 70, 9), new Mola(em.z, 70, 11)], guia: null,
      nasceuMs: this.o.f.agora - passou, giro: 0, semente: sorte(`lanca/${c.id}`), vitimas: c.visitados.length, bebeuMs: -Infinity, tick, chao: 0 };
  }

  private uma(estado: EstadoJogo, c: Lanca, dt: number): void {
    const { f } = this.o, s = f.agora / 1000, dono = this.pes(c.donoId) ?? c, chave = `lanca/${c.id}`;
    const alvoVivo = c.fila.length ? estado.entidades.find((e) => e.id === c.fila[0]) : undefined, alvo = alvoVivo && (this.pes(alvoVivo.id) ?? alvoVivo);
    const falta = (c.disparo - estado.tick) * DT_MS, voando = falta <= 0 && !!alvo;
    const quieta = f.reduzido ? 0 : 1, chao = f.chao(dono.x, dono.y);
    const casa: P3 = { x: dono.x + 0.5 + AO_LADO.x, y: chao + AO_LADO.y + 0.07 * quieta * Math.sin(2.1 * s), z: dono.y + 0.5 + AO_LADO.z };
    const repouso = unidade({ x: 0.5 + 0.08 * quieta * Math.sin(1.3 * s), y: 0.92, z: -0.5 + 0.08 * quieta * Math.cos(1.7 * s) });
    let v = this.vivas.get(c.id);
    if (!v) this.vivas.set(c.id, (v = this.nova(c, casa, repouso, estado.tick)));
    v.tick = estado.tick;
    if (v.x.materia !== c.elemento) this.beber(v, c.elemento, chave);
    const nasce = entre(0, FORMA_MS, f.agora - v.nasceuMs), acesa = Math.max(0, 1 - (f.agora - v.bebeuMs) / 620);
    if (!voando) {
      // Presa a molas: o Mago anda e ela fica para trás, balança e assenta.
      const mira = falta < MIRA_MS && alvo ? rumoEntre(casa, { x: alvo.x + 0.5, y: chao + 0.85, z: alvo.y + 0.5 }) : repouso, tenso = alvo ? entre(MIRA_MS, 0, falta) : 0;
      const recua = soma(casa, mira, -0.34 * tenso);
      const em = { x: v.molas[0].seguir(recua.x, dt), y: v.molas[1].seguir(recua.y, dt), z: v.molas[2].seguir(recua.z, dt) }, d = v.rumo.seguir(mira, dt);
      v.haste.seguir(soma(em, d, v.x.comprimento * 0.6), d, dt);
      v.giro += dt * (1.2 + 9 * (1 - nasce) + 12 * tenso);
      v.chao = chao;
      if (nasce < 1) reunir(this.o, chave, em, chao, v.x, nasce);
      else if (f.vez(`${chave}/respira`, 190)) deixarRastro(this.o, chave, { ...v.x, esteira: 0 }, v.haste, d, 0, chao, v.semente);
      vestir(this.o, v.x, v.haste.nos, v.semente, { nasce, calor: 0.25 + 0.9 * acesa + 0.6 * tenso + (c.manual ? 0.2 : 0), giro: v.giro });
      return;
    }
    const piso = f.chao(c.x, c.y), onde: P3 = { x: c.x + 0.5, y: piso + ALTO_DO_VOO, z: c.y + 0.5 };
    if (!v.guia) {
      const em = { x: v.molas[0].x, y: v.molas[1].x, z: v.molas[2].x };
      v.guia = new Guia(soma(em, v.rumo.d, v.x.comprimento * 0.6));
      v.rumo = new Rumo(v.rumo.d, 420, 30);
      soltura(this.o, em, v.rumo.d, v.x.materia, 1.1, `${chave}/solta`);
      v.haste.sacudir({ x: -v.rumo.d.z, y: 0.3, z: v.rumo.d.x }, 5);
    }
    v.chao = piso;
    const ponta = v.guia.seguir(onde, dt), quer = rumoEntre(ponta, { x: alvo.x + 0.5, y: piso + 0.85, z: alvo.y + 0.5 }, v.rumo.d), rapidez = Math.hypot(v.guia.v.x, v.guia.v.z);
    const d = v.rumo.seguir(rapidez > 1 ? v.guia.rumo(quer) : quer, dt);
    v.haste.seguir(ponta, d, dt);
    v.giro += dt * 9;
    if (c.visitados.length > v.vitimas) {
      v.vitimas = c.visitados.length;
      bater(this.o, { em: { ...ponta }, rumo: d, materia: v.x.materia, forca: 0.95, semente: `${chave}/${v.vitimas}` });
      v.haste.sacudir({ x: -d.z, y: 0.45, z: d.x }, v.vitimas % 2 ? 9 : -9);
    }
    deixarRastro(this.o, chave, v.x, v.haste, d, rapidez, piso, v.semente);
    vestir(this.o, v.x, v.haste.nos, v.semente, { nasce: Math.max(nasce, 0.9), calor: 0.7 + 0.5 * acesa, giro: v.giro });
  }

  /** A lança bebe o elemento novo: ele corre para ela, sobe enrolado no antigo e a toma. */
  private beber(v: Viva, elemento: MateriaMarcial, chave: string): void {
    const { f } = this.o, antes = v.x.materia, meio = v.haste.nos[1];
    v.x = { ...lancaDe(elemento, TAMANHO), liga: antes };
    v.bebeuMs = f.agora;
    const agora = v.x;
    f.eco(700, () => { /* só espera */ });
    if (!meio) return;
    for (let i = 0; i < (f.reduzido ? 4 : 14); i++) {
      const a = sorte(`${chave}/b${i}`) * Math.PI * 2, r = 0.7 + 0.4 * sorte(`${i}/${chave}`), vai = 1000 / 300;
      f.sopros.soltar({ x: meio.x + Math.cos(a) * r, y: meio.y + (i % 5) * 0.2 - 0.4, z: meio.z + Math.sin(a) * r, vx: -Math.cos(a) * r * vai, vy: 0.2, vz: -Math.sin(a) * r * vai, materia: elemento, vidaMs: 300, de: 0.2, ate: 0.06, freio: 0.05, esperaMs: (i % 4) * 40 });
    }
    // Passada a troca, a liga some e ela fica só do novo.
    f.eco(1, () => { if (v.x === agora) v.x = lancaDe(elemento, TAMANHO); }, 620);
    v.haste.sacudir({ x: 0.7, y: 0, z: 0.7 }, 4);
  }

  /** O fim: racha ao meio, os dois pedaços giram e caem comidos. */
  private partir(v: Viva, id: number): void {
    const { f } = this.o, vel = v.guia?.v ?? { x: 0, y: 0, z: 0 }, [a, b, c, d] = v.haste.nos;
    if (!a || !b || !c || !d) return;
    const meio = soma(b, { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z }, 0.5);
    f.sopros.estilhacos(meio.x, meio.y, meio.z, v.x.materia, f.reduzido ? 4 : 12, 2.6);
    f.sopros.rajada(meio.x, meio.y, meio.z, v.x.materia, f.reduzido ? 2 : 6, 0.8, 0.4, 560, 0.8);
    const freada = { x: vel.x * 0.35, y: 0, z: vel.z * 0.35 };
    perder(this.o, { ...v.x, comprimento: v.x.comprimento / 2, fios: 0 }, [a, soma(a, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, 0.6), b, meio], freada, v.chao, v.giro, v.semente, false);
    perder(this.o, { ...v.x, forma: 'estaca', raio: v.x.raio * 0.4, comprimento: v.x.comprimento / 2, fios: 0 }, [meio, c, soma(c, { x: d.x - c.x, y: d.y - c.y, z: d.z - c.z }, 0.5), d], soma(freada, { x: -v.rumo.d.z, y: 0, z: v.rumo.d.x }, 0.8), v.chao, v.giro, sorte(`${id}/cauda`), false);
  }
}
