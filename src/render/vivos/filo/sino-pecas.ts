// 24/12/2026 (D-243): as peças dos chefes de O Último Sino, no estilo sombrio dos outros chefes (corpo de gente, pano
// pesado, metal gasto, ouro velho e uma luz só por chefe), com uma cor forte e própria para cada um, sem marrom nem tom apagado. O que a campanha repete mora aqui: o bronze do sino, os nomes
// gravados que ainda acendem, o pergaminho riscado, as correntes, as plumas, a madeira seca e as vestes longas com peso
// nos ossos e vento. Medidas em metros do esqueleto (sombrio-base.ts).

import * as THREE from 'three';
import { eixosDoCorpo, mix, pesosDoManto, suave } from '../skin-ceifador';
import { superficie, ventoso, type Anel } from '../skin-pano';
import { aoLongo, chifre, type Corpo, esfera, metal, pano, seg, sorteio, torno, V } from '../sombrio-base';
import { noOsso } from './humanos-base';

type Mat = THREE.Material;
type Padrao = THREE.MeshStandardMaterial;
type Tela = CanvasRenderingContext2D;
export type Extras = THREE.Object3D[];
export const LADOS = ['l', 'r'] as const;
export const sinal = (lado: 'l' | 'r'): 1 | -1 => (lado === 'l' ? 1 : -1);

// ---------- materiais ----------
const cache = new Map<string, Padrao>();
function guardado(chave: string, criar: () => Padrao): Padrao {
  const pronto = cache.get(chave);
  if (pronto) return pronto;
  const novo = criar();
  novo.name = `sino:${chave}`;
  cache.set(chave, novo);
  return novo;
}
function tela(n: number, fundo: string | CanvasImageSource): [HTMLCanvasElement, Tela] {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  if (!g) throw new Error('sem canvas 2d');
  if (typeof fundo === 'string') {
    g.fillStyle = fundo;
    g.fillRect(0, 0, n, n);
  } else g.drawImage(fundo, 0, 0, n, n);
  return [c, g];
}
function textura(c: HTMLCanvasElement, repete: readonly [number, number] = [1, 1]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repete);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** O material de base com a textura dele repintada por cima. */
function repintado(chave: string, base: Padrao, pintar: (g: Tela, r: () => number) => void, semente: number): Padrao {
  return guardado(`${chave}:${base.name}:${String(semente)}`, () => {
    const novo = base.clone();
    const imagem = base.map?.image as CanvasImageSource | undefined;
    const [c, g] = tela(512, imagem ?? '#808080');
    pintar(g, sorteio(semente));
    novo.map = textura(c, base.map ? [base.map.repeat.x, base.map.repeat.y] : [1, 1]);
    return novo;
  });
}

