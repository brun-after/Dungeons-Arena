import type { Graphics } from 'pixi.js';
import { corpoLeveDoLivro } from './corpos-livros-comuns';

type Ponto = { x: number; y: number };

export function corpoDaEntrega(id: string): boolean {
  return id === 'prisao_terra' || id === 'explosao_fisico' || id === 'fragmentos_gelo' || id === 'chuva_raio' || id === 'chuva_fisico' || id === 'lance_raio' || id === 'lance_gelo' || id === 'lance_terra' || corpoLeveDoLivro(id);
}

export function desenharPecaDoLivro(g: Graphics, id: string, p: Ponto, anterior: Ponto, fase: number): boolean {
  if (id === 'lance_raio') {
    arcoEletrico(g, { x: p.x - 7, y: p.y - 34 }, p, 0xdfb64c, fase);
    return true;
  }
  if (id !== 'prisao_terra' && id !== 'chuva_fisico' && id !== 'lance_terra' && id !== 'lance_gelo') return false;
  const a = Math.atan2(p.y - anterior.y, p.x - anterior.x);
  const u = Math.cos(a), v = Math.sin(a);
  const ponto = (frente: number, lado: number): [number, number] => [p.x + u*frente - v*lado, p.y + v*frente + u*lado];
  if (id === 'prisao_terra') {
    g.moveTo(...ponto(-9,3)).quadraticCurveTo(...ponto(-6,0),...ponto(1,0)).stroke({width:1.8,color:0x795c3c});
    g.poly([...ponto(-3,1),...ponto(-1,-2),...ponto(5,-3),...ponto(3,1)]).fill(0x938054).stroke({width:1,color:0x4c4936});
    g.poly([...ponto(-2,0),...ponto(-5,-4),...ponto(-7,-5),...ponto(-6,-1)]).fill(0x859060);
  } else if (id === 'lance_terra') {
    g.poly([...ponto(-9,-4), ...ponto(-2,-9), ...ponto(8,-5), ...ponto(10,3), ...ponto(3,8), ...ponto(-7,6)]).fill(0x876b50).stroke({ width: 1.6, color: 0x45382c });
    g.poly([...ponto(-7,-3), ...ponto(-2,-7), ...ponto(6,-4), ...ponto(1,0)]).fill(0xb49b77);
  } else {
    const gelo = id === 'lance_gelo';
    g.poly([...ponto(10,0), ...ponto(-4,-4), ...ponto(-13,-1), ...ponto(-9,3)]).fill(gelo ? 0x79bcdc : 0xa1a8ad).stroke({ width: 1, color: gelo ? 0x36627c : 0x43484e });
    g.moveTo(...ponto(-8,-1)).lineTo(...ponto(9,0)).stroke({ width: 1, color: gelo ? 0xdcf2fc : 0xe5e3d8 });
  }
  return true;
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
