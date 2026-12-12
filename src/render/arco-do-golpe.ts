// O arco do golpe de perto na cena 2D (12/12/2026). Quem é desenhado pelo atlas (os monstros comuns, e todos no
// celular) não tem a lâmina em 3D para o rastro (cena3d/rastro-da-lamina.ts); o atlas tem poucos quadros por golpe e o
// arco inteiro cabia em um ou dois. Aqui, o golpe risca no ar o arco que a arma (ou a garra) faz: a cabeça do traço
// acompanha o golpe até o impacto, o corpo do arco fica no ar e some devagar depois do acerto, como nos jogos de ação
// em vista de cima. Golpes seguidos alternam o lado; a estocada é um traço reto para a frente.

import type { Graphics } from 'pixi.js';
import { fracaoDaCarga, GOLPE_MIN_MS, PAUSA_DO_IMPACTO_MS } from './quadros-personagem';

/** Quanto o arco fica no ar depois do impacto (ms). */
const SOME_MS = 340;
/** Pontos ao longo do arco. */
const PONTOS = 18;

/** Quanto do arco já foi riscado (0 a 1) e quanto já sumiu (0 a 1), ou null fora do golpe. */
export function faseDoArco(preparo: number | null, desdeMs: number | null, conjuraMs: number): { riscado: number; some: number } | null {
  if (desdeMs === null) {
    if (preparo === null) return null;
    const carga = fracaoDaCarga(conjuraMs);
    const u = (preparo - carga) / (1 - carga);
    return u <= 0 ? null : { riscado: 0.85 * Math.min(1, u) ** 1.6, some: 0 };
  }
  const semPreparo = conjuraMs < 150 ? GOLPE_MIN_MS : 0;
  if (desdeMs < semPreparo) return { riscado: 0.85 * (desdeMs / semPreparo) ** 1.6, some: 0 };
  const t = desdeMs - semPreparo;
  // O golpe segue um pouco além do impacto (o corpo acompanha) e o arco some depois da pausa do acerto.
  const riscado = 0.85 + 0.15 * Math.min(1, t / 140);
  const some = Math.max(0, (t - PAUSA_DO_IMPACTO_MS * 0.5) / SOME_MS);
  return some >= 1 ? null : { riscado, some };
}

/**
 * Desenha o arco em `g` (no espaço do corpo: a origem nos pés). `angulo`: o rumo na tela; `raio`: o alcance do braço
 * em px; `alto`: a altura do peito em px; `lado`: 1 ou -1 (de onde o golpe vem); `estocada`: traço reto.
 */
export function desenharArco(g: Graphics, angulo: number, raio: number, alto: number, lado: number, estocada: boolean, cor: number, fase: { riscado: number; some: number }): void {
  g.clear();
  const alfa = (1 - fase.some) * (1 - fase.some) * 0.85;
  if (alfa <= 0.01) return;
  const cx = 0;
  const cy = -alto;
  // A tela é isométrica: o círculo do golpe no chão vira uma elipse achatada.
  const ponto = (a: number, r: number): [number, number] => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55];
  if (estocada) {
    const comp = raio * (0.5 + 0.7 * fase.riscado);
    const [px, py] = ponto(angulo, comp);
    const [bx, by] = ponto(angulo, raio * 0.25);
    const nx = -Math.sin(angulo) * 5;
    const ny = Math.cos(angulo) * 5 * 0.55;
    g.poly([bx + nx, by + ny, px, py, bx - nx, by - ny]).fill({ color: cor, alpha: alfa * 0.8 });
    g.moveTo(bx, by).lineTo(px, py).stroke({ color: 0xffffff, width: 1.5, alpha: alfa });
    return;
  }
  // O arco vai de 75° atrás do rumo, de um lado, a 70° além dele, do outro.
  const inicio = angulo - lado * 1.3;
  const fim = angulo + lado * 1.2;
  const cabeca = inicio + (fim - inicio) * fase.riscado;
  const externo: number[] = [];
  const interno: [number, number][] = [];
  for (let i = 0; i <= PONTOS; i++) {
    const k = i / PONTOS;
    const a = inicio + (cabeca - inicio) * k;
    // Fino na cauda e cheio perto da cabeça: a meia-lua do corte.
    const largura = raio * 0.32 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)) * (0.35 + 0.65 * k);
    externo.push(...ponto(a, raio));
    interno.push(ponto(a, raio - largura));
  }
  g.poly([...externo, ...interno.reverse().flat()]).fill({ color: cor, alpha: alfa * 0.55 });
  // O fio do corte, mais claro, na borda de fora.
  g.moveTo(externo[0] ?? 0, externo[1] ?? 0);
  for (let i = 2; i < externo.length; i += 2) g.lineTo(externo[i] ?? 0, externo[i + 1] ?? 0);
  g.stroke({ color: 0xffffff, width: 1.6, alpha: alfa * 0.9 });
}
