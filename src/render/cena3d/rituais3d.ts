// 22/12/2026. O contorno baixo informa o alcance. A peça suspensa mostra o
// condutor, o adorno menor identifica a doação e a matéria nasce da runa.
import type { Familia } from '../../combat/fusao/fenomenos';
import type { QuadroExtraordinario } from '../vfx/extraordinarias';
import { entre, polar, TAU } from '../vfx/formas-extraordinarias';
import { arco, elevar, local, tela, type MalhaExtraordinaria, type V } from './malha-extraordinaria';
import { juntar, Ourives, salto } from './ourives';
import { raizVampira } from './raizes3d';

function margem(o: Ourives, centro: V, raio: number) {
  const { m, f, e, alpha } = o;
  const n = o.leve ? 16 : 40;
  let a = m.no(polar(centro, 0, raio));
  for (let i = 1; i <= n; i++) {
    const ang = i * TAU / n;
    const b = m.no(polar(centro, ang, raio));
    m.fio(a, b, .105, e.corpo, alpha * .47);
    m.fio(a, b, .033, e.ouro, alpha);
    if (i % (n / 8) === 0) {
      m.fio(b, local(b, ang, -.16, 0, .015), .056, e.luz, alpha, 0);
    }
    if (f.impacto) m.face(centro, a, b, e.ouro, alpha * .42, 0, 0);
    a = b;
  }
}

// A doação se encaixa no ponto de junção da peça. O eco é um segundo
// ornamento menor. Mantém-se a direção do golpe mesmo ao mudar de runa.
function adorno(o: Ourives, familia: Familia, c: V, tam: number, eco = false) {
  const { m, d, alpha, f } = o;
  const p = (x: number, y: number) => tela(c, x * tam, y * tam);
  const g = (ang: number, r: number) => arco(c, ang + f.giro, r * tam);
  switch (familia) {
    case 'passo':
      for (const s of [-1, 1]) {
        o.curva(c, p(.69 * s, -.11), p(1.07 * s, .64), .068, d.ouro, 1, .006);
        o.curva(p(0, .1), p(.49 * s, .08), p(.73 * s, .5), .041, d.luz, .88, .003);
      }
      break;
    case 'dardo':
      for (const s of [-1, 0, 1]) o.lamina(c, p(.57 * s, .98 - .32 * Math.abs(s)), .14 * tam, d);
      break;
    case 'onda':
      for (let i = 0; i < 3; i++) o.anel(c, (.53 + f.pulso * .31) * tam, d.ouro, .037, false, f.giro + i * TAU / 3, 1.67);
      break;
    case 'fio':
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const z = i * .43 - .61;
        o.curva(p(z, 0), p(z + .22, s * .36 * (i % 2 ? 1 : -1)), p(z + .43, 0), .026, d.luz);
      }
      break;
    case 'selo':
      for (let i = 0; i < 6; i++) m.fio(g(i * TAU / 6, .68), g((i + 2) * TAU / 6, .68), .024, d.luz, alpha);
      break;
    case 'terreno':
      for (const s of [-1, 1]) {
        const a = p(.38 * s, -.34), b = p(.68 * s, -.22);
        m.lasca(a, b, p(s, .43), p(.54 * s, .23), d.sombra, d.ouro, alpha);
        m.fio(a, c, .029, d.ouro, alpha);
      }
      break;
    case 'guarda':
      for (const s of [-1, 1]) {
        const p1 = p(.45 * s, .4);
        m.fio(c, p1, .058, d.ouro, alpha, .019);
        o.curva(p1, p(s * .63, -.33), p(0, -.67), .045, d.ouro, 1, .014);
      }
      break;
    case 'espirito':
      for (const s of [-1, 1]) {
        const alma = g(Math.PI * s / 2, .63);
        m.brilho(alma, tam * .19, d.luz, alpha);
        o.curva(alma, g(s * 1.57 - .5, 1), g(s * 1.57 - 1.54, .47), .053, d.ouro, .86, 0);
      }
      break;
  }
  if (!eco && o.r.eco && !o.leve) adorno(o, o.r.eco, p(0, .84), tam * .53, true);
}

