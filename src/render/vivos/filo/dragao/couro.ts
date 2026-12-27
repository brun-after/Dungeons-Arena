// 27/12/2026 (D-256): a pele pintada dos dragões. Uma volta da textura é a volta do corpo: as placas largas do ventre nas
// beiras (u = 0 e 1), as escamas dos flancos crescendo até as grandes do dorso, no meio. A mesma pintura sai três vezes: a
// cor, o relevo e a luz que escapa por entre as escamas. A membrana da asa tem a pintura dela, com as veias e os rasgos.

import * as THREE from 'three';
import { sorteio } from '../../sombrio-base';

export interface Tintas {
  dorso: string; flanco: string; ventre: string;
  /** O vão entre as escamas. */
  fundo: string;
  /** A beira que pega luz. */
  beira: string;
}
export interface OpcoesDoCouro {
  tintas: Tintas;
  luz: number; forca: number;
  /** `lava`: a luz corre entre as escamas; `veia`: rios finos; `geada`: nervuras no gelo; `faisca`: raios; `geodo`: fendas largas. */
  brilho: 'lava' | 'veia' | 'geada' | 'faisca' | 'geodo';
  /** `escama`: redonda; `faceta`: angulosa; `chapa`: retangular, com rebites; `bolha`: inchada e irregular; `bloco`: pedra cortada. */
  corte: 'escama' | 'faceta' | 'chapa' | 'bolha' | 'bloco';
  colunas?: number; semente: number; aspereza?: number; metal?: number; relevo?: number;
}

