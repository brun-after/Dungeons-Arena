import type { Habilidade } from '../../combat/habilidades';
import { cair, clarao, tween } from './blocos';
import type { Acerto, AreaVfx, CenaVfx, P } from './cena';
import { em } from './emissoes';
import type { TexturaRica } from './texturas';

const materia = (elemento: Habilidade['elemento']): TexturaRica => {
  switch (elemento) {
    case 'gelo': return 'gelo';
    case 'fogo': return 'chama0';
    case 'veneno': return 'gota_viva';
    case 'raio': return 'estilhaco';
    default: return 'olho';
  }
};

/** Uma indicação pequena à mão conserva a silhueta. O volume maior pertence à forma que sai dela. */
export function prepararGerada(c: CenaVfx, h: Habilidade, pos: P, cor: number): boolean {
  if (!h.tags.includes('gerada')) return false;
  if (h.elemento === 'psiquico' && h.politicaImpacto === 'projetil') {
    c.tocar({
      ms: 145, desenhar(t, _ms, pincel) {
        const centro = c.tela(pos);
        pincel.desenhar('olho', centro.x + 9, centro.y - 7, {
          sx: .31, sy: .22, cor, alpha: (1 - t) * .86
        });
      }
    });
    return true;
  }
  const garra = h.politicaImpacto === 'contato' && (h.elemento === 'veneno' || h.elemento === 'psiquico');
  if (h.elemento !== 'gelo' && h.elemento !== 'raio' && !garra) return false;
  const textura = garra ? 'garra' : h.elemento === 'raio' ? 'arco' : 'estilhaco';
  c.particulas.emitirLista([em({
    textura, cor, quantidade: 1, alturaInicial: 6, raio: 3, direcao: 'cima',
    velocidade: [4, 8], vidaMs: [105, 150], escala: [.23, .09], alpha: [.72, 0]
  })], pos.x, pos.y, cor);
  return true;
}

/** As cinzas já caem sobre a primeira mira durante os últimos instantes da conjuração. */
export function anunciarCinzas(c: CenaVfx, mira: P): void {
  c.tocar({
    ms: 285, desenhar(t, _ms, pincel) {
      const q = c.chao(mira);
      for (const i of c.reduzido ? [-1, 1] : [-2, -1, 0, 1, 2]) {
        const queda = Math.min(1, t * .96 + (i + 2) * .05);
        const x = q.x + i * 7 + Math.sin(queda * 4 + i) * 3, y = q.y - 45 + queda * 39 - Math.abs(i) * 2;
        const alpha = Math.min(1, (1 - t) * 3);
        pincel.esticar('feixe', { x: x - 2, y: y - 7 }, { x, y }, 2.6, { cor: 0xa57659, alpha });
        pincel.desenhar('cinza', x, y, { sx: .78, sy: .5, rot: i + queda * 3, cor: 0x5e453a, alpha });
        pincel.desenhar('brasa', x + 1, y - 1, { sx: .2, cor: 0xf5a15a, alpha: alpha * .9 });
      }
    }
  });
}

/** Descarga presa às extremidades reais. O zigue-zague estreito deixa espaço para a criatura e o piso. */
function descarga(c: CenaVfx, de: P, ate: P, cor: number, altura = 0, atrasoMs = 0): void {
  c.tocar({
    ms: 235, atrasoMs, desenhar(t, _ms, pincel) {
      const a = c.chao(de), b = c.chao(ate);
      const x = b.x - a.x, y = b.y - a.y + altura;
      const comprimento = Math.max(1, Math.hypot(x, y));
      const perpendicular = { x: -y / comprimento, y: x / comprimento };
      const ponta = c.reduzido ? 1 : Math.min(1, .22 + t * 3.9);
      let anterior = { x: a.x, y: a.y - altura - 5 };
      for (let i = 1; i <= 5; i++) {
        const fracao = Math.min(ponta, i / 5);
        const quina = i === 5 ? 0 : (i % 2 ? 1 : -1) * Math.min(5, comprimento * .11);
        const ponto = { x: a.x + x * fracao + perpendicular.x * quina, y: a.y - altura - 5 + y * fracao + perpendicular.y * quina };
        const alpha = Math.min(1, (1 - t) * 2.2);
        pincel.esticar('feixe', anterior, ponto, 5.5, { cor, alpha });
        pincel.esticar('feixe', anterior, ponto, 2.2, { cor: 0xffedbb, alpha });
        anterior = ponto;
        if (fracao === ponta) break;
      }
    }
  });
}