function passo(o: Ourives, a: V, b: V) {
  const { m, e, f, q, alpha } = o;
  const ang = q.angulo;
  const raiz = elevar(juntar(a, b, f.impacto ? .83 : .28 + .35 * f.tempo), .37);
  const n = o.leve ? 4 : 8;
  for (const s of [-1, 1]) {
    const asa = (u: number) => local(raiz, ang, -.12 - u * .37, s * u * .76 * f.abertura, .19 + .51 * u);
    let anterior = raiz;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n;
      const base = asa(u);
      const fim = local(base, ang, -(.42 + u * .68) * f.abertura, s * (.19 + u * .39), (u * u - .31) * f.abertura);
      o.lamina(base, fim, .136 + .11 * u, i % 3 ? e : o.d);
      m.fio(anterior, base, .053, e.ouro, alpha);
      if (!o.leve) o.curva(anterior, local(fim, ang, .14, -.08 * s, -.21), fim, .017, e.luz, .81, .005);
      anterior = base;
    }
    o.curva(a, local(raiz, ang, 0, s * .48, -.11), b, .048, e.ouro, .82, .013);
  }
  m.brilho(raiz, .27, e.luz, alpha);
  adorno(o, o.r.doacao, elevar(raiz, .16), .53);
}

function dardo(o: Ourives, c: V) {
  const { m, q, f, e, alpha } = o;
  const ang = q.angulo;
  const ponta = elevar(c, f.impacto ? 0 : (1 - f.abertura) * .84);
  const p = (u: number, lado = 0) => local(ponta, ang, -u * 1.17, lado, u * 1.97);
  const base = p(.58);
  o.lamina(base, ponta, .49, e, 1, .22);
  m.fio(base, p(1.17), .102, e.sombra, alpha, .041);
  m.fio(base, p(1.17), .026, e.ouro, alpha, .019);
  for (const s of [-1, 1]) {
    o.lamina(p(.49), p(.68, .43 * s), .136, o.d);
    o.curva(p(.32), p(.53, .17 * s), p(.68, .43 * s), .043, e.ouro, 1, .017);
    o.curva(p(.61), p(.82, .41 * s), p(1.12), .025, e.luz, .87, 0);
    if (!o.leve) for (let i = 0; i < 4; i++) {
      const u = i / 4;
      o.lamina(p(.81 + u * .19), p(1 + u * .14, s * (.24 - .097 * u)), .085, e, .8);
    }
  }
  m.halo(ponta, .44, e.ouro, alpha);
  adorno(o, o.r.doacao, base, .61);
}

function onda(o: Ourives, c: V, raio: number) {
  const { m, f, e, alpha } = o;
  const n = o.leve ? 5 : f.cortes + 2;
  const r = raio * (f.impacto ? .38 + .56 * f.abertura : .53 + .23 * f.abertura);
  for (let i = 0; i < n; i++) {
    const ang = f.giro * .48 + i * TAU / n;
    const topo = local(c, ang, r, 0, .29 + .31 * f.pulso);
    const a = local(c, ang, r * .51, 0, .05);
    for (const s of [-1, 1]) {
      const meio = local(c, ang, r * .53, raio * .23 * s, .53 * f.abertura);
      m.face(a, meio, topo, s < 0 ? e.corpo : e.ouro, 0, alpha * .62, alpha * .24);
      o.curva(c, meio, topo, .063, s < 0 ? e.ouro : e.luz, .83, .018);
    }
    o.lamina(local(c, ang, r * .78, 0, .13), topo, .14, e, .87);
  }
  const sol = elevar(c, .61);
  m.halo(sol, .43, e.ouro, .68 * alpha);
  adorno(o, o.r.doacao, sol, .55);
}

function fio(o: Ourives, a: V, b: V) {
  const { m, q, f, e, alpha } = o;
  const n = Math.min(o.leve ? 4 : 10, Math.max(3, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 1.63)));
  const p = (k: number) => elevar(juntar(a, b, k / n), .53 + .32 * Math.sin(Math.PI * k / n));
  for (let i = 0; i < n; i++) {
    const ang = f.giro + i * Math.PI / 2;
    const u = p(i), v = p(i + 1);
    for (const s of [-1, 1]) {
      const meio = local(p(i + .5), q.angulo, 0, s * Math.cos(ang) * .34, s * Math.sin(ang) * .34);
      o.curva(u, meio, v, .093, e.sombra, .97, .071);
      o.curva(u, meio, v, .037, s > 0 ? e.luz : e.ouro, .98, .023);
    }
    if (i % 2 === 1) o.lamina(u, elevar(u, -.37), .12, o.d);
  }
  m.fio(p(0), p(n), .016, e.ouro, alpha);
  adorno(o, o.r.doacao, p(f.impacto ? n * f.abertura : n * .5), .49);
}

