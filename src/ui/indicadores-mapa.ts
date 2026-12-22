import { desenharMarco } from './marcos-do-mapa';
import type { Ponto, Referencia, Setas } from './referencias-mapa';

type Indicador = Ponto & { alvo: Referencia; angulo: number; borda: boolean; lado: number };

/** Distribui ícones de mesmo rumo sem mudar a direção da ponta. O pessoal tem prioridade. */
export function indicadores(pontos: readonly Referencia[], projetar: (x: number, y: number) => Ponto, eu: Ponto,
  w: number, h: number, setas?: Setas): Indicador[] {
  const lista: Indicador[] = [];
  const mini = !!setas;
  const ordem = { meu: 0, party: 1, aliado: 2, mercador: 3, cidade: 4 };
  const inicio = projetar(eu.x, eu.y);
  for (const alvo of [...pontos].sort((a, b) => ordem[a.tipo] - ordem[b.tipo])) {
    const p = projetar(alvo.x, alvo.y);
    const angulo = Math.atan2(p.y - inicio.y, p.x - inicio.x);
    const lado = (mini ? 12 : 22) * (alvo.tipo === 'meu' ? 1.45 : 1);
    const margem = lado / 2 + (mini ? 9 : 15);
    const rx = w / 2 - margem, ry = h / 2 - margem;
    const borda = mini ? Math.hypot(p.x - w / 2, p.y - h / 2) > rx : Math.abs(p.x - w / 2) > rx || Math.abs(p.y - h / 2) > ry;
    if (borda && setas && !setas[alvo.tipo]) continue;
    let x = p.x, y = p.y;
    if (borda) {
      const rumo = mini ? angulo : Math.atan2(p.y - h / 2, p.x - w / 2);
      for (let i = 0; i < 32; i++) {
        const a = rumo + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (mini ? .135 : .055);
        const dx = Math.cos(a), dy = Math.sin(a);
        const r = mini ? rx : Math.min(rx / Math.abs(dx), ry / Math.abs(dy));
        x = w / 2 + dx * r;
        y = h / 2 + dy * r;
        if (!lista.some(o => Math.hypot(x - o.x, y - o.y) < (lado + o.lado) * .52 + 2)) break;
      }
    } else {
      // Mesmo no ponto de chegada a barraca deve continuar legível, acima do jogador.
      for (let i = 0; i < 16; i++) {
        if (Math.hypot(x - inicio.x, y - inicio.y) > lado / 2 + 6 &&
          (!mini || Math.hypot(x - w / 2, y - h / 2) <= rx) &&
          !lista.some(o => Math.hypot(x - o.x, y - o.y) < (lado + o.lado) * .55)) break;
        const a = -Math.PI / 2 + i * Math.PI / 4;
        const r = lado * (i < 8 ? 1.2 : 2);
        x = p.x + Math.cos(a) * r;
        y = p.y + Math.sin(a) * r;
      }
    }
    lista.push({ x, y, borda, angulo, lado, alvo });
  }
  return lista.reverse();
}

export function desenharIndicador(g: CanvasRenderingContext2D, i: Indicador): void {
  const { alvo, x, y, lado, borda, angulo } = i;
  g.save();
  g.translate(x, y);
  if (borda) {
    g.fillStyle = '#191818e8';
    g.beginPath(); g.arc(0, 0, lado * .59, 0, Math.PI * 2); g.fill();
    g.save();
    g.rotate(angulo);
    g.translate(lado / 2, 0);
    g.fillStyle = alvo.cor; g.strokeStyle = '#1c1714'; g.lineWidth = 1.6;
    const r = alvo.tipo === 'meu' ? 7 : 5;
    g.beginPath(); g.moveTo(r, 0); g.lineTo(-1, -r); g.lineTo(1, 0); g.lineTo(-1, r); g.closePath();
    g.stroke(); g.fill();
    g.restore();
  }
  if (alvo.tipo === 'meu' || alvo.tipo === 'party') desenharMarco(g, 'acampamento', 0, 0, lado, alvo.cor);
  else {
    g.scale(lado / 20, lado / 20);
    g.lineJoin = 'round';
    g.strokeStyle = '#1c1817'; g.lineWidth = 2.5; g.fillStyle = alvo.cor;
    const simbolo = new Path2D(alvo.tipo === 'aliado'
      ? 'M-7 7 Q-7 -1 0 -1 Q7 -1 7 7 Z M-4 -5 A4 4 0 1 1 4 -5 A4 4 0 1 1 -4 -5'
      : alvo.tipo === 'cidade'
        ? 'M-9 8 V-5 H-5 V-2 H-3 V-8 H3 V-2 H5 V-5 H9 V8 H3 V4 A3 3 0 0 0 -3 4 V8Z'
        : 'M-4 -9 H4 L2 -5 Q12 1 7 7 Q0 10 -7 7 Q-12 1 -2 -5Z');
    g.stroke(simbolo); g.fill(simbolo);
    if (alvo.tipo === 'mercador') {
      g.fillStyle = '#543321'; g.beginPath(); g.arc(0, 2, 2.5, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();
}

export function marcarJogador(g: CanvasRenderingContext2D, p: Ponto, raio: number): void {
  g.save();
  g.strokeStyle = '#fff2ca99'; g.lineWidth = 1;
  g.beginPath(); g.arc(p.x, p.y, raio * 1.7, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#fff9e7'; g.strokeStyle = '#271c13'; g.lineWidth = 2;
  g.beginPath(); g.arc(p.x, p.y, raio, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();
}
