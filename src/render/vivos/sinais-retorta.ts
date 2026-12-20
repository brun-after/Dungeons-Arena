import { Matrix4, Vector3, type Camera, type Object3D, type Skeleton } from 'three';
import type { Dose, Formula, Preparo, Retorta } from '../../combat/alquimista/tipos';
import type { InstanteDaRetorta } from './instante-retorta';
import { TINTA } from '../vfx/ultimates/retorta-visual';
import { GestoDaRetorta } from './gesto-retorta';
import { MateriaDaRetorta, type AcervoDaRetorta } from './materia-retorta';

const TAU = Math.PI * 2;
const fase = (v: number) => v - Math.floor(v);
const suave = (v: number) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

export function retortaAtiva(r: Retorta | undefined, t: InstanteDaRetorta | undefined) {
  return !!t && !!(t.uso || t.ultimate || r?.preparo || r?.imbuida || r?.mutacoes?.length || r?.rupturaAte || (r?.pressao ?? 0) >= 31);
}

/** Os sinais pertencem ao ator, não à posição da tela. A câmera só escolhe
 * o lado do frasco que fica visível quando o braço passa atrás do corpo. */
export class SinaisDaRetorta {
  readonly materia: MateriaDaRetorta;
  private readonly gesto: GestoDaRetorta;
  private readonly local = new Matrix4();
  private readonly lateral = new Vector3();
  private readonly frente = new Vector3();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly c = new Vector3();
  private readonly d = new Vector3();
  private bebendoDesde = -Infinity;
  private ultimaDose = -1;
  private ultimoBanho = -1;
  private revestidoDesde = -Infinity;
  private cargas = 0;
  private tempo = 0;
  private reduzido = false;

  constructor(acervo: AcervoDaRetorta, raiz: Object3D, esqueleto: Skeleton, escala: number, largura: number) {
    this.gesto = new GestoDaRetorta(esqueleto);
    this.materia = new MateriaDaRetorta(acervo);
    this.materia.scale.set(1 / (escala * largura), 1 / escala, 1 / (escala * largura));
    raiz.add(this.materia);
  }

  atualizar(r: Retorta | undefined, t: InstanteDaRetorta | undefined, camera: Camera, extras: readonly Object3D[]) {
    const m = this.materia;
    m.iniciar();
    if (!t || !retortaAtiva(r, t)) {
      this.ultimaDose = this.ultimoBanho = -1;
      this.bebendoDesde = this.revestidoDesde = -Infinity;
      return;
    }
    this.reduzido = t.reduzido;
    this.tempo = t.reduzido ? 0 : t.agoraMs / 1000;
    const dose = r?.mutacoes?.at(-1);
    if (dose && dose.ateTick > t.tick && dose.ateTick !== this.ultimaDose) {
      this.ultimaDose = dose.ateTick;
      if (t.agoraMs - this.bebendoDesde > 450) this.bebendoDesde = t.agoraMs;
    }
    if (t.uso?.beber && t.agoraMs - this.bebendoDesde > 720) this.bebendoDesde = t.agoraMs;
    const idade = t.agoraMs - this.bebendoDesde;
    const bebida = t.uso?.beber ? t.uso : dose && dose.ateTick > t.tick && idade < 720 ? dose : undefined;
    const levantar = bebida ? suave(idade / 215) * suave((720 - idade) / 210) : 0;
    const inclinar = suave((idade - 170) / 140) * suave((600 - idade) / 145);
    const banho = r?.imbuida;
    const arma = banho ? extras.find(x => x.name === 'arma-equipada-r') : undefined;
    this.gesto.atualizar(m, arma, levantar, inclinar);
    this.local.copy(m.matrixWorld).invert();
    this.lateral.setFromMatrixColumn(camera.matrixWorld, 0).transformDirection(this.local);
    this.frente.setFromMatrixColumn(camera.matrixWorld, 2).transformDirection(this.local);
    const preparo = t.uso ?? r?.preparo;
    if (preparo && !t.uso?.beber) this.carregar(preparo);
    if (t.ultimate) this.conjurar(t.ultimate);
    if (bebida) this.beber(bebida, idade, levantar);
    for (const mutacao of r?.mutacoes ?? []) {
      if (mutacao.ateTick <= t.tick) continue;
      this.mutar(mutacao.a, 0, mutacao);
      if (mutacao.b) this.mutar(mutacao.b, Math.PI, mutacao);
    }
    if (banho && banho.ateTick > t.tick && banho.cargas > 0) {
      if (banho.ateTick !== this.ultimoBanho || banho.cargas !== this.cargas) {
        this.revestidoDesde = t.agoraMs;
        this.ultimoBanho = banho.ateTick;
        this.cargas = banho.cargas;
      }
      this.revestir(banho, t.agoraMs - this.revestidoDesde);
    }
    if (r && (r.pressao >= 31 || (r.rupturaAte ?? 0) > t.tick)) this.alivio(r.pressao, (r.rupturaAte ?? 0) > t.tick);
    m.enviar();
  }

