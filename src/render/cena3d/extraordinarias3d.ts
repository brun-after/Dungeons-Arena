// 22/12/2026. A silhueta carrega o estado do combate. Os arcos contam o tempo
// de retorno, as placas contam as defesas e as bordas seguem a área real.
import type { Scene } from 'three';
import { procedural } from './rituais3d';
import type { QuadroExtraordinario as Quadro } from '../vfx/extraordinarias';
import { bordaDoMoinho, entre, fio, polar, saturar, TAU } from '../vfx/formas-extraordinarias';
import { arco, deslocar, elevar, local, MalhaExtraordinaria, type V } from './malha-extraordinaria';

const ouro = 0xffc46a, marfim = 0xfff4cf, rubro = 0xfa313b;
const varia = (n: number) => .5 + .5 * Math.sin(271.3 * n + .8);
const fim = (q: Quadro) => q.fase === 'fim' ? 1 - q.t : 1;

function floresta(m: MalhaExtraordinaria, q: Quadro) {
  const { de, ate, t, simples } = q;
  const ramo = q.fase === 'impacto';
  const secando = q.fase === 'fim';
  const alpha = ramo ? saturar((1 - t) * 3) : fim(q);
  const tempo = simples ? 0 : t;
  const n = simples ? 6 : 13;
  const parte = (f: number) => {
    const u = f * (ramo ? saturar(t * 4) : secando ? 1 - t : 1);
    const desvio = (.14 * Math.sin(f * 14) + .07 * Math.sin(f * 29)) * Math.sin(f * Math.PI);
    const h = .17 + Math.abs(.23 * Math.cos(f * 7)) + (ramo ? .08 : .46 * Math.abs(1 - 2 * f));
    return m.no(entre(de, ate, u, desvio), h * (secando ? 1 - t : 1));
  };
  let p = parte(0);
  for (let i = 1; i <= n; i++) {
    const u = i / n, v = parte(u);
    const pulso = (Math.cos(TAU * (u + tempo * 3)) + 1) / 2;
    m.fio(p, v, .115 + pulso * .045, 0x170e1c, alpha);
    m.fio(p, v, .076, 0x551121, alpha);
    m.fio(p, v, .026 + .02 * pulso, 0xff3539, (.45 + pulso * .54) * alpha);
    const s = i % 2 ? 1 : -1;
    const ponta = local(v, q.angulo, .04 - .18 * varia(i * 3), .19 * s, (.095 + .31 * varia(i)) * alpha);
    const raiz = local(v, q.angulo, -.12, .03 * s, .04);
    m.lasca(p, v, ponta, raiz, 0x170b17, 0x82192b, alpha);
    m.fio(raiz, ponta, .023, rubro, alpha, 0);
    if (!simples && i % 2) {
      const farpa = local(v, q.angulo, -.17, -.25 * s, .09);
      m.fio(v, farpa, .067, 0x190a14, alpha, .024);
      m.fio(farpa, local(farpa, q.angulo, .12, -.11 * s, .14), .034, 0x4d1225, alpha, 0);
    }
    p = v;
  }
  if (!ramo) {
    // As duas raízes opostas sobem em hélice só na presa que imobiliza e cura.
    for (const sinal of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const volta = (k: number) => m.no(polar(ate, sinal * Math.PI / 2 + k / n * 5, .42 - .18 * k / n), .06 + alpha * k / n * 1.14);
        const a = volta(i), b = volta(i + 1);
        m.fio(a, b, .108, 0x220c14, alpha);
        m.fio(a, b, .025, rubro, alpha * .83);
        if (i % 3 === 1) m.lasca(a, b, elevar(b, .32), elevar(a, .13), 0x190d17, 0x7e0f1b, alpha);
      }
    }
    if (!simples) m.brilho(parte(1 - (t * 3) % 1), .18, rubro, alpha);
  }
  m.halo(p, .46, rubro, alpha * .64);
}