function selo(o: Ourives, c: V, raio: number) {
  const { m, f, e, alpha } = o;
  const n = o.leve ? 5 : f.cortes;
  const r = raio * (.67 + .18 * f.abertura);
  const centro = elevar(c, .039);
  o.anel(centro, r, e.ouro, .021, true);
  o.anel(centro, r * .44, e.luz, .028, true);
  for (let i = 0; i < n; i++) {
    const ang = f.giro * .44 + i * TAU / n;
    const l = (a: number, d: number) => local(centro, ang + a, d * r, 0, .014);
    const folha = l(0, .93);
    const meio = l(0, .34);
    for (const s of [-1, 1]) {
      const petala = l(Math.PI * s / n, .67);
      m.face(meio, petala, folha, s < 0 ? e.corpo : e.ouro, alpha * .18, alpha * .68, alpha * .13);
      o.curva(l(s * Math.PI / n, .36), petala, folha, .033, e.ouro, .97, .014);
      m.fio(l(s * Math.PI / n, .51), folha, .019, e.luz, alpha);
    }
    if (!o.leve) o.lamina(folha, elevar(folha, .31 + .27 * f.pulso), .115, o.d);
  }
  const nucleo = elevar(c, .47);
  m.brilho(nucleo, .15, e.luz, alpha);
  adorno(o, o.r.doacao, nucleo, .63);
}

function terreno(o: Ourives, centro: V, raio: number) {
  const { m, f, e, alpha } = o;
  const n = o.leve ? 4 : f.cortes;
  const coluna = (k: number) => m.no(polar(centro, k * TAU / n + f.giro * .11, raio * .83));
  for (let i = 0; i < n; i++) {
    const a = coluna(i), b = coluna(i + 1);
    // A nave da frente é mais baixa e não esconde quem está dentro.
    const h = f.abertura * (a.x + a.y > centro.x + centro.y ? .39 : 1.08);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const alto = elevar(a, h);
    const ogiva = elevar(juntar(a, b, .5), h * 1.33);
    // A pedra sustenta abóbadas, a seiva brota dos arcos e os dentes
    // glaciais se inclinam para fora. A corrente salta entre os pináculos.
    if (o.r.runa === 'veneno') {
      for (const s of [-1, 1]) {
        const fruto = local(alto, ang, s * .26, .13, -.14 * h);
        o.curva(a, local(a, ang, -.18 * s, .16, .65 * h), fruto, .13, e.corpo, 1, .012);
        o.curva(fruto, local(fruto, ang, -.18 * s, 0, .39 * h), alto, .081, e.ouro, .98, .003);
      }
      m.halo(alto, .26, e.ouro, alpha * .74);
    } else if (o.r.runa === 'fogo') {
      o.lamina(a, alto, .39, e, .83, .68);
      o.motivo(elevar(alto, -.19), ang, h * .77, i + 131);
    } else if (o.r.runa === 'gelo') {
      for (const s of [-1, 0, 1]) o.lamina(a, local(alto, ang, .41 * s, -.21, h * (.38 - .39 * Math.abs(s))), .29, e);
    } else if (o.r.runa === 'raio') {
      for (const s of [-1, 1]) o.lamina(a, local(alto, ang, .14 * s, .11, 0), .115, e);
      m.brilho(alto, .13, e.luz, alpha);
    } else {
      o.lamina(a, elevar(alto, h * .39), .34, e, .96, .59);
      o.lamina(a, alto, .19, o.d, 1, .22);
    }
    for (const p of [a, b]) {
      const grande = elevar(p, h * 1.23);
      if (o.r.runa === 'raio' || o.r.runa === 'gelo') {
        const ponta = elevar(p, h * .73);
        m.fio(ponta, ogiva, .039, e.luz, alpha);
        m.face(ponta, ogiva, elevar(ogiva, -.29), e.ouro, alpha * .37, alpha * .51, 0);
      } else {
        o.curva(p, grande, ogiva, .049, e.ouro, 1, .023);
        if (!o.leve) o.curva(p, elevar(grande, -.08), elevar(ogiva, -.13), .022, e.luz, .91, .01);
      }
    }
    m.fio(a, b, .031, e.sombra, alpha);
  }
  adorno(o, o.r.doacao, elevar(centro, .72), .73);
}

function guarda(o: Ourives, c: V) {
  const { m, e, f, alpha } = o;
  const base = elevar(c, .84);
  const p = (x: number, y: number, z = 0) => local(base, Math.PI / 4, z, -x * f.abertura, y);
  const crista = p(0, .18, .24);
  const ponta = p(0, -.71);
  const topo = p(0, .94);
  for (const s of [-1, 1]) {
    const borda = p(s * .56, .41), meio = p(s * .44, -.24);
    m.face(crista, borda, topo, e.corpo, alpha * .74);
    m.face(crista, borda, meio, e.sombra, alpha * .91);
    m.face(crista, meio, ponta, e.corpo, alpha * .63);
    m.fio(topo, borda, .049, e.ouro, alpha);
    m.fio(borda, meio, .047, e.ouro, alpha);
    m.fio(meio, ponta, .048, e.ouro, alpha);
    o.curva(ponta, p(.44 * s, -.12), p(.36 * s, .27), .038, e.luz, 1, .018);
    o.curva(p(.36 * s, .27), p(.26 * s, .61), topo, .032, e.luz);
    for (let i = 0; i < (o.leve ? 1 : 3); i++) {
      o.lamina(p(s * (.4 - i * .09), -.23 - i * .14), p(s * (1.12 - i * .15), .6 - i * .33), .16, i % 2 ? o.d : e);
    }
  }
  m.fio(ponta, topo, .029, e.ouro, alpha);
  adorno(o, o.r.doacao, crista, .55);
}

