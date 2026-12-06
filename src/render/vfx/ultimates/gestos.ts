// Os gestos das ultimates (marco 59, 05/12/2026, D-214): as peças grandes com que cada roteiro monta a sua ultimate —
// a coluna que desce do círculo, a explosão na matéria da runa, a chuva, o giro, o leque, o orbe que incha e implode,
// as correntes, a lâmina gigante, a fenda, as almas, o que brota, a investida, o olho e o mergulho do companheiro.
// Todos recebem o instante (ms desde o começo da conjuração) e crescem com o rank (`p.n`). Só desenho.

import type { P } from '../cena';
import { arcoDeGolpe, brotar, cair, clarao, corrente, cupula, feixe, ondaDeChoque, orbitar, PX, relampago, tween, clarear } from '../blocos';
import { cintilar, em, poeira } from '../emissoes';
import { elastica, entra, pico, sai, type NomeTextura } from '../pincel';
import type { TexturaRica } from '../texturas';
import { anel, materiaDa, pontosEm, quantas, type PalcoUltimate } from './palco';

/** Chama `fn` no instante `ms` (desde o começo da conjuração). */
export function aos(p: PalcoUltimate, ms: number, fn: () => void): void {
  p.c.tocar({ ms: 1, atrasoMs: Math.max(0, ms), desenhar: () => false, aoFim: fn });
}

/** A matéria da runa saltando de um ponto (o que sobe do impacto). */
export function materia(p: PalcoUltimate, em0: P, n: number, raio = 1): void {
  const m = materiaDa(p.runa);
  const lista = [
    em({ textura: m.peca, quantidade: quantas(p, n, n * 2), vidaMs: [450, 900], velocidade: [60, 180], direcao: 'cima', abertura: 1.3, gravidade: 260, escala: [0.5, 0.25], alpha: [1, 0], aditivo: m.peca === 'cintilar' || m.peca === 'estrela', raio: raio * PX * 0.6, cor: null, giro: [-6, 6] }),
    em({ textura: m.sobe, quantidade: quantas(p, n, n * 2), vidaMs: [600, 1100], velocidade: [20, 70], direcao: 'cima', gravidade: -40, escala: [0.4, 0.15], alpha: [0.9, 0], aditivo: true, raio: raio * PX * 0.8, cor: null }),
  ];
  p.c.particulas.emitirLista(lista, em0.x, em0.y, p.cor);
}

/** A explosão: o clarão, a onda dupla, a matéria e a marca no chão. */
export function explosao(p: PalcoUltimate, ms: number, em0: P, raio: number, tremor: 'leve' | 'forte' = 'forte'): void {
  aos(p, ms, () => {
    const c = p.c;
    clarao(c, em0, p.cor, 1.8 + raio * 0.6, 240);
    ondaDeChoque(c, em0, p.cor, raio + 0.4, 460);
    ondaDeChoque(c, em0, p.clara, raio * 0.6, 320);
    materia(p, em0, 6, raio);
    c.marca(materiaDa(p.runa).marca, em0.x, em0.y, p.escura, 1 + raio * 0.7, 4000);
    c.tremor(tremor);
  });
}

/** A coluna de luz que desce do alto sobre um ponto (o círculo do céu soltando o golpe). */
export function coluna(p: PalcoUltimate, ms: number, em0: P, largura = 1, dur = 520): void {
  const c = p.c;
  c.tocar({ ms: dur, atrasoMs: ms, desenhar: (t, decorrido, pincel) => {
    const base = c.chao(em0);
    const topo = { x: base.x, y: base.y - 3.4 * PX };
    const desce = sai(Math.min(1, t / 0.25));
    const ponta = { x: base.x, y: topo.y + (base.y - topo.y) * desce };
    const fim = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
    const pulso = 1 + 0.1 * Math.sin(decorrido * 0.05);
    pincel.esticar('feixe', topo, ponta, 70 * largura * pulso * fim, { alpha: 0.55 * fim, cor: p.cor, aditivo: true });
    pincel.esticar('feixe', topo, ponta, 22 * largura * fim, { alpha: fim, cor: 0xffffff, aditivo: true });
    pincel.desenhar('clarao', ponta.x, ponta.y, { sx: 2 * largura * pulso, alpha: fim, cor: p.clara, aditivo: true });
  } });
}

