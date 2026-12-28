// As texturas do Herdeiro Carmesim (28/12/2026, D-260), pintadas uma vez por página: a sarja da lã, o grão do couro, o aço
// escovado, o bordado de fio de ouro, o adamascado da capa, o cetim do forro e os fios do cabelo. A cor de cada peça vem nos vértices do
// modelo; aqui ficam só a trama (perto do branco) e o relevo dela.

import * as THREE from 'three';

export interface Trama { map: THREE.CanvasTexture; relevo: THREE.CanvasTexture }
function sorteio(semente: number): () => number {
  let s = semente;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function tela(l: number, a: number, base: string): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  g.fillStyle = base;
  g.fillRect(0, 0, l, a);
  return [c, g];
}
function textura(c: HTMLCanvasElement, nome: string, cor: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.name = `herdeiro:${nome}`;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Pinta pixel a pixel: `f` devolve o claro da cor e o do relevo (0 a 1). */
function porPonto(l: number, a: number, nome: string, f: (x: number, y: number) => readonly [number, number]): Trama {
  const [c, g] = tela(l, a, '#fff'), [r, h] = tela(l, a, '#888'), cor = g.createImageData(l, a), alto = h.createImageData(l, a);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) {
    const [v, e] = f(x, y), k = (y * l + x) * 4;
    cor.data[k] = cor.data[k + 1] = cor.data[k + 2] = Math.max(0, Math.min(255, v * 255));
    alto.data[k] = alto.data[k + 1] = alto.data[k + 2] = Math.max(0, Math.min(255, e * 255));
    cor.data[k + 3] = alto.data[k + 3] = 255;
  }
  g.putImageData(cor, 0, 0);
  h.putImageData(alto, 0, 0);
  return { map: textura(c, nome, true), relevo: textura(r, `${nome}-relevo`, false) };
}
/** Um ruído liso que se repete no lado `n`, em `celas` por lado. */
function ruido(semente: number, celas: number): (x: number, y: number) => number {
  const r = sorteio(semente), v = Array.from({ length: celas * celas }, r), em = (i: number, j: number) => v[((j % celas) + celas) % celas * celas + (((i % celas) + celas) % celas)] ?? 0;
  return (x, y) => {
    const X = x * celas, Y = y * celas, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
    return (em(i, j) * (1 - s) + em(i + 1, j) * s) * (1 - t) + (em(i, j + 1) * (1 - s) + em(i + 1, j + 1) * s) * t;
  };
}
const guardar = <T>(f: () => T): (() => T) => { let v: T | undefined; return () => (v ??= f()); };

