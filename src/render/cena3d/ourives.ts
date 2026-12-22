// Um fio acompanha a trama. As lâminas têm seção de losango, dois gumes,
// nervura em relevo e faces com brilhos opostos. A cena reaproveita os lotes de geometria.
import type { Elemento } from '../../combat/elementos';
import type { RitualVisual } from '../../combat/fusao/rituais';
import type { QuadroExtraordinario } from '../vfx/extraordinarias';
import { TAU } from '../vfx/formas-extraordinarias';
import { entalhe, esmaltes, ritmo, type Esmalte } from '../vfx/rito';
import { arco, deslocar, elevar, local, tela, type MalhaExtraordinaria, type V } from './malha-extraordinaria';

export function juntar(a: V, b: V, u: number): V {
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, h: a.h + (b.h - a.h) * u };
}

export class Ourives {
  readonly f: ReturnType<typeof ritmo>;
  readonly e: Esmalte;
  readonly d: Esmalte;
  readonly leve: boolean;
  readonly alpha: number;
  constructor(readonly m: MalhaExtraordinaria, readonly q: QuadroExtraordinario, readonly r: RitualVisual) {
    this.f = ritmo(q, r);
    this.e = this.f.esmalte;
    this.d = this.f.detalhe;
    this.alpha = this.f.alpha;
    this.leve = q.simples;
  }

  variacao(i: number) { return entalhe(this.r.semente, i); }

  // Quando a peça está em pé, as arestas se abrem para os lados da câmera.
  lamina(a: V, b: V, largura: number, e = this.e, k = 1, ombro = .34) {
    const { m } = this;
    const alpha = this.alpha * k;
    const meio = juntar(a, b, ombro);
    const dx = b.x - a.x, dy = b.y - a.y, h = b.h - a.h;
    const plano = Math.hypot(dx, dy), tamanho = Math.hypot(plano, h);
    if (tamanho < .001) return;
    const u = plano > .0001 ? dx / plano : Math.SQRT1_2;
    const v = plano > .0001 ? dy / plano : Math.SQRT1_2;
    const raio = largura * .5;
    const esp = raio * .74 / tamanho;
    const l = deslocar(meio, -v * raio, u * raio, 0);
    const r = deslocar(meio, v * raio, -u * raio, 0);
    const frente = deslocar(meio, h * u * esp, h * v * esp, -plano * esp);
    const tras = deslocar(meio, -h * u * esp, -h * v * esp, plano * esp);
    for (const face of [tras, frente]) {
      m.face(a, face, l, e.sombra, alpha);
      m.face(l, face, b, e.corpo, alpha);
      m.face(a, face, r, e.corpo, alpha * .85);
      m.face(r, face, b, e.ouro, alpha * .79);
    }
    m.fio(l, b, .021, e.luz, alpha, .006);
    if (!this.leve) {
      m.fio(frente, b, .022, e.luz, alpha, .004);
      m.fio(a, r, .014, e.ouro, alpha);
    }
  }

  curva(a: V, c: V, b: V, largura: number, cor: number, k = 1, ponta = largura) {
    const n = this.leve ? 2 : 5;
    let p = a;
    for (let i = 1; i <= n; i++) {
      const f = i / n;
      const v = juntar(juntar(a, c, f), juntar(c, b, f), f);
      this.m.fio(p, v, largura + (ponta - largura) * (i - 1) / n, cor, this.alpha * k, largura + (ponta - largura) * f);
      p = v;
    }
  }

  anel(c: V, raio: number, cor: number, largura: number, chao = false, ang = 0, volta = TAU, k = 1) {
    const n = Math.max(4, Math.ceil((this.leve ? 12 : 28) * Math.abs(volta) / TAU));
    const ponto = (i: number) => chao ? local(c, ang + volta * i / n, raio, 0, 0) : arco(c, ang + volta * i / n, raio);
    let p = ponto(0);
    for (let i = 1; i <= n; i++) {
      const v = ponto(i);
      this.m.fio(p, v, largura, cor, this.alpha * k);
      p = v;
    }
  }