/** O feixe reto e largo de `de` até `ate` (a descarga, a lança, o raio). */
export function feixeLargo(p: PalcoUltimate, ms: number, de: () => P, ate: () => P, largura = 1.6, dur = 520): void {
  aos(p, ms, () => {
    feixe(p.c, de(), ate(), p.cor, largura * (1 + 0.25 * p.n), dur);
    if (p.runa === 'raio') relampago(p.c, de, ate, p.clara, dur, largura * 0.6);
  });
}

/** Peças que caem em pontos sorteados da área, ao longo de `dur` ms (cometas, flechas, estacas). */
export function chuva(p: PalcoUltimate, ms: number, centro: P, raio: number, n: number, dur: number, o: { textura?: NomeTextura; quadros?: readonly TexturaRica[]; tamanho?: number; inclinacao?: number; estouro?: boolean } = {}): void {
  const m = materiaDa(p.runa);
  const total = quantas(p, n, Math.round(n * 1.8));
  pontosEm(centro, raio, total).forEach((q, i) => {
    cair(p.c, q, o.textura ?? m.peca, p.clara, {
      altura: 150 + (i % 3) * 25, ms: 220, atrasoMs: ms + (dur * i) / total, tamanho: (o.tamanho ?? 0.8) * (1 + 0.2 * p.n), inclinacao: o.inclinacao ?? 0.25,
      aditivo: true, ...((o.quadros ?? m.quadros) && { quadros: o.quadros ?? m.quadros }),
      aoChegar: () => {
        if (o.estouro !== false) ondaDeChoque(p.c, q, p.cor, 0.7, 260);
        p.c.particulas.emitirLista([poeira(2, { forma: 'ponto' }), cintilar(2)], q.x, q.y, p.cor);
      },
    });
  });
}

/** Peças girando em volta de um centro vivo (lâminas, estrelas, penas, ossos). */
export function giro(p: PalcoUltimate, ms: number, centro: () => P, raio: number, dur: number, textura: NomeTextura, n = 6, voltas = 2): void {
  aos(p, ms, () => {
    orbitar(p.c, centro, textura, p.clara, { n: quantas(p, n, n + 4), raio, ms: dur, voltas, tamanho: 0.9, aditivo: textura !== 'lamina' && textura !== 'osso', rastro: p.reduzido ? 0 : 2 });
    ondaDeChoque(p.c, centro(), p.cor, raio + 0.4, Math.min(dur, 500));
  });
}

/** Um leque de traços saindo de `de` na direção da mira (as descargas em leque, as flechas, o rugido). */
export function leque(p: PalcoUltimate, ms: number, de: () => P, alcance: number, abertura = 0.9, textura: NomeTextura = 'feixe', n = 5): void {
  aos(p, ms, () => {
    const o = de();
    const base = Math.atan2(p.dir.y, p.dir.x);
    const total = quantas(p, n, n + 4);
    for (let i = 0; i < total; i++) {
      const a = base + (total === 1 ? 0 : -abertura / 2 + (abertura * i) / (total - 1));
      const fim = { x: o.x + Math.cos(a) * alcance, y: o.y + Math.sin(a) * alcance };
      if (textura === 'feixe') feixe(p.c, o, fim, p.cor, 0.7, 380);
      else tween(p.c, { textura, de: o, para: fim, s: [0.9, 0.7], a: [1, 0.2], rot: [a + Math.PI / 2, a + Math.PI / 2], cor: p.clara, aditivo: true, ms: 320, curva: sai });
    }
    p.c.tremor('leve');
  });
}

/** O orbe que nasce, incha devagar e implode (ou estoura). */
export function orbe(p: PalcoUltimate, ms: number, em0: () => P, dur: number, tamanho = 1.6, alto = 0): void {
  const c = p.c;
  c.tocar({ ms: dur, atrasoMs: ms, desenhar: (t, decorrido, pincel) => {
    const q = c.tela(em0());
    const y = q.y - alto * PX;
    const k = t < 0.85 ? entra(t / 0.85) : 1 - (t - 0.85) / 0.15;
    const tremor = (Math.random() - 0.5) * 4 * t;
    const s = tamanho * (0.3 + 0.9 * k) * (1 + 0.2 * p.n);
    pincel.desenhar('clarao', q.x + tremor, y, { sx: s * 1.6, alpha: 0.5 * k, cor: p.cor, aditivo: true, rot: decorrido * 0.004 });
    pincel.desenhar('brilho', q.x + tremor, y, { sx: s * 2.2, alpha: 0.9 * k, cor: p.clara, aditivo: true });
    pincel.desenhar('choque', q.x, y, { sx: s * 1.3, alpha: 0.4 * k, cor: p.escura, aditivo: true, rot: -decorrido * 0.006 });
  } });
}

