// 20/12/2026. Um nó da casca se abre em veios, órbitas e boca. Os relevos
// compartilham uma malha por expressão e espécie, inclusive à distância.
import * as T from 'three';
import type { TipoArvore } from '../../entities/arvore';

export function rostoDeCasca(tipo: TipoArvore, casca: T.Color): T.BufferGeometry {
  const pontos: number[] = [], tintas: number[] = [];
  const sombra = new T.Color(0x210f0a), breu = new T.Color(0x100912);
  const luz = casca.clone().lerp(new T.Color(0xf4c17a), 0.27);
  const tom = casca.clone().multiplyScalar(1.3);
  const fundo = casca.clone().multiplyScalar(0.53);
  const iris = new T.Color({ raivosa: 0xff721e, cacadora: 0xace6dc, pacifica: 0xc6ee76, fujona: 0xffecb1 }[tipo]);
  const brilho = new T.Color(0xfff3c0);

  // Pontas, dobras e incisões embaixo dos olhos acompanham a curvatura da casca.
  function ponto(x: number, y: number, z: number, cor: T.Color) {
    pontos.push(x, y, z - x * x * 1.1 - y * y * 0.4);
    tintas.push(cor.r, cor.g, cor.b);
  }
  function veio(cor: T.Color, x: number, y: number, z: number, rx: number, ry: number, inclinacao = 0, arco = 0, n = 6) {
    // Faixas transversais preservam a curva mesmo nos veios côncavos do sorriso.
    const borda = (i: number, sinal: number) => {
      const u = Math.cos(i * 2 * Math.PI / n), v = Math.sin(i * 2 * Math.PI / n);
      ponto(x + rx * u, y + ry * v * sinal + inclinacao * u + arco * u * u, z + 0.008 * v, cor);
    };
    for (let i = 0; i < n / 2; ++i) {
      if (i > 0) { borda(i, -1); borda(i, 1); borda(i + 1, 1); }
      if (i + 1 < n / 2) { borda(i, -1); borda(i + 1, 1); borda(i + 1, -1); }
    }
  }

  veio(fundo, 0, 0, 0, 0.26, 0.32, 0, 0, 10);
  veio(tom, 0, 0, 0.018, 0.235, 0.29, 0, 0, 10);
  for (const s of [-1, 1]) {
    veio(casca, s * 0.19, -0.04, 0.03, 0.062, 0.22, s * 0.09);
    veio(luz, s * 0.21, -0.04, 0.043, 0.031, 0.13, s * 0.085);
    veio(fundo, s * 0.12, 0.125, 0.034, 0.129, 0.103, s * 0.085);
    const x = s * 0.105;
    if (tipo === 'fujona') {
      veio(sombra, x, 0.074, 0.054, 0.10, 0.122, 0, 0, 10);
      veio(iris, x, 0.07, 0.07, 0.083, 0.098, 0, 0, 10);
      veio(breu, x * 0.84, 0.06, 0.086, 0.033, 0.054);
      veio(luz, x, 0.2, 0.075, 0.093, 0.03, -s * 0.045);
    } else {
      const brava = tipo === 'raivosa';
      const incl = brava ? s * 0.051 : 0;
      const arco = tipo === 'pacifica' ? -0.064 : 0;
      veio(sombra, x, 0.052, 0.055, 0.113, arco ? 0.061 : 0.082, incl, arco, 12);
      veio(iris, x, 0.051, 0.07, 0.079, arco ? 0.023 : 0.05, incl * 0.8, arco, 12);
      if (!arco) veio(brava ? brilho : breu, x * 0.87, 0.051, 0.091, 0.02, 0.039);
      veio(fundo, x, 0.134, 0.085, 0.121, brava ? 0.05 : 0.03, incl * 1.45, arco, 10);
      veio(luz, x, 0.152, 0.105, 0.109, 0.025, incl * 1.45, arco, 10);
    }
  }
  if (tipo === 'fujona') {
    veio(breu, 0, -0.131, 0.06, 0.095, 0.104, 0, 0, 10);
    veio(new T.Color(0xe1694b), 0, -0.181, 0.082, 0.064, 0.034);
  } else {
    const arco = tipo === 'raivosa' ? -0.091 : tipo === 'pacifica' ? 0.09 : 0;
    const y = tipo === 'pacifica' ? -0.167 : -0.102;
    veio(luz, 0, y - 0.034, 0.046, 0.14, 0.04, 0, arco, 12);
    veio(breu, 0, y, 0.065, 0.152, 0.037, 0, arco, 12);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pontos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(tintas, 3));
  return g;
}
