import { ESTAMPAS } from './grimorio/atlas';
// Atlas rico de efeitos (marco 26, 29/10/2026, D-124). As texturas do atlas antigo são carimbos planos de Graphics;
// estas são pintadas uma vez num canvas 2D, com gradiente, sombreado e ruído, em células de 64 px (vistas como 32 px
// de mundo, a mesma escala das antigas). Tudo em tons de cinza: a cor vem do tingimento da partícula ou da peça.
// Ninguém aqui é forma plana (D-066): a chama tem 8 quadros que tremulam, o elo tem reflexo metálico, o gelo é
// translúcido e as marcas do chão têm borda irregular.

import { desenharTextura, LADO_RICO } from './pintura';

export { LADO_RICO };
const COLUNAS = 8;
const DEDOS_CURVADOS = ['mao_ossea1', 'mao_ossea2', 'mao_ossea3', 'mao_ossea4', 'mao_ossea5'] as const;
export const QUADROS_MAO = ['mao_ossea', ...DEDOS_CURVADOS] as const;

export const TEXTURAS_RICAS = [
  // Fogo: a labareda em 8 quadros, a brasa, a fumaça macia em 3 variações e a cinza.
  'chama0', 'chama1', 'chama2', 'chama3', 'chama4', 'chama5', 'chama6', 'chama7',
  'brasa', 'fumaca1', 'fumaca2', 'fumaca3', 'cinza',
  // Corrente: o elo de frente e de lado, o gancho, a bola de ferro e a algema.
  'elo', 'elo_lado', 'gancho', 'bola_ferro', 'algema',
  // Matérias.
  'osso', 'cranio', 'alma', 'pena', 'gelo', 'gota_viva', 'rocha', 'folha', 'lamina', 'garra', 'espinho', 'mao_ossea',
  // Impacto e luz.
  'choque', 'clarao', 'feixe', 'estilhaco', 'cintilar', 'arco_golpe',
  // Símbolos.
  'runa0', 'runa1', 'runa2', 'runa3', 'hexagono', 'circulo_runico', 'olho', 'mira_alvo', 'onda_som',
  // Marcas no chão.
  'queimado', 'geada', 'rachadura', 'poca_sangue', 'poca_veneno', 'asa',
  // As runas das classes (D-116), para o círculo da ultimate.
  'runa_guerreiro', 'runa_mago', 'runa_arqueiro', 'runa_necromante', 'runa_aventureiro',
  // Marco 60 (05/12/2026, D-215): o Alquimista: a runa, o frasco, o caco de vidro, o círculo de transmutação e a fatia do aro.
  'runa_alquimista', 'frasco', 'caco', 'circulo_alquimico', 'fatia_aro',
  ...ESTAMPAS,
  // As cinco células livres no fim da última linha. Mantém a posição das demais.
  ...DEDOS_CURVADOS,
  // Marco 63 (23/12/2026, D-237): o Artífice: a runa da classe, as sete da tecnomagia e a engrenagem dos destroços.
  'runa_tecnoartifice', 'tec_canhao', 'tec_barreira', 'tec_bobina', 'tec_fole', 'tec_braco', 'tec_serra', 'tec_lente', 'engrenagem',
] as const;
export type TexturaRica = (typeof TEXTURAS_RICAS)[number];

/** Os quadros da labareda, na ordem (o flipbook da chama). */
export const QUADROS_CHAMA: readonly TexturaRica[] = ['chama0', 'chama1', 'chama2', 'chama3', 'chama4', 'chama5', 'chama6', 'chama7'];
export const QUADROS_FUMACA: readonly TexturaRica[] = ['fumaca1', 'fumaca2', 'fumaca3'];

export function ehTexturaRica(nome: string): nome is TexturaRica {
  return (TEXTURAS_RICAS as readonly string[]).includes(nome);
}

/** Onde a textura fica no atlas (px do canvas). */
export function celulaDaTextura(nome: TexturaRica): { x: number; y: number } {
  const i = TEXTURAS_RICAS.indexOf(nome);
  return { x: (i % COLUNAS) * LADO_RICO, y: Math.floor(i / COLUNAS) * LADO_RICO };
}

export function tamanhoDoAtlas(): { largura: number; altura: number } {
  return { largura: COLUNAS * LADO_RICO, altura: Math.ceil(TEXTURAS_RICAS.length / COLUNAS) * LADO_RICO };
}

// Os dois atlas são pintados uma vez e lidos pelo Pixi como texturas. Manter a
// pintura 2D na CPU evita disputar a fila da GPU com o primeiro desenho 3D.
function contextoDoAtlas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  return canvas.getContext('2d', { willReadFrequently: true });
}

/** Pinta o atlas inteiro num canvas (uma vez por cena). Sem DOM (testes), devolve null. */
export function pintarAtlasRico(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const { largura, altura } = tamanhoDoAtlas();
  const canvas = document.createElement('canvas');
  canvas.width = largura;
  canvas.height = altura;
  const g = contextoDoAtlas(canvas);
  if (!g) return null;
  for (const nome of TEXTURAS_RICAS) {
    const { x, y } = celulaDaTextura(nome);
    g.save();
    g.beginPath();
    g.rect(x, y, LADO_RICO, LADO_RICO);
    g.clip();
    g.translate(x, y);
    desenharTextura(g, nome);
    g.restore();
  }
  return canvas;
}

/**
 * 07/12/2026 (marco 59): os desenhos que crescem muito na tela (o círculo de conjuração da ultimate chega a centenas
 * de px) têm uma cópia de `LADO_HD` px, pintada pelo mesmo traço vetorial em escala. Só o pincel usa (sprites soltos);
 * as partículas continuam no atlas de 64 px. São poucos e pequenos na memória (cerca de 2 MB).
 */
export const LADO_HD = 256;
export const TEXTURAS_HD: readonly TexturaRica[] = [
  'glifo', 'anteparo', 'arco_luz', 'orla',
  'circulo_runico', 'circulo_alquimico',
  'runa_guerreiro', 'runa_mago', 'runa_arqueiro', 'runa_necromante', 'runa_aventureiro', 'runa_alquimista',
];

/** Pinta as cópias grandes numa faixa (uma por coluna). Sem DOM (testes), devolve null. */
export function pintarAtlasHd(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURAS_HD.length * LADO_HD;
  canvas.height = LADO_HD;
  const g = contextoDoAtlas(canvas);
  if (!g) return null;
  const k = LADO_HD / LADO_RICO;
  TEXTURAS_HD.forEach((nome, i) => {
    g.save();
    g.beginPath();
    g.rect(i * LADO_HD, 0, LADO_HD, LADO_HD);
    g.clip();
    g.translate(i * LADO_HD, 0);
    g.scale(k, k);
    desenharTextura(g, nome);
    g.restore();
  });
  return canvas;
}
