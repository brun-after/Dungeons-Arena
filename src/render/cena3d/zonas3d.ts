import type { Object3D } from 'three';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import { ticksDe } from '../../core/tempo';
import { ANTECIPACAO, CICLO, desenhoZona, fantasma, TERRA, VENTO, VOO, type ZonaControle } from '../../entities/criaturas/zona-formas';
import type { MateriaDoChao } from '../chao-elemental';
import type { AlturaDoChao3d, AreaNoChao3d } from './chao-elemental3d';
import { MalhaZona, type Ponto } from './malha-zona';

const S = ticksDe(1000), TAU = Math.PI * 2;
const TEMAS: Record<string, [MateriaDoChao, number, number]> = {
  ignarea: ['fogo', 0xff601e, 0xffe28c], hiemalia: ['gelo', 0x54bcff, 0xcfffff],
  fulguria: ['raio', 0xffb128, 0xfff5ac], putrevia: ['veneno', 0x84c52d, 0xecff90],
  umbralia: ['trevas', 0x9752ec, 0xf3b8ff], halonia: ['sagrado', 0xffc34d, 0xfffadb],
  oniria: ['psiquico', 0xbd67ff, 0xffc5eb], litia: ['terra', 0xcf804c, 0xffdf99],
  zefiria: ['vento', 0x58d6bb, 0xd4ffff],
};
const subir = (a: Ponto, h: number) => ({ x: a.x, y: a.y, h: a.h + h });
const limitar = (f: number) => Math.max(0, Math.min(1, f));

function gravar(g: MalhaZona, z: ZonaControle, ativa: boolean, cor: number, luz: number, simples: boolean) {
  const { x, y, raio } = z;
  g.anel(x, y, raio, .27, cor, .22);
  g.anel(x, y, raio, .065, luz, .91);
  for (let i = 0; i < 24; i++) {
    const a = TAU * i / 24, dx = Math.cos(a), dy = Math.sin(a);
    const u = x + dx * (raio - .21), v = y + dy * (raio - .21);
    if (!(i % 3)) {
      const base = g.ponto(u, v, .04);
      const h = ativa ? .78 : .59;
      g.cristal(base, .153, h, cor, luz);
      if (!simples) g.faixa(g.ponto(u - dy * .22, v + dx * .22), g.ponto(u + dy * .22, v - dx * .22),
        subir(base, h * 2.2), subir(base, h * 2.2), cor, .46, 0);
    } else {
      g.face(g.ponto(u - dy * .095, v + dx * .095), g.ponto(u + dy * .095, v - dx * .095), g.ponto(u - dx * .3, v - dy * .3, .1), cor, .85, luz);
    }
  }
  if (!ativa) return;
  if (z.dimensao === 'fulguria') for (const r of [3.5, 6.5]) g.anel(x, y, r, .07, luz, .7);
  if (z.dimensao === 'ignarea') for (const { a, b } of desenhoZona(z).jatos) {
    for (const p of [a, b]) {
      g.anel(p.x, p.y, .49, .49, 0x291324, .9);
      g.anel(p.x, p.y, .42, .09, 0xff7222, .95);
      g.anel(p.x, p.y, .25, .2, 0xffbf43, .72);
    }
  }
}

function fontes(g: MalhaZona, z: ZonaControle, t: number, simples: boolean) {
  for (const j of desenhoZona(z).jatos) {
    const { a, b } = j;
    const fase = (t - j.atraso + CICLO) % CICLO;
    if (fase > CICLO - S) g.anel(a.x, a.y, 1.1, .115, 0xffd45b, (fase - CICLO + S) / S);
    if (t < j.atraso || fase > VOO + S * .22) continue;
    const f = fase / VOO;
    g.anel(b.x, b.y, 1.4, .09, 0xffdf73, .96);
    g.anel(b.x, b.y, 1.4, 1.39, 0xff5520, .12 + .22 * f);
    const ponto = (k: number) => {
      const h = g.altura(a.x, a.y) * (1 - k) + g.altura(b.x, b.y) * k + .18 + 10 * k * (1 - k);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h };
    };
    let p = ponto(Math.min(1, f));
    for (let i = 1; i <= 10; i++) {
      const k = f - i * .042, r = 1 - i * .09;
      if (k > 1) continue;
      const q = ponto(Math.max(0, k));
      g.fita(p, q, .65 * r, 0xf43a11, .7, .58 * r);
      g.fita(subir(p, .085), subir(q, .085), .3 * r, 0xffeb83, 1, .24 * r);
      if (!simples && i % 2) g.cristal(q, .2 * r, .7 * r, 0xff4523, 0xffd05a, .17);
      p = q;
      if (k <= 0) break;
    }
    if (f >= 1) g.anel(b.x, b.y, 1.4, .22, 0xfff7a6, 1 - (fase - VOO) / (S * .22), 1, .2);
  }
}

