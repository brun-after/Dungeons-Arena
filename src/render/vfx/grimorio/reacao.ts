import type { P } from '../cena';
import type { TexturaRica } from '../texturas';
import type { Forma } from './formas';
import { polar, soma, TAU, type Tela } from './tracos';

export function fogo(fase: number): TexturaRica {
  return (['labareda', 'fagulha_alta', 'fagulha_baixa', 'fagulha_alta'] as const)[Math.floor(fase * 10) & 3] ?? 'labareda';
}

/** O núcleo e o rastro seguem o caminho já percorrido. O calor sobe,
 * o líquido escorre e a refração acompanha a cabeça e a cauda. */
export function passagem(p: Tela, f: Forma, de: P, em: P, t: number, simples: boolean): void {
  const tinta = f.visual?.tinta;
  if (tinta === 'psiquico') {
    if (!simples) {
      p.espaco?.lente(em.x, em.y, 51, 0.98);
      p.espaco?.lente((em.x + de.x) / 2, (em.y + de.y) / 2, 34, 0.56);
    }
    p.desenhar('dobra', em.x, em.y, { sx: 2.35, rot: simples ? 0 : t * 4 });
  }
  if (tinta === 'trevas') {
    p.esticar('cauda', de, em, 48, { cor: 0x050409, alpha: 0.96 });
    p.desenhar('espectro', em.x, em.y, { sx: 1.69, rot: t });
  } else if (tinta === 'sagrado') {
    p.desenhar('clarao', em.x, em.y, { sx: 3.4, cor: 0xffefc6, alpha: 0.5, aditivo: true });
  } else if (tinta === 'veneno') {
    p.esticar('resina', de, em, 23, { alpha: 0.85 });
  }
  if (simples || (tinta !== 'fogo' && tinta !== 'veneno' && tinta !== 'trevas')) return;
  for (let i = 1; i <= 3; i++) {
    const u = i / 4;
    const x = em.x + (de.x - em.x) * u;
    const y = em.y + (de.y - em.y) * u;
    const alpha = 0.95 - 0.67 * u;
    if (tinta === 'veneno') {
      p.desenhar('bolha', x, y + u * u * 28, { sx: 0.49 - 0.16 * u, sy: 0.50, rot: Math.PI / 2, alpha });
    } else if (tinta === 'fogo') {
      p.desenhar(fogo(t + i * 0.14), x, y - u * 15, { sx: 1 - 0.55 * u, sy: 1.06 - u * 0.43, alpha });
    } else {
      p.desenhar('espectro', x, y - u * 10, { sx: 1.23 - u * 0.44, alpha, rot: t + i });
    }
  }
}

export function reacao(p: Tela, f: Forma, em: P, piso: P, t: number, simples: boolean, iso: boolean): void {
  const tinta = f.visual?.tinta;
  const k = iso ? 0.45 : 0.83;
  const u = 1 - (1 - t) ** 3;
  const alpha = Math.min(1, (1 - t) * 2.1);
  const a = simples ? 0 : t * TAU;
  const n = simples ? 2 : 5;
  switch (tinta) {
    case 'psiquico':
      if (!simples) p.espaco?.lente(em.x, em.y, 34 + 44 * u, alpha);
      p.desenhar('dobra', em.x, em.y, { sx: 1.1 + 2.8 * u, rot: a, alpha });
      break;
    case 'trevas':
      p.desenhar('fumaca1', piso.x, piso.y, { sx: 4.3, sy: 4.3 * k, cor: 0x020104, alpha });
      for (let i = 0; i < n; i++) {
        const b = polar(em, i * TAU / n + a * 0.4, 16 + 10 * u, k);
        p.desenhar('espectro', b.x, b.y - 17 * t, { rot: i - a, sx: 1.42, alpha });
      }
      break;
    case 'sagrado':
      p.esticar('feixe', soma(em, 0, -98), piso, 38 + u * 14, { cor: 0xffedc8, alpha: alpha * 0.5, aditivo: true });
      p.desenhar('sol', em.x, em.y, { sx: 2.6 - t, rot: a * 0.07, alpha });
      break;
    case 'veneno':
      p.desenhar('poca_veneno', piso.x, piso.y, { sx: 1 + u * 2.1, sy: (1 + u * 2.1) * k, cor: 0x90b255, alpha });
      for (let i = 0; i < n; i++) {
        const b = polar(piso, i * 2.4, (21 + i * 4) * u, k);
        const altura = (63 + 25 * i) * t * (1 - t);
        p.desenhar('bolha', b.x, b.y - altura, { sx: 0.72, sy: 0.86 - 0.3 * u, rot: i + a, alpha });
      }
      break;
    case 'terra':
    case 'gelo': {
      if (f.tumulo || f.visual?.figura === 'parede') break;
      const rocha = tinta === 'terra';
      if (rocha) p.desenhar('rachadura', piso.x, piso.y, { sx: 2.7 * u, sy: 2.7 * k * u, cor: 0x79593d, alpha });
      for (let i = 0; i < (simples ? 1 : 3); i++) {
        const fincado = f.permanencia === 'erupcao' || f.visual?.figura === 'pilar';
        const b = polar(piso, i * 2.4, (fincado ? 23 : 42) * u, k);
        if (!fincado) {
          p.desenhar(rocha ? 'basalto' : 'faceta', b.x, b.y - (80 + i * 35) * t * (1 - t), {
            sx: 0.59, sy: 0.48, rot: i * 2.4 + a, alpha,
          });
          continue;
        }
        const h = (1.16 + 0.28 * Math.sin(i * 11)) * u;
        p.desenhar(rocha ? 'estalagmite' : 'faceta', b.x, b.y - 13 * h, {
          sx: rocha ? 0.83 : h, sy: rocha ? 1.6 * h : 0.86,
          rot: (rocha ? 0 : -Math.PI / 2) + Math.cos(i * 2.4) * 0.42, alpha,
        });
      }
      break;
    }
    case 'fisico':
      p.desenhar('soco', em.x, em.y, { sx: 0.71 + 2.1 * u, alpha: alpha * (1 - t) });
      if (!simples) p.desenhar('fumaca2', piso.x, piso.y - 9 * u, {
        sx: 1.3 + 2 * u, sy: 1.4, alpha: alpha * 0.52, cor: 0xab9781,
      });
      break;
    case 'fogo':
      for (let i = 0; i < n; i++) {
        const b = polar(piso, i * 2.4, 25 * u, k);
        const h = (0.91 + 0.3 * Math.cos(a * 2 + i)) * (1.5 - 0.4 * t);
        p.desenhar(fogo(a * 0.17 + 0.15 * i), b.x, b.y - h * 13 - t * 14, { sx: 1.1, sy: h, alpha });
      }
      break;
  }
}
