// Os fios do pelo do Orango, pintados (26/12/2026, D-248): uma textura só, que se repete nos dois sentidos, com milhares
// de fios finos claros e escuros correndo de cima para baixo. O corpo a usa inteira, e cada mecha, uma fatia dela; a ponta
// desfiada da mecha é recortada no shader (pelagem.ts). O pelo fino vem da pintura, não de mais polígonos.

import * as THREE from 'three';

const LADO = 512, FIOS = 3200;
let textura: THREE.CanvasTexture | undefined;

export function fiosPintados(): THREE.CanvasTexture {
  if (textura) return textura;
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  let s = 8261;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = '#a89a90';
  g.fillRect(0, 0, LADO, LADO);
  g.lineCap = 'round';
  for (let i = 0; i < FIOS; i++) {
    const x = r() * LADO, y = r() * LADO, compr = 60 + r() * 170, desvio = (r() - 0.5) * 16, tom = r();
    // Primeiro a sombra entre os fios, depois os fios do meio e, por último, os que pegam a luz.
    const fase = i / FIOS;
    g.strokeStyle = fase < 0.36 ? `rgba(58,40,34,${String(0.35 + tom * 0.35)})` : fase < 0.8 ? `rgba(206,188,170,${String(0.3 + tom * 0.4)})` : `rgba(255,246,226,${String(0.35 + tom * 0.45)})`;
    g.lineWidth = fase < 0.36 ? 1.2 + r() * 2.2 : 0.7 + r() * 1.3;
    for (const dx of [-LADO, 0, LADO]) for (const dy of [-LADO, 0]) {
      if (x + dx < -20 || x + dx > LADO + 20) continue;
      g.beginPath();
      g.moveTo(x + dx, y + dy);
      g.quadraticCurveTo(x + dx + desvio, y + dy + compr * 0.5, x + dx + desvio * 0.4, y + dy + compr);
      g.stroke();
    }
  }
  textura = new THREE.CanvasTexture(c);
  textura.name = 'orango:fios';
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.anisotropy = 4;
  return textura;
}