function espirito(o: Ourives, c: V) {
  const { m, f, e, alpha } = o;
  const h = elevar(c, .86 + .16 * f.pulso);
  const p = (x: number, y: number, z = 0) => local(h, Math.PI / 4, z, x * f.abertura, y);
  const testa = p(0, 1.03, .04), queixo = p(0, .28, .07);
  for (const s of [-1, 1]) {
    const face = p(.25 * s, .59, .18);
    const ombro = p(.52 * s, .32);
    m.face(testa, face, queixo, 0x100c1a, alpha);
    m.face(testa, face, ombro, e.corpo, alpha * .86);
    m.face(queixo, face, ombro, e.sombra, alpha * .89);
    m.fio(testa, face, .029, e.ouro, alpha);
    m.fio(p(.04 * s, .55, .19), p(.16 * s, .59, .19), .04, e.luz, alpha, .008);
    o.curva(face, p(.73 * s, .66), p(.59 * s, 1.22), .17, e.corpo, .98, 0);
    o.curva(face, p(.68 * s, .74), p(.59 * s, 1.22), .038, e.luz, .98, 0);
    const n = o.leve ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const base = juntar(queixo, ombro, u), vizinho = juntar(queixo, ombro, u + 1 / n);
      const meio = p(s * (.21 + u * .32), -.25, .31 * Math.sin(f.giro + i));
      const baixo = p(s * (.05 + .84 * u + .23 * Math.cos(f.giro + i)), -.71 + u * u * .92, -.51);
      m.face(base, vizinho, meio, i % 2 ? e.corpo : e.sombra, alpha, alpha, alpha * .51);
      m.face(vizinho, meio, baixo, e.corpo, alpha * .91, alpha * .76, 0);
      o.curva(base, meio, baixo, .034, i % 2 ? e.ouro : e.luz, .91, 0);
    }
  }
  adorno(o, o.r.doacao, p(0, .06, .27), .43);
}

export function procedural(m: MalhaExtraordinaria, q: QuadroExtraordinario) {
  if (!q.ritual) return;
  const o = new Ourives(m, q, q.ritual);
  const { e, f, r, alpha } = o;
  const a = m.no(q.de), c = m.no(q.ate);
  if (r.raiz) {
    raizVampira(o, a, c);
    return;
  }
  if (f.impacto && !q.raio) {
    salto(o, elevar(a, .65), elevar(c, .65));
    return;
  }
  const linear = r.familia === 'fio' || r.familia === 'passo';
  const raio = q.raio || .62;
  if (linear) {
    m.fio(a, c, .121, e.corpo, alpha * .62);
    m.fio(a, c, .04, e.luz, alpha);
    if (q.raio > 1) for (const s of [-1, 1]) {
      const l = s * (q.raio - 1);
      m.fio(m.no(entre(a, c, 0, l)), m.no(entre(a, c, 1, l)), .027, e.ouro, alpha * .87);
    }
  } else margem(o, c, raio);
  switch (r.familia) {
    case 'passo': passo(o, a, c); break;
    case 'dardo': dardo(o, c); break;
    case 'onda': onda(o, c, raio); break;
    case 'fio': fio(o, a, c); break;
    case 'selo': selo(o, c, raio); break;
    case 'terreno': terreno(o, c, raio); break;
    case 'guarda': guarda(o, c); break;
    case 'espirito': espirito(o, c); break;
  }
  // A matéria não altera o alcance. Nas linhas nasce sobre os nós e
  // nos discos surge dentro da margem do aviso.
  const n = o.leve ? 2 : f.cortes;
  for (let i = 0; i < n; i++) {
    const ang = f.giro + i * TAU / n;
    const u = (i + .5) / n;
    const base = linear ? m.no(entre(a, c, u, .14 * Math.cos(ang)), .13) :
      m.no(polar(c, ang, raio * (.78 + .07 * Math.sin(i * 2.4))));
    o.motivo(base, linear ? q.angulo + Math.PI / 2 : ang, (.58 + o.variacao(i + 23) * .38) * (.43 + f.abertura * .57), i,
      i % 3 === 1 && r.secundaria ? r.secundaria : r.runa);
  }
  if (f.impacto) m.halo(elevar(c, .43), 1.13 * (1 - q.t * .51), e.luz, alpha * .48);
}
