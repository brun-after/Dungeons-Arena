// 25/12/2026 (D-245): as peças miúdas das criaturas comuns de O Último Sino: a folha arrancada, o bico de pena, o ponteiro de
// relógio, o mostrador, o osso, a caveira do soldado e a asa pintada da mariposa.

import * as THREE from 'three';
import { esfera, seg, sorteio, V } from '../sombrio-base';
import { escalado, por, vara } from './sino-pecas';
import { mesh } from './sino-feras-base';

const cache = new Map<string, THREE.MeshStandardMaterial>();
function guardado(chave: string, criar: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const pronto = cache.get(chave);
  if (pronto) return pronto;
  const novo = criar();
  novo.name = `sino:${chave}`;
  cache.set(chave, novo);
  return novo;
}
function tela(n: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  return [c, g];
}
function textura(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Uma folha arrancada, presa na origem e virada para +y; `curva` (rad) enrola a ponta rasgada para +z. */
export function folha(largura: number, altura: number, curva: number, m: THREE.Material): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(largura, altura, 2, seg(7, 3));
  const p = geo.getAttribute('position') as THREE.BufferAttribute, uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / altura + 0.5, x = p.getX(i), a = curva * t;
    p.setXYZ(i, x, (Math.sin(a) / curva) * altura, ((1 - Math.cos(a)) / curva) * altura + (x * x) / largura * 0.5);
    uv.setY(i, 1 - t);
  }
  geo.computeVertexNormals();
  return mesh(geo, m);
}

/** O bico da pena de escrever, para +y: os ombros, o furo, a fenda e o dorso curvo (o lado de fora fica para -z). */
export function bicoDePena(compr: number, largura: number, m: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0);
  s.lineTo(-0.34, 0.26);
  s.quadraticCurveTo(-0.54, 0.4, -0.47, 0.55);
  s.quadraticCurveTo(-0.3, 0.78, -0.02, 1);
  s.lineTo(0.02, 1);
  s.quadraticCurveTo(0.3, 0.78, 0.47, 0.55);
  s.quadraticCurveTo(0.54, 0.4, 0.34, 0.26);
  s.lineTo(0.3, 0);
  s.closePath();
  const furo = new THREE.Path();
  furo.moveTo(-0.02, 0.93);
  furo.lineTo(-0.025, 0.6);
  furo.absarc(0, 0.52, 0.09, Math.PI * 0.58, Math.PI * 2.42, false);
  furo.lineTo(0.02, 0.93);
  furo.closePath();
  s.holes.push(furo);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false, curveSegments: seg(7, 3) });
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setXYZ(i, x * largura, p.getY(i) * compr, (p.getZ(i) + 1.5 * x * x - 0.05) * largura);
  }
  geo.computeVertexNormals();
  return mesh(geo, m);
}

/** O ponteiro de relógio antigo, para +y, na espessura do plano xy: a haste, o anel vazado, a espada e a ponta fina. */
export function ponteiro(compr: number, largura: number, m: THREE.Material, grosso = 0.02): THREE.Mesh {
  const s = new THREE.Shape(), h = 0.1;
  s.moveTo(-h, 0);
  s.lineTo(-h * 0.8, 0.34);
  s.quadraticCurveTo(-0.5, 0.42, -0.46, 0.54);
  s.quadraticCurveTo(-0.4, 0.66, -0.12, 0.7);
  s.lineTo(0, 1);
  s.lineTo(0.12, 0.7);
  s.quadraticCurveTo(0.4, 0.66, 0.46, 0.54);
  s.quadraticCurveTo(0.5, 0.42, h * 0.8, 0.34);
  s.lineTo(h, 0);
  s.closePath();
  const vao = new THREE.Path();
  vao.absellipse(0, 0.54, 0.24, 0.085, 0, Math.PI * 2, true);
  s.holes.push(vao);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: seg(7, 3) });
  geo.translate(0, 0, -0.5);
  geo.scale(largura, compr, grosso);
  geo.computeVertexNormals();
  return mesh(geo, m);
}

/** A face lapidada: cada triângulo com a normal dele (o vidro e o cristal). */
export function facetado(o: THREE.Mesh): THREE.Mesh {
  const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
  geo.computeVertexNormals();
  o.geometry = geo;
  return o;
}

