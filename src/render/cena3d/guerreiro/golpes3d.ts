// As skills de classe do Guerreiro nas três posturas (26/12/2026, D-254). A Ofensiva corta e arrebenta, a Defensiva ergue
// escudos e a Técnica puxa, vira e devolve; com o Frenesi, a ira entra no meio e tudo cresce. Lê os campos e o golpe do
// estado (combat/guerreiro/campos.ts): o que dura segue o campo, e o que é um instante vira um eco com o tempo dele.

import * as THREE from 'three';
import type { EstadoJogo } from '../../../core/estado';
import { DT_MS } from '../../../core/loop';
import type { CampoMarcial, EstadoGuerreiro } from '../../../combat/guerreiro/estado';
import type { Entidade } from '../../../entities/entidade';
import { VETOR_DIR } from '../../../world/movimento';
import type { P } from '../../vfx/cena';
import type { MateriaMarcial } from './materia';
import { entre, solta, sorte, type Oficina } from './oficina';
import type { CorpoNoMundo } from './posturas3d';

const VOLTA = Math.PI * 2;
const OITO = Object.values(VETOR_DIR);
/** O plano da tela, para os talhos que se cruzam de frente para quem joga. */
const DIREITA = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
const ALTO = new THREE.Vector3(0, 1, 0);

/** Um campo na tela: o lugar no mundo, o chão, quanto já durou e de que é feito. */
interface Lance {
  c: CampoMarcial; id: string; chave: string;
  x: number; z: number; chao: number;
  ms: number; dura: number; s: number;
  materia: MateriaMarcial; forte: boolean;
}

export class Golpes3d {
  private readonly rumos = new Map<string, number>();
  private readonly condenados = new Map<string, { x: number; z: number; chao: number; materia: MateriaMarcial; s: number; visto: number; alvo: string }>();
  private readonly p = new THREE.Vector3();

  constructor(private readonly f: Oficina, private readonly corpo: CorpoNoMundo) {}

  /** O golpe do momento (o talho do Desafio, o avanço da Investida, a ira que se solta). */
  golpe(e: Entidade, pes: P, tick: number): void {
    const v = e.guerreiro?.visual, { f } = this;
    if (!v || tick >= v.ate) return;
    const chave = `v/${e.id}/${v.inicio}`, ms = (tick - v.inicio) * DT_MS, nova = ms < 300 && f.primeira(chave), chao = f.chao(pes.x, pes.y);
    if (v.frenesi && nova) this.ira(pes.x + 0.5, chao, pes.y + 0.5, sorte(chave));
    if (v.id === 'desafio' && nova) this.sentenca(v);
    if (v.id !== 'investida_de_escudo') return;
    if (nova) {
      const [ox, oy] = VETOR_DIR[e.olhando ?? 'S'], perto = Math.hypot(v.x - pes.x, v.y - pes.y) < 0.3;
      this.rumos.set(e.id, perto ? Math.atan2(oy, ox) : Math.atan2(Math.sign(Math.round(v.y - pes.y)), Math.sign(Math.round(v.x - pes.x))));
      f.sopros.rajada(pes.x + 0.5, chao + 0.15, pes.y + 0.5, 'terra', 7, 1.4, 0.55, 600, 0.6);
    }
    if (ms < 460) this.avanco(e, v, pes, chao, ms, this.rumos.get(e.id) ?? 0, sorte(chave));
  }

  campo(e: Entidade, g: EstadoGuerreiro, c: CampoMarcial, pes: P | undefined, estado: EstadoJogo): void {
    const { tick } = estado, { f } = this;
    if (c.ate <= tick) return;
    const segue = c.tipo === 'giro' || (c.tipo === 'corte' && g.visual?.id === 'investida_de_escudo' && g.visual.inicio === c.inicio);
    const onde = (segue && pes) || (c.tipo === 'decreto' && c.alvo && this.corpo.pes(c.alvo)) || c;
    const chave = `${c.tipo}/${e.id}/${c.inicio}/${c.alvo ?? (segue ? '' : `${c.x},${c.y}`)}`;
    const l: Lance = { c, id: e.id, chave, x: onde.x + 0.5, z: onde.y + 0.5, chao: f.chao(onde.x, onde.y), ms: (tick - c.inicio) * DT_MS, dura: (c.ate - c.inicio) * DT_MS, s: sorte(chave),
      materia: c.aura, forte: !!c.golpe?.frenesi };
    const p = c.golpe?.postura ?? 0;
    switch (c.tipo) {
      case 'giro': if (p === 1) this.fortaleza(l); else if (p === 2) this.vortice(l, e); else this.tormenta(l); break;
      case 'corte': if (p === 1) this.contencao(l, !segue); else if (p === 2) this.reversao(l); else this.devastador(l); break;
      case 'onda': if (p === 1) this.guardiao(l); else if (p === 2) this.ruptura(l); else this.grito(l); break;
      case 'fenda': this.fratura(l); break;
      case 'bastiao': this.bastiao(l); break;
      case 'abalo': this.abalo(l); break;
      case 'parede': case 'pilar': this.placa(l); break;
      case 'decreto': this.decreto(l, estado); break;
      case 'impacto': this.impacto(l); break;
      case 'reflexo': this.reflexo(l); break;
      case 'trilha': this.trilha(l); break;
    }
  }

