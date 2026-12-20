import type { Graphics } from 'pixi.js';
import { tracarArco } from './arco';
import type { Celula } from '../core/comandos';
import { ticksDe } from '../core/tempo';
import { CELULA_PX } from './camera-calculo';

export const ehFungo = (id: string): boolean => id === 'cogumelo_bomba' || id === 'cogumelo_bomba_rapido';
export const armadilhaDoBestiario = (id?: string): boolean => id === 'runa_do_medroso' || id === 'armar_teia' || id === 'leitura_armadilha';

/** O prazo vem do solo no snapshot. Ao entrar na sala durante a contagem, já se vê o tamanho correto. */
export function crescimentoDoFungo(proximoTick: number, tick: number, atrasoMs: number): number {
  return Math.max(0, Math.min(1, 1 - (proximoTick - tick) / Math.max(1, ticksDe(atrasoMs))));
}

export function desenharFungo(g: Graphics, chao: Graphics, centro: Celula, plano: Celula, raio: number, t: number): void {
  const { x, y } = centro;
  const largura = 8 + 10 * t, altura = 8 + 9 * t;
  const x0 = plano.x - (raio + 0.5) * CELULA_PX, y0 = plano.y - (raio + 0.5) * CELULA_PX;
  const lado = (raio * 2 + 1) * CELULA_PX;
  chao.roundRect(x0 + 2, y0 + 2, lado - 4, lado - 4, 5).stroke({ width: 1.8, color: 0xdabc70, alpha: 0.32 + t * 0.43 });
  g.ellipse(x, y, largura, 4).fill({ color: 0x382c35, alpha: 0.5 });
  g.roundRect(x - 3, y - altura + 2, 6, altura, 2).fill(0xe6ceb2);
  const base = y - altura * 0.62;
  g.moveTo(x - largura, base).quadraticCurveTo(x - largura * 0.68, base - altura, x, base - altura)
    .quadraticCurveTo(x + largura * 0.72, base - altura * 0.96, x + largura, base)
    .quadraticCurveTo(x + 2, base + 4, x - largura, base).fill(0xbb6546).stroke({ width: 1.3, color: 0x60434a });
  g.ellipse(x - largura * 0.3, base - altura * 0.55, 2 + t, 1.6).fill(0xf4dea0);
  g.ellipse(x + largura * 0.35, base - altura * 0.34, 1.8, 1.4).fill(0xf4dea0);
}

export function desenharArmadilhaEspecial(g: Graphics, centro: Celula, id: string, inerte: boolean): void {
  const { x, y } = centro;
  const traco = { width: 1.6, color: inerte ? 0x94908c : 0xe8e1c9, alpha: inerte ? 0.42 : 0.85 };
  if (id === 'armar_teia') {
    for (let i = 0; i < 6; i++) {
      const ang = i * Math.PI / 3;
      g.moveTo(x, y).lineTo(x + 19 * Math.cos(ang), y + 19 * Math.sin(ang)).stroke(traco);
    }
    for (const r of [7, 13]) g.poly(Array.from({ length: 6 }, (_, i) => [x + r * Math.cos(i * Math.PI / 3), y + r * Math.sin(i * Math.PI / 3)]).flat()).stroke(traco);
    return;
  }
  // O giz fica aberto enquanto armado. Só o evento de disparo ou fechamento completa o desenho.
  tracarArco(g, x, y, 14, 0, 1.65 * Math.PI, traco);
  g.moveTo(x - 6, y + 5).lineTo(x, y - 8).lineTo(x + 7, y + 5).stroke(traco);
  g.moveTo(x - 3, y).lineTo(x + 3, y).stroke(traco);
}

/** O recorte e a aresta ocupam o ponto verdadeiro do projétil e continuam legíveis na qualidade mínima. */
export function corpoDeVidro(g: Graphics, id: string, x: number, y: number, ang: number, tempoMs: number): boolean {
  if (id !== 'caco_de_vidro' && id !== 'lasca_de_espelho') return false;
  const espelho = id === 'lasca_de_espelho';
  const giro = espelho ? Math.cos(tempoMs / 100) : 1;
  const lado = Math.max(0.16, Math.abs(giro));
  const ponto = (u: number, v: number) => [x + Math.cos(ang) * u - Math.sin(ang) * v * lado, y + Math.sin(ang) * u + Math.cos(ang) * v * lado];
  const ponta = ponto(12, -1), base = ponto(-8, 6), dorso = ponto(-4, -5);
  g.poly([...ponta, ...base, ...dorso, ...ponto(1, -3)]).fill(espelho ? (giro > 0 ? 0xdaaabc : 0x666a83) : 0x89c1bb);
  g.poly([...ponta, ...base, ...ponto(0, 0)]).fill(espelho ? 0xffeef1 : 0xe2ffef);
  return true;
}
