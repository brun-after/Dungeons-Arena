// Os materiais da tecnomagia: o metal gasto do jogo e a luz da runa, que troca de cor de uma vez só.
import * as THREE from 'three';
import { comuns, metal, pano } from '@vivos/sombrio-base';
import { gravada } from './selos';

const k = comuns();
function semBrilho(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial { const q = m.clone(); q.roughnessMap = q.metalnessMap = null; q.roughness = 0.96; q.metalness = 0.05; return q; }
export const M = {
  ...k,
  chapa: metal('#4b5359', 211, 0.85, 0.42),
  escuro: metal('#23282c', 213, 0.8, 0.55),
  cobre: metal('#8a4f33', 217, 0.95, 0.38),
  casaco: pano('#1c3a40', 221, { barra: '#8a6d36' }),
  calca: pano('#22282b', 223),
  /** Sem brilho, para o que fica deitado e pegaria o reflexo do alto. */
  fosco: semBrilho(metal('#3a4348', 231, 0.25, 0.9)),
  /** O ferro dos punhos e dos exoesqueletos: chapas grandes que pegam a luz de frente. */
  bruto: Object.assign(semBrilho(metal('#4e575d', 237, 0.4, 0.7)), { metalness: 0.35, roughness: 0.62 }),
  madeira: semBrilho(metal('#5a4229', 233, 0.02, 0.95)),
  foleCouro: pano('#5b3323', 227, { aspereza: 0.7 }),
};
/** A luz da runa: três intensidades que dividem a mesma cor. */
export const luz = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.4, toneMapped: false });
export const veu = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
export const fio = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
/** Luz de casca: quase nada no meio e forte na borda (a cúpula e as lentes). */
const casca = (meio: number, borda: number) => new THREE.ShaderMaterial({
  uniforms: { cor: { value: new THREE.Color() }, meio: { value: meio }, borda: { value: borda } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec3 n; varying vec3 o; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); o = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform vec3 cor; uniform float meio; uniform float borda; varying vec3 n; varying vec3 o; void main(){ float f = pow(1.0 - abs(dot(normalize(n), normalize(o))), 2.4); gl_FragColor = vec4(cor, meio + borda * f);\n#include <colorspace_fragment>\n }',
});
export const veu2 = veu.clone();
export const fio2 = fio.clone();
export const cupula = casca(0.035, 0.62);
/** A luz sólida da mão projetada. */
export const solida = casca(0.26, 0.8);
solida.side = THREE.FrontSide;
export const vidro = casca(0.05, 0.75);
/** A luz da segunda peça de um encaixe: guarda o elemento dela. */
export const luz2 = luz.clone();
export const vidro2 = vidro.clone();
/** Passa as peças para a segunda luz. */
export function segunda(...os: THREE.Object3D[]): void { for (const o of os) o.traverse((x) => { const m = x as THREE.Mesh; if (m.material === luz) m.material = luz2; else if (m.material === vidro) m.material = vidro2; else if (m.material === fio) m.material = fio2; else if (m.material === veu) m.material = veu2; }); }
export const corDaRuna = new THREE.Color(0xe07adf);
export const corDaRuna2 = new THREE.Color(0xe07adf);
export function trocarRuna(cor: number, cor2 = cor): void {
  corDaRuna.set(cor);
  corDaRuna2.set(cor2);
  luz.emissive.set(cor);
  luz2.emissive.set(cor2);
  for (const m of [veu, fio]) m.color.set(cor);
  for (const m of [veu2, fio2]) m.color.set(cor2);
  for (const m of [cupula, vidro]) (m.uniforms.cor as { value: THREE.Color }).value.set(cor);
  for (const m of [vidro2, solida]) (m.uniforms.cor as { value: THREE.Color }).value.set(cor2);
}
trocarRuna(0xe07adf);

export const malha = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  if (!(m as THREE.MeshBasicMaterial).transparent) o.castShadow = o.receiveShadow = true;
  return o;
};
export const caixa = (l: number, a: number, p: number, m: THREE.Material, x = 0, y = 0, z = 0) => malha(new THREE.BoxGeometry(l, a, p), m, x, y, z);
export const cil = (r0: number, r1: number, h: number, m: THREE.Material, n = 24, aberto = false) => malha(new THREE.CylinderGeometry(r1, r0, h, n, 1, aberto), m);
export const aro = (r: number, t: number, m: THREE.Material, arco = Math.PI * 2) => malha(new THREE.TorusGeometry(r, t, 10, 48, arco), m);
/** Um tubo torneado deitado no eixo Z (a frente): perfil de [raio, z]. */
export function tubo(perfil: [number, number][], m: THREE.Material, n = 28): THREE.Mesh {
  const g = new THREE.LatheGeometry(perfil.map(([r, h]) => new THREE.Vector2(r, h)), n);
  g.rotateX(Math.PI / 2);
  return malha(g, m);
}
export function extrudar(s: THREE.Shape, esp: number, chanfro: number): THREE.ExtrudeGeometry {
  const g = new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: true, bevelSize: chanfro, bevelThickness: chanfro, bevelSegments: 2, curveSegments: 20 });
  g.translate(0, 0, -esp / 2);
  return g;
}
/** A engrenagem (no plano XY). */
export function engrenagem(r: number, dentes: number, esp: number, m: THREE.Material, furo = 0.62, dente = 0.16): THREE.Mesh {
  const s = new THREE.Shape(), d = r * dente, p = (Math.PI * 2) / dentes;
  for (let i = 0; i < dentes; i++) {
    for (const [f, raio] of [[0, r - d], [0.24, r - d], [0.32, r], [0.66, r], [0.76, r - d]] as const) {
      const a = (i + f) * p, x = Math.cos(a) * raio, y = Math.sin(a) * raio;
      if (i === 0 && f === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
  }
  s.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, r * furo, 0, Math.PI * 2, true);
  s.holes.push(h);
  return malha(extrudar(s, esp, esp * 0.2), m);
}
/** O disco de serra, com dentes em gancho. */
export function serra(r: number, dentes: number, esp: number, m: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape(), p = (Math.PI * 2) / dentes;
  for (let i = 0; i < dentes; i++) {
    const a = i * p;
    const v: [number, number][] = [[a, r * 0.8], [a + p * 0.55, r * 0.9], [a + p * 0.95, r]];
    for (const [j, [g, raio]] of v.entries()) {
      const x = Math.cos(g) * raio, y = Math.sin(g) * raio;
      if (i === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
  }
  s.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, r * 0.34, 0, Math.PI * 2, true);
  s.holes.push(h);
  return malha(extrudar(s, esp, esp * 0.3), m);
}
/** A placa da barreira: alta, de ponta para baixo, com a borda de latão e o sulco aceso. */
export function placa(l: number, a: number, esp = 0.05): THREE.Group {
  const g = new THREE.Group();
  const forma = (f: number) => {
    const s = new THREE.Shape(), x = (l / 2) * f, t = (a / 2) * f;
    s.moveTo(0, t); s.lineTo(x * 0.72, t * 0.86); s.lineTo(x, t * 0.5); s.lineTo(x * 0.86, -t * 0.55); s.lineTo(0, -t);
    s.lineTo(-x * 0.86, -t * 0.55); s.lineTo(-x, t * 0.5); s.lineTo(-x * 0.72, t * 0.86); s.closePath();
    return s;
  };
  g.add(malha(extrudar(forma(1), esp, 0.012), M.latao));
  g.add(malha(extrudar(forma(0.86), esp * 1.35, 0.01), M.chapa));
  for (const s of [1, -1]) {
    const q = Math.min(l * 0.8, a * 0.62), r = malha(new THREE.PlaneGeometry(q, q), gravada(), 0, a * 0.06, s * (esp * 0.675 + 0.013));
    if (s < 0) r.rotation.y = Math.PI;
    g.add(r, caixa(l * 0.5, 0.008, 0.012, luz, 0, -a * 0.3, s * (esp * 0.675 + 0.006)));
  }
  return g;
}
/** Uma perna em garra, do centro para fora no eixo Z. */
export function garra(compr: number, alto: number, m: THREE.Material, grossura = 0.045): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, alto, 0), new THREE.Vector3(0, alto * 0.95, compr * 0.5), new THREE.Vector3(0, alto * 0.45, compr * 0.92), new THREE.Vector3(0, 0, compr)]);
  const g = new THREE.TubeGeometry(c, 14, grossura, 6);
  const p = g.attributes.position as THREE.BufferAttribute, centro = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 7) / 14;
    c.getPoint(t, centro);
    v.fromBufferAttribute(p, i).sub(centro).multiplyScalar(1 - t * 0.7).add(centro);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return malha(g, m);
}

