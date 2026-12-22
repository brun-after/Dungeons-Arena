// A Raiz Vampira tem oito mutações além da Floresta Faminta. As linhas
// que continuam no chão respeitam o segmento e os pontos da simulação.
import { entre, polar, TAU } from '../vfx/formas-extraordinarias';
import { elevar, local, tela, type V } from './malha-extraordinaria';
import { juntar, salto, type Ourives } from './ourives';

function nervura(o: Ourives, a: V, b: V) {
  const { m, alpha, f, q, e } = o;
  const ponto = (u: number) => m.no(entre(a, b, u, .09 * Math.sin(16 * u) * Math.sin(Math.PI * u)), .095);
  const n = o.leve ? 6 : 13;
  let p = a;
  for (let i = 1; i <= n; i++) {
    const v = ponto(i / n);
    m.fio(p, v, .123, 0x21151d, alpha);
    m.fio(p, v, .035, e.ouro, alpha);
    const s = i % 2 ? 1 : -1;
    if (o.r.runa === 'gelo') o.lamina(p, local(v, q.angulo, -.08, .22 * s, .19 + .44 * o.variacao(i)), .18);
    else if (i % 2) o.motivo(v, q.angulo, .64, i);
    p = v;
  }
  m.brilho(ponto(f.tempo), .13, e.luz, alpha);
}

export function raizVampira(o: Ourives, a: V, c: V) {
  const { m, f, e, q, alpha, r } = o;
  if ((r.runa === 'vento' || r.runa === 'gelo') && !f.impacto) {
    nervura(o, a, c);
    if (r.runa === 'vento') {
      for (const s of [-1, 1]) {
        const meio = local(juntar(a, c, .5), q.angulo, 0, .51 * s, .71 + .32 * f.pulso);
        o.curva(a, meio, c, .083, e.ouro, .88, .012);
      }
    }
    return;
  }
  if (r.runa === 'raio' && f.impacto) {
    salto(o, elevar(a, .49), elevar(c, .6));
    return;
  }
  const n = o.leve ? 4 : 7;
  const raio = q.raio || .74;
  const raiz = elevar(c, .19);
  for (let i = 0; i < n; i++) {
    const ang = i * TAU / n + o.variacao(i) * .31;
    const meio = local(raiz, ang, .39, .18, .17);
    const v = m.no(polar(c, ang, raio * .86));
    o.curva(raiz, meio, v, .16, 0x231622, 1, .014);
    o.curva(raiz, elevar(meio, .05), v, .047, e.ouro, .89, 0);
    if (r.runa === 'fogo') o.motivo(v, ang, f.impacto ? 1.4 : .47 + .28 * f.tempo, i);
    if (r.runa === 'gelo') o.lamina(c, local(v, ang, .13, 0, .38 + .4 * o.variacao(i)), .185);
    if (r.runa === 'terra') {
      const dente = local(v, ang, -.21, 0, f.abertura * (.67 + .61 * o.variacao(i)));
      o.lamina(v, dente, .55, e, 1, .67);
      m.fio(meio, dente, .034, e.luz, alpha, .007);
    }
    if (r.runa === 'veneno' && f.impacto) {
      const fumaca = local(c, ang, f.tempo * .89, 0, .24 + .98 * f.tempo * o.variacao(i));
      m.halo(fumaca, .43 + .31 * f.tempo, e.corpo, .68 * alpha);
      o.motivo(fumaca, ang, .57, i);
    }
  }
  const olho = elevar(c, .82 + .08 * f.pulso);
  switch (r.runa) {
    case 'psiquico': {
      const l = tela(olho, -.78, 0), d = tela(olho, .78, 0);
      for (const s of [-1, 1]) {
        const alto = tela(olho, 0, s * (.56 + f.pulso * .24));
        o.curva(l, alto, d, .113, e.sombra, 1, .021);
        o.curva(l, alto, d, .041, e.ouro, 1, .011);
        o.curva(raiz, tela(olho, s * .63, -.47), s < 0 ? l : d, .123, e.corpo, 1, .042);
      }
      o.anel(olho, .23, e.ouro, .032);
      m.halo(olho, .39, e.corpo, alpha * .86);
      o.lamina(tela(olho, 0, -.21), tela(olho, 0, .21), .146, o.d);
      break;
    }
    case 'sagrado':
      o.curva(a, elevar(juntar(a, c, .5), 1.23), olho, .073, e.luz, 1, .014);
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1) - .5;
        const ponta = tela(olho, 1.97 * k * f.abertura, .86 - 2.54 * k * k);
        o.curva(raiz, tela(olho, -.25 * k, -.18), ponta, .14, e.corpo, 1, .021);
        o.curva(raiz, tela(olho, .28 * k, .09), ponta, .048, e.ouro, 1, .003);
        m.brilho(ponta, .13, e.luz, alpha);
      }
      break;
    case 'fogo':
      o.anel(c, raio, e.ouro, .03, true);
      o.motivo(raiz, f.giro, f.impacto ? 1.68 : 1.23, 21);
      m.halo(raiz, f.impacto ? 1.13 : .51, e.corpo, alpha);
      break;
    case 'veneno':
      if (f.impacto) break;
      for (let i = 0; i < n; i++) {
        const v = local(olho, i * TAU / n, .33 + .11 * f.pulso, 0, -.19);
        o.curva(raiz, v, elevar(olho, .56), .19, e.corpo, .89, .016);
        o.curva(raiz, v, elevar(olho, .56), .033, e.ouro, 1, .012);
      }
      m.halo(olho, .37, e.ouro, alpha);
      break;
    case 'raio':
      m.halo(olho, .42, e.ouro, alpha);
      o.anel(olho, .21, e.luz, .026);
      for (let i = 0; i < n; i++) o.motivo(raiz, i * TAU / n, .95, i);
      break;
    default:
      m.brilho(raiz, .23, e.luz, alpha);
  }
}