  private conjurar(u: NonNullable<InstanteDaRetorta['ultimate']>) {
    const m = this.materia, g = this.gesto, k = suave(u.progresso);
    const foco = this.c.copy(g.boca).addScaledVector(this.frente, 0.17);
    foco.y += 0.24 + 0.17*k;
    // Dois filetes saem de mãos distintas, se enroscam e se fundem no alto.
    for (let lado = 0; lado < 2; ++lado) {
      const tinta = TINTA[lado ? u.a : u.b];
      const mao = lado ? g.direita : g.esquerda;
      const n = this.reduzido ? 3 : 8;
      for (let i = 0; i <= n; ++i) {
        const t = i === n ? 1 : fase(i/n + this.tempo*0.8);
        const ponto = this.a.lerpVectors(mao, foco, t);
        const ang = lado * Math.PI + t * TAU + this.tempo*4;
        const r = Math.sin(t*Math.PI)*0.22 + t*(0.104 - 0.066*k);
        ponto.x += Math.cos(ang)*r;
        ponto.z += Math.sin(ang)*r;
        const raio = i === n ? 0.082 + 0.049*k : 0.022 + t*0.021;
        m.volume(m.luz, tinta, ponto.x, ponto.y, ponto.z, raio);
        if (i === n) m.volume(m.vapor, tinta, ponto.x, ponto.y, ponto.z, raio*1.8);
      }
    }
  }

  private carregar(p: Preparo) {
    const m = this.materia, g = this.gesto;
    // A carga sobe da válvula da Retorta pelo braço e se acumula no bocal.
    const lado = this.a.subVectors(g.direita, g.peito).dot(this.lateral) < 0 ? -1 : 1;
    const palma = this.b.copy(g.direita).addScaledVector(this.frente, 0.09);
    const centro = this.c.copy(palma).addScaledVector(this.lateral, lado * 0.13);
    centro.y += 0.145 + 0.024 * Math.sin(this.tempo * 4);
    const oculto = this.a.subVectors(centro, g.peito).dot(this.lateral) * lado;
    if (oculto < 0.29) centro.addScaledVector(this.lateral, lado * (0.29 - oculto));
    m.haste(m.luz, TINTA[p.a], palma, centro, 0.024);
    const raio = p.b ? 0.142 : 0.118;
    m.volume(m.metal, 0x4b3026, centro.x, centro.y, centro.z, raio * 1.28, raio * 1.34);
    const gargalo = this.d.copy(centro);
    gargalo.y += 0.19;
    m.haste(m.luz, 0xffd07a, centro, gargalo, 0.042);
    m.volume(m.metal, 0xb66b33, gargalo.x, gargalo.y, gargalo.z, 0.063, 0.043);
    for (let i = 0; i < (p.b ? 2 : 1); i++) {
      const color = TINTA[i && p.b ? p.b : p.a];
      const nucleo = this.d.copy(centro).addScaledVector(this.frente, 0.046);
      if (p.b) nucleo.addScaledVector(this.lateral, (i ? 1 : -1) * 0.06);
      m.volume(m.luz, color, nucleo.x, nucleo.y, nucleo.z, p.b ? 0.089 : 0.118, 0.11);
      m.volume(m.vapor, color, nucleo.x, nucleo.y, nucleo.z, 0.18);
      if (this.reduzido) continue;
      for (let k = 0; k < 4; k++) {
        const u = fase(this.tempo * 1.3 + k / 4 + i * 0.115);
        this.a.lerpVectors(g.peito, nucleo, u).addScaledVector(this.lateral, lado * 0.115 * Math.sin(Math.PI * u));
        this.a.y += (i ? 0.07 : -0.07) * Math.sin(Math.PI * u);
        m.volume(m.luz, color, this.a.x, this.a.y, this.a.z, 0.023);
      }
    }
    this.a.copy(centro).addScaledVector(this.frente, 0.155);
    m.volume(m.luz, 0xfff8d9, this.a.x, this.a.y + 0.052, this.a.z, 0.029);
  }