/** Correntes que saem de um centro até os pontos e seguram. */
export function correntes(p: PalcoUltimate, ms: number, centro: P, alvos: readonly P[], presoMs = 600): void {
  aos(p, ms, () => {
    for (const a of alvos) corrente(p.c, { de: () => centro, ate: () => a, cor: clarear(p.escura, 0.3), brilho: p.cor, ponta: 'algema', vooMs: 180, presoMs, recolheMs: 220 });
  });
}

/** A lâmina enorme que desce e crava. */
export function laminaGigante(p: PalcoUltimate, ms: number, em0: P, tamanho = 2.4): void {
  cair(p.c, em0, 'lamina', p.clara, { altura: 220, ms: 240, atrasoMs: ms, tamanho: tamanho * (1 + 0.2 * p.n), inclinacao: 0, aoChegar: () => {
    p.c.tocar({ ms: 900, desenhar: (t, _ms, pincel) => {
      const q = p.c.chao(em0);
      pincel.desenhar('lamina', q.x, q.y - 26 * tamanho, { sx: tamanho * 1.2, sy: tamanho * 1.6, rot: Math.PI, alpha: 1 - entra(t), cor: p.clara });
    } });
  } });
  explosao(p, ms + 240, em0, 1.2);
}

/** A fenda que corre pelo chão de `de` a `ate`, com a matéria saltando dela. */
export function fenda(p: PalcoUltimate, ms: number, de: P, ate: P, passos = 8): void {
  for (let i = 0; i <= passos; i++) {
    const f = i / passos;
    const q = { x: de.x + (ate.x - de.x) * f, y: de.y + (ate.y - de.y) * f };
    aos(p, ms + i * 45, () => {
      p.c.marca('rachadura', q.x, q.y, p.escura, 1.2 + p.n * 0.5, 4500);
      materia(p, q, 2, 0.4);
    });
    brotar(p.c, q, materiaDa(p.runa).peca, p.clara, 0.8 + 0.3 * p.n, 600, true, ms + i * 45);
  }
}

/** Almas (ou a peça dada) que voam em curva de `de` até os pontos. */
export function almas(p: PalcoUltimate, ms: number, de: () => P, alvos: readonly P[], textura: NomeTextura = 'alma'): void {
  alvos.forEach((a, i) => {
    tween(p.c, { textura, de: de(), para: a, s: [0.5, 0.9], a: [0.9, 0.6], cor: p.clara, aditivo: true, ms: 360, atrasoMs: ms + i * 50, curva: sai, subir: -30 - (i % 3) * 12, aoFim: () => { clarao(p.c, a, p.cor, 1, 160); } });
  });
}

/** O que brota do chão em pontos (mãos, cristais, lápides, garras, pedras). */
export function brotos(p: PalcoUltimate, ms: number, pontos: readonly P[], textura: NomeTextura, tamanho = 1, cor = p.clara, aditivo = false): void {
  pontos.forEach((q, i) => { brotar(p.c, q, textura, cor, tamanho * (1 + 0.15 * p.n), 1000, aditivo, ms + i * 60); });
}

/** A investida: o corpo vira um risco de luz de `de` até `ate`, com rastro. */
export function investida(p: PalcoUltimate, ms: number, de: P, ate: P, textura: NomeTextura = 'clarao'): void {
  const c = p.c;
  c.tocar({ ms: 300, atrasoMs: ms, desenhar: (t, _ms, pincel) => {
    const a = c.tela(de);
    const b = c.tela(ate);
    const k = sai(t);
    const ponta = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    pincel.esticar('feixe', a, ponta, 30 * (1 - t * 0.5), { alpha: 0.7 * (1 - t), cor: p.cor, aditivo: true });
    pincel.desenhar(textura, ponta.x, ponta.y, { sx: 1.4, alpha: 1 - t * 0.3, cor: p.clara, aditivo: true, rot: Math.atan2(b.y - a.y, b.x - a.x) });
  } });
  aos(p, ms, () => { c.particulas.emitirLista([poeira(5, { forma: 'linha' })], de.x, de.y, p.cor, ate); });
}

