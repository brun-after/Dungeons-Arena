import { Graphics } from 'pixi.js';
import { temFuria } from '../combat/furia';
import { impulso, faixa } from '../combat/guerreiro/estado';
import type { Elemento } from '../combat/elementos';
import type { Entidade } from '../entities/entidade';
import type { PontaElemental } from '../progression/vinculo';
import type { Marcador } from './marcador';
import { centroDaCelula, type Projecao } from './projecao';
import { CELULA_PX } from './camera-calculo';

export function iraVisivel(e: Entidade, tick: number) {
  const v = e.guerreiro?.visual;
  return v?.frenesi && tick < v.ate;
}

export function poseGuerreiro(e: Entidade, tick: number) {
  if (e.morto || !temFuria(e)) return undefined;
  return { postura: e.guerreiro?.postura ?? 0, carga: impulso(e, tick) / 8 };
}

/** Os pontos do terreno usam a mesma projeção do personagem, inclusive em encostas. */
export function desenharGuerreiro(
  m: Marcador,
  e: Entidade,
  proj: Projecao,
  pt: { x: number; y: number },
  tick: number,
  ms: number,
  reduzido: boolean,
  cor?: (el: Elemento) => number,
) {
  m.marcial?.clear();
  if (!m.raiz.visible || e.morto || !temFuria(e)) return;
  const g = (m.marcial ??= m.sobre.addChildAt(new Graphics(), 0));
  const estado = e.guerreiro;
  const postura = estado?.postura ?? 0;
  const tom = (a: PontaElemental) => (a === 'fisico' ? 0xffcd82 : (cor?.(a) ?? 0xc4faff));
  const color = tom(estado?.aura ?? 'fisico');
  const k = proj.visao === 'iso' ? 0.5 : 0.77;
  const tempo = reduzido ? 0 : ms / 340;
  const ponto = (x: number, y: number) => {
    const c = centroDaCelula(x, y);
    const p = proj.projetar(c.x, c.y);
    return { x: p.x - pt.x, y: p.y - pt.y };
  };
  const raio = CELULA_PX * 0.42;
  const anel = (x: number, y: number, r: number, tinta: number, alpha: number, width = 2) =>
    g.ellipse(x, y, r, r * k).stroke({ color: tinta, alpha, width });
  for (const c of estado?.campos ?? []) {
    if (tick >= c.ate) continue;
    const { x, y } = ponto(c.x, c.y);
    const t = Math.max(0, (tick - c.inicio) / (c.ate - c.inicio));
    const alpha = 0.8 * Math.min(1, (1 - t) * 4);
    const tinta = tom(c.aura);
    const forte = c.golpe?.frenesi;
    const r = Math.max(raio, CELULA_PX * c.raio);
    const linha = { color: tinta, alpha, width: forte ? 3 : 2 };
    switch (c.tipo) {
      case 'trilha':
        g.ellipse(x, y, raio, raio * k).fill({ color: tinta, alpha: alpha * 0.2 });
        if (c.aura === 'fisico') {
          g.moveTo(x - 18, y + 6)
            .lineTo(x - 2, y - 3)
            .lineTo(x + 2, y + 3)
            .lineTo(x + 16, y - 7)
            .moveTo(x - 2, y - 3)
            .lineTo(x - 9, y - 9)
            .stroke(linha);
        } else {
          for (let i = -1; i <= 1; i++) {
            const a = tempo + c.x + i * 2;
            g.circle(x + i * 9, y - 6 - Math.sin(a) * 6, 2.5).fill({ color: tinta, alpha });
          }
        }
        break;
      case 'parede':
      case 'pilar':
        g.poly([x - 21, y - 34, x, y - 41, x + 21, y - 34, x + 21, y - 5, x, y + 4, x - 21, y - 5], true)
          .fill({ color: tinta, alpha: alpha * 0.32 })
          .stroke(linha);
        break;
      case 'decreto':
        g.poly([x, y - 65, x + 7, y - 55, x, y - 44, x - 7, y - 55], true).stroke(linha);
        g.moveTo(x, y - 61)
          .lineTo(x, y - 48)
          .stroke(linha);
        break;
      case 'reflexo': {
        const fim = ponto(c.x + (c.dx ?? 0) * t, c.y + (c.dy ?? 0) * t);
        g.moveTo(x, y).lineTo(fim.x, fim.y).stroke(linha);
        g.circle(fim.x, fim.y, 4).fill(tinta);
        break;
      }
      case 'fenda':
      case 'abalo':
      case 'impacto':
        for (let i = 0; i < (reduzido ? 4 : 8); i++) {
          const a = ((i * Math.PI) / 4) * (reduzido ? 2 : 1);
          const d = r * Math.min(1, t * 1.7);
          const dx = Math.cos(a) * d,
            dy = Math.sin(a) * d * k;
          g.moveTo(x + dx * 0.25, y + dy * 0.25)
            .lineTo(x + dx * 0.6 + 4, y + dy * 0.6 - 4)
            .lineTo(x + dx, y + dy)
            .stroke(linha);
          if (!reduzido) g.circle(x + dx, y + dy - 25 * Math.sin(Math.PI * t), 2).fill({ color: tinta, alpha });
        }
        break;
      case 'corte': {
        const fim = ponto(c.x + (c.dx ?? 0), c.y + (c.dy ?? 0));
        const ang = Math.atan2(fim.y - y, fim.x - x);
        g.arc(x, y, r, ang - 1.35, ang + 1.35).stroke({ ...linha, width: forte ? 6 : 3 });
        break;
      }
      case 'giro':
      case 'onda':
      case 'bastiao': {
        const d = c.tipo === 'onda' ? r * ((t * (forte && c.golpe?.postura === 2 ? 3 : 1)) % 1) : r;
        anel(x, y, d, tinta, alpha, linha.width);
        if (c.tipo === 'bastiao' || c.golpe?.postura === 1) {
          g.ellipse(x, y, d, d * k).fill({ color: tinta, alpha: alpha * 0.12 });
          anel(x, y - 13, d, tinta, alpha * 0.6);
        } else if (c.tipo === 'giro') {
          for (let i = 0; i < 3; i++) {
            const a = i * 2.094 + tempo * 2;
            const z = c.golpe?.postura === 2 ? d * (1 - t) : d * (0.5 + t * 0.65);
            g.moveTo(x + Math.cos(a) * z, y + Math.sin(a) * z * k)
              .lineTo(x + Math.cos(a + 0.6) * z * 0.8, y + Math.sin(a + 0.6) * z * 0.8 * k)
              .stroke(linha);
          }
        }
        if (forte) anel(x, y, d + 6, 0xff573b, alpha * 0.8);
        break;
      }
    }
  }
  const carga = faixa(impulso(e, tick));
  const pulso = 0.62 + 0.14 * Math.cos(tempo);
  anel(0, 0, raio, color, pulso, 1.5);
  const a = m.angulo;
  const frente = ponto(e.px + Math.cos(a), e.py + Math.sin(a));
  const ang = Math.atan2(frente.y, frente.x);
  const dx = Math.cos(ang),
    dy = Math.sin(ang);
  if (postura === 1) {
    for (let i = -1; i <= 1; i++) {
      const x = Math.cos(ang + i * 0.76) * 21,
        y = Math.sin(ang + i * 0.76) * 13;
      g.poly([x - 6, y - 22, x, y - 25, x + 6, y - 22, x + 5, y - 12, x, y - 8, x - 5, y - 12], true)
        .fill({ color, alpha: 0.18 })
        .stroke({ color, width: 1.5, alpha: pulso });
    }
  } else if (postura === 0) {
    g.moveTo(dx * 12 - dy * 6, dy * 12 - 12 + dx * 6)
      .lineTo(dx * 30, dy * 30 - 27)
      .lineTo(dx * 12 + dy * 2, dy * 12 - 12 - dx * 2)
      .stroke({ color, width: 2, alpha: pulso });
  } else {
    for (let i = 0; i < 3; i++) {
      const t = tempo * 0.4 + i * 2.094;
      const x = Math.cos(t) * raio,
        y = Math.sin(t) * raio * k;
      g.poly([x, y - 5, x + 4, y, x, y + 5, x - 4, y], true).fill(color);
    }
  }
  if (carga && estado) {
    const p = ponto(e.px + (estado.dx ?? 0), e.py + (estado.dy ?? 0));
    for (let i = 1; i <= carga; i++) {
      const x = p.x * i * 0.69,
        y = p.y * i * 0.69;
      g.moveTo(x - dx * 7 - dy * 6, y - dy * 7 + dx * 6)
        .lineTo(x, y)
        .lineTo(x - dx * 7 + dy * 6, y - dy * 7 - dx * 6)
        .stroke({ color, alpha: 0.8, width: 2 });
      if (!reduzido)
        for (const lado of [-1, 1]) {
          const z = i * 8 + Math.sin(tempo * 3 + i) * 4;
          g.circle(-dx * z + dy * lado * 10, -dy * z - dx * lado * 10, 5 - i * 0.55).fill({ color: 0xffdfb5, alpha: 0.38 });
        }
    }
  }
  const giro = estado?.campos?.find((c) => c.tipo === 'giro' && c.golpe?.postura === 2 && c.golpe.frenesi && c.ate > tick);
  if (giro || estado?.fila) {
    const distancia = giro ? CELULA_PX * 3 : CELULA_PX;
    const x = dx * distancia,
      y = dy * distancia;
    g.moveTo(dx * 20, dy * 20)
      .lineTo(x, y)
      .lineTo(x - dx * 12 + dy * 8, y - dy * 12 - dx * 8)
      .moveTo(x, y)
      .lineTo(x - dx * 12 - dy * 8, y - dy * 12 + dx * 8)
      .stroke({ color, width: 2, alpha: 0.85 });
  }
  const v = estado?.visual;
  if (v && tick < v.ate && (v.frenesi || v.id === 'desafio' || v.id === 'investida_de_escudo')) {
    const t = (tick - v.inicio) / (v.ate - v.inicio);
    const p = ponto(v.x, v.y);
    const tinta = v.frenesi ? 0xff5d40 : tom(v.aura);
    anel(p.x, p.y, 12 + 48 * t, tinta, 1 - t, 3);
    if (v.frenesi && !reduzido)
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + t * 3;
        const x = p.x * t + Math.cos(a) * 32 * (1 - t),
          y = p.y * t + Math.sin(a) * 18 * (1 - t) - 26;
        g.circle(x, y, 7 - 4 * t).fill({ color: tinta, alpha: 0.52 * (1 - t) });
      }
    if (v.id === 'desafio')
      for (const s of [-1, 1])
        g.moveTo(p.x - s * 18, p.y - 44)
          .lineTo(p.x + s * 18, p.y - 8)
          .stroke({ color: tinta, alpha: 1 - t, width: 3 });
  }
}