function supernova(m: MalhaExtraordinaria, q: Quadro) {
  const { de, raio, t, simples } = q;
  const aviso = q.fase === 'inicio';
  const alpha = aviso ? 1 : 1 - t;
  const r = aviso ? raio : raio * (1 - (1 - t) ** 4);
  const n = simples ? 20 : 48;
  const centro = m.no(de);
  const sol = elevar(centro, aviso ? .19 + .76 * saturar(t * 5) : .95 * (1 - t));
  const rs = .295 + (simples ? 0 : .015 * Math.cos(t * 24));
  const calor = 0xff610a, amarelo = 0xffc34f;
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n, b = TAU * (i + 1) / n;
    const lado = m.no(polar(de, a, r)), proximo = m.no(polar(de, b, r));
    m.fio(lado, proximo, .135, calor, alpha * .27);
    m.fio(lado, proximo, .036, amarelo, alpha);
    if (!aviso) m.face(centro, lado, proximo, 0xff7f23, 0, alpha * .73, alpha * .73);
    if (i % 4 !== 0) continue;
    let deFenda = lado;
    for (let j = 1; j <= 5; j++) {
      const u = j / 5;
      const pt = m.no(entre(lado, centro, u, Math.sin(j * 2.2 + i) * .135 * (1 - u)));
      m.fio(deFenda, pt, .061, 0x501714, alpha);
      m.fio(deFenda, pt, .029, u <= t || !aviso ? amarelo : calor, alpha * .93);
      if (j % 2 && !simples) m.fio(pt, local(pt, a, -.18, j === 1 ? .21 : -.25, .01), .026, calor, alpha, .003);
      deFenda = pt;
    }
    if (!simples) {
      if (aviso) {
        const u = (t + .32 * varia(i)) % 1;
        m.brilho(m.no(entre(lado, centro, u), .12), .053 + .06 * varia(i), amarelo, .84);
        m.halo(lado, .16, calor, .6);
      }
      else {
        const cinza = local(centro, a, (1 + varia(i)) * t, 0, .08 + 4 * t * (1 - t) * varia(i + 5));
        m.fio(cinza, elevar(cinza, .15), .046, i % 8 ? 0x453434 : amarelo, alpha, .01);
      }
    }
  }
  m.halo(sol, aviso ? .85 : 1.6, calor, alpha * .85);
  if (!aviso) {
    m.halo(sol, .95, marfim, alpha);
    return;
  }
  // Silhueta do eclipse com filamentos que se erguem atrás do disco.
  if (!simples) for (let i = 0; i < 27; i++) {
    const u = (t * 2 + varia(i)) % 1;
    const ang = TAU * i / 27;
    const raiz = arco(sol, ang, rs * .94);
    const curva = elevar(arco(sol, ang - .22, rs + .15 * u), .06);
    const meio = elevar(arco(sol, ang + .04, rs + .17 * u), .19 * u);
    const ponta = elevar(arco(sol, ang - .09, rs * (1 + .71 * u)), .43 * u);
    m.face(raiz, curva, meio, calor, .93, .22, .41);
    m.face(curva, meio, ponta, calor, .26, .47, 0);
    m.fio(raiz, meio, .064, i % 3 ? calor : amarelo, 1 - u, .019);
    m.fio(meio, ponta, .025, amarelo, .8 - u, 0);
    if (i % 2) m.fio(ponta, elevar(ponta, .047), .024, amarelo, .7, 0);
  }
  const lados = simples ? 12 : 28;
  for (let i = 0; i < lados; i++) {
    const a = arco(sol, TAU * i / lados, rs), b = arco(sol, TAU * (i + 1) / lados, rs);
    m.face(sol, a, b, 0x1e1019);
    m.face(sol, a, b, 0xb12b0c, 0, .5, .5);
    m.fio(a, b, .1, calor, .7);
    m.fio(a, b, .035, 0xffec9a);
  }
}