  /** O condenado que sumiu com o decreto: a espada desce. */
  terminar(estado: EstadoJogo): void {
    const { f } = this;
    for (const [chave, d] of this.condenados) {
      if (d.visto === f.agora) continue;
      this.condenados.delete(chave);
      const a = estado.entidades.find((x) => x.id === d.alvo);
      if (a && a.hp > 0) continue;
      f.eco(420, (t) => {
        const cai = entre(0, 0.35, t);
        f.laminas.suspender(d.x, d.chao + 1.55 * (1 - cai) + 0.12, d.z, 0.4, 1.5, d.materia, 1 - entre(0.55, 1, t), d.s);
      });
      f.eco(1500, (t) => { f.rachaduras.por({ chave: 'queda/' + chave, x: d.x - 0.5, y: d.z - 0.5, raio: 1.1, materia: d.materia, semente: d.s, abriu: solta(t * 6), brasa: 1 - entre(0.1, 0.7, t), alfa: 1 - entre(0.55, 1, t) }); }, 140);
      f.eco(1, () => { f.estouro(d.x, d.chao + 0.3, d.z, d.materia, 1.1); }, 140);
    }
  }

  // ---- A ira e os golpes de um instante ----

  /** O Frenesi gasto: a ira corre para dentro do corpo e arrebenta. */
  private ira(x: number, chao: number, z: number, s: number): void {
    const { f } = this;
    for (let i = 0; i < (f.reduzido ? 6 : 16); i++) {
      const a = i * 2.399 + s * 6, r = 1.1 + 0.7 * f.sopros.acaso();
      f.sopros.soltar({ x: x + Math.cos(a) * r, y: chao + 0.15 + 0.9 * f.sopros.acaso(), z: z + Math.sin(a) * r, vx: -Math.cos(a) * r * 4.6, vy: 0.3, vz: -Math.sin(a) * r * 4.6, materia: 'ira', vidaMs: 300, de: 0.55, ate: 0.2, freio: 2 });
    }
    f.eco(440, (t) => {
      f.arcos.crista(x, chao + 0.03, z, 0.3 + 1.7 * solta(t), 0.95 - 0.6 * t, 'ira', 0.95, t, s);
      f.arcos.crista(x, chao + 0.35, z, 0.25 + 1.1 * solta(t), 0.6 - 0.3 * t, 'ira', 0.7, t, s + 0.4);
    }, 150);
    f.eco(1, () => {
      f.sopros.rajada(x, chao + 0.6, z, 'ira', f.reduzido ? 4 : 10, 2.4, 0.8, 640);
      f.sopros.estilhacos(x, chao + 0.6, z, 'ira', f.reduzido ? 4 : 12, 3.1);
    }, 150);
  }

  /** Um talho de frente para a tela, que passa pelo ponto na inclinação `giro`. */
  private talho(x: number, y: number, z: number, giro: number, tamanho: number, materia: MateriaMarcial, s: number, espera = 0): void {
    const { f } = this, a = DIREITA.clone().multiplyScalar(Math.cos(giro)).addScaledVector(ALTO, Math.sin(giro)), b = ALTO.clone().multiplyScalar(Math.cos(giro)).addScaledVector(DIREITA, -Math.sin(giro));
    const r = tamanho * 1.15, cx = x - a.x * r, cy = y - a.y * r, cz = z - a.z * r;
    f.eco(430, (t) => { f.arcos.por({ x: cx, y: cy, z: cz, materia, semente: s, de: -0.75, abre: 1.5 * solta(t * 3.4), raioCauda: r * 0.97, raioPonta: r * 1.02, largura: 0.36 * tamanho, ergue: 0.02, alfa: 1, fase: entre(0.2, 1, t), eixoA: a, eixoB: b, calor: 1.15 }); }, espera);
  }

  /** O Desafio: a carnificina em cruz, o escudo que carimba ou o talho que marca. */
  private sentenca(v: NonNullable<EstadoGuerreiro['visual']>): void {
    const { f } = this, x = v.x + 0.5, z = v.y + 0.5, chao = f.chao(v.x, v.y), y = chao + 0.7, s = sorte(`${v.inicio}/${v.x}`), t = v.frenesi ? 1.75 : 1.3;
    if (v.postura === 1) {
      f.eco(720, (k) => {
        const cai = entre(0, 0.24, k), some = 1 - entre(0.62, 1, k);
        f.escudos.por({ x: x + 0.3, y: y + 0.15 + 1.1 * (1 - cai), z: z + 0.3, rumo: Math.PI / 4, largura: 0.95 * t, altura: 1.2 * t, materia: v.aura, alfa: some * entre(0, 0.12, k), semente: s, deita: 0.28 * (1 - cai), curva: 0.6, clarao: entre(0.16, 0.26, k) * (1 - entre(0.3, 0.75, k)) });
      });
      f.eco(1, () => { f.estouro(x, chao + 0.25, z, v.aura, v.frenesi ? 1.8 : 1.2); f.pedras(v.x, v.y, v.aura, 6, 1); }, 170);
      return;
    }
    this.talho(x, y, z, 0.8, t, v.aura, s);
    if (v.postura === 0) {
      this.talho(x, y, z, Math.PI - 0.8, t, v.frenesi ? 'ira' : v.aura, s + 0.31, 95);
      if (v.frenesi) this.talho(x, y, z, 0.05, t * 1.15, v.aura, s + 0.62, 190);
    }
    f.eco(1, () => { f.sopros.estilhacos(x, y, z, v.aura, f.reduzido ? 5 : 13, 3); f.sopros.rajada(x, y, z, v.frenesi ? 'ira' : v.aura, 6, 1.5, 0.6, 520); }, v.postura === 0 ? 110 : 60);
  }

