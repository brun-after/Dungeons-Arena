// Um ponto do mundo (células e altura) e os jeitos de andar a partir dele. Saiu de malha-extraordinaria.ts em 26/12/2026
// (D-251) para o desenho dos tiros do Arqueiro servir às duas cenas. Puro (sem three nem Pixi).
import type { P } from '../vfx/cena';
import { COS_ELEVACAO, direcaoDaCamera } from './escala';

export interface V extends P { h: number }

const camera = direcaoDaCamera();
const diagonal = Math.SQRT1_2;

export const deslocar = (v: V, x: number, y: number, h: number): V => ({ x: v.x + x, y: v.y + y, h: v.h + h });
export const elevar = (v: V, h: number) => deslocar(v, 0, 0, h);
/** Anda no referencial de quem aponta para `ang`: à frente, para o lado e para cima. */
export const local = (v: V, ang: number, frente: number, lado: number, h: number) =>
  deslocar(v, frente * Math.cos(ang) - lado * Math.sin(ang), frente * Math.sin(ang) + lado * Math.cos(ang), h);
/** Anda no plano da tela. */
export const tela = (v: V, x: number, y: number) =>
  deslocar(v, (x - y * camera.y) * diagonal, (-x - y * camera.y) * diagonal, y * COS_ELEVACAO);
export const arco = (v: V, a: number, r: number) => tela(v, r * Math.cos(a), r * Math.sin(a));