function raioNaArea(c: CenaVfx, a: AreaVfx): void {
  const celulas = a.celulas;
  const de = a.origem;
  if (a.tipoArea === 'linha') {
    const distancia = (p: P) => Math.hypot(p.x - de.x, p.y - de.y);
    const ultimo = celulas.reduce((melhor, p) => distancia(p) > distancia(melhor) ? p : melhor, de);
    descarga(c, de, ultimo, a.cor);
    return;
  }
  if (a.tipoArea === 'quadrado') {
    const pontos = c.reduzido ? [a.mira] : [a.mira, celulas[Math.floor(celulas.length / 3)] ?? a.mira];
    pontos.forEach((p, i) => { descarga(c, p, p, a.cor, 38 + i * 5, i * 27); });
    return;
  }
  if (a.tipoArea === 'cone') {
    const dx = a.mira.x - de.x, dy = a.mira.y - de.y;
    const peso = (p: P, lado: number) => {
      const x = p.x - de.x, y = p.y - de.y;
      return x * dx + y * dy + lado * (x * dy - y * dx);
    };
    const haste = { x: de.x + Math.sign(dx) * .65, y: de.y + Math.sign(dy) * .65 };
    descarga(c, de, haste, a.cor);
    for (const lado of [-1, 1]) {
      const ponta = celulas.reduce((melhor, p) => peso(p, lado) > peso(melhor, lado) ? p : melhor, de);
      descarga(c, haste, ponta, a.cor, 0, 35);
    }
    return;
  }
  if (a.tipoArea === 'ao_redor') {
    const borda = celulas.filter(p => Math.max(Math.abs(p.x - de.x), Math.abs(p.y - de.y)) === a.raio)
      .sort((p, q) => Math.atan2(p.y - de.y, p.x - de.x) - Math.atan2(q.y - de.y, q.x - de.x));
    const passo = Math.max(1, Math.ceil(borda.length / (c.reduzido ? 3 : 7)));
    for (let i = 0; i < borda.length; i += passo) {
      const p = borda[i], q = borda[(i + 1) % borda.length];
      if (p && q) descarga(c, p, q, a.cor, 0, (i % 3) * 20);
    }
  }
}

export function areaGerada(c: CenaVfx, h: Habilidade, a: AreaVfx): void {
  const textura = materia(h.elemento);
  for (const p of a.celulas) {
    const distancia = Math.max(Math.abs(p.x - a.origem.x), Math.abs(p.y - a.origem.y));
    const atrasoMs = a.tipoArea === 'linha' || a.tipoArea === 'cone' ? Math.min(150, distancia * 22) : 0;
    tween(c, { textura, de: p, s: [.2, .55], a: [.9, 0], subir: -5, cor: a.cor, aditivo: true, ms: 240, atrasoMs });
  }
  if (h.elemento === 'raio') raioNaArea(c, a);
  if (a.tipoArea !== 'quadrado' || (h.elemento !== 'gelo' && h.elemento !== 'fogo')) return;
  const gelo = h.elemento === 'gelo';
  const passo = Math.max(1, Math.ceil(a.celulas.length / (c.reduzido ? 3 : 8)));
  a.celulas.forEach((p, i) => {
    if (i % passo) return;
    cair(c, p, gelo ? 'estilhaco' : 'cinza', gelo ? 0xa9dfef : 0xc99c78,
      { altura: gelo ? 36 : 25, ms: gelo ? 175 : 325, inclinacao: gelo ? .26 : .4, tamanho: gelo ? .79 : .56, atrasoMs: (i % 3) * 22 });
  });
}

export function contatoGerado(c: CenaVfx, h: Habilidade, a: Acerto): boolean {
  if (h.politicaImpacto === 'area') {
    clarao(c, a.ate, a.cor, .55, 130);
    return true;
  }
  if (h.politicaImpacto !== 'contato' || !['psiquico', 'veneno', 'gelo'].some(el => el === h.elemento)) return false;
  const corDoSulco = h.elemento === 'veneno' ? 0xe1f2ac : h.elemento === 'gelo' ? 0xd3f6ff : 0xebc8ed;
  c.tocar({
    ms: 285, desenhar(t, _ms, pincel) {
      const q = c.tela(c.ondeEsta(a.alvoId) ?? a.ate), progresso = c.reduzido ? 1 : Math.min(1, t * 4 + .12);
      const alpha = Math.min(.98, (1 - t) * 1.7);
      for (const faixa of [-1, 0, 1]) {
        const x = q.x + faixa * 6, y = q.y - 8;
        let anterior = { x: x - 9, y: y - 12 };
        for (let i = 1; i <= 4; i++) {
          const f = Math.min(progresso, i / 4);
          const ponto = { x: x - 9 + f * 19 + 4 * Math.sin(Math.PI * f), y: y - 12 + f * 23 };
          pincel.esticar('feixe', anterior, ponto, 5.3, { cor: a.cor, alpha });
          pincel.esticar('feixe', anterior, ponto, 1.8, { cor: corDoSulco, alpha });
          anterior = ponto;
          if (f === progresso) break;
        }
      }
    }
  });
  return true;
}
