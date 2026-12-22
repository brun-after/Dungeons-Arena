import { Matrix4, Vector3, type Camera, type Object3D, type Skeleton } from 'three';
import type { Dose, Formula, Preparo, Retorta } from '../../combat/alquimista/tipos';
import type { AlvoDoFrasco, InstanteDaRetorta } from './instante-retorta';
import { arremessoDeEter, COR_CONTROLE, FATOR_FRASCO_ETER, TINTA } from '../vfx/ultimates/retorta-visual';
import { GestoDaRetorta } from './gesto-retorta';
import { MateriaDaRetorta, type AcervoDaRetorta } from './materia-retorta';

const TAU = Math.PI * 2;
const RAIO_FRASCO = 0.111;
const fase = (v: number) => v - Math.floor(v);
const suave = (v: number) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

export function retortaAtiva(r: Retorta | undefined, t: InstanteDaRetorta | undefined) {
  return !!t && !!(t.controle || t.uso || t.ultimate || r?.preparo || r?.imbuida || r?.mutacoes?.length || r?.rupturaAte || (r?.pressao ?? 0) >= 31);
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
  private readonly soltura = new Vector3();
  private lancado: number | undefined;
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
    if (!t?.ultimate?.arremesso) this.lancado = undefined;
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
    const arremesso = t.ultimate?.arremesso;
    this.gesto.atualizar(m, arma, arremesso ? 0 : levantar, inclinar);
    this.local.copy(m.matrixWorld).invert();
    this.lateral.setFromMatrixColumn(camera.matrixWorld, 0).transformDirection(this.local);
    this.frente.setFromMatrixColumn(camera.matrixWorld, 2).transformDirection(this.local);
    const preparo = t.uso ?? r?.preparo;
    if (arremesso && t.ultimate) this.arremessar(t.ultimate, arremesso);
    else {
      if (bebida) this.beber(bebida, idade, levantar);
      else {
        if (t.controle && !t.ultimate) this.controlar(t.controle);
        if (preparo) this.carregar(preparo);
      }
      if (t.ultimate) this.conjurar(t.ultimate);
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
    for (const mutacao of r?.mutacoes ?? []) {
      if (mutacao.ateTick <= t.tick) continue;
      this.mutar(mutacao.a, 0, mutacao);
      if (mutacao.b) this.mutar(mutacao.b, Math.PI, mutacao);
    }
    m.enviar();
  }

  // Dois vetores de trabalho, segmentos que se sobrepõem e um pulso que
  // percorre a curva. As extremidades continuam presas aos ossos da pose.
  private filete(de: Vector3, ate: Vector3, cor: number, inicio: number, raio: number, arco: number, n: number) {
    const m = this.materia;
    const passo = fase(this.tempo*1.4 + inicio/TAU);
    const anterior = this.a.copy(de);
    for (let j = 1; j <= n; ++j) {
      const t = j/n, envoltoria = Math.sin(t*Math.PI);
      const ang = inicio + t*TAU + this.tempo*3.4;
      const v = this.b.lerpVectors(de, ate, t);
      v.x += arco*envoltoria*Math.cos(ang);
      v.z += arco*envoltoria*Math.sin(ang);
      v.y += arco*envoltoria*0.51;
      const pulso = Math.max(0, 1 - Math.abs(t-passo)*n*0.61);
      const espessura = raio*(0.47 + envoltoria*0.56 + pulso*0.64);
      m.haste(m.luz, cor, anterior, v, espessura, 1.44);
      anterior.copy(v);
    }
  }

  private controlar({tipo, progresso: t}: NonNullable<InstanteDaRetorta['controle']>) {
    const puxar = tipo === 'atrair';
    const peso = suave(t/0.18)*suave((1-t)/0.32);
    const estender = puxar ? 1-suave((t-0.17)/0.47) : suave((t-0.15)/0.31);
    const g = this.gesto, m = this.materia;
    g.controlar(m,estender,peso*(this.reduzido ? 0.44 : 1));
    // O pulso percorre a manopla no sentido da força, mesmo com o frasco fora da câmera.
    const cor = COR_CONTROLE[tipo];
    const mao = g.direita;
    m.volume(m.luz,cor,mao.x,mao.y,mao.z,0.075*peso);
    if (this.reduzido) return;
    const fase = suave((t-0.06)/0.68);
    const distancia = puxar ? 1-fase : fase;
    const raio = 0.06 + 0.21*distancia;
    for (let i=0; i<6; i++) {
      const a = i*TAU/6 + fase*1.2;
      const x = Math.cos(a), y = Math.sin(a);
      this.a.set(mao.x+x*raio,mao.y+y*raio,mao.z+0.43*distancia);
      this.b.set(this.a.x-0.055*x,this.a.y-0.055*y,this.a.z-0.11);
      m.haste(m.luz,cor,this.a,this.b,0.018*peso);
    }
  }

  private conjurar(u: NonNullable<InstanteDaRetorta['ultimate']>) {
    const m = this.materia, g = this.gesto, k = suave(u.progresso);
    const foco = this.c.copy(g.boca).addScaledVector(this.frente, 0.16);
    foco.y += 0.21 + 0.18*k;
    // As mechas se fecham sobre um par de lascas de vidro em suspensão.
    for (let i = 0; i < 2; ++i) {
      const tinta = TINTA[i ? u.a : u.b];
      const mao = i ? g.direita : g.esquerda;
      const f = i*Math.PI, ang = f + this.tempo*3.7;
      const ponta = this.d.copy(foco);
      ponta.x += Math.cos(ang)*(0.113-0.089*k);
      ponta.z += Math.sin(ang)*(0.113-0.089*k);
      this.filete(mao, ponta, tinta, f, 0.016+0.01*k, 0.23-0.07*k, this.reduzido ? 4 : 10);
      const base = this.a.copy(ponta);
      base.y -= 0.074;
      base.x += 0.034*Math.cos(ang);
      const topo = this.b.copy(ponta);
      topo.y += 0.12 + k*0.05;
      m.haste(m.metal, tinta, base, topo, 0.062);
      m.volume(m.vapor, tinta, ponta.x,ponta.y,ponta.z, 0.14+k*0.056, 0.24);
    }
  }

  private arremessar(u: NonNullable<InstanteDaRetorta['ultimate']>, alvo: AlvoDoFrasco) {
    const m = this.materia, g = this.gesto;
    const { formar, altura, frente, pegar, seguir, inclinacao, voo, tronco } = arremessoDeEter(u.progresso);
    const raio = RAIO_FRASCO * (1 + (FATOR_FRASCO_ETER-1)*formar);
    const centro = this.c.set(0, altura, frente);
    g.sustentar(m, centro, raio, pegar, seguir, tronco);
    if (voo >= 1) return;
    if (voo > 0) {
      // Congela a origem no mundo ao soltar. Um passo do ator não arrasta o vidro.
      if (this.lancado !== alvo.id) {
        this.soltura.copy(centro).applyMatrix4(m.matrixWorld);
        this.lancado = alvo.id;
      }
      const destino = this.a.set(alvo.x+0.5, (alvo.piso ?? 0)+raio, alvo.y+0.5);
      centro.lerpVectors(this.soltura,destino,voo);
      centro.y += 4*voo*(1-voo)*(this.reduzido ? 0.55 : 1.25);
      centro.applyMatrix4(this.local);
    } else {
      this.lancado = undefined;
      for (let i=0; i<2; i++) {
        const mao = i ? g.direita : g.esquerda;
        const cor = TINTA[i ? u.a : u.b];
        this.filete(mao,centro,cor,i*Math.PI,0.016,raio*0.86,this.reduzido ? 4 : 8);
      }
    }
    const angulo = inclinacao + (this.reduzido ? 0 : voo*TAU);
    const boca = this.d.set(0,Math.cos(angulo),Math.sin(angulo)).multiplyScalar(1.53*raio).add(centro);
    m.frasco().segurar(u,centro,boca,raio);
    m.volume(m.vapor,TINTA.eter,centro.x,centro.y,centro.z,raio*1.15,raio*1.21);
  }

  private carregar(p: Preparo) {
    const m = this.materia, g = this.gesto;
    const lado = this.a.subVectors(g.direita, g.peito).dot(this.lateral) < 0 ? -1 : 1;
    const centro = this.c.copy(g.direita).addScaledVector(this.frente, 0.091).addScaledVector(this.lateral, lado*0.087);
    centro.y += 0.092 + 0.009*Math.sin(this.tempo*3);
    const visivel = this.a.subVectors(centro, g.peito).dot(this.lateral)*lado;
    if (visivel < 0.26) centro.addScaledVector(this.lateral, lado*(0.26-visivel));
    const gargalo = this.d.copy(centro).addScaledVector(this.lateral, lado*0.044);
    gargalo.y += p.b ? 0.188 : 0.163;
    m.frasco().segurar(p, centro, gargalo, p.b ? 0.127 : RAIO_FRASCO);
    const origem = g.antebraco(false);
    for (let i = 0; i < (p.b ? 2 : 1); i++) {
      const tinta = TINTA[i && p.b ? p.b : p.a];
      this.filete(origem, centro, tinta, i*Math.PI, 0.012, 0.072, this.reduzido ? 2 : 5);
      const u = fase(this.tempo*1.25 + i*0.54);
      const pingo = this.a.copy(gargalo).addScaledVector(this.lateral, (i ? 1 : -1)*(0.022 + 0.043*u));
      pingo.y += 0.026 + u*0.119;
      if (!this.reduzido) m.volume(m.luz, tinta, pingo.x,pingo.y,pingo.z, 0.017*(1-u), 0.032*(1-u));
      m.volume(m.vapor, tinta, pingo.x,pingo.y,pingo.z, 0.072, 0.116);
    }
  }

  private beber(p: Preparo, idade: number, levantar: number) {
    const m = this.materia, g = this.gesto;
    const cor = TINTA[p.a], segunda = TINTA[p.b ?? p.a];
    const gargalo = this.d.copy(g.esquerda);
    gargalo.y += 0.145;
    gargalo.lerp(g.boca, levantar);
    m.frasco().segurar(p, g.esquerda, gargalo, 0.092, suave((idade-240)/220));
    if (idade < 190 || idade > 705) return;
    const garganta = this.c.copy(g.boca).addScaledVector(this.frente, 0.064);
    const peito = this.d.copy(g.peito).addScaledVector(this.frente, 0.16);
    const u = suave((idade-190)/240);
    const passagem = this.a.lerpVectors(garganta, peito, u);
    const cauda = this.b.lerpVectors(garganta, peito, suave((idade-300)/235));
    m.haste(m.luz, cor, passagem, cauda, 0.038);
    m.volume(m.vapor, segunda, passagem.x, passagem.y, passagem.z, 0.119, 0.145);
    const frente = suave((idade-294)/411);
    if (this.reduzido || !frente) return;
    // A dose se ramifica através do peitoral até as duas mãos.
    for (let i = 0; i < 2; i++) {
      const destino = this.c.lerpVectors(peito, i ? g.direita : g.esquerda, frente);
      destino.y += Math.sin(frente*Math.PI)*0.081;
      this.filete(peito, destino, i ? segunda : cor, i*Math.PI, 0.027*(1-frente), 0.053, 5);
    }
  }

  private mutar(f: Formula, faseInicial: number, dose: Dose) {
    const m = this.materia, g = this.gesto, c = g.peito, cor = TINTA[f];
    if (f === 'eter') {
      // O vórtice carrega os fragmentos capturados, cada um em sua órbita.
      const n = Math.max(this.reduzido ? 2 : 3, Math.min(6, dose.armadura ?? 0));
      for (let i = 0; i < n; ++i) {
        const a = faseInicial + TAU*i/n - this.tempo*2.26;
        const de = this.c.set(c.x + 0.31*Math.cos(a), c.y-0.089+0.13*Math.sin(2*a), c.z + 0.31*Math.sin(a));
        const ate = this.d.set(c.x + 0.32*Math.cos(a+0.6), c.y-0.085+0.13*Math.sin(2*a+1.2), c.z + 0.32*Math.sin(a+0.6));
        m.haste(m.luz, cor, de, ate, 0.034, 1.25);
        m.haste(m.vapor, cor, de, ate, 0.094, 1.93);
        if (i < (dose.armadura ?? 0)) m.haste(m.metal, 0x937451, de, this.a.lerpVectors(de,ate,0.54), 0.064);
      }
      return;
    }
    for (let i = 0; i < 2; i++) {
      const lado = i ? 1 : -1;
      const u = fase(this.tempo*0.93 + i*0.52 + faseInicial);
      const arco = Math.sin(u*Math.PI);
      if (f === 'cristal') {
        for (let j = 0; j < (this.reduzido ? 2 : 3); j++) {
          const de = this.a.set(c.x+lado*0.15, c.y+0.026-j*0.055, c.z-0.048+j*0.062);
          const ate = this.b.copy(de);
          ate.x += lado*(0.124 + j*0.021);
          ate.y += 0.216 - j*0.066;
          m.haste(m.metal, cor, de, ate, 0.088 - j*0.011);
        }
      } else if (f === 'resina') {
        const braco = g.antebraco(!!i);
        const mao = i ? g.esquerda : g.direita;
        const de = this.c.lerpVectors(braco, mao, 0.26+u*0.66);
        const ate = this.d.copy(de);
        ate.y -= 0.039 + 0.15*arco*arco;
        m.haste(m.luz, cor, mao, braco, 0.082, 1.09);
        m.haste(m.luz, cor, ate, de, 0.028*arco);
      } else if (f === 'mercurio' || f === 'oleo') {
        const pe = g.pe(!!i);
        const de = this.c.copy(pe), ate = this.d.copy(pe);
        de.x += lado*0.047;
        if (f === 'oleo') {
          // O verniz se alonga atrás da bota conforme ela se ergue.
          ate.z -= 0.29 + 0.11*arco;
          ate.y = 0.046;
          m.haste(m.luz, cor, de, ate, 0.056);
          m.haste(m.vapor, cor, de, ate, 0.097, 1.47);
        } else {
          ate.x += lado*0.042;
          ate.y += 0.28 + 0.11*arco;
          this.filete(de, ate, cor, lado*Math.PI/2, 0.027, 0.089, this.reduzido ? 2 : 4);
        }
      } else if (f === 'fulminato') {
        const mao = i ? g.esquerda : g.direita;
        const de = this.c.copy(g.antebraco(!!i));
        de.x += 0.083*lado;
        this.filete(de, mao, cor, faseInicial + i*Math.PI, 0.019, 0.087, this.reduzido ? 2 : 4);
        const faisca = this.a.copy(mao);
        faisca.y += 0.056 + 0.19*u;
        faisca.x += lado*0.13*u;
        m.haste(m.luz, 0xf3c588, this.b.lerpVectors(mao,faisca,0.7), faisca, 0.014*(1-u));
      } else {
        const de = this.c.copy(c), ate = this.d.copy(c);
        de.x += 0.167*lado;
        de.y -= 0.14;
        ate.x += lado*(0.24 + 0.071*arco);
        ate.y += 0.23 + 0.19*u;
        m.haste(m.vapor, cor, de, ate, 0.137, 1.29);
        m.haste(m.luz, cor, de, this.a.lerpVectors(de,ate,0.32+0.18*arco), 0.039);
        if (!this.reduzido) m.haste(m.vapor, 0xb3592d, c, ate, 0.088, 1.44);
      }
    }
  }

  private revestir(dose: NonNullable<Retorta['imbuida']>, idade: number) {
    const m = this.materia, g = this.gesto;
    const cor = TINTA[dose.a], outra = TINTA[dose.b ?? dose.a];
    const pulso = this.reduzido ? 0 : 1 - suave(idade / 410);
    const cargas = Math.min(6, dose.cargas);
    m.haste(m.vapor, cor, g.direita, g.bico, 0.112 + 0.054*pulso, 1.31);
    // O verniz cobre a arma e cada carga deixa uma gota correndo pela lâmina.
    this.filete(g.direita, g.bico, cor, 0, 0.029+0.021*pulso, 0.037, this.reduzido ? 2 : 5);
    if (dose.b) this.filete(g.direita, g.bico, outra, Math.PI, 0.023, 0.043, this.reduzido ? 2 : 5);
    for (let i = 0; i < cargas; i++) {
      const t = (i + 0.34 + 0.21*Math.sin(this.tempo*3+i))/cargas;
      const ang = t*TAU + this.tempo*2.4;
      const gota = this.a.lerpVectors(g.direita,g.bico,t).addScaledVector(this.lateral, Math.cos(ang)*0.054);
      gota.y += Math.sin(ang)*0.047;
      const cauda = this.b.copy(gota);
      cauda.y -= 0.074 + 0.043*pulso;
      m.haste(m.luz, i % 2 ? outra : cor, cauda, gota, 0.027 + pulso*0.014);
    }
    m.volume(m.vapor, outra, g.bico.x, g.bico.y, g.bico.z, 0.131+pulso*0.073, 0.198);
  }

  private alivio(pressao: number, ruptura: boolean) {
    const m = this.materia, c = this.gesto.peito;
    const critico = ruptura || pressao >= 86;
    const cor = critico ? 0xd75f33 : pressao >= 61 ? 0xd4a266 : 0x99b7ae;
    const n = this.reduzido ? 0 : critico ? 5 : 2;
    for (let lado = -1; lado <= 1; lado += 2) {
      const valvula = this.a.copy(c);
      valvula.x += 0.151*lado;
      valvula.z -= 0.21;
      valvula.y += 0.104;
      m.volume(m.luz, cor, valvula.x, valvula.y, valvula.z, critico ? 0.039 : 0.024);
      for (let i = 0; i < n; i++) {
        const u = fase(this.tempo*(critico ? 1.66 : 0.94) + i/n + lado*0.17);
        const p = this.b.copy(valvula);
        p.x += lado*u*(ruptura ? 0.39 : 0.18);
        p.z += 0.092*Math.sin(7.8*u + this.tempo + lado)*u;
        p.y += (critico ? 0.43 : 0.23)*u;
        const r = (0.061 + 0.063*u)*Math.sin(Math.PI*u);
        m.volume(m.vapor, cor, p.x, p.y, p.z, r, r*1.69);
      }
    }
  }

  destruir() { this.materia.destruir(); }
}
