// As três posturas no corpo do Guerreiro (26/12/2026, D-254), enquanto o efeito dura: na Ofensiva o elemento toma a lâmina;
// na Defensiva três escudos dele rondam o corpo; na Técnica o corpo larga fitas da matéria, que ficam no ar por onde ele
// passou. O Impulso da Marcha empurra o ar à frente. Quando o prazo acaba, tudo se apaga.

import * as THREE from 'three';
import type { ContextoSimulacao } from '../../../core/contexto';
import { DT_MS } from '../../../core/loop';
import { faixa, impulso, posturaAcesa } from '../../../combat/guerreiro/estado';
import type { Entidade } from '../../../entities/entidade';
import type { P } from '../../vfx/cena';
import type { ArmaNaMao } from '../aura-da-arma3d';
import type { MateriaMarcial } from './materia';
import { entre, sorte, type Oficina } from './oficina';

export interface CorpoNoMundo {
  pes: (id: string) => P | undefined;
  osso: (id: string, nome: string, saida: THREE.Vector3) => THREE.Vector3 | null;
  armaNaMao: ArmaNaMao;
}

/**
 * De onde as fitas saem e a meia largura de cada uma (células). 27/12/2026 (D-255): eram nove, largas e cheias, e juntas viravam
 * um tubo que tapava o chão; agora são seis, finas, transparentes e com vãos, e dá para ver quem está atrás.
 */
const FIOS: readonly (readonly [string, number])[] = [
  ['spine_03', 0.13], ['pelvis', 0.11], ['lowerarm_l', 0.055], ['lowerarm_r', 0.055], ['calf_r', 0.06], ['calf_l', 0.055],
];
const ALFA_DO_RASTRO = 0.42;
const RALO = 0.6;
const OMBROS: readonly (readonly [string, number])[] = [['upperarm_l', 0.09], ['upperarm_r', 0.09], ['pelvis', 0.1]];
/** Quanto a fita da Técnica fica no ar: o mesmo tempo em que o rastro ainda pega alguém. */
const NO_AR_MS = 4000;
const SURGE_MS = 380;
const APAGA_MS = 900;

export class Posturas3d {
  private readonly p = new THREE.Vector3();
  /** Por onde os pés passaram e a velocidade deles (células por segundo), para o rastro ser do passo e não do gesto. */
  private readonly passos = new Map<string, { x: number; y: number; ms: number; v: number }>();
  private readonly apanhou = new Map<string, { hp: number; ms: number }>();

  constructor(private readonly f: Oficina, private readonly ctx: ContextoSimulacao, private readonly corpo: CorpoNoMundo) {}

  /** Quanto o efeito já surgiu e quanto falta para se apagar (0 a 1). */
  private forca(e: Entidade, tick: number): number {
    const g = e.guerreiro;
    if (!g?.efeitoAte) return 0;
    return entre(0, SURGE_MS, (tick - (g.efeitoDesde ?? 0)) * DT_MS) * entre(0, APAGA_MS, (g.efeitoAte - tick) * DT_MS);
  }

  desenhar(e: Entidade, pes: P, tick: number): void {
    const g = e.guerreiro;
    if (!g) return;
    const { f } = this, postura = posturaAcesa(e, tick), materia = g.aura, forca = this.forca(e, tick);
    const meio = this.corpo.osso(e.id, 'pelvis', this.p)?.y ?? f.chao(pes.x, pes.y) + 0.55;
    const x = pes.x + 0.5, z = pes.y + 0.5;
    if (postura !== null && (tick - (g.efeitoDesde ?? 0)) * DT_MS < 250 && f.primeira(`troca/${e.id}/${g.efeitoDesde}`)) this.assumir(x, meio, z, materia, e.id);
    if (postura === 0) this.lamina(e, materia, forca);
    else if (postura === 1) this.guarda(e, x, meio, z, materia, forca);
    const v = this.velocidade(e.id, pes);
    if (postura === 2) this.rastro(e, materia, forca, entre(0.25, 1.4, v));
    else if (impulso(e, tick) <= 0) f.fitas.largar(`${e.id}/`);
    this.proa(e, x, z, tick, postura === null ? 'fisico' : materia, postura === 2);
  }

  private velocidade(id: string, pes: P): number {
    const antes = this.passos.get(id), agora = this.f.agora, dt = antes ? (agora - antes.ms) / 1000 : 0;
    if (antes && dt <= 0) return antes.v;
    const d = antes ? Math.hypot(pes.x - antes.x, pes.y - antes.y) : 0, v = antes && dt < 0.5 && d < 1.5 ? antes.v + (d / dt - antes.v) * Math.min(1, dt * 14) : 0;
    this.passos.set(id, { x: pes.x, y: pes.y, ms: agora, v });
    return v;
  }