function espirais(g: MalhaZona, z: ZonaControle, t: number, simples: boolean) {
  for (const [i, trilha] of desenhoZona(z).trilhas.entries()) {
    const cor = i ? 0xff3478 : 0x1ce7c9;
    let anterior: { dir: Ponto; esq: Ponto; fio: Ponto } | undefined;
    for (const [k, p] of trilha.entries()) {
      const a = g.ponto(p.x, p.y);
      // Os dois segmentos que chegam à curva usam as mesmas arestas, sem frestas no lado externo.
      const b = trilha[k - 1] ?? p, c = trilha[k + 1] ?? p;
      const ang = Math.atan2(c.y - b.y, c.x - b.x);
      const dx = Math.sin(ang), dy = -Math.cos(ang);
      const dir = g.ponto(p.x + dx, p.y + dy), esq = g.ponto(p.x - dx, p.y - dy);
      const fio = subir(a, .13 + .09 * Math.sin(k * .47 - t * .075));
      if (anterior) {
        g.faixa(anterior.esq, anterior.dir, dir, esq, cor, .35);
        g.fita(anterior.fio, fio, .074, i ? 0xff97ab : 0xbefff9, .9);
        if (k % (simples ? 16 : 8) === 0) g.cristal(fio, .095, .42, cor, 0xfffaff, 0, .9);
      }
      anterior = { dir, esq, fio };
    }
  }
}

function vento(g: MalhaZona, z: ZonaControle, t: number, simples: boolean) {
  for (const v of desenhoZona(z, Math.floor(t / VENTO)).ventos) {
    const f = (t % VENTO - v.atraso) / ticksDe(2100);
    if (f < 0 || f > 1) continue;
    const { a, b, dx, dy } = v;
    const pos = (k: number, d: number, h: number) => g.ponto(a.x + k * (b.x - a.x) - d * dy, a.y + k * (b.y - a.y) + d * dx, h);
    let prev = pos(0, 0, 0);
    for (let k = 1; k <= 16; k++) {
      const p = pos(k / 16, 0, 0);
      g.fita(prev, p, 2, 0x33efdc, .12 + .17 * f);
      prev = p;
    }
    for (let k = 0; k < 7; k++) {
      const u = (k + (f + 3 * f * f) % 1) / 7;
      const ponta = pos(u, 0, .28 + f * .35);
      for (const d of [-1, 1]) {
        g.fita(pos(u - .024, d * .4, .1), ponta, .045 + .07 * f, 0xcafff7, .95);
        if (simples) continue;
        const r = d * (.64 + .19 * Math.sin(4 * u + t * .12));
        g.fita(pos(Math.max(0, u - .14), r, .55), pos(u, r, .15 + f * .6), .01, 0x70fff9, .1, .08, .4 + f * .5);
      }
    }
  }
}