// As juntas da casca de luz são seções transversais ao osso. O volume da
// ombreira e da bota permanece quando a direção do avanço muda.
function segmento(m: MalhaExtraordinaria, a: V, b: V, r1: number, r2: number, alpha: number) {
  const dx = b.x - a.x, dy = b.y - a.y, dh = b.h - a.h;
  const ang = Math.atan2(dy, dx), inclinacao = Math.atan2(Math.hypot(dx, dy), dh);
  const ponto = (origem: V, r: number, u: number) =>
    local(origem, ang, r * Math.cos(u) * Math.cos(inclinacao), r * Math.sin(u), -r * Math.cos(u) * Math.sin(inclinacao));
  let p = ponto(a, r1, 0), v = ponto(b, r2, 0);
  for (let i = 1; i <= 8; i++) {
    const b1 = ponto(a, r1, i * TAU / 8), b2 = ponto(b, r2, i * TAU / 8);
    m.quad(p, v, b2, b1, i % 3 === 0 ? marfim : i % 2 ? 0xb17742 : 0xffdb8a, alpha * .64);
    if (i === 2 || i === 6) m.fio(p, v, .014, marfim, alpha);
    p = b1;
    v = b2;
  }
}

function retorno(m: MalhaExtraordinaria, q: Quadro) {
  const { de, ate, t, simples } = q;
  const voltando = q.fase === 'impacto';
  const eco = m.no(voltando ? ate : de);
  if (q.fase === 'fim') {
    // A janela expirou. Só resta poeira de luz na origem, sem o fio de retorno.
    for (let i = 0; i < (simples ? 4 : 15); i++) {
      const p = local(eco, i * 2.4, .14 + t * .37, 0, (.23 + varia(i) * 1.18) * (1 - t * t));
      m.fio(p, elevar(p, .09), .04, ouro, 1 - t, 0);
    }
    return;
  }
  const a = q.angulo + (voltando ? Math.PI : 0);
  const alpha = q.fase === 'inicio' ? saturar((1 - t) * 9) : 1 - t;
  const corpo = (frente: number, lado: number, h: number) => local(eco, a, frente, lado, h);
  const tronco = corpo(.01, 0, .81), cabeca = corpo(.26, 0, 1.54);
  const tempo = simples ? 0 : t;
  const manto = (f: number, faixa: number) => corpo(.13 - 1.32 * f, faixa * (.18 + .24 * f),
    1.32 - .71 * f + .14 * f * Math.sin(f * 8 + faixa * 4 + tempo * 8) - .18 * Math.abs(faixa) * f);
  for (let i = 0; i < (simples ? 2 : 6); i++) {
    const l = (i / (simples ? 2 : 6)) * 2 - 1;
    for (let j = 0; j < 6; j++) {
      const v = j / 6, w = (j + 1) / 6;
      const borda = l + (simples ? 1 : .33);
      m.quad(manto(v, l), manto(v, borda), manto(w, borda), manto(w, l), i % 2 ? 0xffdb89 : 0xffedc5, alpha * .49 * (1 - v));
      m.fio(manto(v, l), manto(w, l), .017, marfim, alpha * (1 - v));
    }
  }
  const peito = corpo(.14, 0, 1.19), pescoco = corpo(.21, 0, 1.37);
  segmento(m, tronco, peito, .151, .228, alpha);
  segmento(m, peito, pescoco, .228, .101, alpha);
  segmento(m, pescoco, cabeca, .104, .148, alpha);
  segmento(m, cabeca, elevar(cabeca, .094), .148, .086, alpha);
  segmento(m, elevar(cabeca, .094), elevar(cabeca, .122), .086, 0, alpha);
  m.fio(corpo(.385, -.062, 1.524), corpo(.385, .062, 1.524), .038, 0x916435, alpha);
  // O joelho de avanço fica flexionado. A ponta do manto segue para trás.
  for (const lado of [1, -1]) {
    const joelho = corpo(lado * .21 + .1, lado * .11, .43);
    const pe = corpo(lado * .35 - .09, lado * .18, .08);
    const ombro = corpo(.12, .21 * lado, 1.22);
    const cotovelo = corpo(.15 - lado * .237, .29 * lado, .962);
    const punho = corpo(.32 - lado * .33, .27 * lado, lado < 0 ? 1.11 : .735);
    segmento(m, pe, joelho, .066, .099, alpha);
    segmento(m, joelho, corpo(.012, lado * .1, .82), .095, .136, alpha);
    segmento(m, pe, local(pe, a, .176, 0, -.042), .088, .047, alpha);
    segmento(m, ombro, cotovelo, .119, .066, alpha);
    segmento(m, elevar(ombro, .118), elevar(ombro, -.063), .067, .167, alpha);
    segmento(m, cotovelo, punho, .084, .05, alpha);
    segmento(m, punho, local(punho, a, .083, 0, -.043), .064, .041, alpha);
    if (!simples) for (let i = 0; i < 7; i++) {
      const u = (t * 1.5 + varia(i)) % 1;
      const p = corpo(-.27 - .91 * u, lado * (.11 + .33 * u), .53 + .88 * varia(i * lado));
      m.fio(p, elevar(p, .04), .023, marfim, alpha * (1 - u));
    }
  }
  m.halo(cabeca, .33, ouro, alpha * .68);
  if (q.fase === 'inicio') {
    // As duas meias-voltas diminuem como um pavio durante a janela de retorno.
    for (let i = 0; i < 24; i++) {
      if ((i + 1) / 24 < t) continue;
      const ponto = (k: number) => corpo(Math.cos(k * TAU / 24) * .54, Math.sin(k * TAU / 24) * .54, .03);
      m.fio(ponto(i), ponto(i + .92), .034, i < 12 ? marfim : ouro, .92);
    }
  }
  for (let i = 0; i < (simples ? 1 : 4); i++) {
    const ponto = (k: number) => {
      const f = q.fase === 'inicio' ? k : t + (1 - t) * k;
      return m.no(fio(de, ate, f, tempo, i), .87 + .17 * Math.sin(Math.PI * f) * Math.sin(f * 11 + tempo * 9 + i * 3.2));
    };
    let p = ponto(0);
    for (let j = 1; j <= 16; j++) {
      const b = ponto(j / 16);
      m.fio(p, b, i ? .018 : .041, i ? ouro : marfim, alpha * (i ? .74 : .96));
      p = b;
    }
    if (!simples) m.brilho(ponto((t * 2 + varia(i)) % 1), .12, ouro, alpha);
  }
}