/** O mostrador trincado: o esmalte, os doze números romanos e a volta dos minutos, que ainda acende. */
export function mostrador(semente: number, face: string, tinta: string, luz: number): THREE.MeshStandardMaterial {
  return guardado(`mostrador:${face}:${tinta}:${String(luz)}:${String(semente)}`, () => {
    const N = 256, [c, g] = tela(N), [a, e] = tela(N), r = sorteio(semente);
    const fundo = g.createRadialGradient(N / 2, N / 2, 20, N / 2, N / 2, N / 2);
    fundo.addColorStop(0, face);
    fundo.addColorStop(0.75, face);
    fundo.addColorStop(1, '#5d9be0');
    g.fillStyle = fundo;
    g.fillRect(0, 0, N, N);
    e.fillStyle = '#081018';
    e.fillRect(0, 0, N, N);
    for (const [t, cor] of [[g, tinta], [e, '#ffffff']] as const) {
      t.strokeStyle = t.fillStyle = cor;
      t.textAlign = 'center';
      t.textBaseline = 'middle';
      t.font = 'bold 27px serif';
      for (const [i, n] of ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].entries()) {
        t.save();
        t.translate(N / 2, N / 2);
        t.rotate((i / 12) * Math.PI * 2);
        t.fillText(n, 0, -88);
        t.restore();
      }
      for (let i = 0; i < 60; i++) {
        const v = (i / 60) * Math.PI * 2, d = i % 5 ? 112 : 106;
        t.lineWidth = i % 5 ? 1.5 : 4;
        t.beginPath(); t.moveTo(N / 2 + Math.cos(v) * d, N / 2 + Math.sin(v) * d); t.lineTo(N / 2 + Math.cos(v) * 119, N / 2 + Math.sin(v) * 119); t.stroke();
      }
      t.lineWidth = 2;
      t.beginPath(); t.arc(N / 2, N / 2, 62, 0, Math.PI * 2); t.stroke();
    }
    g.strokeStyle = 'rgba(8,20,70,0.75)';
    for (let i = 0; i < 6; i++) {
      let x = 150 + r() * 20, y = 110 + r() * 20, rumo = (i / 6) * Math.PI * 2 + r();
      g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { rumo += (r() - 0.5) * 0.9; x += Math.cos(rumo) * 22; y += Math.sin(rumo) * 22; g.lineTo(x, y); }
      g.stroke();
    }
    return new THREE.MeshStandardMaterial({ map: textura(c), roughness: 0.25, metalness: 0.05, emissive: luz, emissiveIntensity: 0.55, emissiveMap: textura(a) });
  });
}

/** Um osso comprido entre dois pontos, com as duas cabeças em cada ponta. */
export function ossoLongo(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): THREE.Group {
  const g = new THREE.Group(), lado = b.clone().sub(a).cross(V(0, 0, 1)).normalize().multiplyScalar(r * 0.75);
  g.add(vara(a, b, r * 0.62, r * 0.62, m, 7));
  for (const p of [a, b]) for (const s of [-1, 1]) g.add(por(mesh(esfera(r * 0.92, 8, 6), m), p.x + lado.x * s, p.y + lado.y * s, p.z + lado.z * s));
  return g;
}

/** A caveira de um soldado, virada para +z: o crânio, as maçãs, o queixo com os dentes, as órbitas e a luz no fundo delas. */
export function caveira(r: number, m: THREE.Material, escuro: THREE.Material, luz: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(por(escalado(mesh(esfera(r, 14, 10), m), 0.92, 0.98, 1.02), 0, r * 0.25, 0));
  g.add(por(escalado(mesh(esfera(r * 0.62, 10, 7), m), 0.95, 0.8, 0.9), 0, -r * 0.52, r * 0.42), por(escalado(mesh(esfera(r * 0.5, 9, 6), m), 1.02, 0.62, 0.9), 0, -r * 0.98, r * 0.4));
  g.add(por(escalado(mesh(esfera(r * 0.5, 8, 4), escuro), 0.8, 0.07, 0.86), 0, -r * 0.78, r * 0.46), por(escalado(mesh(esfera(r * 0.14, 6, 5), escuro), 0.8, 1.3, 0.6), 0, -r * 0.2, r * 0.96));
  for (const s of [-1, 1]) g.add(por(escalado(mesh(esfera(r * 0.27, 9, 7), escuro), 1.05, 1, 0.6), s * r * 0.37, r * 0.1, r * 0.83), por(mesh(esfera(r * 0.1, 7, 5), luz), s * r * 0.36, r * 0.1, r * 0.98));
  return g;
}