  // O elemento muda gesto, matéria e direção. As peças podem nascer na
  // trajetória, na ponta de uma ogiva ou nas sépalas da Raiz Vampira.
  motivo(c: V, ang: number, escala: number, i: number, el: Elemento = this.r.runa) {
    const { m, f, alpha } = this;
    const e = esmaltes[el];
    const u = (f.tempo * 1.57 + this.variacao(i + 10)) % 1;
    const p = (x: number, h: number, z = 0) => local(c, ang, x * escala, z * escala, h * escala);
    const tamanho = escala * (.84 + .26 * f.pulso);
    switch (el) {
      case 'fogo': {
        const labio = p(.15, .31);
        const topo = p(.2 * Math.sin(u * TAU), .65 + .33 * u);
        m.face(p(-.09, 0), labio, topo, e.ouro, alpha, alpha * .91, 0);
        this.curva(c, p(.49, .34), topo, .21 * escala, e.corpo, .79, 0);
        this.curva(c, p(-.09, .27), p(.07, .5), .131 * escala, e.luz, .91, .003);
        if (!this.leve) m.fio(topo, elevar(topo, .072), .034, e.ouro, alpha * (1 - u), 0);
        break;
      }
      case 'gelo': {
        this.lamina(c, p(.28, .81 + .12 * u), .26 * escala, e);
        if (!this.leve) this.lamina(c, p(-.09, .48, .18), .19 * escala, e);
        break;
      }
      case 'raio': {
        const desvio = .26 * Math.sin(Math.floor(f.tempo * 8) + i);
        const a = p(.22 + desvio, .29), b = p(-.08 + desvio, .31);
        const fim = p(.43, .81, .23);
        for (const w of [.097, .034]) {
          const cor = w > .04 ? e.ouro : e.luz, a1 = alpha * (w > .04 ? .43 : 1);
          m.fio(c, a, w, cor, a1);
          m.fio(a, b, w, cor, a1);
          m.fio(b, fim, w, cor, a1, 0);
        }
        m.fio(a, p(.59, .43, -.26), .018, e.luz, alpha, 0);
        break;
      }
      case 'veneno': {
        const bagas = p(.17, .53 + .18 * u);
        this.curva(c, p(-.39, .32), bagas, .071, e.corpo, 1, .023);
        m.halo(bagas, tamanho * .23, e.ouro, alpha * .64);
        this.anel(bagas, tamanho * .11, e.ouro, .02, false, -.5, 4.92);
        m.fio(bagas, elevar(bagas, -.21 * u), .032, e.luz, alpha, .008);
        break;
      }
      case 'psiquico': {
        const centro = p(.15, .41 + .17 * f.pulso);
        const a = tela(centro, -tamanho * .31, 0), b = tela(centro, tamanho * .31, 0);
        for (const s of [-1, 1]) this.curva(a, tela(centro, 0, s * tamanho * .38), b, .035, e.ouro, 1, .012);
        this.lamina(tela(centro, 0, -.13 * tamanho), tela(centro, 0, .13 * tamanho), .091, e);
        m.halo(centro, .24 * tamanho, e.corpo, alpha * .5);
        break;
      }
      case 'terra':
        for (let j = 0; j < (this.leve ? 1 : 3); j++) {
          const h = j * .27 + u * .12;
          const a = p(.11 * j, h);
          m.lasca(a, p(.24, h + .29), p(-.22, h + .23), p(.06, h + .16, .23), e.sombra, e.corpo, alpha);
          m.fio(p(.24, h + .29), p(-.22, h + .23), .024, e.ouro, alpha);
        }
        break;
      case 'trevas':
        for (const sinal of [-1, 1]) {
          const meio = p(sinal * (.28 + .11 * f.pulso), .27, .18);
          const fim = p(-.14 * sinal, .48 + .5 * u, .09);
          this.curva(c, meio, fim, .24 * escala, e.sombra, .91, .023);
          this.curva(c, elevar(meio, .08), fim, .061, e.ouro, .88, 0);
        }
        break;
      case 'sagrado': {
        const sol = p(.14, .4 + .16 * f.pulso);
        m.brilho(sol, tamanho * .23, e.ouro, alpha);
        m.fio(c, elevar(sol, .39 * tamanho), .037, e.luz, alpha, .004);
        if (!this.leve) this.anel(sol, .17 * tamanho, e.ouro, .018);
        break;
      }
      case 'vento':
        for (const lado of [-1, 1]) {
          const a = p(-.19, lado * .07, -.44), b = p(.64, .31 + u * .35, .18);
          this.curva(a, p(.22, .34 * lado, .71), b, lado > 0 ? .09 : .046, lado > 0 ? e.luz : e.ouro, .87, 0);
        }
        break;
    }
  }
}

export function salto(o: Ourives, a: V, b: V) {
  const { m, e, f, alpha } = o;
  const n = o.leve ? 5 : 11;
  let p = a;
  for (let i = 1; i <= n; i++) {
    const u = i / n, altura = Math.sin(u * Math.PI);
    const lado = (o.variacao(i + 12) - .5) * .41 * altura;
    const v = local(juntar(a, b, u), o.q.angulo, 0, lado, altura * (.45 + .28 * o.variacao(i)));
    m.fio(p, v, .135, e.corpo, alpha * .6);
    m.fio(p, v, .041, e.luz, alpha);
    if (!o.leve && i % 3 === 0) m.fio(v, local(v, o.q.angulo, .12, .29, -.21), .024, e.ouro, alpha, 0);
    p = v;
  }
  m.brilho(b, .29 + f.pulso * .07, e.ouro, alpha);
}