function pacto(m: MalhaExtraordinaria, q: Quadro) {
  const { de, ate, t, simples } = q;
  const alpha = fim(q);
  const ponto = (u: number) => m.no(entre(de, ate, u), .9 + .12 * Math.sin(u * TAU * 1.25));
  const v = ponto(0), cura = ponto(1);
  if (q.fase === 'impacto') {
    m.brilho(ponto(t), .28, ouro, 1 - t * t);
    m.halo(cura, .69, marfim, 3.5 * t * (1 - t));
    return;
  }
  const n = Math.max(4, Math.min(32, Math.round(Math.hypot(v.x - cura.x, v.y - cura.y) * 3.4)));
  for (let i = 0; i < n; i++) {
    const a = ponto(i / n), b = ponto((i + 1) / n);
    const queda = q.fase === 'fim' ? saturar(2 * t - i / n) : 0;
    if (queda >= 1) continue;
    const cor = i < 2 ? rubro : ouro;
    m.fio(a, b, .093, cor, .23 * (1 - queda));
    m.fio(a, b, .024, cor, 1 - queda);
    const s = deslocar(a, 0, 0, -.35 * queda);
    m.fio(local(s, q.angulo, -.034, .05, -.096), local(s, q.angulo, .034, -.05, .096), .021, marfim, 1 - queda);
  }
  const ponta = local(v, q.angulo, -.77, 0, -.18);
  m.lasca(elevar(v, .095), elevar(v, -.095), ponta, local(v, q.angulo, -.32, .08, -.025), 0xb10f26, 0xff6e58, alpha);
  m.fio(v, ponta, .025, marfim, alpha, 0);
  m.halo(v, .46, rubro, alpha * .85);
  m.brilho(cura, .17, ouro, alpha);
  if (!simples) for (let i = 0; i < 7; i++) {
    const fio = local(v, q.angulo + i * .4 - 1.2, -.23 - varia(i) * .43, 0, .45 * Math.sin(i * 17 + t * 7));
    m.fio(v, fio, .038, rubro, alpha, 0);
  }
}