// ---------- a luz em volume ----------
/** O relógio das luzes: faz a turbulência correr. */
export const tempoDaLuz = { value: 0 };
export interface Facho { segunda?: boolean; cor?: THREE.Color; deitado?: boolean; some?: number; turb?: number; miolo?: number; forca?: number }
/** Um facho sem borda dura: claro no meio, apagando para os lados e para a ponta. */
export function facho({ segunda: s2 = false, cor, deitado = false, some = 0.1, turb = 0.3, miolo = 1, forca = 0.75 }: Facho = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { cor: { value: cor ?? (s2 ? corDaRuna2 : corDaRuna) }, op: { value: 1 }, some: { value: some }, turb: { value: turb }, miolo: { value: miolo }, forca: { value: forca }, tempo: tempoDaLuz, eixo: { value: deitado ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0) }, vira: { value: deitado ? 1 : 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform vec3 eixo; varying vec3 n; varying vec3 o; varying vec3 e; varying vec2 u; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); e = normalize((modelViewMatrix * vec4(eixo, 0.0)).xyz); n = normalMatrix * normal; o = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform vec3 cor; uniform float op; uniform float some; uniform float turb; uniform float miolo; uniform float forca; uniform float tempo; uniform float vira; varying vec3 n; varying vec3 o; varying vec3 e; varying vec2 u;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 a = normalize(e), q = normalize(n - a * dot(n, a)), w = normalize(o - a * dot(o, a));
  float f = abs(dot(q, w)), t = mix(u.y, 1.0 - u.y, vira);
  float r = ruido(vec2(u.x * 14.0, t * 5.0 - tempo * 7.0)) * 0.6 + ruido(vec2(u.x * 31.0, t * 11.0 - tempo * 13.0)) * 0.4;
  float brilho = pow(f, 2.2) * forca, dentro = smoothstep(0.86, 1.0, f) * miolo;
  float ponta = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(1.0 - some, 1.0, t));
  gl_FragColor = vec4(mix(cor, vec3(1.0), dentro * 0.85), (brilho + dentro * 0.6) * ponta * mix(1.0, 0.25 + 1.3 * r, turb) * op);
  #include <colorspace_fragment>
}`,
  });
}
export const opaco = (m: THREE.Mesh, op: number): void => { ((m.material as THREE.ShaderMaterial).uniforms.op as { value: number }).value = op; };
/** Prepara uma peça de luz para não mostrar o que ela tem por dentro. */
const soFundo = new THREE.MeshBasicMaterial({ colorWrite: false });
export function semMiolo(g: THREE.Object3D): void {
  const os: THREE.Mesh[] = [];
  g.traverse((x) => { if ((x as THREE.Mesh).material === solida) os.push(x as THREE.Mesh); });
  for (const m of os) { const f = new THREE.Mesh(m.geometry, soFundo); f.renderOrder = 3; m.renderOrder = 4; m.add(f); }
}