  /** Quem sai da vista não puxa uma fita de onde sumiu até onde voltou. */
  largar(id: string): void {
    this.f.fitas.largar(`${id}/`);
  }

  /** A troca: a matéria sobe do chão em volta dele e se fecha no corpo. */
  private assumir(x: number, y: number, z: number, materia: MateriaMarcial, id: string): void {
    const { f } = this, s = sorte(id + String(f.agora)), chao = f.chao(x - 0.5, z - 0.5);
    f.eco(520, (t) => {
      f.arcos.crista(x, chao + 0.02, z, 0.95 - 0.5 * t, 0.55 + 0.5 * t, materia, 0.85, 0.15 + t * 0.85, s);
      for (let i = 0; i < 2; i++) f.arcos.por({ x, y: chao, z, materia, semente: s + i * 0.3, de: s * 6 + i * Math.PI + t * 6, abre: 2.4, raioCauda: 0.75, raioPonta: 0.4, largura: 0.26, ergue: 0.12,
        altoCauda: 0.1 + t * 0.4, altoPonta: 0.5 + t * 0.9, alfa: 0.9, fase: t });
    });
    f.sopros.estilhacos(x, y, z, materia, f.reduzido ? 3 : 9, 1.7);
  }

  /** Ofensiva: a lâmina tomada. Só as mãos que carregam o elemento (lâminas e garras). */
  private lamina(e: Entidade, materia: MateriaMarcial, forca: number): void {
    const { f } = this, familia = this.ctx.conteudo.armas.familiaDoBasico;
    for (const esquerda of [false, true]) {
      const basico = esquerda ? e.armas?.secundario : e.ataqueBasico;
      if (!basico || !['lamina', 'garras'].includes(familia.get(basico) ?? '')) continue;
      const mao = this.corpo.armaNaMao(e.id, esquerda);
      const fio = mao && f.laminas.cobrir(mao.chave, mao.objeto, materia, forca, sorte(e.id) + Number(esquerda) * 0.4);
      if (!fio) continue;
      const chave = `fio/${e.id}/${esquerda}`, solto = (de: number) => this.p.lerpVectors(fio.base, fio.ponta, de + (1 - de) * f.sopros.acaso());
      if (forca > 0.3 && f.vez(chave, 20)) {
        const { x, y, z } = solto(0);
        f.sopros.soltar({ x, y, z, vx: 0.14 * (f.sopros.acaso() - 0.5), vz: 0.14 * (f.sopros.acaso() - 0.5), materia, vidaMs: 420 + 320 * f.sopros.acaso(), de: 0.24, ate: 0.5, alfa: 0.8 * forca });
      }
      if (forca > 0.6 && f.vez(chave + 'l', 210)) {
        const { x, y, z } = solto(0.35);
        f.sopros.soltar({ x, y, z, vx: 0.9 * (f.sopros.acaso() - 0.5), vy: 0.7 * f.sopros.acaso(), vz: 0.9 * (f.sopros.acaso() - 0.5), materia, vidaMs: 420, de: 0.09, ate: 0.03, lasca: 1.6 });
      }
    }
  }

  /** Defensiva: os três escudos rondam o corpo e acendem quando ele apanha. */
  private guarda(e: Entidade, x: number, y: number, z: number, materia: MateriaMarcial, forca: number): void {
    const { f } = this, antes = this.apanhou.get(e.id), agora = antes && e.hp < antes.hp ? { hp: e.hp, ms: f.agora } : { hp: e.hp, ms: antes?.ms ?? -Infinity };
    this.apanhou.set(e.id, agora);
    const clarao = 1 - entre(0, 420, f.agora - agora.ms), s = sorte(e.id), giro = s * 6.283 + (f.reduzido ? 0 : f.agora * 0.00068);
    for (let i = 0; i < 3; i++) {
      const a = giro + (i * Math.PI * 2) / 3, r = 0.66 + 0.07 * clarao + 0.018 * Math.sin(f.agora * 0.0021 + i * 2);
      f.escudos.por({ x: x + Math.cos(a) * r, y: y + 0.02 + 0.035 * Math.sin(f.agora * 0.0017 + i * 2.1), z: z + Math.sin(a) * r, rumo: a, largura: 0.6, altura: 0.8, materia,
        alfa: 0.94 * Math.min(1, forca * 1.6), semente: s + i * 0.27, deita: 0.07, curva: 0.75, formado: forca, clarao });
      if (forca > 0.6 && f.vez(`placa/${e.id}/${i}`, 520 + i * 70)) f.sopros.soltar({ x: x + Math.cos(a) * r, y: y - 0.12, z: z + Math.sin(a) * r, materia, vidaMs: 700, de: 0.14, ate: 0.4, alfa: 0.4 });
    }
    if (agora.ms === f.agora && antes) {
      const a = giro + Math.floor(f.sopros.acaso() * 3) * 2.0944;
      f.sopros.estilhacos(x + Math.cos(a) * 0.7, y + 0.05, z + Math.sin(a) * 0.7, materia, 5, 1.6, { x: Math.cos(a), y: Math.sin(a) });
    }
  }