function motivos(g: MalhaZona, z: ZonaControle, t: number, simples: boolean, cor: number, luz: number) {
  const { x, y } = z;
  switch (z.dimensao) {
    case 'ignarea': fontes(g, z, t, simples); break;
    case 'zefiria': vento(g, z, t, simples); break;
    case 'oniria': espirais(g, z, t, simples); break;
    case 'hiemalia':
      for (const p of Object.values(z.gelo ?? {})) {
        const f = limitar((z.inicio + t - p.desde) / S);
        g.anel(p.x, p.y, .72, .065, cor, .7);
        g.anel(p.x, p.y, .74, .12, 0xffffff, 1, f);
        if (p.atingiu && f < .42) {
          const k = Math.min(1, .32 + f * 12, (.42 - f) * 4);
          for (const d of [-1, 1, 0]) g.cristal(g.ponto(p.x + d * .34, p.y), .26, (d ? 1.3 : 2.4) * k, cor, luz, d * .32);
        }
      }
      break;
    case 'umbralia':
      for (let i = 0; i < 3; i++) {
        const p = fantasma(z, t, i);
        g.anel(p.x, p.y, 1.5, .074, luz, .86);
        g.anel(p.x, p.y, 1.44, 1.43, cor, .26);
        const a = g.ponto(p.x, p.y, .94 + .13 * Math.sin(t * .088 + i));
        const capuz = subir(a, .76);
        for (let j = 0; j < 10; j++) {
          const ombro = (k: number) => ({ x: a.x + .39 * Math.cos(k * TAU / 10), y: a.y + .39 * Math.sin(k * TAU / 10), h: a.h });
          const b = ombro(j), c = ombro(j + 1);
          const cauda = (q: Ponto, n: number) => ({ x: q.x + .14 * Math.sin(t * .13 + n), y: q.y - .12, h: a.h - (n % 2 ? .58 : .89) });
          g.face(b, c, capuz, j < 3 ? 0x2e184e : cor, .98, luz);
          g.faixa(b, c, cauda(c, j + 1), cauda(b, j), cor, .77, 0, luz);
        }
        for (const d of [-1, 1]) g.cristal({ x: a.x + .29 + d * .095, y: a.y + .29 - d * .095, h: a.h + .07 }, .046, .16, 0xffffff, luz);
      }
      break;
    case 'fulguria': {
      const f = (t % CICLO) / CICLO;
      g.anel(x, y, 6.5, 3, cor, t >= CICLO && f < .08 ? .55 : .07 + .36 * f ** 4);
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + f * TAU / 6;
        const base = g.ponto(x + 5 * Math.cos(a), y + 5 * Math.sin(a));
        let p = base;
        for (let j = 1; j <= 7; j++) {
          const h = .9 + f ** 3 * 2.3;
          const q = { x: base.x + .18 * Math.sin(j * 8 + Math.floor(t / 5)), y: base.y + .11 * Math.cos(j * 4 - t), h: base.h + h * j / 7 };
          g.fita(p, q, .155, cor, .47);
          g.fita(p, q, .071, 0xfff9cc, .99);
          p = q;
        }
      }
      break;
    }
    case 'litia': {
      const fase = (t % TERRA) / S;
      // Ao terminar o aviso, as paredes reais do terreno assumem o desenho.
      if (fase >= 1) break;
      for (const p of desenhoZona(z, Math.floor(t / TERRA)).paredes) {
        const h = .06 + fase ** 3 * .43;
        const base = [g.ponto(p.x - .47, p.y - .47), g.ponto(p.x + .47, p.y - .47), g.ponto(p.x + .47, p.y + .47), g.ponto(p.x - .47, p.y + .47)];
        const topo = base.map(q => subir(q, h));
        for (const [i, a] of base.entries()) {
          const j = (i + 1) % 4, b = base[j], c = topo[j], d = topo[i];
          if (!b || !c || !d) continue;
          g.faixa(a, b, c, d, 0x482139, .7, .8, cor);
          g.fita(c, d, .06, luz, .95);
          g.face(c, d, g.ponto(p.x, p.y, h + .09), cor, .62, luz);
        }
      }
      break;
    }
    case 'halonia':
    case 'putrevia':
      for (let i = 0; i < (simples ? 7 : 15); i++) {
        const a = z.semente + i * 2.4, d = 2 + (i % 5) * 1.52;
        const p = g.ponto(x + Math.cos(a) * d, y + Math.sin(a) * d);
        const f = (t / (S * 2) + i * .217) % 1;
        const brilho = Math.sin(Math.PI * f);
        if (z.dimensao === 'halonia') {
          const v = subir(p, .36 + f * 1.4);
          g.anel(p.x, p.y, .32, .07, luz, brilho * .72);
          for (const d of [-1, 1]) {
            const base = { ...p, x: p.x + d * .3, y: p.y - d * .3 };
            g.face(p, subir(p, 2.8), base, cor, .37 * brilho, cor, 0);
          }
          g.fita(p, subir(p, 3.2), .09, luz, .6 * brilho, .025, 0);
          g.cristal(v, .09, .58, cor, luz, 0, brilho);
          g.fita({ x: p.x - .17, y: p.y + .17, h: v.h + .21 }, { x: p.x + .17, y: p.y - .17, h: v.h + .21 }, .15, luz, brilho);
        } else {
          g.anel(p.x, p.y, .25 + .58 * f, .075, luz, .68 * brilho);
          const v = subir(p, f * .96);
          const r = .28 * brilho;
          for (let k = 0; k < 8; k++) {
            const aro = (n: number) => ({ x: v.x + r * Math.cos(n * TAU / 8), y: v.y + r * Math.sin(n * TAU / 8), h: v.h });
            const b = aro(k), c = aro(k + 1);
            g.face(b, c, subir(v, r), cor, .48, luz, .86);
            g.face(b, c, subir(v, -r), cor, .43, 0x425111, .6);
          }
        }
      }
      break;
  }
}

