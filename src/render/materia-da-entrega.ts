import type { Graphics } from 'pixi.js';
import { corpoLeveDoLivro } from './corpos-livros-comuns';

type Ponto = { x: number; y: number };

export function corpoDaEntrega(id: string): boolean {
  return id === 'fragmentos_gelo' || id === 'chuva_raio' || corpoLeveDoLivro(id);
}

/** Mantém a ponta no destino do combate enquanto o arco desvia para os lados. */
export function arcoEletrico(g: Graphics, a: Ponto, b: Ponto, cor: number, fase: number): void {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distancia = Math.hypot(dx, dy);
  if (distancia < 1) return;
  const largura = Math.min(8, distancia * 0.12);
  const pontos: number[] = [a.x, a.y];
  const segmentos = Math.max(3, Math.min(8, Math.round(distancia / 12)));
  for (let i = 1; i < segmentos; i++) {
    const t = i / segmentos;
    const oscilacao = (i % 2 ? 1 : -1) * largura * (0.7 + 0.3 * Math.sin(fase + i)) * Math.sin(t * Math.PI);
    pontos.push(a.x + dx*t - dy/distancia*oscilacao, a.y + dy*t + dx/distancia*oscilacao);
  }
  pontos.push(b.x, b.y);
  g.poly(pontos, false).stroke({ width: 3.5, color: cor, alpha: 0.68 });
  g.poly(pontos, false).stroke({ width: 1.1, color: 0xfff3c7, alpha: 0.95 });
}