/** O olho que se abre sobre um ponto (o Olho da tempestade, a mira do caçador). */
export function olho(p: PalcoUltimate, ms: number, em0: P, dur: number, alto = 1.8, tamanho = 1.6): void {
  const c = p.c;
  c.tocar({ ms: dur, atrasoMs: ms, desenhar: (t, decorrido, pincel) => {
    const q = c.chao(em0);
    const abre = t < 0.3 ? elastica(t / 0.3) : t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1;
    const s = tamanho * (1 + 0.2 * p.n);
    pincel.desenhar('olho', q.x, q.y - alto * PX, { sx: s, sy: s * Math.max(0.05, abre), alpha: Math.min(1, abre * 1.4), cor: p.clara, aditivo: true });
    pincel.desenhar('clarao', q.x, q.y - alto * PX, { sx: s * 0.8, alpha: 0.5 * abre * (0.7 + 0.3 * Math.sin(decorrido * 0.02)), cor: p.cor, aditivo: true });
  } });
}

/** O companheiro (ou uma sombra) que mergulha do alto num ponto. */
export function mergulho(p: PalcoUltimate, ms: number, em0: P, textura: NomeTextura = 'garra', tamanho = 1.3): void {
  cair(p.c, em0, textura, p.clara, { altura: 200, ms: 230, atrasoMs: ms, tamanho: tamanho * (1 + 0.15 * p.n), inclinacao: 0.5, aoChegar: () => {
    ondaDeChoque(p.c, em0, p.cor, 1.2, 320);
    p.c.particulas.emitirLista([em({ textura: 'pena', quantidade: quantas(p, 5, 9), vidaMs: [500, 900], velocidade: [60, 160], gravidade: 40, arrasto: 1.6, escala: [0.45, 0.3], alpha: [1, 0], raio: 8, cor: 0xfff6dc, giro: [-4, 4] }), poeira(4, { forma: 'ponto' })], em0.x, em0.y, p.cor);
    p.c.tremor('leve');
  } });
}

/** A onda que corre do centro para fora (um anel ou vários). */
export function ondas(p: PalcoUltimate, ms: number, em0: () => P, raio: number, n = 1, textura: NomeTextura = 'choque'): void {
  for (let i = 0; i < n; i++) aos(p, ms + i * 120, () => { ondaDeChoque(p.c, em0(), i % 2 ? p.clara : p.cor, raio * (0.6 + (0.4 * (i + 1)) / n), 480, textura); });
}

/** O arco de golpe grande (o corte da lâmina) de `de` até `ate`. */
export function corte(p: PalcoUltimate, ms: number, de: () => P, ate: () => P, tamanho = 2, lado: 1 | -1 = 1): void {
  aos(p, ms, () => { arcoDeGolpe(p.c, de(), ate(), p.cor, tamanho * (1 + 0.2 * p.n), lado, 300); });
}

/** A cúpula que se fecha em volta (o véu, o halo, o abrigo). */
export function abrigo(p: PalcoUltimate, ms: number, em0: () => P, dur = 900, raio = 1): void {
  aos(p, ms, () => { cupula(p.c, em0, p.clara, dur, raio * (1 + 0.15 * p.n)); });
}

/** Um anel de peças que se acendem em volta de um ponto (lápides, estrelas, garras, miras). */
export function coroa(p: PalcoUltimate, ms: number, centro: P, raio: number, textura: NomeTextura, n = 6, dur = 900): void {
  anel(centro, raio, quantas(p, n, n + 4)).forEach((q, i) => {
    tween(p.c, { textura, de: q, s: [0.2, 0.9], a: [0, 1], cor: p.clara, aditivo: true, ms: dur, atrasoMs: ms + i * 40, curva: (t) => pico(t, 0.3) });
  });
}