const N = 1024;
type Ctx = CanvasRenderingContext2D;
export function tela(l: number, a: number, fundo: string): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  g.fillStyle = fundo;
  g.fillRect(0, 0, l, a);
  return [c, g];
}
function textura(c: HTMLCanvasElement, cor: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const css = (c: THREE.Color, k = 1): string => `#${c.clone().multiplyScalar(k).getHexString()}`;
const cinza = (v: number): string => { const x = Math.round(Math.min(255, Math.max(0, v * 255))); return `rgb(${String(x)},${String(x)},${String(x)})`; };

/** O contorno de uma escama de ponta para baixo, com o centro na origem. */
function contorno(g: Ctx, corte: OpcoesDoCouro['corte'], l: number, a: number, r: () => number): void {
  g.beginPath();
  if (corte === 'escama') {
    g.moveTo(-l, -a * 0.7); g.quadraticCurveTo(0, -a * 1.05, l, -a * 0.7); g.bezierCurveTo(l * 1.02, a * 0.15, l * 0.5, a * 0.72, 0, a); g.bezierCurveTo(-l * 0.5, a * 0.72, -l * 1.02, a * 0.15, -l, -a * 0.7);
  } else if (corte === 'faceta') {
    g.moveTo(-l, -a * 0.6); g.lineTo(0, -a); g.lineTo(l, -a * 0.6); g.lineTo(l * 0.8, a * 0.25); g.lineTo(0, a); g.lineTo(-l * 0.8, a * 0.25);
  } else if (corte === 'chapa') {
    const q = l * 0.22;
    g.moveTo(-l, -a); g.lineTo(l, -a); g.lineTo(l, a * 0.85 - q); g.lineTo(l - q, a * 0.85); g.lineTo(q - l, a * 0.85); g.lineTo(-l, a * 0.85 - q);
  } else if (corte === 'bloco') {
    const j = () => 0.86 + r() * 0.14;
    g.moveTo(-l * j(), -a * j()); g.lineTo(l * j(), -a * j()); g.lineTo(l * j(), a * j() * 0.92); g.lineTo(-l * j(), a * j() * 0.92);
  } else g.ellipse(0, 0, l * (0.8 + r() * 0.3), a * (0.7 + r() * 0.25), r() * 0.6, 0, Math.PI * 2);
  g.closePath();
}

const POR_CORTE = { escama: [1.0, 1.35], faceta: [1.02, 1.3], chapa: [0.97, 1.02], bolha: [1, 1.1], bloco: [0.97, 1] } as const;

export function couro(o: OpcoesDoCouro): THREE.MeshStandardMaterial {
  const r = sorteio(o.semente), t = o.tintas;
  const [cor, g] = tela(N, N, t.fundo), [relevo, h] = tela(N, N, '#101010'), [luz, e] = tela(N, N, '#000');
  const dorso = new THREE.Color(t.dorso), flanco = new THREE.Color(t.flanco), ventre = new THREE.Color(t.ventre), beira = new THREE.Color(t.beira), fundo = new THREE.Color(t.fundo);
  const colunas = o.colunas ?? 20, linhas = Math.round(colunas * 0.9), LV = 0.115;
  const [kl, ka] = POR_CORTE[o.corte];
  const passo = N / colunas, alto = N / linhas;
  const naBeira = (x: number, m: number, f: (dx: number) => void) => { for (const dx of [-N, 0, N]) if (x + dx > -m && x + dx < N + m) f(dx); };

  // os flancos e o dorso, de baixo para cima: a escama da frente cobre a raiz da de trás
  for (let i = linhas + 1; i >= -1; i--) for (let j = 0; j < colunas; j++) {
    const rr = sorteio(o.semente * 31 + ((i + linhas) % linhas) * 977 + j * 131);
    const u = (j + (i % 2 ? 0.5 : 0)) / colunas, d = Math.abs(u - 0.5) * 2;
    if (d > 1 - LV * 1.2) continue;
    const alturaDoLombo = Math.max(0, 1 - d * 2.4), tam = 1 + 0.32 * alturaDoLombo - 0.1 * d;
    const x = u * N + (rr() - 0.5) * passo * 0.12, y = (i + 0.5) * alto + (rr() - 0.5) * alto * 0.12, l = passo * 0.56 * kl * tam, a = alto * 0.62 * ka * tam;
    const base = flanco.clone().lerp(dorso, Math.min(1, alturaDoLombo * 1.5)).lerp(ventre, Math.max(0, d - 0.55) * 1.3).multiplyScalar(0.78 + rr() * 0.44);
    naBeira(x, l, (dx) => {
      for (const [c, modo] of [[g, 0], [h, 1]] as const) {
        c.save();
        c.translate(x + dx, y);
        const forma = sorteio(o.semente + i * 53 + j * 7);
        contorno(c, o.corte, l, a, forma);
        const grd = o.corte === 'bolha' ? c.createRadialGradient(-l * 0.25, -a * 0.25, 0, 0, 0, Math.max(l, a)) : c.createLinearGradient(0, -a, 0, a);
        if (modo) for (const [k, v] of (o.corte === 'bolha' ? [[0, 1], [0.6, 0.72], [1, 0.12]] : [[0, 0.12], [0.55, 0.62], [0.9, 1], [1, 0.8]]) as [number, number][]) grd.addColorStop(k, cinza(v));
        else if (o.corte === 'bolha') { grd.addColorStop(0, css(base.clone().lerp(beira, 0.45))); grd.addColorStop(0.55, css(base)); grd.addColorStop(1, css(fundo)); }
        else { grd.addColorStop(0, css(base, 0.32)); grd.addColorStop(0.5, css(base)); grd.addColorStop(0.86, css(base.clone().lerp(beira, 0.4))); grd.addColorStop(1, css(base, 0.6)); }
        c.fillStyle = grd;
        c.fill();
        c.lineWidth = o.corte === 'bloco' ? 5 : 3;
        c.strokeStyle = modo ? '#000' : css(fundo);
        c.stroke();
        if (o.corte === 'faceta' || o.corte === 'escama') {
          // a quilha: o vinco no meio da escama, uma metade mais clara
          c.beginPath(); c.moveTo(0, -a * 0.6); c.lineTo(0, a * 0.86);
          c.lineWidth = o.corte === 'faceta' ? 3.5 : 2.2;
          c.strokeStyle = modo ? '#fff' : `${css(beira)}${o.corte === 'faceta' ? 'aa' : '55'}`;
          c.stroke();
          if (o.corte === 'faceta' && !modo) { c.beginPath(); c.moveTo(0, -a); c.lineTo(l, -a * 0.6); c.lineTo(l * 0.8, a * 0.25); c.lineTo(0, a); c.closePath(); c.fillStyle = 'rgba(0,10,40,0.28)'; c.fill(); }
        } else if (o.corte === 'chapa') for (const sx of [-1, 1]) for (const sy of [-0.72, 0.55]) {
          c.beginPath(); c.arc(sx * l * 0.74, sy * a, passo * 0.055, 0, Math.PI * 2);
          c.fillStyle = modo ? '#fff' : css(beira);
          c.fill();
        } else if (o.corte === 'bloco') for (let k = 0; k < 5; k++) {
          c.fillStyle = modo ? 'rgba(0,0,0,0.35)' : 'rgba(10,6,24,0.24)';
          c.fillRect((forma() - 0.5) * l * 1.6, (forma() - 0.5) * a * 1.5, 3 + forma() * 9, 2 + forma() * 5);
        }
        c.restore();
      }
      if (o.brilho === 'lava' || o.brilho === 'geodo') {
        // a escama apaga a luz que passa por baixo dela; o que sobra é o vão
        const quente = o.brilho === 'geodo' ? (rr() < 0.13 ? 1 : 0) : Math.max(0, d - 0.34) * (rr() < 0.45 ? 0.25 : 0.7 + rr() * 0.9);
        e.save();
        e.translate(x + dx, y);
        contorno(e, o.corte, l, a, sorteio(o.semente + i * 53 + j * 7));
        e.lineWidth = o.brilho === 'geodo' ? 8 : 9;
        e.strokeStyle = cinza(quente * 0.4); e.stroke();
        e.lineWidth = o.brilho === 'geodo' ? 3.5 : 4;
        e.strokeStyle = cinza(quente); e.stroke();
        e.fillStyle = '#000'; e.fill();
        e.restore();
      }
    });
  }

  // o ventre: as placas largas, uma por cima da outra, atravessando a emenda da textura
  const nv = Math.round(linhas * 0.72), av = N / nv;
  for (let i = nv; i >= -1; i--) for (const cx of [0, N]) {
    const rr = sorteio(o.semente * 17 + (i + nv) % nv), y = (i + 0.5) * av, l = N * LV, tom = 0.86 + rr() * 0.24;
    for (const [c, modo] of [[g, 0], [h, 1], [e, 2]] as const) {
      const placa = () => { c.beginPath(); c.moveTo(cx - l, y - av * 0.75); c.lineTo(cx + l, y - av * 0.75); c.quadraticCurveTo(cx + l * 1.05, y + av * 0.2, cx + l * 0.72, y + av * 0.42); c.quadraticCurveTo(cx, y + av * 0.78, cx - l * 0.72, y + av * 0.42); c.quadraticCurveTo(cx - l * 1.05, y + av * 0.2, cx - l, y - av * 0.75); c.closePath(); };
      placa();
      if (modo === 2) {
        const k = o.brilho === 'lava' ? 0.9 : o.brilho === 'veia' ? 0.18 : 0;
        e.strokeStyle = cinza(k); e.lineWidth = 7; e.stroke();
        e.fillStyle = '#000'; e.fill();
        continue;
      }
      const grd = c.createLinearGradient(0, y - av * 0.75, 0, y + av * 0.7);
      if (modo) { grd.addColorStop(0, '#222'); grd.addColorStop(0.8, '#eee'); grd.addColorStop(1, '#999'); }
      else { grd.addColorStop(0, css(ventre, 0.35 * tom)); grd.addColorStop(0.6, css(ventre, tom)); grd.addColorStop(0.9, css(ventre.clone().lerp(beira, 0.35), tom)); grd.addColorStop(1, css(ventre, 0.6)); }
      c.fillStyle = grd; c.fill();
      c.lineWidth = 3; c.strokeStyle = modo ? '#000' : css(fundo); c.stroke();
    }
  }

  // o que corre por cima: as nervuras do gelo, os raios da tempestade, as veias do veneno e as fendas do geodo
  const rios = { lava: 0, geodo: 7, veia: 15, geada: 10, faisca: 9 }[o.brilho];
  for (let i = 0; i < rios; i++) {
    let x = r() * N, y = r() * N, rumo = Math.PI / 2 + (r() - 0.5) * 2;
    const n = 9 + Math.floor(r() * 9), torto = o.brilho === 'faisca' ? 2.1 : o.brilho === 'veia' ? 0.9 : 1.3, anda = o.brilho === 'faisca' ? 26 : 22;
    for (let k = 0; k < n; k++) {
      const nx = x + Math.cos(rumo) * anda, ny = y + Math.sin(rumo) * anda, f = 1 - k / (n + 2);
      for (const [larg, tom] of [[11, 0.13], [o.brilho === 'geodo' ? 5 : 2.8, 0.95]] as const) for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
        if (x + dx < -60 || x + dx > N + 60 || y + dy < -60 || y + dy > N + 60) continue;
        e.strokeStyle = `rgba(255,255,255,${String(tom)})`;
        e.lineCap = 'round';
        e.lineWidth = larg * f;
        e.beginPath(); e.moveTo(x + dx, y + dy); e.lineTo(nx + dx, ny + dy); e.stroke();
      }
      [x, y] = [nx, ny];
      rumo += (r() - 0.5) * torto;
      if (o.brilho === 'faisca' && k % 3 === 2) rumo = Math.PI / 2 + (r() - 0.5) * 2.4;
    }
  }
  // o tempo: manchas largas e claras sobre tudo, para a repetição não aparecer
  for (let i = 0; i < 46; i++) {
    const x = r() * N, y = r() * N, raio = 50 + r() * 120, claro = r() < 0.4;
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      if (x + dx < -raio || x + dx > N + raio || y + dy < -raio || y + dy > N + raio) continue;
      const grd = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, raio);
      grd.addColorStop(0, claro ? `${css(beira)}22` : 'rgba(0,0,0,0.2)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x + dx - raio, y + dy - raio, raio * 2, raio * 2);
    }
  }
  return new THREE.MeshStandardMaterial({
    vertexColors: true, map: textura(cor, true), bumpMap: textura(relevo, false), bumpScale: o.relevo ?? 3, roughness: o.aspereza ?? 0.5, metalness: o.metal ?? 0.12,
    emissive: o.luz, emissiveIntensity: o.forca, emissiveMap: textura(luz, false),
  });
}