// ---------- a asa ----------
type Tela = CanvasRenderingContext2D;
/** O contorno da asa da frente (larga, com a ponta alta) e o da de trás (a cauda comprida), a raiz no canto de dentro. */
function contorno(g: Tela, tras: boolean): void {
  g.beginPath();
  if (tras) {
    g.moveTo(4, 40);
    g.bezierCurveTo(150, -10, 360, 20, 470, 130);
    g.bezierCurveTo(505, 190, 440, 230, 400, 268);
    g.bezierCurveTo(330, 320, 372, 400, 330, 506);
    g.bezierCurveTo(286, 440, 282, 360, 226, 318);
    g.bezierCurveTo(150, 290, 60, 250, 4, 130);
  } else {
    g.moveTo(4, 400);
    g.bezierCurveTo(80, 220, 260, 40, 506, 14);
    g.bezierCurveTo(480, 90, 508, 130, 478, 190);
    g.bezierCurveTo(470, 240, 490, 280, 446, 330);
    g.bezierCurveTo(430, 380, 420, 420, 370, 450);
    g.bezierCurveTo(250, 500, 110, 500, 4, 440);
  }
  g.closePath();
}
/** A asa pintada: o magenta que escurece na borda, as nervuras, o olho que chora letras e os rasgos da beira. */
export function asaPintada(tras: boolean, semente: number): THREE.MeshStandardMaterial {
  return guardado(`asa:${String(tras)}:${String(semente)}`, () => {
    const N = 512, [c, g] = tela(N), [a, e] = tela(N), r = sorteio(semente + (tras ? 7 : 0));
    const [rx, ry] = tras ? [4, 80] : [4, 420], [ox, oy, or] = tras ? [300, 140, 52] : [318, 236, 68];
    e.fillStyle = '#000';
    e.fillRect(0, 0, N, N);
    g.save();
    contorno(g, tras);
    g.clip();
    const cor = g.createRadialGradient(rx, ry, 20, rx, ry, 520);
    for (const [t, tom] of [[0, '#14021f'], [0.2, '#4a0a55'], [0.46, '#b3168c'], [0.62, '#8a1080'], [0.8, '#33074a'], [1, '#100318']] as const) cor.addColorStop(t, tom);
    g.fillStyle = cor;
    g.fillRect(0, 0, N, N);
    // as escamas: riscos curtos que saem da raiz
    for (let i = 0; i < 2600; i++) {
      const v = r() * Math.PI * 2, d = 20 + r() * 520, x = rx + Math.cos(v) * d, y = ry + Math.sin(v) * d;
      g.strokeStyle = r() < 0.5 ? `rgba(20,2,30,${(0.08 + r() * 0.2).toFixed(2)})` : `rgba(255,190,245,${(0.05 + r() * 0.15).toFixed(2)})`;
      g.lineWidth = 1 + r();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(v) * 12, y + Math.sin(v) * 12); g.stroke();
    }
    // as nervuras
    for (let i = 0; i < 7; i++) {
      const v = tras ? -0.12 + i * 0.22 : -0.98 + i * 0.17;
      g.strokeStyle = 'rgba(30,4,44,0.75)';
      g.lineWidth = 5 - i * 0.3;
      g.beginPath(); g.moveTo(rx, ry); g.quadraticCurveTo(rx + Math.cos(v) * 230, ry + Math.sin(v) * 230 - 14, rx + Math.cos(v + 0.05) * 560, ry + Math.sin(v + 0.05) * 560); g.stroke();
    }
    // o rosto que grita, com as órbitas vazias e as lágrimas que viram letras
    for (const [lx, ly, tom] of [[1.3, 1.55, 'rgba(18,2,28,0.55)'], [1.1, 1.36, 'rgba(18,2,28,0.8)'], [0.8, 1.08, '#8a3f86']] as const) { g.fillStyle = tom; g.beginPath(); g.ellipse(ox, oy, or * lx, or * ly, 0, 0, Math.PI * 2); g.fill(); }
    const rosto = g.createRadialGradient(ox, oy - or * 0.3, or * 0.1, ox, oy, or * 1.1);
    rosto.addColorStop(0, 'rgba(222,180,216,0.9)');
    rosto.addColorStop(0.6, 'rgba(150,70,144,0.8)');
    rosto.addColorStop(1, 'rgba(50,8,60,0.85)');
    g.fillStyle = rosto;
    g.beginPath(); g.ellipse(ox, oy, or * 0.74, or * 1.02, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0c0114';
    for (const l of [-1, 1]) { g.beginPath(); g.ellipse(ox + l * or * 0.32, oy - or * 0.22, or * 0.23, or * 0.3, l * 0.3, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.ellipse(ox, oy + or * 0.52, or * 0.2, or * 0.36, 0, 0, Math.PI * 2); g.fill();
    e.fillStyle = '#ffffff';
    for (const l of [-1, 1]) e.fillRect(ox + l * or * 0.34 - 2.5, oy - or * 0.08, 5, or * 1.1);
    for (const t of [g, e]) {
      const s = sorteio(semente + 31);
      t.strokeStyle = t === g ? 'rgba(236,150,220,0.9)' : '#9a9a9a';
      t.lineCap = 'round';
      for (let k = 0; k < 5; k++) {
        const x0 = ox + (k - 2) * or * 0.42, ate = oy + or * (2.1 + s() * 1.4);
        for (let y = oy + or * 1.5; y < ate; y += 13) {
          t.lineWidth = 2.6;
          const l = 5 + s() * 6;
          t.beginPath(); t.moveTo(x0 - l, y + (s() - 0.5) * 5); t.quadraticCurveTo(x0, y - 8 + s() * 10, x0 + l, y + (s() - 0.5) * 6); t.stroke();
        }
      }
    }
    // a beira queimada
    contorno(g, tras);
    g.strokeStyle = 'rgba(12,1,20,0.9)';
    g.lineWidth = 12;
    g.stroke();
    g.restore();
    // os rasgos e os furos
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(tras ? 230 + r() * 160 : 390 + r() * 110, tras ? 330 + r() * 150 : 60 + r() * 380, 3 + r() * 6, 6 + r() * 15, r() * 3, 0, Math.PI * 2); g.fill(); }
    // e as fendas que vêm da beira, na direção das nervuras
    for (let i = 0; i < 13; i++) {
      const v = tras ? 0.1 + r() * 1.25 : -0.95 + r() * 1.15, d = (tras ? 340 : 430) + r() * 90, w = 0.012 + r() * 0.03;
      g.beginPath(); g.moveTo(rx + Math.cos(v) * d, ry + Math.sin(v) * d); g.lineTo(rx + Math.cos(v - w) * 700, ry + Math.sin(v - w) * 700); g.lineTo(rx + Math.cos(v + w) * 700, ry + Math.sin(v + w) * 700); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    return new THREE.MeshStandardMaterial({ map: textura(c), alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide, emissive: 0xff8df0, emissiveIntensity: 0.9, emissiveMap: textura(a) });
  });
}
/** A lâmina da asa no plano xy, com a raiz na origem e a envergadura para o lado dado; a ponta dobra para trás. */
export function laminaDaAsa(largura: number, altura: number, lado: number, m: THREE.MeshStandardMaterial, raizV = 0.2): THREE.Mesh {
  const n = seg(8, 4), pos: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / n;
    pos.push(lado * u * largura, (v - raizV) * altura, -0.16 * u * u * largura + 0.03 * Math.sin(v * 9) * u);
    uv.push(u, v);
    if (i === n || j === n) continue;
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    if (lado > 0) ind.push(a, b, d, a, d, c);
    else ind.push(a, d, b, a, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(ind);
  geo.computeVertexNormals();
  return mesh(geo, m);
}
