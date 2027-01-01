import { CICLO, type ZonaControle } from '../entities/criaturas/zona-formas';

interface Ponto { x: number; y: number; h: number }
type Fio = (a: Ponto, b: Ponto, largura: number, alfa: number) => void;

/** Arcos de plasma com ramificações. Cada pulso do dano fecha os arcos no chão. */
export function descargas(z: ZonaControle, t: number, simples: boolean, emitir: Fio) {
  const f = (t % CICLO) / CICLO;
  const impacto = t >= CICLO && f < .09;
  const carga = impacto ? 1 - f * 6 : .22 + .72 * f ** 3;
  const quadro = Math.floor(t / (simples ? 8 : 5));
  const n = simples ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const a = (z.semente % 360) * Math.PI / 180 + (i + f) * Math.PI * 2 / n;
    const r = 5 + .54 * Math.sin(i * 3 + t * .023);
    const polar = (angulo: number, raio: number, h: number) => ({
      x: z.x + Math.cos(angulo) * raio, y: z.y + Math.sin(angulo) * raio, h,
    });
    let p = polar(a, r, 0);
    const comprimento = .39 + .6 * carga;
    for (let j = 1; j <= 10; j++) {
      const k = j / 10;
      const fase = quadro * 1.7 + i * 8.2 + j * 13.32;
      const curva = Math.sin(k * Math.PI);
      const q = polar(a + comprimento * k, r + .37 * Math.sin(fase * 5) * curva,
        curva * (.38 + carga * .97 + .24 * Math.sin(fase * 3)));
      emitir(p, q, .027 + .042 * carga, .48 + carga * .52);
      if (!simples && j === 5 && carga > .49) {
        const b = polar(a + comprimento * k - .06, r + .52 * Math.cos(fase), q.h * .6);
        emitir(q, b, .036, .76);
        emitir(b, polar(a + comprimento * k + .03, r + .71 * Math.cos(fase), 0), .022, .5);
      }
      p = q;
    }
    if (impacto) {
      for (let k = 1; k <= 9; k++) {
        const q = polar(a + comprimento + Math.sin(k * 41 + quadro) * .05, r + .26 * Math.sin(k * 13.9), k * .35);
        emitir(p, q, .078, carga);
        p = q;
      }
    }
  }
}