  /** A Investida: a Ofensiva abre o ar em asas, a Defensiva leva a muralha à frente e a Técnica avança em garra. */
  private avanco(e: Entidade, v: NonNullable<EstadoGuerreiro['visual']>, pes: P, chao: number, ms: number, ang: number, s: number): void {
    const { f } = this, x = pes.x + 0.5, z = pes.y + 0.5, dx = Math.cos(ang), dz = Math.sin(ang), alfa = entre(0, 70, ms) * (1 - entre(300, 460, ms)), k = v.frenesi ? 1.35 : 1, fase = 0.1 + 0.6 * entre(260, 460, ms);
    const materias: readonly MateriaMarcial[] = v.frenesi ? [v.aura, 'ira'] : [v.aura];
    for (const [i, materia] of materias.entries()) for (const lado of [-1, 1]) {
      const base = { x: x + dx * 0.2, y: chao + 0.18 + i * 0.32, z: z + dz * 0.2, materia, semente: s + i * 0.3 + lado * 0.1, alfa, fase, calor: 1.1 };
      if (v.postura === 0) f.arcos.por({ ...base, de: ang + lado * 2.5, abre: -lado * 2.45, raioCauda: 1.25 * k, raioPonta: 0.62 * k, largura: 0.46 * k, ergue: 0.3, altoCauda: -0.05, altoPonta: 0.22 });
      if (v.postura === 2) f.arcos.por({ ...base, de: ang + lado * 2.7, abre: -lado * 2.2, raioCauda: 0.45 * k, raioPonta: 0.98 * k, largura: 0.34 * k, ergue: 0.24, altoCauda: 0.3, altoPonta: 0.1 });
    }
    if (v.postura === 1 && !v.frenesi) for (let i = -1; i <= 1; i++) this.escudoNoArco(x, z, chao + 0.55, ang + i * 0.62, 0.78, 0.56, 0.86, v.aura, alfa, s + i * 0.2);
    if (ms < 330 && f.vez(`avanco/${e.id}`, 24)) {
      const lado = f.sopros.acaso() - 0.5;
      f.sopros.soltar({ x: x - dx * 0.2 - dz * lado * 0.6, y: chao + 0.15 + 0.8 * f.sopros.acaso(), z: z - dz * 0.2 + dx * lado * 0.6, vx: -dx * 0.8 - dz * lado, vz: -dz * 0.8 + dx * lado, materia: v.aura, vidaMs: 460, de: 0.25, ate: 0.6 * k, alfa: 0.8 });
      f.sopros.soltar({ x, y: chao + 0.06, z, vx: -dx + lado, vy: 0.3, vz: -dz - lado, materia: 'terra', vidaMs: 700, de: 0.25, ate: 0.75, alfa: 0.5 });
    }
    for (const [i, osso] of ['upperarm_l', 'upperarm_r', 'spine_03'].entries()) {
      const p = this.corpo.osso(e.id, osso, this.p);
      if (p) f.fitas.puxar(`${e.id}/avanco${v.inicio}/${osso}`, p, i === 2 && v.frenesi ? 'ira' : v.aura, 0.13 * k, 720, (s + i * 0.2) % 1);
    }
  }

  // ---- Redemoinho ----

  /** Tormenta de Aço: as lâminas de matéria rodam em alturas diferentes; com a ira, abrem até rebentar para fora. */
  private tormenta(l: Lance): void {
    const { f } = this, n = f.reduzido ? 2 : l.forte ? 6 : 4, entra = entre(0, 90, l.ms), sai = entre(l.dura - 260, l.dura, l.ms), R = l.c.raio + 0.35 + (l.forte ? 2 * entre(180, 760, l.ms) : 0);
    for (let i = 0; i < n; i++) {
      const alto = n > 1 ? i / (n - 1) : 0.5, r = R * (0.72 + 0.28 * Math.sin(1 + i * 2.1));
      f.arcos.por({ x: l.x, y: l.chao + 0.2 + 0.85 * alto, z: l.z, materia: l.forte && i % 3 === 1 ? 'ira' : l.materia, semente: l.s + i * 0.17, de: l.s * 6 + i * 2.399 + l.ms * 0.0135 * (1 + 0.12 * (i % 3)), abre: 2.9,
        raioCauda: r * 0.8, raioPonta: r, largura: 0.55 + 0.18 * r, ergue: 0.34, altoCauda: -0.12, altoPonta: 0.08, alfa: entra * (1 - sai), fase: 0.1 + 0.6 * sai, calor: 1.1 });
    }
    if (f.vez(l.chave + '/s', 30)) {
      const a = f.sopros.acaso() * VOLTA, r = R * (0.6 + 0.4 * f.sopros.acaso());
      f.sopros.soltar({ x: l.x + Math.cos(a) * r, y: l.chao + 0.2 + 0.8 * f.sopros.acaso(), z: l.z + Math.sin(a) * r, vx: -Math.sin(a) * 2.8 + Math.cos(a), vz: Math.cos(a) * 2.8 + Math.sin(a), materia: l.materia, vidaMs: 420, de: 0.2, ate: 0.55, alfa: 0.75 });
      f.sopros.estilhacos(l.x + Math.cos(a) * r, l.chao + 0.5, l.z + Math.sin(a) * r, l.materia, 1, 2.4, { x: -Math.sin(a), y: Math.cos(a) });
    }
    if (f.vez(l.chave + '/p', 70)) f.sopros.rajada(l.x, l.chao + 0.08, l.z, 'terra', 2, 1 + R, 0.6, 620, 0.42);
    if (l.forte && l.ms > 840 && f.primeira(l.chave + '/fim')) {
      const { x, z, chao, materia, s } = l, fim = l.c.raio + 3.3;
      f.eco(520, (t) => {
        f.arcos.crista(x, chao + 0.03, z, l.c.raio + (fim - l.c.raio) * solta(t), 1 - 0.55 * t, materia, 1, t, s);
        f.arcos.crista(x, chao + 0.03, z, (l.c.raio + (fim - l.c.raio) * solta(t)) * 0.86, 1.25 - 0.8 * t, 'ira', 0.75, t, s + 0.5);
      });
      f.pedras(x - 0.5, z - 0.5, materia, 12, 1.7);
    }
  }