function placa(m: MalhaExtraordinaria, base: V, ang: number, alpha: number) {
  // Frente e verso chanfrados. O arco dourado continua visível contra a luz.
  const p = (lado: number, h: number, fundo = 0) => local(base, ang, fundo, lado, h);
  const arco = [[-.23, .08], [-.23, .95], [0, 1.17], [.23, .95], [.23, .08], [0, 0], [-.23, .08]] as const;
  const ladoFrente = Math.cos(ang) + Math.sin(ang) >= 0 ? 1 : -1;
  for (const sinal of [-ladoFrente, ladoFrente]) {
    const frente = sinal * .074;
    const centro = p(0, .56, frente * 1.56);
    for (let i = 1; i < arco.length; i++) {
      const a = arco[i - 1], b = arco[i];
      if (!a || !b) continue;
      const esq = p(a[0], a[1], frente), dir = p(b[0], b[1], frente);
      m.face(centro, esq, dir, i % 3 ? 0x39323a : 0x685149, alpha);
      if (sinal !== ladoFrente) m.quad(esq, dir, p(b[0], b[1], -frente), p(a[0], a[1], -frente), 0x78563b, alpha);
      m.fio(esq, dir, .029, ouroOpaco, alpha);
    }
    for (const lado of [-1, 1]) {
      const alto = p(lado * .15, .8, frente * 1.6), baixo = p(lado * .15, .22, frente * 1.6);
      m.fio(alto, baixo, .018, ouro, alpha);
      m.fio(alto, p(0, .98, frente * 1.6), .025, ouro, alpha);
      m.fio(baixo, p(0, .1, frente * 1.6), .023, ouroOpaco, alpha);
      m.lasca(p(0, .77, frente), p(0, .35, frente), p(lado * .09, .55, frente * 1.8), centro, 0x8b562b, ouro, alpha);
    }
  }
  for (const lado of [-1, 1]) {
    m.lasca(p(lado * .12, .96, -.048), p(lado * .22, .89, .07), p(lado * .21, 1.28), p(lado * .17, 1, .08), 0x876038, ouro, alpha);
  }
  m.brilho(p(0, 1.17), .111, ouro, alpha);
}
const ouroOpaco = 0xce9051;

function fortaleza(m: MalhaExtraordinaria, q: Quadro) {
  const { de, t, angulo, simples } = q;
  const inicio = q.fase === 'inicio';
  const escala = inicio && !simples ? saturar(t * 13) : 1;
  for (let i = 0; i < (q.fase === 'impacto' ? 1 : q.placas); i++) {
    const ang = q.fase === 'impacto' ? angulo : angulo + (i - (q.placas - 1) / 2) * .56;
    const base = m.no(polar(de, ang, .94), .14 + (simples ? 0 : .035 * Math.sin(17 * t + i)));
    if (inicio) {
      placa(m, elevar(base, -.86 * (1 - escala)), ang, .93);
    } else {
      if (q.fase === 'impacto') m.halo(elevar(base, .66), .61, ouro, 1 - t);
      for (let k = 0; k < (simples ? 3 : 10); k++) {
        const p = local(base, k * 2.4, .59 * t, 0, Math.max(-.09, .75 * varia(k) + t * .53 - 1.6 * t * t));
        const b = local(p, ang, .136, 0, .072);
        m.lasca(p, b, local(p, ang, 0, .12, .19 * Math.cos(k + t * 5)), elevar(p, .08),
          0x403636, k % 2 ? ouro : 0xa07553, 1 - t);
      }
    }
  }
}

