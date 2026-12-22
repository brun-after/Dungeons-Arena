// 22/12/2026. O chão é projetado ponto a ponto, inclusive nas diagonais e encostas.
// As silhuetas importantes continuam visíveis com o limite de partículas em zero.
import { CELULA_PX } from '../camera-calculo';
import type { CenaVfx, P } from './cena';
import type { QuadroExtraordinario } from './extraordinarias';
import { bordaDoMoinho, entre, fio, polar, saturar, TAU } from './formas-extraordinarias';
import type { Pincel } from './pincel';
import { pintarRitual } from './rituais2d';

export function pintarExtraordinaria(c: CenaVfx, p: Pincel, q: QuadroExtraordinario): void {
  const { tipo, de, ate, fase, t, simples } = q;
  const inicio = fase === 'inicio', fim = fase === 'fim';
  const a = c.tela(de), b = c.tela(ate);
  const cor = 0xffce74;
  const brilho = (no: P, tinta: number, escala: number, alpha: number) => {
    p.desenhar('clarao', no.x, no.y, { cor: tinta, sx: escala, alpha, aditivo: true });
  };
  const partes = simples ? 5 : 10;
  switch (tipo) {
    case 'procedural':
      if (q.ritual) pintarRitual(c, p, p.emUso < p.limite * .42 || q.simples ? q : { ...q, simples: true }, q.ritual);
      return;
    case 'floresta': {
      const ponta = inicio || fim ? b : a;
      const alfa = fim ? 1 - t : inicio ? 1 : saturar((1 - t) * 3);
      const comprimento = fim ? 1 - t : inicio ? 1 : saturar(t * 3);
      for (let i = 0; i < partes; i++) {
        const no = (k: number) => entre(a, b, k * comprimento / partes, Math.sin(k * 4.7) * 3);
        const u = no(i), v = no(i + 1);
        p.esticar('feixe', u, v, 28, { cor: 0x180d1d, alpha: alfa });
        p.esticar('feixe', u, v, 7, { cor: 0xff2926, alpha: alfa, aditivo: true });
        if (!simples && i % 2) p.desenhar('espinho', u.x, u.y, { cor: 0x7c1d27, rot: i, sx: .57, alpha: alfa });
      }
      p.desenhar('cipo', ponta.x, ponta.y, { sx: 1.42, cor: 0x270a18, alpha: alfa });
      if (!simples) p.desenhar('cipo', ponta.x, ponta.y, { sx: 1.24, cor: 0xd92934, alpha: alfa * .69, aditivo: true });
      if (inicio && !simples) brilho(entre(b, a, (t * 3) % 1), 0xff2728, .6, .9);
      brilho(ponta, 0xfa2828, 1, alfa * .55);
      return;
    }
    case 'supernova': {
      const centro = c.chao(de);
      const raio = q.raio * CELULA_PX;
      const alpha = inicio ? 1 : 1 - t;
      const k = inicio ? 1 : 1 - (1 - t) ** 4;
      const sx = raio * k / 14;
      p.desenhar('orla', centro.x, centro.y, { sx, sy: sx * (c.iso ? .5 : 1), cor: 0xff9331, alpha, aditivo: true });
      for (let i = 0; i < (simples ? 6 : 12); i++) {
        const ang = i * 2.4;
        const v = c.chao(polar(de, ang, q.raio));
        p.esticar('fenda', v, centro, 13, { cor: 0xff640d, alpha: alpha * .74, aditivo: true });
        if (!simples) brilho(entre(v, centro, inicio ? t : 1 - k), 0xffbc52, .33, alpha);
      }
      const y = centro.y - (c.iso ? 35 : 18) * (inicio ? saturar(t * 7) : 1 - k);
      const r = .79 + (simples ? 0 : .06 * Math.sin(t * 17));
      if (inicio) {
        p.desenhar('clarao', a.x, y, { cor: 0xff7625, sx: 2.65, alpha });
        if (!simples) for (let i = -1; i <= 1; i++) {
          p.desenhar('labareda', a.x + 8 * i, y - 8, { sx: .46, sy: 1 - Math.abs(i) * .3 + .2 * Math.sin(t * 32 + i), alpha: .81 });
        }
        p.desenhar('bola_ferro', a.x, y, { cor: 0x200d15, sx: r });
        p.desenhar('orla', a.x, y, { cor: 0xffb347, sx: r, aditivo: true });
      } else {
        brilho({ x: a.x, y }, 0xff7625, 4, alpha);
        if (!simples) p.desenhar('sol', a.x, y, { sx: 3.4 * k, alpha });
      }
      return;
    }
    case 'retorno': {
      const base = c.chao(fase === 'impacto' ? ate : de);
      if (fim) {
        for (let i = 0; i < (simples ? 3 : 8); i++) {
          const v = polar(base, i * TAU / 8, 6 + t * 13);
          brilho({ x: v.x, y: v.y - (1 - t * t) * (6 + i * 4) }, cor, .31, 1 - t);
        }
        return;
      }
      const alpha = inicio ? .84 : 1 - t;
      const altura = c.iso ? 1 : .68;
      const tempo = simples ? 0 : t;
      const sinal = (inicio ? b.x - a.x : a.x - b.x) < 0 ? -1 : 1;
      const corpo = (x: number, h: number) => ({ x: base.x + x * sinal * altura, y: base.y - h * altura });
      const membro = (u: P, v: P, largura: number, tinta = cor) => {
        p.desenhar('dente', (u.x + v.x) / 2, (u.y + v.y) / 2, {
          sx: largura * altura / 18, sy: (Math.hypot(u.x - v.x, u.y - v.y) + 3) / 30, alpha,
          rot: Math.atan2(v.y - u.y, v.x - u.x) - Math.PI / 2, cor: tinta,
        });
      };
      const ombro = corpo(6, 48), quadril = corpo(-1, 30), cabeca = corpo(9, 58);
      for (let i = 0; i < (simples ? 1 : 4); i++) {
        const ponta = corpo(-38 - 4 * i, 36 - i * 5 + 4 * Math.sin(tempo * 10 + i));
        p.esticar('cauda', ponta, ombro, 33, { cor, aditivo: true, alpha: alpha * .87 });
      }
      membro(ombro, quadril, 15);
      membro(ombro, cabeca, 6);
      p.desenhar('dente', cabeca.x, cabeca.y, { sx: .57 * altura * sinal, sy: .42 * altura, cor: 0xffedbe, aditivo: true, alpha });
      p.esticar('feixe', corpo(10, 58), corpo(15, 58), 4, { cor: 0x8c4b22, alpha });
      for (const lado of [-1, 1]) {
        const joelho = corpo(3 + 10 * lado, 17), pe = corpo(-4 + 16 * lado, 4);
        const cotovelo = corpo(7 - 12 * lado, 37), punho = corpo(15 - 13 * lado, lado < 0 ? 42 : 28);
        const tinta = lado < 0 ? 0xffda83 : 0xffebbc;
        membro(quadril, joelho, 9, tinta);
        membro(joelho, pe, 6, tinta);
        membro(pe, corpo(-4 + 16 * lado + 5, 2), 4, tinta);
        membro(ombro, cotovelo, 8, tinta);
        membro(cotovelo, punho, 6, tinta);
        p.desenhar('arco_luz', base.x, base.y, { cor, sx: 1.23, rot: lado * 1.57, plano: c.iso ? .5 : 1, aditivo: true,
          alpha: alpha * saturar((lado < 0 ? .5 : 1) * 8 - t * 8) });
      }
      for (let i = 0; i < (simples ? 1 : 3); i++) {
        const ponto = (j: number) => c.tela(fio(de, ate, (inicio ? 0 : t) + (inicio ? 1 : 1 - t) * j / partes, tempo, i));
        for (let j = 0; j < partes; j++) p.esticar('feixe', ponto(j), ponto(j + 1), 5, { cor: i === 0 ? 0xfff9dc : cor, alpha, aditivo: true });
      }
      brilho(ombro, cor, 1.6, .45 * alpha);
      return;
    }
    case 'pacto': {
      if (fase === 'impacto') {
        brilho(entre(a, b, t), 0xffecac, .95, 1 - t * t);
        brilho(b, cor, 1.3, t * (1 - t) * 3);
        return;
      }
      const n = Math.max(3, Math.min(15, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 14)));
      const pos = (i: number) => entre(a, b, i / n, 4 * Math.sin(i * 1.1));
      for (let i = 0; i < n; i++) {
        if (fim && i < n * t) continue;
        const u = pos(i);
        p.esticar('feixe', u, pos(i + 1), 5, { cor: i < 2 ? 0xfd3d36 : cor, aditivo: true });
        p.esticar('feixe', entre(u, b, 0, -5), entre(u, b, 0, 5), 4, { cor: 0xffedbb, aditivo: true });
      }
      p.esticar('dardo', entre(a, b, -.22), a, 17, { cor: 0xff4644, alpha: fim ? 1 - t : 1 });
      brilho(a, 0xf9313b, 1.1, fim ? 1 - t : .82);
      return;
    }
    case 'fortaleza': {
      if (!inicio) {
        const u = c.tela(polar(de, q.angulo, .87));
        for (let i = 0; i < (simples ? 3 : 9); i++) {
          p.desenhar('rocha', u.x + Math.sin(i * 7) * 26 * t, u.y + 32 * t * t - 9 * t,
            { sx: .35 - t * .16, rot: i + t, alpha: 1 - t });
        }
        brilho(u, cor, 1.3, 1 - t);
        return;
      }
      for (let i = 0; i < q.placas; i++) {
        const ang = q.angulo + (i - (q.placas - 1) / 2) * .56;
        const v = c.tela(polar(de, ang, .96));
        const y = v.y + (simples ? 0 : 21 * (1 - saturar(t * 12)) + 2 * Math.sin(10 * t + i));
        p.desenhar('basalto', v.x, y, { sx: .96, sy: 1.6 });
        p.desenhar('dente', v.x, y, { sx: .96, sy: 1.6, cor, aditivo: true, alpha: .76 });
        p.desenhar('vertice', v.x, y, { sx: .44, sy: .78, cor, aditivo: true });
      }
      return;
    }
    case 'coroa': {
      if (fase === 'impacto') {
        brilho(b, 0x9fddff, 1.6, 1 - t);
        p.desenhar('faceta', b.x, b.y, { sx: .9, sy: 1.5, alpha: 1 - t });
        return;
      }
      const n = simples ? 16 : 28;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const u = c.chao(bordaDoMoinho(de, q.raio, k));
        const v = c.chao(bordaDoMoinho(de, q.raio, k + 1 / n));
        const alpha = fim ? saturar(1 - t * 2 + k) : 1;
        p.esticar('feixe', u, v, 8, { cor: 0x71b6ff, alpha, aditivo: true });
        const altura = (simples || !inicio ? 1 : saturar(t * 12)) * (.97 + .26 * Math.sin(7 * i));
        const rot = Math.atan2(v.y - u.y, v.x - u.x) + .98;
        p.desenhar('gelo', u.x, u.y - 5 * altura, { rot, cor: 0xc0e9ff, sx: 1.45, sy: altura * 1.68, alpha });
        if (!simples && i % 3 === 0) brilho(u, 0x7eccff, .69, alpha * (.52 + .38 * Math.cos(t * 10 + i)));
      }
    }
  }
}
