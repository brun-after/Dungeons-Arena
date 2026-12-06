// Marco 59 (05/12/2026, D-214): a matéria dos acertos das ultimates de cada classe. O espetáculo de cada ultimate (o
// círculo de conjuração e o roteiro dela, do começo da conjuração à última etapa) fica em render/vfx/ultimates/; aqui
// fica só o que salta de cada inimigo atingido, no jeito da classe (a runa ainda troca a matéria inteira).

import type { DefAssinatura } from '../cena';
import { cintilar, em, faiscasMetal, poeira } from '../emissoes';

const RUNAS = (n: number) => em({ textura: 'runa1', quantidade: n, vidaMs: [450, 800], velocidade: [10, 40], direcao: 'cima', escala: [0.25, 0.4], alpha: [1, 0], aditivo: true, raio: 12, cor: null });
const ALMAS = (n: number) => em({ textura: 'alma', quantidade: n, vidaMs: [600, 950], velocidade: [30, 80], direcao: 'cima', gravidade: -50, escala: [0.35, 0.5], alpha: [0.9, 0], aditivo: true, raio: 10, cor: null });
const PENAS = (n: number) => em({ textura: 'pena', quantidade: n, vidaMs: [600, 1000], velocidade: [40, 120], gravidade: 40, arrasto: 1.6, escala: [0.4, 0.3], alpha: [1, 0], raio: 6, cor: 0xfff6dc, giro: [-4, 4] });
const CACOS = (n: number) => em({ textura: 'caco', quantidade: n, vidaMs: [300, 520], velocidade: [90, 180], direcao: 'cima', abertura: 1.2, gravidade: 520, escala: [0.3, 0.15], alpha: [1, 0.2], raio: 4, cor: 0xe8f4f0, giro: [-10, 10] });
const LASCAS = (n: number) => em({ textura: 'estilhaco', quantidade: n, vidaMs: [300, 500], velocidade: [120, 220], escala: [0.4, 0.2], alpha: [1, 0], aditivo: true, raio: 4, cor: null, giro: [-10, 10] });

export const ULTIMATES_VFX = {
  ult_mago: { familia: 'arcano', impacto: [cintilar(6), RUNAS(2)], marca: 'queimado' },
  ult_guerreiro: { familia: 'fisico', impacto: [faiscasMetal(7), LASCAS(4)], marca: 'rachadura' },
  ult_arqueiro: { familia: 'arqueiro', impacto: [cintilar(5), LASCAS(3)] },
  ult_necromante: { familia: 'trevas', impacto: [ALMAS(3), cintilar(3)] },
  ult_aventureiro: { familia: 'terra', impacto: [PENAS(4), poeira(3, { forma: 'ponto' })] },
  // 06/12/2026: os cacos do frasco e a gota do elemento (o Alquimista, marco 60).
  ult_alquimista: { familia: 'veneno', impacto: [CACOS(4), cintilar(3)] },
} satisfies Record<string, DefAssinatura>;
