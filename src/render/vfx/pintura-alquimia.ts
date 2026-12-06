// As texturas do Alquimista (marco 60, 05/12/2026, D-215), em branco para tingir na cor de cada golpe: o frasco (o vidro
// com o líquido e a rolha), o caco de vidro que voa quando ele quebra, e o círculo de transmutação (o aro duplo, o
// quadrado da matéria, o triângulo da mudança e os glifos na borda). Mesma regra das outras texturas ricas.

import { branco, C, LADO_RICO, radial, type C2D } from './pintura-base';

/** O frasco: o bojo redondo, o gargalo, a rolha e o líquido brilhando no fundo. */
export function frasco(g: C2D): void {
  g.save();
  g.translate(C, C + 4);
  // O líquido (a parte que tinge forte).
  g.fillStyle = radial(g, 0, 6, 16, [[0, branco(1)], [0.6, branco(0.85)], [1, branco(0.35)]]);
  g.beginPath();
  g.arc(0, 4, 15, 0.12 * Math.PI, 0.88 * Math.PI);
  g.closePath();
  g.fill();
  // O vidro.
  g.strokeStyle = branco(0.95);
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(-5, -14);
  g.lineTo(-5, -9);
  g.arc(0, 4, 15, -0.62 * Math.PI, 1.62 * Math.PI, true);
  g.lineTo(5, -14);
  g.stroke();
  // A rolha e o reflexo.
  g.fillStyle = branco(0.8);
  g.fillRect(-6, -20, 12, 6);
  g.strokeStyle = branco(0.6);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 4, 10, 1.1 * Math.PI, 1.35 * Math.PI);
  g.stroke();
  g.restore();
}

/** O caco de vidro: uma lasca fina, com a aresta clara e o meio transparente. */
export function caco(g: C2D): void {
  g.save();
  g.translate(C, C);
  g.rotate(-0.4);
  g.fillStyle = branco(0.45);
  g.strokeStyle = branco(1);
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(-4, -20);
  g.lineTo(7, -6);
  g.lineTo(3, 18);
  g.lineTo(-6, 4);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = branco(0.9);
  g.beginPath();
  g.moveTo(-2, -12);
  g.lineTo(1, 6);
  g.stroke();
  g.restore();
}

/** O círculo de transmutação: o aro duplo com glifos, o quadrado e o triângulo inscritos e o ponto no centro. */
export function circuloAlquimico(g: C2D): void {
  g.save();
  g.translate(C, C);
  g.strokeStyle = branco(1);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 30, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(0, 0, 25.5, 0, Math.PI * 2);
  g.stroke();
  // Os glifos entre os aros: traços curtos alternados com pequenos círculos.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.cos(a) * 27.8;
    const y = Math.sin(a) * 27.8;
    g.beginPath();
    if (i % 4 === 0) g.arc(x, y, 1.4, 0, Math.PI * 2);
    else {
      g.moveTo(x - Math.sin(a) * 1.6, y + Math.cos(a) * 1.6);
      g.lineTo(x + Math.sin(a) * 1.6, y - Math.cos(a) * 1.6);
    }
    g.stroke();
  }
  // O quadrado da matéria (em pé, como um losango) e o triângulo da mudança.
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, -25);
  g.lineTo(25, 0);
  g.lineTo(0, 25);
  g.lineTo(-25, 0);
  g.closePath();
  g.stroke();
  g.beginPath();
  g.moveTo(0, -17.5);
  g.lineTo(15.2, 8.8);
  g.lineTo(-15.2, 8.8);
  g.closePath();
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 6, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = branco(0.9);
  g.beginPath();
  g.arc(0, 0, 2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Uma fatia do aro (1/8 do círculo), para pintar a mistura em pedaços coloridos. */
export function fatiaDoAro(g: C2D): void {
  g.save();
  g.translate(C, C);
  g.strokeStyle = branco(1);
  g.lineWidth = 4.5;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(0, 0, 28, -Math.PI / 8 + 0.06, Math.PI / 8 - 0.06);
  g.stroke();
  g.restore();
  // O brilho de leve dentro do quadro, para a fatia não ficar dura.
  g.fillStyle = radial(g, C + 28, C, 8, [[0, branco(0.35)], [1, branco(0)]]);
  g.fillRect(C + 18, C - 10, LADO_RICO - C - 18, 20);
}