/** Linhas de uma letra que ninguém lê: os nomes gravados no sino e os riscados no livro. */
function escrever(g: Tela, r: () => number, linhas: number, tinta: string, riscadas = 0, margem = 40): void {
  const passo = 512 / linhas;
  g.lineCap = 'round';
  for (let i = 0; i < linhas; i++) {
    const y = passo * (i + 0.5);
    const fim = 512 - margem - r() * 90;
    g.strokeStyle = tinta;
    g.lineWidth = Math.max(1.5, passo * 0.055);
    for (let x = margem; x < fim;) {
      const letras = 2 + Math.floor(r() * 5);
      for (let j = 0; j < letras && x < fim; j++) {
        const a = passo * (0.1 + r() * 0.12), l = passo * (0.2 + r() * 0.16);
        g.beginPath();
        g.moveTo(x, y + a * (r() - 0.3));
        g.quadraticCurveTo(x + l * r(), y - a * 1.4, x + l, y + a * (r() - 0.2));
        if (r() < 0.4) { g.moveTo(x + l * 0.4, y - a * 1.3); g.lineTo(x + l * 0.5, y + a); }
        g.stroke();
        x += l + passo * 0.08;
      }
      x += passo * 0.3;
    }
    if (i < riscadas) {
      g.lineWidth = passo * 0.16;
      g.beginPath();
      g.moveTo(margem - 10, y + r() * 6);
      g.lineTo(fim + 14, y - r() * 8);
      g.stroke();
    }
  }
}
/** O metal com os nomes dos soldados gravados, acesos por dentro do sulco. */
export function gravado(base: Padrao, luz: number, forca: number, semente: number, linhas = 9, repete: readonly [number, number] = [2, 1]): Padrao {
  return guardado(`gravado:${base.name}:${String(luz)}:${String(forca)}:${String(semente)}:${String(linhas)}:${repete.join('x')}`, () => {
    const novo = base.clone();
    const [c, g] = tela(512, '#000');
    escrever(g, sorteio(semente), linhas, '#fff');
    novo.emissive.setHex(luz);
    novo.emissiveIntensity = forca;
    novo.emissiveMap = textura(c, repete);
    return novo;
  });
}
/** O metal (ou a pele) aberto em fendas de luz: a fundição, o que foi engolido. */
export function rachado(base: Padrao, luz: number, forca: number, semente: number, fendas = 9, repete: readonly [number, number] = [1, 1]): Padrao {
  return guardado(`rachado:${base.name}:${String(luz)}:${String(forca)}:${String(semente)}:${String(fendas)}`, () => {
    const novo = base.clone();
    const [c, g] = tela(512, '#000');
    const r = sorteio(semente);
    for (const [largura, tom] of [[9, 'rgba(255,255,255,0.22)'], [3.2, '#fff']] as const) {
      const s = sorteio(semente + 1);
      g.lineWidth = largura;
      g.strokeStyle = tom;
      for (let i = 0; i < fendas; i++) {
        let x = s() * 512, y = s() * 512, rumo = s() * Math.PI * 2;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 9; k++) {
          rumo += (s() - 0.5) * 1.5;
          x += Math.cos(rumo) * (12 + s() * 24);
          y += Math.sin(rumo) * (12 + s() * 24);
          g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    for (let i = 0; i < fendas * 2; i++) { g.fillStyle = `rgba(255,255,255,${(0.2 + r() * 0.5).toFixed(2)})`; g.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3); }
    novo.emissive.setHex(luz);
    novo.emissiveIntensity = forca;
    novo.emissiveMap = textura(c, repete);
    return novo;
  });
}
/** O pergaminho manchado, com os nomes escritos e os primeiros riscados. */
export function pergaminho(semente: number, linhas: number, riscadas: number): Padrao {
  return repintado(`pergaminho:${String(linhas)}:${String(riscadas)}`, pano('#aba488', semente, { rasgo: 0.93, aspereza: 0.95 }), (g, r) => {
    escrever(g, r, linhas, 'rgba(24,14,8,0.85)', riscadas, 60);
    const borda = g.createLinearGradient(0, 0, 512, 0);
    borda.addColorStop(0, 'rgba(30,18,8,0.65)');
    borda.addColorStop(0.16, 'rgba(30,18,8,0)');
    borda.addColorStop(0.84, 'rgba(30,18,8,0)');
    borda.addColorStop(1, 'rgba(30,18,8,0.65)');
    g.fillStyle = borda;
    g.fillRect(0, 0, 512, 512);
  }, semente);
}
/** A barra tomada por algo que sobe pelo pano: a tinta, a geada, o barro seco, a fuligem. */
export function tomado(base: Padrao, cor: readonly [number, number, number], altura: number, semente: number, estrias = 90): Padrao {
  return repintado(`tomado:${cor.join('-')}:${String(altura)}`, base, (g, r) => {
    const tom = (a: number) => `rgba(${cor.join(',')},${a.toFixed(3)})`;
    const topo = 512 * (1 - altura);
    const grd = g.createLinearGradient(0, topo, 0, 512);
    grd.addColorStop(0, tom(0));
    grd.addColorStop(0.6, tom(0.62));
    grd.addColorStop(1, tom(0.94));
    g.fillStyle = grd;
    g.fillRect(0, topo, 512, 512 - topo);
    for (let i = 0; i < estrias; i++) {
      const x = r() * 512, h = (512 - topo) * (0.25 + r() * 0.95);
      g.strokeStyle = tom(0.14 + r() * 0.4);
      g.lineWidth = 0.8 + r() * 3;
      g.beginPath();
      g.moveTo(x, 512);
      g.quadraticCurveTo(x + (r() - 0.5) * 26, 512 - h * 0.6, x + (r() - 0.5) * 34, 512 - h);
      g.stroke();
    }
  }, semente);
}
/** A bandeira desbotada com o brasão de Véspera (o sino e as oito estrelas). */
export function bandeira(cor: string, semente: number, brasao: boolean, rasgo = 0.62): Padrao {
  return repintado(`bandeira:${cor}:${String(brasao)}`, pano(cor, semente, { rasgo, aspereza: 0.95 }), (g, r) => {
    g.fillStyle = 'rgba(205,150,44,0.85)';
    for (const x of [16, 484]) g.fillRect(x, 0, 12, 512);
    if (!brasao) return;
    g.save();
    g.translate(256, 190);
    g.fillStyle = 'rgba(226,176,70,0.92)';
    g.beginPath();
    g.moveTo(-26, -92);
    g.bezierCurveTo(-84, -70, -58, 20, -112, 74);
    g.lineTo(112, 74);
    g.bezierCurveTo(58, 20, 84, -70, 26, -92);
    g.closePath();
    g.fill();
    g.fillRect(-10, -116, 20, 30);
    g.beginPath(); g.arc(0, 92, 20, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(30,8,8,0.75)';
    g.lineWidth = 7;
    g.beginPath(); g.moveTo(8, -90); g.lineTo(-14, -40); g.lineTo(16, 4); g.lineTo(-6, 74); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath(); g.arc(Math.cos(a) * 160, Math.sin(a) * 160, 9, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(14,8,8,${(r() * 0.3).toFixed(2)})`; g.fillRect(r() * 512, r() * 512, 4 + r() * 50, 2 + r() * 9); }
  }, semente);
}
/** A madeira seca e rachada (o barco, o remo): os veios correm no comprimento (v). */
export function madeira(cor: string, semente: number): Padrao {
  return guardado(`madeira:${cor}:${String(semente)}`, () => {
    const r = sorteio(semente);
    const [c, g] = tela(512, cor);
    for (let i = 0; i < 420; i++) {
      const x = r() * 512, y = r() * 512, h = 40 + r() * 260;
      g.strokeStyle = r() < 0.6 ? `rgba(8,6,4,${(0.06 + r() * 0.24).toFixed(2)})` : `rgba(230,214,184,${(0.03 + r() * 0.1).toFixed(2)})`;
      g.lineWidth = 0.6 + r() * 2.4;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + (r() - 0.5) * 12, y + h * 0.3, x + (r() - 0.5) * 12, y + h * 0.7, x + (r() - 0.5) * 8, y + h);
      g.stroke();
    }
    return new THREE.MeshStandardMaterial({ map: textura(c), roughness: 0.93, side: THREE.DoubleSide });
  });
}
/** A pluma: a raque clara e as barbas em diagonal, com a ponta mais escura. */
export function pluma(cor: string, semente: number): Padrao {
  return guardado(`pluma:${cor}:${String(semente)}`, () => {
    const r = sorteio(semente);
    const [c, g] = tela(128, cor);
    for (let y = -40; y < 168; y += 3) for (const s of [-1, 1]) {
      g.strokeStyle = r() < 0.5 ? `rgba(0,0,0,${(0.1 + r() * 0.28).toFixed(2)})` : `rgba(255,240,214,${(r() * 0.12).toFixed(2)})`;
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(64, y + 22); g.lineTo(64 + s * 64, y - 14); g.stroke();
    }
    const ponta = g.createLinearGradient(0, 0, 0, 128);
    ponta.addColorStop(0, 'rgba(0,0,0,0.55)');
    ponta.addColorStop(0.45, 'rgba(0,0,0,0)');
    g.fillStyle = ponta;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(206,190,160,0.7)';
    g.fillRect(62, 0, 4, 128);
    return new THREE.MeshStandardMaterial({ map: textura(c), roughness: 0.86, side: THREE.DoubleSide });
  });
}
/** Os metais da campanha: o bronze do sino, o verdete, o ferro das correntes, o ouro velho e o osso antigo. */
export const metaisDoSino = () => ({
  bronze: metal('#8f5f1c', 701, 0.88, 0.5),
  verdete: metal('#1f8a68', 703, 0.6, 0.66),
  negro: metal('#20222e', 705, 0.82, 0.52),
  ouro: metal('#b98a2c', 709, 0.95, 0.38),
  osso: metal('#cfc6b0', 711, 0.02, 0.86),
  couro: pano('#13141f', 715, { aspereza: 0.7 }),
  linho: pano('#b9b6ae', 713, { rasgo: 0.8 }),
});

// ---------- formas ----------
/** O perfil do sino, do ombro ao lábio, com a parede por dentro ([raio, altura], raio 1 no lábio). */
const PERFIL_DO_SINO: readonly (readonly [number, number])[] = [
  [0, 0.5], [0.34, 0.49], [0.5, 0.42], [0.56, 0.28], [0.6, 0.02], [0.68, -0.2], [0.83, -0.39], [1, -0.49], [0.98, -0.5], [0.88, -0.47], [0.72, -0.3], [0.54, 0], [0.48, 0.3], [0, 0.4],
];
/** Um sino de pé (a boca para baixo), com os frisos e a alça; `raio` é o do lábio. */
export function sino(raio: number, altura: number, m: Mat, friso: Mat, arcoAberto = Math.PI * 2): THREE.Group {
  const g = new THREE.Group();
  const corpo = torno(PERFIL_DO_SINO, m, 32, arcoAberto);
  corpo.scale.set(raio, altura, raio);
  g.add(corpo);
  for (const [r, y] of [[0.57, 0.24], [0.62, 0.0], [0.8, -0.34]] as const) {
    const f = new THREE.Mesh(new THREE.TorusGeometry(raio * r * 1.015, raio * 0.022, seg(5, 3), seg(32), arcoAberto), friso);
    f.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - arcoAberto);
    f.position.y = altura * y;
    g.add(f);
  }
  const alca = new THREE.Mesh(new THREE.TorusGeometry(raio * 0.17, raio * 0.055, seg(6, 4), seg(16)), friso);
  alca.position.y = altura * 0.57;
  g.add(alca);
  return g;
}
/** O badalo pendurado: a haste, a bola e o pingo da ponta. */
export function badalo(compr: number, raio: number, m: Mat): THREE.Mesh {
  return escalado(torno([[0.012 / raio, 0.5], [0.016 / raio, 0.1], [0.03 / raio, -0.12], [0.62, -0.24], [1, -0.33], [0.94, -0.4], [0.5, -0.455], [0.3, -0.47], [0.26, -0.495], [0, -0.5]], m, 20), raio, compr, raio);
}
export function escalado<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.scale.set(x, y, z);
  return o;
}
/** Põe a peça no lugar (posição e giro) e devolve a própria. */
export function por<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}
/** Uma vara reta entre dois pontos. */
export function vara(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: Mat, lados = 8): THREE.Mesh {
  const v = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), seg(lados, 5)), m);
  aoLongo(v, a, b);
  return v;
}
/** A corrente de elos ao longo dos pontos. */
export function corrente(g: THREE.Object3D, pontos: readonly THREE.Vector3[], elo: number, m: Mat): void {
  const curva = new THREE.CatmullRomCurve3([...pontos]);
  const n = Math.max(2, Math.round(curva.getLength() / (elo * 0.72)));
  const geo = new THREE.TorusGeometry(elo * 0.36, elo * 0.11, seg(5, 4), seg(10, 7));
  geo.scale(0.72, 1.35, 1);
  for (let i = 0; i < n; i++) {
    const a = curva.getPointAt(i / n), b = curva.getPointAt((i + 1) / n);
    const o = new THREE.Mesh(geo, m);
    aoLongo(o, a, b, 0.5, Math.abs(b.y - a.y) > a.distanceTo(b) * 0.98 ? V(0, 0, 1) : V(0, 1, 0));
    if (i % 2) o.rotateY(Math.PI / 2);
    g.add(o);
  }
}
/** Uma pluma (ou folha, ou lasca) de `compr`, para +y, com a quilha para +z; `curva` dobra a ponta para +z. */
export function pena(compr: number, largura: number, curva: number, m: Mat, passos = 5): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const w = largura * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)), 0.75);
    for (const s of [-1, 0, 1]) {
      pos.push(s * w, compr * t, curva * t * t - Math.abs(s) * w * 0.35);
      uv.push(0.5 + s * 0.5, t);
    }
    if (i > 0) for (const k of [0, 1]) {
      const a = (i - 1) * 3 + k;
      ind.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}
/** Coroas de plumas deitadas em volta de um eixo (o manto da coruja, a gola): cada camada mais alta e mais curta. */
export function plumagem(g: THREE.Object3D, o: { camadas: number; n: number; rx: number; rz: number; y: number; subir: number; compr: number; largura: number; cair: number; mats: readonly Mat[]; semente: number; z?: number; afinar?: number }): void {
  const r = sorteio(o.semente), afinar = o.afinar ?? 0.42;
  for (let k = 0; k < o.camadas; k++) {
    const t = o.camadas > 1 ? k / (o.camadas - 1) : 0;
    const n = seg(Math.round(o.n * (1 - t * 0.3)), 9);
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) * 0.5) / n) * Math.PI * 2 + (r() - 0.5) * 0.12;
      const p = pena(o.compr * (1 - t * 0.38) * (0.82 + r() * 0.36), o.largura * (1 - t * 0.2), 0.03, o.mats[Math.floor(r() * o.mats.length)] ?? (o.mats[0] as Mat));
      const suporte = new THREE.Group();
      por(suporte, Math.sin(a) * o.rx * (1 - t * afinar), o.y + o.subir * t, Math.cos(a) * o.rz * (1 - t * afinar) + (o.z ?? 0), 0, a, 0);
      p.rotation.set(Math.PI - o.cair + (r() - 0.5) * 0.16 + t * 0.12, 0, (r() - 0.5) * 0.2);
      // deitada para fora: a quilha da pluma fica virada para fora do corpo
      p.scale.z = -1;
      suporte.add(p);
      g.add(suporte);
    }
  }
}
/** A vela derretida com a chama. */
export function vela(g: THREE.Object3D, x: number, y: number, z: number, altura: number, cera: Mat, fogo: Mat): void {
  const r = 0.017;
  g.add(por(escalado(torno([[1.9, -0.5], [1.25, -0.4], [1, -0.1], [0.94, 0.42], [0.7, 0.5], [0, 0.46]], cera, 10), r, altura, r), x, y + altura / 2, z));
  g.add(por(escalado(torno([[0, -0.5], [0.8, -0.2], [0.55, 0.1], [0, 0.5]], fogo, 8), 0.0085, 0.045, 0.0085), x, y + altura + 0.026, z));
}

// ---------- no corpo ----------
export interface OpcoesDaTunica {
  /** Onde começa e onde acaba (0 = o chão, 1 = a base do pescoço; a cintura fica em 0,66 e o joelho em 0,3). */
  topo?: number;
  barra?: number;
  /** A largura da barra (1 = o casaco do Ceifador, bem rodado) e a folga do corpo (m). */
  roda?: number;
  folga?: number;
  /** Quanto a saia é mais funda na frente (a perna que avança no passo não fura o pano). */
  fundo?: number;
  /** O arco coberto: [início, abertura] em rad, 0 = a esquerda do corpo, π/2 = a frente. */
  arco?: readonly [number, number];
  dobras?: number;
  dobra?: number;
  /** O quanto a barra voa. */
  solto?: number;
  colunas?: number;
}
/** A veste longa numa peça só: acompanha a coluna, a bacia e as coxas, com as dobras do pano e o vento na barra. */
export function tunica(c: Corpo, m: Padrao, o: OpcoesDaTunica = {}): THREE.Object3D {
  const e = eixosDoCorpo(c);
  const topo = mix(e.barra, e.topo, o.topo ?? 1), barra = mix(e.barra, e.topo, o.barra ?? 0);
  const N = Math.max(3, seg(15, 7)), roda = o.roda ?? 0.8, folga = (o.folga ?? 0) * c.u;
  const arco = o.arco ?? [0, Math.PI * 2];
  const inteiro = arco[1] > Math.PI * 1.98;
  const aneis: Anel[] = Array.from({ length: N }, (_, i) => {
    const y = mix(topo, barra, i / (N - 1));
    const baixo = suave(e.bacia, e.barra, y);
    const fator = mix(1, roda, baixo);
    const fundo = 1 + ((o.fundo ?? 1.16) - 1) * suave(0, 0.5, baixo);
    return { c: V(0, y, e.zDe(Math.max(y, e.bacia)) + baixo * 0.02 * c.u), rx: e.rx(y) * fator + folga, rz: e.rz(y) * fator * fundo + folga };
  });
  const dobras = o.dobras ?? 9, dobra = o.dobra ?? 0.075;
  return superficie({
    aneis, colunas: seg(o.colunas ?? 44, 18), arco,
    ruga: (i, _j, a) => 1 + dobra * suave(e.bacia + 0.1 * c.u, e.barra, mix(topo, barra, i / (N - 1))) * (Math.sin(a * dobras + 0.6) + 0.45 * Math.sin(a * (dobras * 2 + 1) + 2)) / 1.45,
    solto: (i) => (o.solto ?? 0.55) * Math.pow(suave(e.bacia, e.barra, mix(topo, barra, i / (N - 1))), 1.4),
    pesos: pesosDoManto(c, e),
    ...(inteiro ? {} : { repete: [1, 1] as const }),
  }, ventoso(m));
}
/** A faixa em volta do tronco (o cinto largo por cima da veste). */
export function cinta(c: Corpo, m: Padrao, altura = 0.665, largura = 0.05, folga = 0.018): THREE.Object3D {
  return tunica(c, m, { topo: altura + largura / 2, barra: altura - largura / 2, folga, dobra: 0, solto: 0, colunas: 32 });
}
/** A manga larga que abre no punho e cai (a feiticeira, o escriba). */
export function manga(c: Corpo, lado: 'l' | 'r', m: Padrao, boca = 0.13, solto = 0.4): THREE.Object3D {
  const ombro = c.p(`upperarm_${lado}`), cot = c.p(`lowerarm_${lado}`), mao = c.p(`hand_${lado}`);
  const u = c.u;
  const nos: readonly (readonly [THREE.Vector3, number])[] = [
    [ombro.clone().lerp(cot, 0.04), 0.082], [ombro.clone().lerp(cot, 0.5), 0.078], [cot, 0.076], [cot.clone().lerp(mao, 0.45), mix(0.08, boca, 0.45)], [cot.clone().lerp(mao, 0.98).add(V(0, -0.02 * u, 0)), boca],
  ];
  const nomes = [`upperarm_${lado}`, `lowerarm_${lado}`] as const;
  return superficie({
    aneis: nos.map(([p, r]) => ({ c: p, rx: r * u, rz: r * u * 0.92 })), colunas: seg(18, 9),
    ruga: (i, _j, a) => 1 + 0.02 * i * Math.sin(a * 6),
    solto: (i) => (i >= 3 ? solto * (i - 2) * 0.5 : 0),
    pesos: (i) => [nomes[0], nomes[1], i < 2 ? 1 : i === 2 ? 0.5 : 0],
  }, ventoso(m));
}
/** O véu que cai da cabeça às costas, aberto no rosto. */
export function veuLongo(c: Corpo, m: Padrao, compr: number, fresta = 0.75, solto = 0.6): THREE.Object3D {
  const cab = c.p('Head'), u = c.u;
  const nos: readonly (readonly [number, number, number, number])[] = [
    [0.215, 0.05, 0.05, -0.005], [0.185, 0.122, 0.13, -0.008], [0.08, 0.142, 0.152, -0.012], [-0.05, 0.158, 0.155, -0.03], [-0.14, 0.215, 0.165, -0.04], [-0.14 - compr * 0.35, 0.255, 0.19, -0.05], [-0.14 - compr * 0.7, 0.275, 0.21, -0.07], [-0.14 - compr, 0.3, 0.23, -0.09],
  ];
  return superficie({
    aneis: nos.map(([y, rx, rz, z]) => ({ c: cab.clone().add(V(0, y * u, z * u)), rx: rx * u, rz: rz * u })),
    colunas: seg(34, 16), arco: [Math.PI / 2 + fresta, Math.PI * 2 - fresta * 2],
    ruga: (i, _j, a) => 1 + 0.012 * i * Math.sin(a * 11),
    solto: (i) => (i > 3 ? solto * Math.pow((i - 3) / 4, 1.5) : 0),
    pesos: (i) => (i <= 2 ? ['Head', 'Head', 1] : i === 3 ? ['Head', 'spine_03', 0.6] : i <= 5 ? ['spine_03', 'spine_02', 0.8] : ['spine_02', 'pelvis', 0.7]),
  }, ventoso(m));
}
/** Um pano reto preso no alto (ou no mastro, de lado), com ondas e vento; o canto de cima fica na origem do grupo. */
export function flamula(largura: number, altura: number, m: Padrao, o: { preso?: 'alto' | 'lado'; solto?: number; onda?: number; semente?: number } = {}): THREE.Mesh {
  const colunas = seg(12, 5), linhas = seg(16, 6);
  const geo = new THREE.PlaneGeometry(largura, altura, colunas, linhas);
  geo.translate(o.preso === 'lado' ? largura / 2 : 0, -altura / 2, 0);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const solto = new Float32Array(p.count), fase = (o.semente ?? 0) * 1.7, onda = o.onda ?? 0.03;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const livre = o.preso === 'lado' ? x / largura : -y / altura;
    solto[i] = Math.pow(Math.max(0, livre), 1.2) * (o.solto ?? 0.7);
    p.setZ(i, onda * (Math.sin((o.preso === 'lado' ? x * 9 + y * 3 : x * 17 + y * 4) + fase) * (0.35 + livre)) - (o.preso === 'lado' ? 0 : onda * 1.4 * livre * livre));
    if (o.preso === 'lado') p.setY(i, y - x * x * 0.22);
  }
  geo.computeVertexNormals();
  geo.setAttribute('solto', new THREE.BufferAttribute(solto, 1));
  return new THREE.Mesh(geo, ventoso(m));
}
/** O elmo e a couraça fechada: a chapa do peito com a quilha e as bordas, presa na coluna. */
export function couraca(c: Corpo, m: Mat, borda: Mat, extras: Extras, cheio = 1): void {
  const bacia = c.p('pelvis'), alto = (c.p('neck_01').y - bacia.y) / c.u;
  noOsso(c, 'spine_02', extras, (g) => {
    const base = new THREE.Group();
    base.position.copy(bacia).sub(c.p('spine_02')).divideScalar(c.u);
    g.add(base);
    const chapa = torno([[0.155, 0.02], [0.16, 0.1], [0.172, 0.3], [0.192, 0.52], [0.2, 0.68], [0.188, 0.84], [0.15, 0.95], [0.1, 1.0]], m, 48);
    const p = chapa.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (z <= 0) continue;
      const quilha = Math.exp(-((x / 0.045) ** 2)) * 0.022 * suave(0.05, 0.6, y);
      const peito = Math.exp(-(((Math.abs(x) - 0.085) / 0.06) ** 2) - ((y - 0.68) / 0.2) ** 2) * 0.03;
      p.setZ(i, z + quilha + peito);
    }
    chapa.geometry.computeVertexNormals();
    escalado(chapa, 1.12 * cheio, alto, 0.86 * cheio);
    base.add(chapa);
    for (const [r, y] of [[0.166, 0.06], [0.142, 0.955]] as const) {
      const f = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, seg(6, 4), seg(36)), borda);
      f.rotation.x = Math.PI / 2;
      base.add(por(escalado(f, 1.12 * cheio, 0.88 * cheio, 1), 0, alto * y, 0, Math.PI / 2));
    }
  });
}
/** As lâminas em volta do quadril (as faldas), presas na bacia. */
export function faldas(c: Corpo, m: Mat, borda: Mat | null, laminas: number, extras: Extras): void {
  noOsso(c, 'pelvis', extras, (g) => {
    for (let i = 0; i < laminas; i++) {
      g.add(por(escalado(torno([[0.17 + i * 0.014, 0.5], [0.192 + i * 0.017, -0.5]], m, 36), 1.08, 0.07, 0.88), 0, 0.03 - i * 0.052, 0.005));
      if (borda) g.add(por(escalado(new THREE.Mesh(new THREE.TorusGeometry(0.193 + i * 0.017, 0.005, 4, seg(36)), borda), 1.08, 0.88, 1), 0, -0.006 - i * 0.052, 0.005, Math.PI / 2));
    }
  });
}
/** A arma na vertical, ao lado do corpo parado (a origem é a palma; o chão fica perto de -0,8). No golpe, segue o braço. */
export function haste(c: Corpo, lado: 'l' | 'r', extras: Extras, montar: (g: THREE.Group) => void): void {
  noOsso(c, `hand_${lado}`, extras, (g) => {
    const palma = new THREE.Group();
    palma.position.copy(c.p(`middle_01_${lado}`)).sub(c.p(`hand_${lado}`)).divideScalar(c.u).multiplyScalar(0.75);
    montar(palma);
    g.add(palma);
  });
}
/** Uma ombreira de placas em cascata, larga e com a borda, para os chefes de armadura. */
export function espaldeira(c: Corpo, lado: 'l' | 'r', m: Mat, borda: Mat, laminas: number, raio: number, extras: Extras, montar?: (g: THREE.Group, sx: number) => void): void {
  const sx = sinal(lado);
  noOsso(c, `upperarm_${lado}`, extras, (g) => {
    for (let i = laminas - 1; i >= 0; i--) {
      const r = raio * (1 - i * 0.07), teta = 1.02;
      const chapa = new THREE.Mesh(esfera(r, 28, 10, 0, Math.PI * 2, 0, teta), m);
      escalado(por(chapa, sx * (0.012 + i * 0.03), 0.045 - i * 0.052, 0, 0, 0, -sx * (0.32 + i * 0.17)), 1.05, 0.7, 1);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(r * Math.sin(teta), 0.0065, seg(5, 4), seg(28)), borda);
      chapa.add(por(aro, 0, r * Math.cos(teta), 0, Math.PI / 2));
      g.add(chapa);
    }
    montar?.(g, sx);
  });
}
/** A máscara mortuária (raio 1 na largura do rosto, virada para +z): o nariz, as órbitas fundas e a boca fechada. */
export function mascaraMortuaria(m: Mat, raio: number): THREE.Mesh {
  const geo = esfera(1, 34, 26, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.14, Math.PI * 0.7);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const sino2 = (d: number, l: number) => Math.exp(-((d / l) ** 2));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x);
    const nariz = sino2(x, 0.12) * 0.17 * Math.max(0, 1 - Math.abs(y + 0.09) / 0.36);
    const orbita = sino2(ax - 0.36, 0.2) * sino2(y - 0.17, 0.13) * 0.16;
    const fronte = sino2(y - 0.36, 0.1) * sino2(ax - 0.3, 0.3) * 0.05;
    const macas = sino2(ax - 0.44, 0.16) * sino2(y + 0.1, 0.14) * 0.05;
    const boca = sino2(x, 0.24) * (sino2(y + 0.46, 0.05) * 0.06 - sino2(y + 0.52, 0.025) * 0.05 + sino2(y + 0.585, 0.045) * 0.05);
    const queixo = sino2(x, 0.24) * sino2(y + 0.78, 0.13) * 0.07;
    p.setZ(i, z + nariz - orbita + fronte + macas + boca + queixo);
  }
  geo.computeVertexNormals();
  return escalado(new THREE.Mesh(geo, m), raio, raio * 1.24, raio * 1.16);
}
/** O chifre de touro: sai para o lado e sobe na ponta. */
export function chifreDeLado(compr: number, raio: number, curva: number, m: Mat, lado: number, x: number, y: number, z: number, subir = 0.2): THREE.Object3D {
  const g = new THREE.Group(), o = chifre(compr, raio, curva, m, 12);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, lado), V(lado, 0, 0), V(0, 1, 0)));
  g.add(o);
  return por(g, lado * x, y, z, 0, lado * 0.25, lado * subir);
}
/** Um chifre (ou gancho) na posição e no rumo dados. */
export function ponta(compr: number, raio: number, curva: number, m: Mat, x: number, y: number, z: number, rx: number, ry: number, rz: number): THREE.Mesh {
  return por(chifre(compr, raio, curva, m, 10), x, y, z, rx, ry, rz);
}