export interface OpcoesDaMembrana { osso: string; meio: string; beira: string; luz: number; forca: number; rasgos?: number; semente: number; aspereza?: number; metal?: number; chapas?: boolean }

/** Um painel da asa: de dedo a dedo na largura, do punho (em cima) à beira. A luz é a que atravessa a pele fina. */
export function membrana(o: OpcoesDaMembrana): THREE.MeshStandardMaterial {
  const L = 512, r = sorteio(o.semente);
  const [cor, g] = tela(L, L, o.meio), [relevo, h] = tela(L, L, '#777'), [luz, e] = tela(L, L, '#000');
  const largo = g.createLinearGradient(0, 0, L, 0);
  for (const [k, c] of [[0, o.osso], [0.16, o.meio], [0.84, o.meio], [1, o.osso]] as const) largo.addColorStop(k, c);
  g.fillStyle = largo;
  g.fillRect(0, 0, L, L);
  const compr = g.createLinearGradient(0, 0, 0, L);
  compr.addColorStop(0, o.osso); compr.addColorStop(0.42, 'rgba(0,0,0,0)'); compr.addColorStop(0.72, 'rgba(0,0,0,0)'); compr.addColorStop(1, o.beira);
  g.fillStyle = compr;
  g.fillRect(0, 0, L, L);
  const brilho = e.createRadialGradient(L / 2, L * 0.62, 10, L / 2, L * 0.62, L * 0.55);
  brilho.addColorStop(0, '#5a5a5a'); brilho.addColorStop(1, '#0c0c0c');
  e.fillStyle = brilho;
  e.fillRect(0, 0, L, L);
  // as pregas: do punho para a beira, abrindo em leque
  for (let i = 0; i < 26; i++) {
    const a = r(), de = 0.5 + (a - 0.5) * 0.35, ate = a + (r() - 0.5) * 0.08, claro = r() < 0.5;
    for (const [c, tom] of [[g, claro ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.2)'], [h, claro ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.35)']] as const) {
      c.strokeStyle = tom; c.lineWidth = 3 + (i % 4) * 2;
      c.beginPath(); c.moveTo(de * L, 0); c.quadraticCurveTo((de + ate) / 2 * L + 12, L * 0.5, ate * L, L); c.stroke();
    }
  }
  if (o.chapas) for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) {
    const px = x * L / 4 + (y % 2 ? 0 : -L / 8), py = y * L / 5;
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 5; g.strokeRect(px, py, L / 4, L / 5);
    h.strokeStyle = '#000'; h.lineWidth = 6; h.strokeRect(px, py, L / 4, L / 5);
    for (const [rx, ry] of [[14, 14], [L / 4 - 14, 14]] as const) { g.fillStyle = o.beira; g.beginPath(); g.arc(px + rx, py + ry, 5, 0, 7); g.fill(); }
  }
  // as veias saem dos dedos para o meio
  const veia = (x: number, y: number, rumo: number, larg: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const nx = x + Math.cos(rumo) * 17, ny = y + Math.sin(rumo) * 17;
      for (const [c, tom] of [[g, 'rgba(0,0,0,0.34)'], [h, '#ddd'], [e, '#b8b8b8']] as const) { c.strokeStyle = tom; c.lineWidth = larg * (1 - k / (n + 1)) * (c === e ? 0.7 : 1); c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); }
      [x, y] = [nx, ny];
      rumo += (r() - 0.5) * 0.5;
      if (larg > 2.4 && k % 3 === 2) veia(x, y, rumo + (r() < 0.5 ? -0.7 : 0.7), larg * 0.6, n - k);
    }
  };
  for (let i = 0; i < 7; i++) for (const l of [0, 1]) veia(l * L, (0.08 + i * 0.13) * L, l ? Math.PI - 0.75 : 0.75, 5.5, 10);
  // os rasgos comem a beira e abrem furos (o recorte vai no alfa da cor)
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (o.rasgos ?? 0); i++) {
    const x = (0.08 + r() * 0.84) * L, a = (0.1 + r() * 0.3) * L, l = 7 + r() * 20;
    g.beginPath(); g.moveTo(x - l, L + 4); g.quadraticCurveTo(x - l * 0.3, L - a * 0.5, x + (r() - 0.5) * 14, L - a); g.quadraticCurveTo(x + l * 0.5, L - a * 0.4, x + l, L + 4); g.fill();
    if (i % 3 === 0) { g.beginPath(); g.ellipse((0.15 + r() * 0.7) * L, (0.45 + r() * 0.35) * L, 5 + r() * 10, 9 + r() * 20, r() - 0.5, 0, 7); g.fill(); }
  }
  g.globalCompositeOperation = 'source-over';
  const mapa = textura(cor, true);
  for (const t of [mapa]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({
    vertexColors: true, map: mapa, bumpMap: textura(relevo, false), bumpScale: 2, roughness: o.aspereza ?? 0.62, metalness: o.metal ?? 0.05, side: THREE.DoubleSide,
    alphaTest: 0.5, emissive: o.luz, emissiveIntensity: o.forca, emissiveMap: textura(luz, false),
  });
}