  private escudoNoArco(x: number, z: number, y: number, a: number, r: number, largura: number, altura: number, materia: MateriaMarcial, alfa: number, semente: number, formado = 1, clarao = 0, deita = 0.05): void {
    this.f.escudos.por({ x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r, rumo: a, largura, altura, materia, alfa, semente, deita, formado, clarao, curva: 0.7 });
  }

  /** Fortaleza Giratória: a roda de escudos, com o rastro de cada um; com a ira, uma segunda roda ao contrário. */
  private fortaleza(l: Lance): void {
    const { f } = this, entra = entre(0, 130, l.ms), sai = 1 - entre(l.dura - 220, l.dura, l.ms), giro = l.s * 6 + l.ms * 0.0088, n = 5;
    const r = Math.max(0.95, l.c.raio * 0.62 + 0.35);
    for (let i = 0; i < n; i++) {
      const a = giro + (i * VOLTA) / n;
      this.escudoNoArco(l.x, l.z, l.chao + 0.55, a, r, 0.62, 0.88, l.materia, 0.95 * sai, l.s + i * 0.13, entra);
      if (!f.reduzido) for (let k = 1; k <= 2; k++) this.escudoNoArco(l.x, l.z, l.chao + 0.55, a - k * 0.21, r, 0.62, 0.88, l.materia, (0.3 / k) * sai, l.s + i * 0.13, entra);
      if (l.forte) this.escudoNoArco(l.x, l.z, l.chao + 0.95, -giro * 1.15 + (i * VOLTA) / n, r + 0.52, 0.5, 0.68, i % 2 ? 'ira' : l.materia, 0.85 * sai, l.s + 0.5 + i * 0.11, entra);
    }
    f.arcos.por({ x: l.x, y: l.chao + 0.12, z: l.z, materia: l.materia, semente: l.s, de: giro - 3, abre: 3.4, raioCauda: r + 0.1, raioPonta: r + 0.2, largura: 0.3, ergue: 0.08, alfa: 0.7 * entra * sai, fase: 0.15 });
    if (f.vez(l.chave + '/p', 95)) f.sopros.rajada(l.x, l.chao + 0.08, l.z, 'terra', 2, 1.2, 0.5, 560, 0.4);
  }

  /** Vórtice: o ar e a matéria caem para dentro em espiral; com a ira, o que juntou sai todo para onde ele olha. */
  private vortice(l: Lance, e: Entidade): void {
    const { f } = this, entra = entre(0, 140, l.ms), sai = 1 - entre(l.dura - 200, l.dura, l.ms), R = l.c.raio + 2.2, n = f.reduzido ? 2 : 5, [ox, oy] = VETOR_DIR[e.olhando ?? 'S'], norma = Math.hypot(ox, oy) || 1;
    for (let i = 0; i < n; i++) {
      const fecha = (l.ms * 0.0011 + i * 0.41 + l.s) % 1, vida = Math.sin(Math.PI * fecha);
      f.arcos.por({ x: l.x, y: l.chao + 0.08, z: l.z, materia: l.forte && i === 2 ? 'ira' : l.materia, semente: l.s + i * 0.21, de: l.s * 6 + i * 1.257 + l.ms * 0.0085, abre: 3.3, raioCauda: R * (1.02 - 0.55 * fecha), raioPonta: 0.42 + R * 0.24 * (1 - fecha),
        largura: 0.95, ergue: 0.42, altoCauda: 0, altoPonta: 0.3 + 0.6 * fecha, alfa: entra * sai * Math.min(1, vida * 1.5), fase: 0.16 });
    }
    if (f.vez(l.chave + '/s', 22)) {
      const a = f.sopros.acaso() * VOLTA, r = R * (0.75 + 0.35 * f.sopros.acaso());
      f.sopros.soltar({ x: l.x + Math.cos(a) * r, y: l.chao + 0.12 + 0.35 * f.sopros.acaso(), z: l.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.9 - Math.sin(a) * 2.6, vy: 0.5, vz: -Math.sin(a) * r * 1.9 + Math.cos(a) * 2.6, materia: f.sopros.acaso() < 0.3 ? 'terra' : l.materia, vidaMs: 620, de: 0.5, ate: 0.2, alfa: 0.7, freio: 1.1 });
    }
    if (!l.forte) return;
    // Para onde ele vai atirar: a matéria já corre nesse rumo antes do golpe.
    if (l.ms < 900 && f.vez(l.chave + '/m', 60)) f.sopros.soltar({ x: l.x + (ox / norma) * 0.7, y: l.chao + 0.3, z: l.z + (oy / norma) * 0.7, vx: (ox / norma) * 5, vz: (oy / norma) * 5, materia: 'ira', vidaMs: 420, de: 0.22, ate: 0.42, alfa: 0.6, freio: 1.8 });
    if (l.ms <= 940 || !f.primeira(l.chave + '/fim')) return;
    const { x, z, chao, materia, s } = l, ang = Math.atan2(oy, ox);
    f.eco(480, (t) => {
      for (let i = 0; i < 3; i++) f.arcos.por({ x: x + (ox / norma) * (0.4 + 3.6 * solta(t) - i * 0.5), y: chao + 0.08, z: z + (oy / norma) * (0.4 + 3.6 * solta(t) - i * 0.5), materia: i === 1 ? 'ira' : materia, semente: s + i * 0.2, de: ang - 1.3, abre: 2.6, raioCauda: 0.7, raioPonta: 0.7,
        largura: 0.12, ergue: 1.05 - i * 0.2, alfa: 1 - i * 0.25, fase: t, anel: 'trecho', calor: 1.15 });
    });
    f.sopros.estilhacos(x, chao + 0.5, z, materia, 12, 4.2, { x: ox, y: oy });
  }

  // ---- Lâmina em Brasa ----

