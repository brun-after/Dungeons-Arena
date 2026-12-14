// Um único atlas linear. A base de cada ramo fica em v=0 e a ponta em v=1.
// A máscara também funciona no gerador de sprites e nos testes sem DOM.
import * as THREE from 'three';

const LADO = 256;
const TAM = 2 * LADO;
export const FOLHA = 0;
export const AGULHA = 1;
export const PENDENTE = 2;
export const CASCA = 3;

export function atlasFlora(r: () => number): THREE.DataTexture {
  const pixels = new Uint8Array(TAM * TAM * 4);

  function ponto(tipo: number, x: number, y: number, luz: number): void {
    const i = 4 * ((Math.floor(tipo / 2) * LADO + y) * TAM + (tipo % 2) * LADO + x);
    pixels[i] = pixels[i + 1] = pixels[i + 2] = Math.min(255, Math.round(luz));
    pixels[i + 3] = 255;
  }

  // Uma pincelada afilada. A nervura divide duas faces de luminosidades diferentes.
  function folha(tipo: number, x: number, y: number, dx: number, dy: number, raio: number, luz: number): void {
    const comprimento = Math.hypot(dx, dy);
    const passos = Math.ceil(comprimento * 1.3);
    for (let i = 0; i <= passos; i++) {
      const t = i / passos;
      const largura = raio * Math.sin(t * Math.PI) ** 0.75;
      for (let j = -largura; j <= largura; j += 0.75) {
        const u = Math.round(x + dx * t - j * dy / comprimento);
        const v = Math.round(y + dy * t + j * dx / comprimento);
        if (u >= 3 && u < LADO - 3 && v >= 3 && v < LADO - 3) {
          ponto(tipo, u, v, luz * (j < 0 ? 0.82 : 1) * (0.8 + t * 0.3));
        }
      }
    }
  }

  for (let x = 0; x < LADO; x++) {
    const faixa = 145 + r() * 90;
    for (let y = 0; y < LADO; y++) ponto(CASCA, x, y, faixa + r() * 22);
  }
  for (let i = 0; i < 240; i++) folha(CASCA, r() * LADO, r() * LADO, r() * 10 - 5, 8 + r() * 75, 0.6 + r() * 3, 75 + r() * 125);

  for (const tipo of [FOLHA, AGULHA, PENDENTE]) {
    const agulha = tipo === AGULHA;
    folha(tipo, 128, 1, 0, 243, 4, 96);
    const ramos = agulha ? 19 : 15;
    for (let i = 0; i < ramos; i++) {
      const lado = i % 2 ? -1 : 1;
      const t = i / ramos;
      const y = 12 + t * 188;
      const perfil = agulha ? 1 - t * 0.83 : Math.sin(0.35 + 2.65 * t);
      const dx = lado * (72 + r() * 38) * perfil;
      const dy = 27 + r() * 28;
      folha(tipo, 128, y, dx, dy, 2, 103);
      const n = agulha ? 29 : 19;
      for (let k = 0; k < n; k++) {
        const f = r();
        const angulo = lado * (r() * 2.7 - 0.55);
        const tam = (agulha ? 14 : 18) + r() * 19;
        const largura = agulha ? 1.6 : tipo === PENDENTE ? 3.4 : 5 + r() * 5;
        const inclinacao = tipo === PENDENTE ? angulo * 0.42 : angulo;
        folha(tipo, 128 + dx * f, y + dy * f, Math.sin(inclinacao) * tam, Math.cos(inclinacao) * tam, largura, 110 + r() * 125 + f * 32);
      }
    }
  }
  const atlas = new THREE.DataTexture(pixels, TAM, TAM);
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}