  private beber(p: Preparo, idade: number, levantar: number) {
    const m = this.materia, g = this.gesto;
    const cor = TINTA[p.a], segunda = TINTA[p.b ?? p.a];
    const gargalo = this.a.copy(g.esquerda);
    gargalo.y += 0.148;
    gargalo.lerp(g.boca, levantar);
    m.haste(m.luz, 0xffdc93, g.esquerda, gargalo, 0.032);
    m.volume(m.luz, cor, g.esquerda.x, g.esquerda.y, g.esquerda.z, 0.09);
    m.volume(m.vapor, segunda, g.esquerda.x, g.esquerda.y, g.esquerda.z, 0.145);
    if (idade < 190 || idade > 705) return;
    // O rastro desce da boca ao peito. A onda sai do peito, sem anel no chão.
    for (let i = 0; i < 5; i++) {
      const u = (idade - 190) / 310 - i * 0.105;
      if (u < 0 || u > 1) continue;
      const gota = this.b.lerpVectors(g.boca, g.peito, u).addScaledVector(this.frente, 0.12);
      m.volume(m.luz, i % 2 ? cor : segunda, gota.x, gota.y, gota.z, 0.034, 0.046);
    }
    const frente = suave((idade - 305) / 400);
    if (this.reduzido || !frente) return;
    for (let i = 0; i < 12; i++) {
      const ang = i * TAU / 12;
      const v = this.c.copy(g.peito).addScaledVector(this.lateral, 0.51 * frente * Math.cos(ang));
      v.y += 0.32 * frente * Math.sin(ang);
      v.z += 0.15 * Math.sin(ang * 3);
      m.volume(m.luz, i % 2 ? cor : segunda, v.x, v.y, v.z, 0.045 * (1 - frente));
    }
  }

