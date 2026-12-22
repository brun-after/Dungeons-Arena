// Cada estampa é uma textura do atlas de combate. O Pixi recebe a mesma
// margem, os mesmos cortes e o mesmo tempo da malha 3D.
import type { Elemento } from '../../combat/elementos';
import type { Familia } from '../../combat/fusao/fenomenos';
import type { RitualVisual } from '../../combat/fusao/rituais';
import { CELULA_PX } from '../camera-calculo';
import type { CenaVfx, P } from './cena';
import type { QuadroExtraordinario } from './extraordinarias';
import { entre, polar, TAU } from './formas-extraordinarias';
import type { NomeTextura, Pincel } from './pincel';
import { entalhe, esmaltes, ritmo } from './rito';

const joia: Record<Familia, NomeTextura> = {
  passo: 'asa', dardo: 'dardo', onda: 'onda_som', fio: 'elo',
  selo: 'glifo_interno', terreno: 'dente', guarda: 'anteparo', espirito: 'alma',
};

const acima = (p: P, y: number, x = 0) => ({ x: p.x + x, y: p.y - y });

export function pintarRitual(c: CenaVfx, p: Pincel, q: QuadroExtraordinario, r: RitualVisual) {
  const f = ritmo(q, r);
  const { alpha, esmalte: e, detalhe: d, tempo, abertura, pulso, giro, impacto } = f;
  const { simples } = q;
  const base = c.chao(q.ate), de = c.chao(q.de);
  const ang = Math.atan2(base.y - de.y, base.x - de.x);
  const raio = (q.raio || .62) * CELULA_PX;
  const plano = c.iso ? .5 : 1;
  const linha = (a: P, b: P, esp: number, cor: number, luz = true) => {
    p.esticar('feixe', a, b, esp, { cor, alpha, aditivo: luz });
  };
  const estampa = (nome: NomeTextura, v: P, sx: number, cor: number, rot = 0, sy = sx, aditivo = true, opacidade = 1) => {
    p.desenhar(nome, v.x, v.y, { sx, sy, rot, cor, aditivo, alpha: alpha * opacidade });
  };
  const curva = (a: P, meio: P, b: P, esp: number, cor: number) => {
    const n = simples ? 2 : 5;
    let u = a;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const v = entre(entre(a, meio, t), entre(meio, b, t), t);
      linha(u, v, esp, cor);
      u = v;
    }
  };
  const motivo = (v: P, i: number, tam: number, elemento: Elemento = r.runa) => {
    const tom = esmaltes[elemento];
    const u = (tempo * 1.4 + entalhe(r.semente, i + 21)) % 1;
    const h = acima(v, (8 + u * 13) * tam);
    switch (elemento) {
      case 'fogo':
        estampa('labareda', h, .84 * tam, tom.ouro, 0, tam * (.92 + .42 * u));
        break;
      case 'gelo':
        estampa('faceta', h, .59 * tam, tom.luz, Math.sin(i) * .4, 1.2 * tam);
        break;
      case 'raio':
        p.esticar('fenda', v, acima(v, 33 * tam, 15 * Math.cos(i + Math.floor(tempo * 8))), 31, { cor: tom.luz, aditivo: true, alpha });
        break;
      case 'veneno':
        estampa('gota_viva', h, .51 * tam, tom.ouro, Math.sin(u * TAU) * .17, .75 * tam);
        estampa('orla', h, .25 * tam, tom.luz);
        break;
      case 'psiquico':
        estampa('iris', h, .93 * tam, tom.ouro, 0, (.68 + pulso * .27) * tam);
        break;
      case 'terra':
        estampa('rocha', h, .76 * tam, tom.ouro, u * .88, .87 * tam, false);
        estampa('estilhaco', acima(h, 8), .31 * tam, tom.luz, u);
        break;
      case 'trevas':
        estampa('fumaca1', h, 1.03 * tam, tom.sombra, giro, 1.22 * tam, false);
        estampa('cipo', h, .57 * tam, tom.ouro, Math.sin(u * TAU) * .28, tam * 1.03);
        break;
      case 'sagrado':
        estampa('estrela', h, .44 * tam, tom.luz, 0, tam * (.78 + .42 * pulso));
        break;
      case 'vento':
        estampa('arco_luz', h, tam * 1.22, tom.luz, giro + i, tam * .54);
        break;
    }
  };
  const adorno = (v: P) => {
    const rota = r.doacao === 'dardo' ? -1.57 : r.doacao === 'selo' ? giro : 0;
    estampa(joia[r.doacao], v, 1.03, d.ouro, rota);
    estampa('clarao', v, 1.31, e.ouro, 0, 1.31, true, .57);
    if (r.eco && !simples) estampa(joia[r.eco], acima(v, 18), .67, d.luz, giro * .36);
  };
  const margem = () => {
    p.desenhar('orla', base.x, base.y, { sx: raio / 14, sy: raio / 14 * plano, cor: e.ouro, alpha, aditivo: true });
  };
  const salto = () => {
    const a = acima(de, 25), b = acima(base, 25);
    let u = a;
    for (let i = 1; i <= 7; i++) {
      const v = acima(entre(a, b, i / 7), Math.sin(i / 7 * Math.PI) * (14 + entalhe(r.semente, i) * 22));
      linha(u, v, 11, e.corpo);
      linha(u, v, 5, e.luz);
      u = v;
    }
    estampa('clarao', b, 1.5, e.luz);
  };

  if (r.raiz) {
    if (!impacto && (r.runa === 'gelo' || r.runa === 'vento')) {
      linha(de, base, 18, e.sombra, false);
      linha(de, base, 6, e.ouro);
      if (r.runa === 'vento') curva(de, entre(de, base, .5, 21 + pulso * 12), base, 6, e.luz);
      for (let i = 0; i < 7; i++) {
        const v = entre(de, base, i / 6);
        if (r.runa === 'gelo') estampa('gelo', acima(v, 7), .91, e.ouro, .38 * Math.sin(i * 1.77), .87 + .44 * entalhe(r.semente, i));
        else motivo(v, i, .77);
      }
      return;
    }
    if (r.runa === 'raio' && impacto) { salto(); return; }
    if (r.runa === 'fogo') margem();
    const no = acima(base, 25);
    for (let i = 0; i < (simples ? 4 : 7); i++) {
      const u = i * TAU / (simples ? 4 : 7);
      const v = c.chao(polar(q.ate, u, q.raio || .72));
      p.esticar('fenda', base, v, 27, { alpha, cor: e.ouro, aditivo: true });
      if (r.runa === 'sagrado') {
        const t = acima(no, 24 * Math.sin(i * .52) + 12, (i - 3) * 13 * abertura);
        curva(base, no, t, 9, e.ouro);
        estampa('estrela', t, .43, e.luz);
      } else if (r.runa === 'veneno' && impacto) {
        estampa('fumaca3', acima(entre(base, v, tempo), tempo * 28), 1.44, e.corpo, giro, 1.51, false);
      } else if (r.runa === 'terra') estampa('basalto', acima(v, 14), 1, e.ouro, .17 * Math.sin(i), 1.66 * abertura);
      else if (r.runa !== 'psiquico' && r.runa !== 'veneno') motivo(v, i, .91);
    }
    estampa('cipo', no, 1.47, e.ouro, 0, 1.68);
    if (r.runa === 'psiquico') estampa('iris', acima(no, 9), 2.12, e.luz, 0, 1.23 + .3 * pulso);
    if (r.runa === 'veneno' && !impacto) estampa('gota_viva', no, .81 + pulso * .24, e.luz, 0, 1.67);
    if (r.runa === 'sagrado') curva(de, acima(entre(de, base, .5), 42), no, 9, e.ouro);
    return;
  }
  if (impacto && !q.raio) { salto(); return; }
  const linear = r.familia === 'passo' || r.familia === 'fio';
  if (linear) {
    linha(de, base, 7, e.ouro);
    if (q.raio > 1) for (const s of [-1, 1]) {
      const l = s * (q.raio - 1);
      linha(c.chao(entre(q.de, q.ate, 0, l)), c.chao(entre(q.de, q.ate, 1, l)), 4, e.ouro);
    }
  } else margem();
  const centro = acima(base, 34);
  switch (r.familia) {
    case 'passo': {
      const u = acima(entre(de, base, impacto ? .83 : .28 + .35 * tempo), 24);
      for (const lado of [-1, 1]) {
        for (let i = 0; i < (simples ? 3 : 6); i++) {
          const ponta = polar(u, ang + Math.PI + lado * (.25 + i * .21), (37 + i * 4) * abertura);
          const a = entre(u, ponta, .39);
          estampa('vertice', entre(a, ponta, .5), .42, i % 2 ? e.ouro : e.luz,
            Math.atan2(ponta.y - u.y, ponta.x - u.x) + 1.57, 1.21 * abertura);
          linha(u, ponta, 4, e.ouro);
        }
        curva(de, entre(de, base, .45, lado * 19), base, 5, e.luz);
      }
      adorno(u);
      break;
    }
    case 'dardo': {
      const v = acima(base, 84, -34 * Math.cos(ang));
      const guarda = entre(base, v, .58);
      linha(base, v, 14, e.sombra, false);
      linha(base, v, 5, e.luz);
      estampa('vertice', entre(base, v, .32), .94, e.ouro, -Math.cos(ang) * .39, 1.92);
      for (const lado of [-1, 1]) {
        const asa = acima(guarda, 11, lado * 22);
        curva(entre(base, v, .32), guarda, asa, 6, e.ouro);
        curva(asa, acima(asa, 19), v, 4, e.luz);
      }
      adorno(guarda);
      break;
    }
    case 'onda':
    case 'selo':
    case 'terreno': {
      const n = simples ? 4 : f.cortes;
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + giro * .38;
        const v = c.chao(polar(q.ate, a, (q.raio || .62) * .83));
        if (r.familia === 'onda') {
          const ponta = acima(v, abertura * 24);
          for (const s of [-1, 1]) curva(base, acima(entre(base, ponta, .48, 15 * s), 14), ponta, 6, s > 0 ? e.ouro : e.luz);
        } else if (r.familia === 'selo') {
          const k = polar(q.ate, a + TAU * 2 / n, (q.raio || .62) * .83);
          linha(v, c.chao(k), 4, e.ouro);
          estampa('vertice', v, .44, e.luz, a, .61);
        } else {
          const outro = c.chao(polar(q.ate, a + TAU / n, (q.raio || .62) * .83));
          const topo = acima(entre(v, outro, .5), 44 * abertura);
          const coluna = acima(v, 17 * abertura);
          if (r.runa === 'veneno') {
            estampa('cipo', coluna, 1.13, e.ouro, 0, 1.23 * abertura);
            estampa('gota_viva', acima(coluna, 11 + pulso * 4), .67, e.luz, 0, .89);
          } else if (r.runa === 'gelo') {
            for (const s of [-1, 0, 1]) estampa('gelo', acima(coluna, 0, s * 7), 1.06, e.luz, s * .44, abertura * (1.72 - .49 * Math.abs(s)));
          } else if (r.runa === 'fogo') {
            estampa('basalto', coluna, .94, e.corpo, 0, 1.21 * abertura);
            estampa('labareda', acima(coluna, 17), .78, e.luz, 0, 1.19 + .31 * Math.sin(i + tempo * 17));
          } else if (r.runa === 'raio') {
            for (const s of [-1, 1]) estampa('vertice', acima(coluna, 0, s * 4), .37, e.ouro, s * .22, 1.29 * abertura);
            estampa('estrela', acima(coluna, 15), .44, e.luz);
          } else estampa('dente', coluna, .76, e.ouro, 0, 1.45 * abertura);
          for (const ponta of [v, outro]) {
            if (r.runa === 'raio') p.esticar('fenda', acima(ponta, 28 * abertura), topo, 27, { aditivo: true, cor: e.ouro, alpha });
            else if (r.runa === 'gelo') linha(acima(ponta, 17 * abertura), topo, 5, e.ouro);
            else curva(ponta, acima(ponta, 41 * abertura), topo, 5, e.ouro);
          }
        }
      }
      if (r.familia === 'selo') p.desenhar('glifo', base.x, base.y, { sx: raio / 22, plano, rot: -giro, cor: e.luz, aditivo: true, alpha });
      adorno(r.familia === 'selo' ? base : centro);
      break;
    }
    case 'fio': {
      const a = acima(de, 20), b = acima(base, 20);
      linha(a, b, 7, e.ouro);
      curva(a, acima(entre(a, b, .5), 22), b, 6, e.luz);
      for (let i = 0; i < 10; i++) {
        const v = acima(entre(a, b, i / 9), Math.sin(i * Math.PI / 9) * 11);
        estampa(i % 2 ? 'elo' : 'elo_lado', v, 1.04, i % 2 ? e.ouro : e.luz, ang, .61 + .21 * pulso);
      }
      adorno(acima(entre(a, b, .5), 11));
      break;
    }
    case 'guarda':
      estampa('dente', centro, 2.37, e.sombra, Math.PI, 2.38, false);
      estampa('dente', centro, 2.21 * abertura, e.ouro, Math.PI, 2.22);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        estampa('vertice', acima(centro, 8 - i * 11, s * (34 - i * 4)), .51, e.ouro, .81 * s, 1.76);
      }
      adorno(centro);
      break;
    case 'espirito': {
      const testa = acima(centro, 25 + pulso * 5);
      estampa('fumaca1', centro, 2.2, e.sombra, 0, 2.6, false);
      estampa('dente', testa, 1.33, e.sombra, 0, 1.17, false);
      for (const s of [-1, 1]) {
        const ombro = acima(testa, -9, 12 * s);
        curva(ombro, acima(ombro, 13, 25 * s), acima(testa, 26, 29 * s), 11, e.ouro);
        linha(acima(testa, 1, 2 * s), acima(testa, 3, 8 * s), 6, e.luz);
        for (let i = 0; i < 4; i++) {
          const ponta = acima(base, i * 6, (7 + i * 11) * s);
          curva(ombro, acima(centro, 7, s * (i * 12 + 9)), ponta, i % 2 ? 11 : 6, i % 2 ? e.corpo : e.ouro);
        }
      }
      adorno(centro);
    }
  }
  const n = simples ? 2 : f.cortes;
  for (let i = 0; i < n; i++) {
    const v = linear ? entre(de, base, (i + .5) / n) : c.chao(polar(q.ate, giro + i * TAU / n, (q.raio || .62) * .77));
    motivo(v, i, .71 + .31 * entalhe(r.semente, i), i % 3 === 1 ? r.secundaria : r.runa);
  }
  if (impacto) estampa('clarao', base, 2.7, e.luz, 0, 1.61, true, .6);
}