  /** O plano de um corte largo na frente dele, um pouco inclinado. */
  private planoDoCorte(ang: number, inclina: number): { eixoA: THREE.Vector3; eixoB: THREE.Vector3 } {
    return { eixoA: new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), eixoB: new THREE.Vector3(-Math.sin(ang) * Math.cos(inclina), Math.sin(inclina), Math.cos(ang) * Math.cos(inclina)) };
  }

  /** Corte Devastador: uma lâmina larga que varre a frente e segue andando enquanto se rasga. */
  private devastador(l: Lance): void {
    const { f } = this;
    if (!f.primeira(l.chave)) return;
    const { x, z, chao, materia, s, forte } = l, ang = Math.atan2(l.c.dy ?? 0, l.c.dx ?? 1), R = l.c.raio + 0.55, n = forte ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const lado = i % 2 ? -1 : 1, plano = this.planoDoCorte(ang, 0.2 * lado), r0 = R * (1 - i * 0.16);
      f.eco(560, (t) => {
        const corre = 0.35 * R * entre(0.25, 1, t);
        f.arcos.por({ x, y: chao + 0.55 + i * 0.12, z, materia: i === 1 ? 'ira' : materia, semente: s + i * 0.23, de: -1.45 * lado, abre: 2.9 * lado * solta(t * 3.1), raioCauda: r0 * 0.7 + corre, raioPonta: r0 + corre, largura: 0.42 + 0.17 * R, ergue: 0.1, alfa: 1, fase: entre(0.24, 1, t), calor: 1.2, ...plano });
      }, i * 85);
    }
    const m = f.reduzido ? 5 : Math.round(9 + 4 * R);
    for (let i = 0; i < m; i++) {
      const a = ang - 1.3 + (2.6 * i) / (m - 1), r = R * (0.65 + 0.4 * f.sopros.acaso()), cx = Math.cos(a), cz = Math.sin(a);
      f.sopros.soltar({ x: x + cx * r, y: chao + 0.45 + 0.35 * f.sopros.acaso(), z: z + cz * r, vx: cx * 1.7 - cz * 1.6, vz: cz * 1.7 + cx * 1.6, materia: forte && i % 3 === 0 ? 'ira' : materia, vidaMs: 560, de: 0.25, ate: 0.62 + 0.08 * R, esperaMs: 25 + (130 * i) / m, freio: 2.4 });
    }
    f.eco(1, () => { f.sopros.estilhacos(x + Math.cos(ang) * R * 0.8, chao + 0.55, z + Math.sin(ang) * R * 0.8, materia, f.reduzido ? 4 : 12, 3.4, { x: Math.cos(ang), y: Math.sin(ang) }); }, 110);
  }

  /** Corte de Contenção: o talho curto levanta uma fileira de escudos, que com a ira fica de guarda. */
  private contencao(l: Lance, comTalho: boolean): void {
    const { f } = this, ang = Math.atan2(l.c.dy ?? 0, l.c.dx ?? 1), sai = 1 - entre(l.dura - 260, l.dura, l.ms), longa = l.dura > 1500, n = longa ? 7 : comTalho ? 5 : 3, abre = longa ? 1.3 : comTalho ? 1.1 : 0.62, r = longa ? 1.35 : 0.95;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, formado = entre(Math.abs(u) * 90, 170 + Math.abs(u) * 90, l.ms), meio = 1 - Math.abs(u);
      this.escudoNoArco(l.x, l.z, l.chao + 0.5 + 0.1 * meio, ang + u * abre, r, 0.6 + 0.12 * meio, 0.88 + 0.24 * meio, longa && i % 2 ? 'ira' : l.materia, 0.95 * sai, l.s + i * 0.13, formado, 1 - entre(60, 420, l.ms));
    }
    if (longa && f.vez(l.chave + '/s', 140)) {
      const a = ang + (f.sopros.acaso() * 2 - 1) * abre;
      f.sopros.soltar({ x: l.x + Math.cos(a) * r, y: l.chao + 0.25, z: l.z + Math.sin(a) * r, materia: l.materia, vidaMs: 800, de: 0.2, ate: 0.5, alfa: 0.45 });
    }
    if (!comTalho || !f.primeira(l.chave)) return;
    const { x, z, chao, materia, s } = l, plano = this.planoDoCorte(ang, 0.12);
    f.eco(380, (t) => { f.arcos.por({ x, y: chao + 0.5, z, materia, semente: s, de: -1.3, abre: 2.6 * solta(t * 3), raioCauda: 0.9, raioPonta: 1.25, largura: 0.42, ergue: 0.08, alfa: 0.9, fase: entre(0.2, 1, t), ...plano }); });
    f.sopros.rajada(x + Math.cos(ang), chao + 0.1, z + Math.sin(ang), 'terra', 5, 1, 0.5, 560, 0.5);
  }

  /** Corte de Reversão: a lâmina vai e, no mesmo caminho, volta. */
  private reversao(l: Lance): void {
    const { f } = this;
    if (!f.primeira(l.chave)) return;
    const { x, z, chao, materia, s, forte } = l, ang = Math.atan2(l.c.dy ?? 0, l.c.dx ?? 1), R = l.c.raio + 0.5, ida = this.planoDoCorte(ang, 0.16), volta = this.planoDoCorte(ang, -0.1);
    const comum = { x, z, largura: 0.36 + 0.14 * R, ergue: 0.1, alfa: 1, calor: 1.1 };
    f.eco(430, (t) => { f.arcos.por({ ...comum, y: chao + 0.5, materia, semente: s, de: -1.4, abre: 2.8 * solta(t * 2.6), raioCauda: R * 0.72, raioPonta: R, fase: entre(0.26, 1, t), ...ida }); });
    f.eco(620, (t) => {
      const fecha = entre(0.3, 1, t);
      f.arcos.por({ ...comum, y: chao + 0.62, materia: forte ? 'ira' : materia, semente: s + 0.4, de: 1.4, abre: -2.8 * solta(t * 2.4), raioCauda: R * (1.15 - 0.55 * fecha), raioPonta: R * (1.1 - 0.75 * fecha), fase: entre(0.3, 1, t), ...volta });
      if (forte) f.arcos.por({ ...comum, y: chao + 0.4, materia, semente: s + 0.7, de: 1.1, abre: -2.6 * solta(t * 2.1), raioCauda: R * (1.45 - 0.6 * fecha), raioPonta: R * (1.3 - 0.8 * fecha), fase: entre(0.3, 1, t), ...volta });
    }, 290);
    const m = f.reduzido ? 5 : 14;
    for (let i = 0; i < m; i++) {
      const a = ang + 1.3 - (2.6 * i) / (m - 1), r = R * (0.9 + 0.35 * f.sopros.acaso()), cx = Math.cos(a), cz = Math.sin(a);
      f.sopros.soltar({ x: x + cx * r, y: chao + 0.45 + 0.3 * f.sopros.acaso(), z: z + cz * r, vx: -cx * 2.6 + cz * 1.4, vz: -cz * 2.6 - cx * 1.4, materia, vidaMs: 520, de: 0.45, ate: 0.24, esperaMs: 310 + (130 * i) / m, freio: 1.6 });
    }
  }

  // ---- Brado ----

  /** Grito de Guerra: a voz rebenta em volta dele, em cristas que sobem. */
  private grito(l: Lance): void {
    const { f } = this;
    if (!f.primeira(l.chave)) return;
    const { x, z, chao, materia, s, forte } = l, R = l.c.raio + 0.55;
    for (let i = 0; i < (forte ? 3 : 2); i++) f.eco(640, (t) => {
      f.arcos.crista(x, chao + 0.03, z, 0.35 + (R - 0.35) * solta(t * 1.15), (1.25 - i * 0.2) * (1 - 0.6 * t), forte && i === 1 ? 'ira' : materia, 1 - i * 0.2, t, s + i * 0.31);
    }, i * 110);
    f.sopros.rajada(x, chao + 0.9, z, materia, f.reduzido ? 5 : 12, 2.6, 0.7, 700, 0.85);
    f.sopros.rajada(x, chao + 0.1, z, 'terra', f.reduzido ? 3 : 8, 2.4, 0.8, 800, 0.5);
    f.sopros.estilhacos(x, chao + 0.8, z, forte ? 'ira' : materia, f.reduzido ? 4 : 10, 3);
  }

  /** Bradar do Guardião: os escudos sobem do chão numa roda que se abre. */
  private guardiao(l: Lance): void {
    const { f } = this;
    if (!f.primeira(l.chave)) return;
    const { x, z, chao, materia, s, forte } = l, R = l.c.raio + 0.4, n = Math.min(16, Math.round((VOLTA * R) / (forte ? 0.95 : 1.25)));
    f.eco(1050, (t) => {
      const r = 0.55 + (R - 0.55) * solta(t * 1.5), sai = 1 - entre(0.62, 1, t);
      for (let i = 0; i < n; i++) {
        const a = s * 6 + (i * VOLTA) / n + 0.35 * solta(t), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        this.escudoNoArco(x, z, f.chao(px - 0.5, pz - 0.5) + 0.1 + 0.55 * entre(0, 0.4, t), a, r, 0.72, 1.02, forte && i % 2 ? 'ira' : materia, 0.95 * sai, s + i * 0.09, entre(0, 0.22, t), 1 - entre(0.1, 0.5, t), -0.12);
      }
      f.arcos.crista(x, chao + 0.03, z, r + 0.12, 0.5 * (1 - 0.5 * t), materia, 0.8, t, s);
    });
    f.sopros.rajada(x, chao + 0.15, z, 'terra', f.reduzido ? 3 : 8, 2, 0.7, 760, 0.5);
  }

  /** Ruptura Sonora: anéis de ar batido, um atrás do outro, a meia altura. */
  private ruptura(l: Lance): void {
    const { f } = this;
    if (!f.primeira(l.chave)) return;
    const { x, z, chao, materia, s, forte } = l, R = l.c.raio + 0.6;
    for (let i = 0; i < 3; i++) {
      const fim = R + (forte ? i : 0);
      f.eco(500, (t) => {
        const r = 0.3 + (fim - 0.3) * solta(t);
        f.arcos.crista(x, chao + 0.62 - 0.2 * t, z, r, 0.34, forte && i === 1 ? 'ira' : materia, 1, t, s + i * 0.27);
        f.arcos.crista(x, chao + 0.03, z, r * 0.94, 0.42 * (1 - 0.4 * t), materia, 0.7, t, s + 0.5 + i * 0.27);
      }, i * (forte ? 340 : 120));
      f.eco(1, () => { f.sopros.rajada(x, chao + 0.8, z, materia, f.reduzido ? 3 : 7, 3, 0.5, 460, 0.7); }, i * (forte ? 340 : 120));
    }
  }

  // ---- Salto Esmagador ----

  /** Fratura: o chão racha nas oito direções e a matéria sobe das fendas, uma casa por vez. */
  private fratura(l: Lance): void {
    const { f } = this;
    if (!f.primeira(l.chave)) return;
    const { x, z, chao, materia, s, forte, chave } = l, casas = l.c.raio + 1, raio = casas + 0.35;
    f.eco(2700, (t, ms) => { f.rachaduras.por({ chave, x: x - 0.5, y: z - 0.5, raio, materia, semente: s, certas: true, abriu: 0.35 + 0.65 * entre(0, 260 * casas, ms), brasa: 1 - 0.85 * entre(0.35, 0.95, t), alfa: 1 - entre(0.62, 1, t) }); });
    for (let i = 1; i <= casas; i++) for (const [dx, dy] of OITO) {
      if (f.reduzido && dx && dy) continue;
      const cx = x + dx * i, cz = z + dy * i, h = f.chao(cx - 0.5, cz - 0.5);
      for (let k = 0; k < (f.reduzido ? 1 : 2); k++) f.sopros.soltar({ x: cx + (f.sopros.acaso() - 0.5) * 0.4, y: h + 0.06, z: cz + (f.sopros.acaso() - 0.5) * 0.4, vx: dx * 0.4, vy: 1.9 + f.sopros.acaso(), vz: dy * 0.4, materia: forte && k ? 'ira' : materia, vidaMs: 560 + 200 * f.sopros.acaso(), de: 0.3, ate: 0.75, esperaMs: 260 * (i - 1) + 60 * f.sopros.acaso(), freio: 2.6 });
    }
    f.estouro(x, chao + 0.35, z, materia, 1.5);
    f.pedras(x - 0.5, z - 0.5, materia, forte ? 18 : 12, forte ? 1.7 : 1.3, 1100);
    f.eco(560, (t) => { f.arcos.crista(x, chao + 0.03, z, 0.4 + raio * solta(t), 0.95 * (1 - 0.6 * t), forte ? 'ira' : 'terra', 0.85, t, s + 0.3); });
  }

  /** Bastião: a roda de escudos fincada no chão, enquanto o campo durar. */
  private bastiao(l: Lance): void {
    const { f } = this, R = l.c.raio + 0.42, n = Math.min(20, Math.max(6, Math.round((VOLTA * R) / 0.8))), sai = 1 - entre(l.dura - 420, l.dura, l.ms);
    for (let i = 0; i < n; i++) {
      const a = l.s * 6 + (i * VOLTA) / n, px = l.x + Math.cos(a) * R, pz = l.z + Math.sin(a) * R, sobe = entre(i * 14, 260 + i * 14, l.ms);
      this.escudoNoArco(l.x, l.z, f.chao(px - 0.5, pz - 0.5) + 0.42 * sobe + 0.02, a, R, 0.78, 1, l.forte && i % 3 === 0 ? 'ira' : l.materia, 0.92 * sai, l.s + i * 0.11, sobe, 1 - entre(180, 620, l.ms), 0.1);
    }
    if (f.vez(l.chave + '/s', 110)) {
      const a = f.sopros.acaso() * VOLTA;
      f.sopros.soltar({ x: l.x + Math.cos(a) * R, y: l.chao + 0.15, z: l.z + Math.sin(a) * R, materia: l.materia, vidaMs: 900, de: 0.2, ate: 0.55, alfa: 0.4 });
    }
    if (l.ms > 400 || !f.primeira(l.chave)) return;
    const { x, z, materia, s, chao, chave } = l;
    f.estouro(x, chao + 0.25, z, materia, 1.2);
    f.pedras(x - 0.5, z - 0.5, materia, 10, 1.1);
    f.eco(l.dura, (t) => { f.rachaduras.por({ chave, x: x - 0.5, y: z - 0.5, raio: R + 0.25, materia, semente: s, abriu: solta(t * 14), brasa: 0.55 - 0.4 * entre(0.1, 0.5, t), alfa: 0.85 * (1 - entre(0.9, 1, t)) }); });
  }

  /** Abalo Sísmico: o chão afunda e puxa; com a ira, depois de puxar, estoura. */
  private abalo(l: Lance): void {
    const { f } = this, R = l.c.raio + 1.3;
    if (l.ms < 620 && f.vez(l.chave + '/s', 20)) {
      const a = f.sopros.acaso() * VOLTA, r = R * (0.8 + 0.3 * f.sopros.acaso());
      f.sopros.soltar({ x: l.x + Math.cos(a) * r, y: l.chao + 0.1, z: l.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 2 - Math.sin(a), vy: 0.12, vz: -Math.sin(a) * r * 2 + Math.cos(a), materia: f.sopros.acaso() < 0.45 ? 'terra' : l.materia, vidaMs: 560, de: 0.6, ate: 0.25, alfa: 0.75, freio: 1.2 });
    }
    if (l.ms > 400 || !f.primeira(l.chave)) return;
    const { x, z, chao, materia, s, forte, chave } = l;
    f.eco(2600, (t, ms) => { f.rachaduras.por({ chave, x: x - 0.5, y: z - 0.5, raio: R, materia, semente: s, abriu: solta(ms / 420), suga: 1, brasa: (0.35 + 0.65 * entre(200, 700, ms)) * (1 - entre(0.45, 0.85, t)), alfa: 1 - entre(0.7, 1, t) }); });
    f.pedras(x - 0.5, z - 0.5, materia, 7, 0.8);
    f.eco(620, (t) => { f.arcos.crista(x, chao + 0.03, z, R * (1 - 0.72 * solta(t)), 0.55, 'terra', 0.7 * entre(0, 0.2, t), 0.1 + 0.9 * t, s + 0.2); });
    f.eco(1, () => {
      f.estouro(x, chao + 0.35, z, materia, forte ? 2 : 1);
      if (!forte) return;
      f.pedras(x - 0.5, z - 0.5, materia, 18, 1.8, 1100);
      f.sopros.rajada(x, chao + 0.4, z, 'ira', f.reduzido ? 4 : 10, 3, 0.9, 700);
      f.eco(600, (t) => { f.arcos.crista(x, chao + 0.03, z, 0.4 + (R + 0.8) * solta(t), 1.3 * (1 - 0.6 * t), 'ira', 1, t, s + 0.6); });
    }, 700);
  }

  // ---- O que fica e o que bate ----

  /** A placa da muralha: um escudo grande fincado, olhando para onde ele avançou. */
  private placa(l: Lance): void {
    const { f } = this, rumo = l.c.dx || l.c.dy ? Math.atan2(l.c.dy ?? 0, l.c.dx ?? 0) : Math.PI / 4, sobe = entre(0, 240, l.ms), sai = 1 - entre(l.dura - 420, l.dura, l.ms), dx = Math.cos(rumo), dz = Math.sin(rumo);
    for (let k = 0; k < 2; k++) f.escudos.por({ x: l.x + dx * (0.14 - 0.2 * k), y: l.chao + 0.6 * sobe, z: l.z + dz * (0.14 - 0.2 * k), rumo, largura: 1.12 - 0.1 * k, altura: 1.42 - 0.1 * k, materia: k ? 'ira' : l.materia, alfa: (k ? 0.5 : 0.95) * sai, semente: l.s + k * 0.4,
      deita: 0.08, curva: 0.55, formado: sobe, clarao: 1 - entre(140, 560, l.ms) });
    if (l.ms > 300 || !f.primeira(l.chave)) return;
    f.pedras(l.x - 0.5, l.z - 0.5, l.materia, 5, 0.8);
    f.sopros.rajada(l.x, l.chao + 0.08, l.z, 'terra', 5, 0.9, 0.5, 640, 0.55);
  }

  /** Decreto de Morte: a espada pende sobre o condenado e desce conforme a vida dele se aproxima do limite. */
  private decreto(l: Lance, estado: EstadoJogo): void {
    const { f } = this, alvo = l.c.alvo ?? '', a = estado.entidades.find((x) => x.id === alvo), vida = a ? entre(0.2, 1, a.hp / Math.max(1, a.hpMax)) : 0, surge = entre(0, 320, l.ms), sai = 1 - entre(l.dura - 350, l.dura, l.ms);
    const y = l.chao + 1.12 + 0.6 * vida + 0.5 * (1 - surge) + 0.035 * Math.sin(f.agora * 0.0028 + l.s * 6), pulsa = 1 - vida;
    f.laminas.suspender(l.x, y, l.z, 0.4 + 0.25 * Math.sin(f.agora * 0.0009 + l.s), 1.35, l.materia, surge * sai, l.s);
    f.arcos.por({ x: l.x, y: l.chao + 0.05, z: l.z, materia: l.materia, semente: l.s, de: f.agora * 0.0016, abre: 4.6, raioCauda: 0.5, raioPonta: 0.6, largura: 0.24, ergue: 0.1 + 0.18 * pulsa, alfa: 0.75 * surge * sai, fase: 0.18, calor: 0.8 + 0.4 * pulsa });
    if (f.vez(l.chave + '/s', 120 - 60 * pulsa)) f.sopros.soltar({ x: l.x + (f.sopros.acaso() - 0.5) * 0.2, y: y + 0.2 + 0.7 * f.sopros.acaso(), z: l.z + (f.sopros.acaso() - 0.5) * 0.2, vy: -0.5, materia: l.materia, vidaMs: 620, de: 0.14, ate: 0.36, alfa: 0.7 * sai });
    this.condenados.set(l.chave, { x: l.x, z: l.z, chao: l.chao, materia: l.materia, s: l.s, visto: f.agora, alvo });
  }

  private impacto(l: Lance): void {
    const { f } = this;
    if (!f.primeira(l.chave)) return;
    const { x, z, chao, materia, s, chave } = l, grande = l.c.raio >= 2;
    f.estouro(x, chao + 0.5, z, materia, grande ? 2 : 0.9);
    f.pedras(x - 0.5, z - 0.5, materia, grande ? 12 : 4, grande ? 1.4 : 0.8, 800);
    if (!grande) return;
    f.eco(1900, (t) => { f.rachaduras.por({ chave, x: x - 0.5, y: z - 0.5, raio: l.c.raio + 0.3, materia, semente: s, abriu: solta(t * 7), brasa: 1 - entre(0.15, 0.7, t), alfa: 1 - entre(0.6, 1, t) }); });
  }

  /** O projétil devolvido: um estilhaço aceso que refaz o caminho até quem atirou. */
  private reflexo(l: Lance): void {
    const { f } = this, dx = l.c.dx ?? 0, dy = l.c.dy ?? 0;
    if (!f.primeira(l.chave)) return;
    f.estouro(l.x, l.chao + 0.6, l.z, l.materia, 0.6);
    for (let i = 0; i < 5; i++) f.sopros.soltar({ x: l.x, y: l.chao + 0.6, z: l.z, vx: dx / 0.3, vy: 0.2 + 0.2 * f.sopros.acaso(), vz: dy / 0.3, materia: l.materia, vidaMs: 320, de: 0.32 - i * 0.03, ate: 0.14, lasca: 3.4, esperaMs: i * 22, freio: 0.05 });
  }

  /** O rastro que ainda pega quem passa: a matéria suspensa na altura do corpo, na casa por onde ele passou. */
  private trilha(l: Lance): void {
    const { f } = this, resta = 1 - entre(l.dura * 0.55, l.dura, l.ms);
    if (!f.vez(l.chave, 330 + 160 * l.s)) return;
    f.sopros.soltar({ x: l.x + (f.sopros.acaso() - 0.5) * 0.7, y: l.chao + 0.28 + 0.85 * f.sopros.acaso(), z: l.z + (f.sopros.acaso() - 0.5) * 0.7, vx: 0.12 * (f.sopros.acaso() - 0.5), vy: -0.04, vz: 0.12 * (f.sopros.acaso() - 0.5), materia: l.materia, vidaMs: 1300, de: 0.5, ate: 1.15, alfa: 0.12 + 0.26 * resta, freio: 0.4 });
  }
}