  private mutar(f: Formula, faseInicial: number, dose: Dose) {
    const m = this.materia, c = this.gesto.peito, cor = TINTA[f];
    const n = this.reduzido ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const u = fase(this.tempo * 0.88 + i / n);
      const ang = faseInicial + i * TAU / n + this.tempo * (f === 'eter' ? -2.6 : 1.7);
      const x = Math.cos(ang), z = Math.sin(ang);
      if (f === 'cristal' || f === 'eter') {
        const r = f === 'cristal' ? 0.255 : 0.34;
        const alto = c.y - 0.077 + 0.118 * Math.sin(ang * 2);
        const pedra = f === 'eter' && (dose.armadura ?? 0) > i;
        m.volume(m.metal, pedra ? 0x906450 : cor, c.x + x*r, alto, c.z + z*r, 0.055, f === 'cristal' ? 0.13 : 0.062);
        m.volume(m.luz, cor, c.x + x*r, alto + (f === 'cristal' ? 0.096 : 0.045), c.z + z*r, 0.027);
      } else if (f === 'mercurio' || f === 'oleo') {
        const y = f === 'oleo' ? 0.08 + 0.13 * u : 0.35 + 0.14 * Math.sin(2*ang);
        m.volume(m.luz, cor, c.x + x*0.28, y, c.z + z*0.28, 0.047, f === 'oleo' ? 0.021 : 0.047);
      } else {
        const cai = f === 'resina';
        const y = c.y + (cai ? 0.12 - u * 0.57 : u * 0.54 - 0.16);
        const r = 0.23 + 0.05 * Math.sin(ang * 3);
        m.volume(m.luz, cor, c.x + x*r, y, c.z + z*r, 0.036, cai ? 0.058 : 0.077 * (1-u));
        if (!cai && !this.reduzido) m.volume(m.vapor, cor, c.x + x*r, y, c.z + z*r, 0.086 * (1-u));
      }
    }
  }

  private revestir(dose: NonNullable<Retorta['imbuida']>, idade: number) {
    const m = this.materia, g = this.gesto;
    const cor = TINTA[dose.a], outra = TINTA[dose.b ?? dose.a];
    const pulso = this.reduzido ? 0 : 1 - suave(idade / 410);
    m.haste(m.vapor, cor, g.direita, g.bico, 0.105 + 0.05*pulso);
    for (let i = 0; i < Math.min(6, dose.cargas); i++) {
      const ang = this.tempo * 4 + i * 2.4;
      const u = (i + 0.5) / Math.min(6, dose.cargas);
      this.a.lerpVectors(g.direita, g.bico, u).addScaledVector(this.lateral, Math.cos(ang) * 0.056);
      this.a.y += 0.052 * Math.sin(ang);
      const tinta = i % 2 ? outra : cor;
      m.volume(m.luz, tinta, this.a.x, this.a.y, this.a.z, 0.029 + pulso * 0.023);
      if (!pulso) continue;
      this.b.copy(this.a).addScaledVector(this.lateral, Math.cos(ang) * 0.29 * pulso);
      this.b.y += 0.26 * pulso;
      m.haste(m.luz, tinta, this.b, this.c.lerpVectors(this.b, this.a, 0.24), 0.024);
    }
    m.volume(m.luz, outra, g.bico.x, g.bico.y, g.bico.z, 0.05 + pulso * 0.034);
    m.volume(m.vapor, outra, g.bico.x, g.bico.y, g.bico.z, 0.142);
  }

  private alivio(pressao: number, ruptura: boolean) {
    const m = this.materia, c = this.gesto.peito;
    const critico = ruptura || pressao >= 86;
    const cor = critico ? 0xff5724 : pressao >= 61 ? 0xffc441 : 0x88ffe3;
    const n = this.reduzido ? 1 : critico ? 6 : 3;
    for (const lado of [-1, 1]) {
      const valvula = this.a.copy(c).addScaledVector(this.lateral, 0.18 * lado);
      valvula.z -= 0.11;
      valvula.y += 0.099;
      m.volume(m.luz, cor, valvula.x, valvula.y, valvula.z, critico ? 0.04 : 0.026);
      if (this.reduzido) continue;
      for (let i = 0; i < n; i++) {
        const u = fase(this.tempo * (critico ? 1.9 : 1.05) + i / n + lado * 0.1);
        const p = this.b.copy(valvula).addScaledVector(this.lateral, lado * u * (ruptura ? 0.45 : 0.13));
        p.y += (critico ? 0.45 : 0.25) * u;
        const r = (0.041 + 0.045*u) * Math.sin(Math.PI*u);
        m.volume(m.vapor, cor, p.x, p.y, p.z, r, r*1.55);
      }
    }
  }

  destruir() { this.materia.destruir(); }
}