  /** Técnica: andando, cada osso larga uma fita que fica no ar. Parado, só o gesto dos braços risca, e logo se desfaz. */
  private rastro(e: Entidade, materia: MateriaMarcial, forca: number, anda: number): void {
    const { f } = this, s = sorte(e.id);
    for (const [i, [osso, largura]] of FIOS.entries()) {
      if ((f.reduzido && i > 2) || (anda < 0.05 && !osso.startsWith('lowerarm'))) continue;
      const p = this.corpo.osso(e.id, osso, this.p);
      if (p && forca > 0.05) f.fitas.puxar(`${e.id}/${osso}`, p, materia, largura * (0.45 + 0.55 * forca) * (0.55 + 0.45 * anda), 450 + (NO_AR_MS - 450) * anda, (s + i * 0.137) % 1, ALFA_DO_RASTRO, RALO);
    }
    if (forca < 0.3 || !f.vez(`pele/${e.id}`, 190)) return;
    const osso = FIOS[Math.floor(f.sopros.acaso() * 6)]?.[0] ?? 'spine_03', p = this.corpo.osso(e.id, osso, this.p);
    if (p) f.sopros.soltar({ x: p.x + 0.14 * (f.sopros.acaso() - 0.5), y: p.y + 0.05, z: p.z + 0.14 * (f.sopros.acaso() - 0.5), materia, vidaMs: 850, de: 0.12, ate: 0.36, alfa: 0.34 * forca });
  }

  /** O Impulso: o ar comprimido na frente, a poeira que fica e, sem a Técnica, as fitas curtas dos ombros. */
  private proa(e: Entidade, x: number, z: number, tick: number, materia: MateriaMarcial, comRastro: boolean): void {
    const g = e.guerreiro, { f } = this, carga = faixa(impulso(e, tick));
    if (!g || !carga || (!g.dx && !g.dy)) return;
    const dx = g.dx ?? 0, dy = g.dy ?? 0, ang = Math.atan2(dy, dx), s = sorte(e.id), chao = f.chao(x - 0.5, z - 0.5), treme = 0.03 * Math.sin(f.agora * 0.021);
    for (let i = 0; i < 1 + Number(carga > 2); i++) f.arcos.por({ x: x + dx * (0.08 + i * 0.16), y: chao + 0.1, z: z + dy * (0.08 + i * 0.16), materia, semente: s + i * 0.31, de: ang - 1.35, abre: 2.7,
      raioCauda: 0.5 + treme, raioPonta: 0.5 + treme, largura: 0.1, ergue: 0.45 + 0.16 * carga, alfa: (0.3 + 0.16 * carga) * (1 - i * 0.4), fase: 0.12, anel: 'trecho', calor: 0.75 + 0.15 * carga });
    if (f.vez(`passo/${e.id}`, 78 - carga * 9)) f.sopros.soltar({ x: x - dx * 0.2, y: chao + 0.1, z: z - dy * 0.2, vx: -dx * 0.7 + 0.5 * (f.sopros.acaso() - 0.5), vy: 0.22, vz: -dy * 0.7 + 0.5 * (f.sopros.acaso() - 0.5),
      materia: 'terra', vidaMs: 620, de: 0.18, ate: 0.5 + 0.06 * carga, alfa: 0.45 });
    if (comRastro) return;
    for (const [i, [osso, largura]] of OMBROS.entries()) {
      const p = this.corpo.osso(e.id, osso, this.p);
      if (p) f.fitas.puxar(`${e.id}/${osso}`, p, materia, largura * (0.6 + 0.12 * carga), 260 + 90 * carga, (s + i * 0.21) % 1);
    }
  }
}