function coroa(m: MalhaExtraordinaria, q: Quadro) {
  const { t, de, ate, raio, simples } = q;
  if (q.fase === 'impacto') {
    m.halo(m.no(ate, .27), .67, 0x9ce2ff, 1 - t);
    for (let i = 0; i < 5; i++) {
      const a = m.no(polar(ate, i * TAU / 5, .26));
      m.lasca(a, local(a, i, .12, 0, 0), elevar(a, .64 * (1 - t)), local(a, i, .04, .08, .26), 0x4d99d5, 0xe7fbff, 1 - t);
    }
    return;
  }
  const n = simples ? 20 : 36;
  for (let i = 0; i < n; i++) {
    const f = i / n;
    const u = q.fase === 'fim' ? saturar(1 - 2 * t + f) : simples ? 1 : saturar(t * 12 - f);
    const a = m.no(bordaDoMoinho(de, raio, f)), b = m.no(bordaDoMoinho(de, raio, f + 1 / n));
    m.fio(a, b, .13, 0x57b7ff, .47 * fim(q));
    m.fio(a, b, .037, 0xddf8ff, .83 * fim(q));
    if (!u) continue;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const h = (.45 + varia(i) * .41) * u;
    const nFaces = simples ? 1 : 4;
    let dorso = a, base = local(a, ang, .46, .16, .012), nervura = local(a, ang, .19, 0, .06);
    for (let j = 1; j <= nFaces; j++) {
      const k = j / nFaces, curva = k * k, altura = h * (1 - (1 - k) ** 2);
      const topo = local(a, ang, k * .52 + curva * .56, -.14 * Math.sin(k * Math.PI), altura);
      const fundo = local(a, ang, .46 + k * .62, (1 - k) * .18, h * curva);
      const eixo = local(a, ang, .19 + k * .89, .09 * Math.sin(Math.PI * k), .05 * (1 - k) + h * k);
      m.quad(dorso, topo, eixo, nervura, j % 2 ? 0xc4eaff : 0x84bfe8, .7 * u);
      m.quad(base, nervura, eixo, fundo, j % 2 ? 0x447eaf : 0x629fd4, .62 * u);
      m.fio(dorso, topo, .026, 0xe1f7ff, u);
      m.fio(nervura, eixo, .014, 0xacdfff, u);
      if (!simples && j === 2 && i % 3 === 0) m.brilho(topo, .11, 0xbbdaff, u * (.62 + .36 * Math.sin(t * 9 + i)));
      dorso = topo;
      base = fundo;
      nervura = eixo;
    }
  }
}

const desenhar = { floresta, supernova, retorno, pacto, fortaleza, coroa, procedural };
export class Extraordinarias3d {
  private readonly lote: MalhaExtraordinaria;

  constructor(cena: Scene, altura: (x: number, y: number) => number) {
    this.lote = new MalhaExtraordinaria(cena, altura);
  }

  quadro(efeitos: readonly Quadro[], vista: readonly number[]) {
    const [x1 = -Infinity, y1 = -Infinity, x2 = Infinity, y2 = Infinity] = vista;
    for (const q of efeitos) {
      const margem = q.raio + 2;
      if (Math.max(q.de.x, q.ate.x) < x1 - margem || Math.max(q.de.y, q.ate.y) < y1 - margem ||
          Math.min(q.de.x, q.ate.x) > x2 + margem || Math.min(q.de.y, q.ate.y) > y2 + margem) continue;
      desenhar[q.tipo](this.lote, efeitos.length > 8 && !q.simples ? { ...q, simples: true } : q);
    }
    this.lote.exibir();
  }

  destruir() { this.lote.destruir(); }
}