/** A sarja: os fios na diagonal, com a grossura irregular da lã. */
export const sarja = guardar(() => {
  const L = 512, r = sorteio(5), grosso = ruido(9, 8), fino = ruido(17, 64);
  return porPonto(L, L, 'sarja', (x, y) => {
    const d = ((x + y * 1) % 8) / 8, fio = Math.sin(d * Math.PI), corte = 0.5 + 0.5 * Math.sin(((x - y) / 8) * Math.PI * 2), alto = fio * (0.7 + 0.3 * corte), g = grosso(x / L, y / L), f = fino(x / L, y / L);
    return [0.72 + 0.2 * alto + 0.1 * (g - 0.5) + 0.12 * (f - 0.5) + 0.05 * (r() - 0.5), 0.2 + 0.6 * alto + 0.2 * f];
  });
});
/** O couro: placas miúdas de tamanhos vários, separadas por vincos, e umas rugas largas. */
export const couro = guardar(() => {
  const L = 512, N = 34, r = sorteio(23), pontos = Array.from({ length: N * N }, (_, i) => [(i % N) + r() * 0.95, Math.floor(i / N) + r() * 0.95] as const), largo = ruido(31, 6), medio = ruido(37, 20);
  return porPonto(L, L, 'couro', (x, y) => {
    const X = (x / L) * N, Y = (y / L) * N, i0 = Math.floor(X), j0 = Math.floor(Y);
    let a = 9, b = 9;
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      const q = pontos[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
      if (!q) continue;
      const px = q[0] - (((i % N) + N) % N) + i, py = q[1] - (((j % N) + N) % N) + j, d = Math.hypot(px - X, py - Y);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    const vinco = Math.min(1, (b - a) * 2.6), w = largo(x / L, y / L), m = medio(x / L, y / L);
    return [0.76 + 0.12 * vinco + 0.1 * (w - 0.5) + 0.06 * (m - 0.5), 0.15 + 0.6 * vinco + 0.25 * m];
  });
});
/** O aço: escovado, com riscos e manchas; o relevo também serve de rugosidade. */
export const aco = guardar(() => {
  const L = 512, linha = ruido(41, 128), largo = ruido(43, 7), medio = ruido(47, 26), t = porPonto(L, L, 'aco', (x, y) => {
    const e = linha((x / L) * 0.05, y / L), w = largo(x / L, y / L), m = medio(x / L, y / L);
    return [0.88 + 0.02 * (e - 0.5) + 0.07 * (w - 0.5) + 0.04 * (m - 0.5), 0.52 + 0.12 * (w - 0.5) + 0.08 * (m - 0.5) + 0.03 * (e - 0.5)];
  });
  const g = (t.map.image as HTMLCanvasElement).getContext('2d'), h = (t.relevo.image as HTMLCanvasElement).getContext('2d'), r = sorteio(53);
  for (let i = 0; i < 260; i++) {
    const x = r() * L, y = r() * L, a = r() * Math.PI, c = 5 + r() * 34;
    for (const [q, cor] of [[g, `rgba(255,250,240,${String(0.1 + r() * 0.3)})`], [h, 'rgba(40,40,40,.4)']] as const) {
      if (!q) continue;
      q.strokeStyle = cor;
      q.lineWidth = 0.5 + r() * 0.7;
      q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * c, y + Math.sin(a) * c); q.stroke();
    }
  }
  return t;
});
/** O galão bordado: os pontos do fio de ouro atravessados, em três carreiras, a de dentro em trança. `u` atravessa a fita. */
export const galao = guardar(() => {
  const L = 128, A = 256, r = ruido(61, 32);
  return porPonto(L, A, 'galao', (x, y) => {
    const u = x / L, dentro = u > 0.24 && u < 0.76, k = dentro ? ((y + Math.abs(u - 0.5) * 150) % 16) / 16 : ((y + (u < 0.5 ? u : 1 - u) * 60) % 8) / 8, fio = Math.pow(Math.sin(k * Math.PI), 0.7);
    const sulco = Math.min(1, Math.min(Math.abs(u - 0.24), Math.abs(u - 0.76)) * 22), n = r(u, y / A);
    return [0.5 + 0.42 * fio * (0.35 + 0.65 * sulco) + 0.16 * (n - 0.5), 0.1 + 0.8 * fio * sulco];
  });
});
/** O adamascado da capa: folhas e volutas espelhadas, um tom acima do fundo, sobre a trama do veludo. */
export const adamascado = guardar((): Trama => {
  const L = 1024, [m, g] = tela(L, L, '#000');
  const folha = (x: number, y: number, giro: number, c: number, l: number) => {
    g.save(); g.translate(x, y); g.rotate(giro);
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l, -c * 0.3, l * 0.8, -c * 0.8, 0, -c); g.bezierCurveTo(-l * 0.35, -c * 0.75, -l * 0.5, -c * 0.3, 0, 0); g.fill();
    g.restore();
  };
  const voluta = (x: number, y: number, r0: number, vira: number, giro: number) => {
    g.beginPath();
    for (let i = 0; i <= 60; i++) { const t = i / 60, a = giro + vira * t * 7.4, r = r0 * (1 - t * 0.86); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    g.stroke();
  };
  const motivo = (cx: number, cy: number) => {
    g.save(); g.translate(cx, cy);
    g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round';
    folha(0, -40, 0, 150, 42); folha(0, 60, Math.PI, 130, 36);
    for (const s of [-1, 1]) {
      g.lineWidth = 11;
      voluta(s * 92, -38, 58, s, s > 0 ? Math.PI : 0); voluta(s * 80, 96, 46, -s, s > 0 ? Math.PI : 0);
      folha(s * 18, -20, s * 0.75, 128, 30); folha(s * 26, 34, s * 1.75, 118, 28); folha(s * 20, 70, s * 2.5, 105, 24);
      folha(s * 128, -92, s * 0.35, 74, 20); folha(s * 118, 150, s * 2.5, 66, 18);
      g.lineWidth = 7;
      g.beginPath(); g.moveTo(s * 10, 175); g.bezierCurveTo(s * 120, 210, s * 185, 90, s * 190, 0); g.bezierCurveTo(s * 186, -96, s * 110, -200, s * 8, -205); g.stroke();
    }
    g.fillStyle = '#000'; g.beginPath(); g.arc(0, 10, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 10, 9, 0, 7); g.fill();
    g.restore();
  };
  for (const [x, y] of [[256, 256], [768, 768], [768, 256], [256, 768]] as const) for (const dx of [-L, 0, L]) for (const dy of [-L, 0, L]) motivo(x + dx, y + dy);
  const d = g.getImageData(0, 0, L, L).data, fino = ruido(71, 200), largo = ruido(73, 9);
  return porPonto(L, L, 'adamascado', (x, y) => {
    const v = (d[(y * L + x) * 4] ?? 0) / 255, fio = 0.5 + 0.5 * Math.sin((v > 0.5 ? x + y : x - y) * 1.05), n = fino(x / L, y / L), w = largo(x / L, y / L);
    return [0.62 + 0.24 * v + 0.07 * fio + 0.1 * (n - 0.5) + 0.22 * (w - 0.5), 0.36 + 0.14 * v + 0.22 * fio + 0.2 * n];
  });
});
/** Os fios do cabelo, de pé: claros e escuros, finos, que se repetem para o lado. */
export const fios = guardar(() => {
  const L = 512, A = 256, [c, g] = tela(L, A, '#ececec'), r = sorteio(83);
  for (let i = 0; i < 520; i++) {
    const x = r() * L, e = r() < 0.55, torto = (r() - 0.5) * 10;
    g.strokeStyle = e ? `rgba(120,122,140,${String(0.05 + r() * 0.2)})` : `rgba(255,255,255,${String(0.1 + r() * 0.4)})`;
    g.lineWidth = 0.6 + r() * 1.5;
    for (const dx of [-L, 0, L]) { g.beginPath(); g.moveTo(x + dx, 0); g.bezierCurveTo(x + dx + torto, A * 0.33, x + dx - torto, A * 0.66, x + dx, A); g.stroke(); }
  }
  return textura(c, 'fios', true);
});