interface Camada { malha: MalhaZona; tick: number; vista: boolean; simples: boolean }

export class Zonas3d {
  private readonly camadas = new Map<string, Camada>();
  constructor(private readonly cena: Object3D, private readonly altura: AlturaDoChao3d) {}

  quadro(s: EstadoJogo, vista: readonly number[], simples: boolean, areas: AreaNoChao3d[]) {
    if (!s.zonasControle && !this.camadas.size) return;
    for (const c of this.camadas.values()) c.vista = false;
    for (const z of s.zonasControle ?? []) {
      const r = z.raio + 3;
      if (z.fim <= s.tick || z.x + r < (vista[0] ?? 0) || z.x - r > (vista[2] ?? 0)
        || z.y + r < (vista[1] ?? 0) || z.y - r > (vista[3] ?? 0)) continue;
      const tema = TEMAS[z.dimensao];
      if (!tema) continue;
      const [materia, cor, luz] = tema;
      const chave = 'zona/' + z.dono + '/' + String(z.semente);
      const t = s.tick - z.inicio;
      // O material do terreno já acompanha a noite, a elevação e os efeitos do elemento.
      if (t >= 0) areas.push({ chave, semente: z.semente, x: z.x, y: z.y, raio: z.raio - .5,
        materia, quadrada: false, intensidade: z.dimensao === 'oniria' ? .31 : .56,
        estatico: simples, faltaMs: (z.fim - s.tick) * 1000 / S, saidaImediata: true, gradePorCelula: true });
      let c = this.camadas.get(chave);
      if (!c) {
        c = { malha: new MalhaZona(this.cena, this.altura), tick: -Infinity, vista: true, simples };
        this.camadas.set(chave, c);
      }
      c.vista = true;
      const g = c.malha;
      const mudou = c.tick === -Infinity || c.simples !== simples || (c.tick < z.inicio) !== (t < 0);
      if (!mudou && s.tick >= c.tick && s.tick - c.tick < (simples ? 4 : 2)) continue;
      if (mudou) g.gravarBase(() => { gravar(g, z, t >= 0, cor, luz, simples); });
      c.tick = s.tick;
      c.simples = simples;
      if (t < 0) g.anel(z.x, z.y, z.raio * limitar(1 + t / ANTECIPACAO), .14, luz, .85);
      else motivos(g, z, t, simples, cor, luz);
      const e = buscarEntidade(s, z.dono);
      if (e && !e.morto) {
        g.anel(e.px, e.py, .8, .105, luz, .97);
        g.anel(e.px, e.py, .95, .065, cor, .87);
      }
      g.terminar();
    }
    for (const [id, c] of this.camadas) if (!c.vista) {
      c.malha.destruir();
      this.camadas.delete(id);
    }
  }

  destruir() {
    for (const c of this.camadas.values()) c.malha.destruir();
    this.camadas.clear();
  }
}
