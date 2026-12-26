// O palco: o Artífice, o aliado, as feras de Umbrália, as peças que montam, caem e voam, e os efeitos.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { faminto } from '@vivos/filo/feras';
import { colunaAntiga } from '@vivos/filo/construtos';
import { pano } from '@vivos/sombrio-base';
import { corDaRuna, corDaRuna2, facho, opaco, tempoDaLuz, engrenagem, fio, luz, M, malha, trocarRuna } from './materiais';
import { FABRICA, LUGAR_DO_SELO, nucleo, type Construto, type Modo } from './construtos';
import { Selo } from './selos';
import { vestirArtifice } from './traje';
import { ROTEIROS, type Roteiro } from './roteiros';

export type Estado = 'guardado' | Modo | 'aliado' | 'desmontado' | 'arremesso' | 'movimento' | 'obra';
/** Quem está na máquina (23/12/2026): o Artífice, um aliado, ou ninguém, e aí ela luta sozinha. */
export type Quem = 'ele' | 'aliado' | 'ninguem';
interface Corpo { g: THREE.Group; ossos: Map<string, THREE.Bone>; mixer: THREE.AnimationMixer; clipes: Map<string, THREE.AnimationAction>; atual: string }
const corpoVazio = (): Corpo => { const g = new THREE.Group(); return { g, ossos: new Map(), mixer: new THREE.AnimationMixer(g), clipes: new Map(), atual: '' }; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const saida = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const suave = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };

interface Peca { o: THREE.Object3D; pai: THREE.Object3D; pos: THREE.Vector3; giro: THREE.Quaternion; esc: THREE.Vector3; dir: THREE.Vector3; brilho: boolean; grande: boolean; porte: number; extra: boolean; deitar: THREE.Quaternion; meia: number }
export interface Montado { c: Construto; pecas: Peca[]; selo: Selo; alto: THREE.Vector3; par: boolean; noVidro: boolean }
interface Queda { p: Peca; v: THREE.Vector3; w: THREE.Vector3; t: number; base: number; pousou: boolean; giro: number }
interface Fera { g: THREE.Group; animar: (e: 'parado' | 'andar', f: number) => void; susto: number; casa: THREE.Vector3; fase: number; alto: number; tomba: number; cortada: boolean }

function lajes(): THREE.Texture {
  const n = 1024, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  let s = 7;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = '#15191a';
  g.fillRect(0, 0, n, n);
  const q = n / 8;
  for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) {
    const o = y % 2 ? q / 2 : 0, t = 46 + r() * 20;
    g.fillStyle = `rgb(${t},${t + 5},${t + 5})`;
    g.beginPath();
    g.roundRect(x * q + o + 3, y * q + 3, q - 6, q - 6, 7);
    g.fill();
    for (let i = 0; i < 60; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(190,205,200,.05)'; g.beginPath(); g.arc(x * q + o + r() * q, y * q + r() * q, 1 + r() * 8, 0, 7); g.fill(); }
    if (r() < 0.3) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.6; g.beginPath(); let a = x * q + o + r() * q, b = y * q; g.moveTo(a, b); for (let i = 0; i < 5; i++) { a += (r() - 0.5) * 36; b += q / 5; g.lineTo(a, b); } g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 7);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function bolinha(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d') as CanvasRenderingContext2D, d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, '#fff'); d.addColorStop(0.35, 'rgba(255,255,255,.55)'); d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const FAISCAS = 2600;
const QUATRO_ENCAIXES = new Set(['bastiao', 'bate_estaca', 'domo', 'caleidoscopio']);

export class Palco {
  cena = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(26, 1, 0.5, 600);
  renderer: THREE.WebGLRenderer;
  private artifice = corpoVazio();
  private amigo = corpoVazio();
  /** Quem veste a peça ou a máquina, e quem acompanha. Eles trocam de papel quando é o aliado que veste. */
  private dono = this.artifice;
  private outro = this.amigo;
  get art(): THREE.Group { return this.dono.g; }
  get aliado(): THREE.Group { return this.outro.g; }
  get ossos(): Map<string, THREE.Bone> { return this.dono.ossos; }
  quem: Quem = 'ele';
  feras: Fera[] = [];
  private montados = new Map<string, Montado>();
  nuc = nucleo(0.135);
  private luzDaRuna = new THREE.PointLight(0xffffff, 5, 5, 1.8);
  id = 'canhao';
  estado: Estado = 'guardado';
  t = 0;
  total = 0;
  acao = 0;
  /** O roteiro que carrega o golpe aos poucos fixa a ação. */
  carga: number | null = null;
  mira: THREE.Vector3 | null = null;
  /** O giro e a inclinação do tronco, por cima da animação. */
  torce = 0;
  inclina = 0;
  nucleoEm: THREE.Vector3 | null = null;
  private quedas: Queda[] = [];
  private tweens: { t: number; d: number; f: (k: number) => void; fim?: (() => void) | undefined }[] = [];
  private agenda: { t: number; f: () => void }[] = [];
  private faisca = { n: 0, pos: new Float32Array(FAISCAS * 3), cor: new Float32Array(FAISCAS * 3), v: Array.from({ length: FAISCAS }, () => V()), vida: new Float32Array(FAISCAS), dur: new Float32Array(FAISCAS), peso: new Float32Array(FAISCAS), base: Array.from({ length: FAISCAS }, () => new THREE.Color()) };
  private pontos: THREE.Points;
  private efeitos = new THREE.Group();
  private brilhoTex = bolinha();
  // ---------- o que as ultimates pedem do palco ----------
  /** A câmera da ultimate em cena. */
  obra: { foco: () => readonly [number, number, number, number] } | null = null;
  /** 0 a 1: o campo escurece para a máquina aparecer. */
  penumbra = 0;
  /** O tempo das feras (o relógio o deixa pesado). */
  ritmoDasFeras = 1;
  private tempoDasFeras = 0;
  private luzes: { l: THREE.Light; base: number; cai: number }[] = [];
  private clarao = new THREE.PointLight(0xffffff, 0, 9, 1.4);
  private tremor = 0;
  /** Quem pediu menos movimento não vê a câmera tremer. */
  firme = false;
  tremer(f: number): void { if (!this.firme) this.tremor = Math.max(this.tremor, f); }
  clarear(em: THREE.Vector3, f = 1): void { this.clarao.position.copy(em).add(V(0, 0.4, 0.3)); this.clarao.color.copy(corDaRuna2).lerp(new THREE.Color(0xffffff), 0.3); this.clarao.intensity = 17 * f; }
  private forteEm: THREE.Vector3 | null = null;
  /** Leva a luz da runa para um ponto, por este quadro. */
  luzForte(em: THREE.Vector3): void { this.forteEm = em.clone(); }
  orbitaDe(): THREE.Vector3 { return this.orbita(); }

  constructor(tela: HTMLCanvasElement, preservar = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: false, preserveDrawingBuffer: preservar });
    const r = this.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.28;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(r);
    this.cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.cena.environmentIntensity = 0.5;
    this.cena.background = new THREE.Color(0x0f2226);
    this.cena.fog = new THREE.Fog(0x0f2226, 13, 24);
    this.cena.add(new THREE.HemisphereLight(0x9fb6c4, 0x1a1410, 0.4));
    const sol = new THREE.DirectionalLight(0xffd2a0, 3.1);
    sol.position.set(-3, 8, 5);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: 1, far: 20 });
    sol.shadow.bias = -0.0008;
    sol.shadow.normalBias = 0.02;
    this.cena.add(sol);
    const frio = new THREE.DirectionalLight(0x8fd0e0, 2.6);
    frio.position.set(-5, 4, -7);
    const quente = new THREE.DirectionalLight(0xffa860, 1.4);
    quente.position.set(7, 3, -4);
    this.cena.add(frio, quente, this.luzDaRuna, this.clarao);
    // O contraluz frio estoura nas chapas grandes das ultimates: nelas ele quase some.
    this.luzes = [[sol, 0.45], [frio, 0.8], [quente, 0.4]].map(([l, cai]) => ({ l: l as THREE.Light, base: (l as THREE.Light).intensity, cai: cai as number }));
    const chao = new THREE.Mesh(new THREE.CircleGeometry(30.8, 64), new THREE.MeshStandardMaterial({ map: lajes(), color: 0x8a9290, roughness: 0.96, metalness: 0, envMapIntensity: 0.35 }));
    chao.rotation.x = -Math.PI / 2;
    chao.receiveShadow = true;
    this.cena.add(chao);
    for (const [x, z, e] of [[-3.9, -4.2, 1.7], [0.4, -5, 1.45], [4.9, -3.9, 1.8]] as const) {
      const c = colunaAntiga().grupo;
      c.position.set(x, 0, z);
      c.scale.setScalar(e);
      c.rotation.y = x;
      c.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; x.castShadow = x.receiveShadow = true; x.material = (x.material as THREE.MeshStandardMaterial).clone(); (x.material as THREE.MeshStandardMaterial).color.multiplyScalar(0.3); });
      this.cena.add(c);
    }
    for (let i = 0; i < 5; i++) {
      const f = faminto();
      f.grupo.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; x.castShadow = true; const m = x.material as THREE.MeshStandardMaterial; if (m.isMeshStandardMaterial && !m.userData.escuro) { m.userData.escuro = 1; m.color.multiplyScalar(0.5); m.envMapIntensity = 0.4; } });
      this.cena.add(f.grupo);
      this.feras.push({ g: f.grupo, animar: f.animar as Fera['animar'], susto: 0, casa: V(), fase: i * 0.37, alto: 0, tomba: 0, cortada: false });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.faisca.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.faisca.cor, 3));
    this.pontos = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.11, map: this.brilhoTex, vertexColors: true, transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.pontos.frustumCulled = false;
    this.cena.add(this.pontos, this.efeitos, this.artifice.g, this.amigo.g, this.nuc.g);
  }

  async carregar(url: string, progresso: (k: number) => void): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(url, (e) => progresso(e.total ? e.loaded / e.total : 0));
    const corpo = gltf.scene;
    const alto = new THREE.Box3().setFromObject(corpo).getSize(V()).y;
    corpo.scale.setScalar(1.12 / alto);
    const outro = clone(corpo);
    corpo.updateMatrixWorld(true);
    this.artifice.ossos = vestirArtifice(corpo);
    this.artifice.g.add(corpo);
    const tunica = pano('#5a2a24', 301), couro = pano('#3a2618', 5, { aspereza: 0.78 });
    outro.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; if (/Body|Arms/.test(m.name) && (m.material as THREE.Material).name === 'MI_Peasant') m.material = tunica; else if (/Legs|Feet/.test(m.name)) m.material = couro; });
    outro.traverse((o) => { if ((o as THREE.Bone).isBone) this.amigo.ossos.set(o.name, o as THREE.Bone); });
    this.amigo.g.add(outro);
    // As peças vestidas entram na pose de descanso, com o Artífice na origem olhando para +Z.
    this.artifice.g.updateMatrixWorld(true);
    this.amigo.g.updateMatrixWorld(true);
    for (const id of Object.keys(FABRICA)) for (const modo of ['vestido', 'plantado', 'aliado'] as const) this.preparar(id, modo);
    this.artifice.mixer = new THREE.AnimationMixer(corpo);
    this.amigo.mixer = new THREE.AnimationMixer(outro);
    for (const a of gltf.animations) {
      for (const t of a.tracks) {
        const [osso, prop] = t.name.split('.');
        if (prop !== 'position' || !/^(root|pelvis)$/i.test(osso ?? '')) continue;
        for (let i = 0; i < t.values.length; i += 3) { t.values[i] = t.values[0] ?? 0; t.values[i + 2] = t.values[2] ?? 0; }
      }
      for (const q of [this.artifice, this.amigo]) q.clipes.set(a.name, q.mixer.clipAction(a));
    }
    this.posarAliado('Idle_Loop');
  }

  private preparar(id: string, qual: Modo | 'aliado'): void {
    const modo: Modo = qual === 'aliado' ? 'vestido' : qual, corpo = qual === 'aliado' ? this.amigo : this.artifice;
    const c = (FABRICA[id] as (m: Modo) => Construto)(modo);
    const osso = (n: string) => corpo.ossos.get(n) as THREE.Bone;
    const p = (n: string) => osso(n).getWorldPosition(V());
    let guarda: THREE.Object3D = this.cena;
    if (c.onde === 'braco') {
      const cot = p('lowerarm_r'), mao = p('hand_r'), d = mao.clone().sub(cot).normalize();
      c.raiz.position.copy(cot).lerp(mao, 0.62);
      c.raiz.quaternion.setFromUnitVectors(V(0, 0, 1), d);
      guarda = osso('lowerarm_r');
    } else if (c.onde === 'costas') {
      c.raiz.position.copy(p('spine_03')).add(V(0, 0.02, -0.15));
      guarda = osso('spine_03');
    } else if (c.onde === 'corpo') { guarda = corpo.g; c.prender?.(corpo.ossos); }
    this.cena.add(c.raiz);
    c.raiz.updateMatrixWorld(true);
    if (c.onde === 'pes') {
      for (const o of c.pecas) { const l = o.userData.pe as string; const pe = p(`foot_${l.slice(-1)}`); o.position.x = pe.x; o.position.y = 0.012; o.position.z += pe.z + 0.03; o.updateMatrixWorld(true); osso(l).attach(o); }
    }
    guarda.attach(c.raiz);
    // O que falta para a conta dos destroços sai de dentro da máquina: engrenagens que só aparecem na queda.
    const conta = QUATRO_ENCAIXES.has(id) ? 10 : 5, extras = new Set<THREE.Object3D>();
    for (let i = c.pecas.filter((o) => !o.userData.brilho && !o.userData.leve).length; i < conta; i++) {
      const g = new THREE.Group(), r = 0.07 + (i % 3) * 0.022;
      g.add(engrenagem(r, 10 + (i % 3) * 2, 0.03, i % 2 ? M.latao : M.aco, 0.55), malha(new THREE.IcosahedronGeometry(r * 0.35, 0), luz));
      const a = i * 2.1;
      g.position.copy(c.onde === 'pes' ? V(0, 0.2, 0) : c.boca).multiplyScalar(0.6).add(V(Math.cos(a) * 0.08, 0.02 * i, Math.sin(a) * 0.08));
      (c.onde === 'pes' ? osso('pelvis') : c.raiz).add(g);
      if (c.onde === 'pes') { g.scale.divideScalar(osso('pelvis').getWorldScale(V()).x); g.position.set(0, 0, 0); }
      extras.add(g);
      c.pecas.push(g);
    }
    const cx = new THREE.Box3(), tam = V();
    const pecas: Peca[] = c.pecas.map((o, i) => {
      // Como a peça descansa no chão: deitada sobre o lado mais fino.
      const pai = o.parent as THREE.Object3D, q0 = o.quaternion.clone(), p0 = o.position.clone(), s0 = o.scale.clone();
      this.cena.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
      if (extras.has(o)) o.scale.setScalar(1);
      o.updateMatrixWorld(true);
      cx.setFromObject(o).getSize(tam);
      const fino = tam.x < tam.y && tam.x < tam.z ? V(1, 0, 0) : tam.z < tam.y ? V(0, 0, 1) : V(0, 1, 0);
      const deitar = new THREE.Quaternion().setFromUnitVectors(fino, V(0, 1, 0)), meia = -cx.min.dot(fino);
      pai.add(o); o.position.copy(p0); o.quaternion.copy(q0); o.scale.copy(s0);
      const a = i * 2.4;
      return { o, pai: o.parent as THREE.Object3D, pos: o.position.clone(), giro: o.quaternion.clone(), esc: o.scale.clone(), dir: V(Math.cos(a) * 0.6, 0.35 + (i % 3) * 0.2, Math.sin(a) * 0.6), brilho: !!o.userData.brilho, grande: false, extra: extras.has(o), deitar, meia, porte: (tam.x * tam.y + tam.y * tam.z + tam.x * tam.z) * (extras.has(o) ? 0.2 : 1) };
    });
    pecas.filter((x) => !x.brilho && !x.o.userData.leve).sort((a, b) => b.porte - a.porte).slice(0, conta).forEach((x) => { x.grande = true; });
    c.raiz.visible = false;
    if (c.onde === 'pes') pecas.forEach((x) => { x.o.visible = false; });
    const [sx, sy, sz, st] = LUGAR_DO_SELO[`${id}:${modo}`] as readonly [number, number, number, number], selo = new Selo(id, st);
    this.cena.add(selo.g);
    this.montados.set(`${id}:${qual}`, { c, pecas, selo, alto: V(sx, sy, sz), par: QUATRO_ENCAIXES.has(id), noVidro: id === 'lente' || (id === 'caleidoscopio' && modo === 'plantado') });
  }

  // ---------- estado ----------
  /** Os construtos de pé fora da escolha atual (as cenas de movimento usam mais de um). */
  soltos: { m: Montado; t: number }[] = [];
  por(id: string, modo: Modo, x = 0, z = 0, giro = Math.PI / 2, pronto = false): Montado {
    const m = this.montados.get(`${id}:${modo}`) as Montado;
    this.mostrar(m, true);
    if (m.c.onde === 'chao') { m.c.raiz.position.set(x, 0, z); m.c.raiz.rotation.set(0, giro, 0); m.c.raiz.scale.setScalar(1); }
    this.soltos.push({ m, t: pronto ? 5 : 0 });
    return m;
  }
  recolher(m: Montado): void { this.mostrar(m, false); this.soltos = this.soltos.filter((s) => s.m !== m); }
  limpar(): void { for (const s of [...this.soltos]) this.recolher(s.m); }
  /** A runa: nasce aberta e grande, fecha, e só então as peças se prendem. */
  private acender(m: Montado, t: number): void {
    const k = suave(t / 0.4), g = m.selo.g;
    g.visible = true;
    m.selo.por((1 - k) * (m.par ? 0.95 : 0.4), 1 + (1 - k) * 0.9, this.vidaDaRuna);
    if (m.c.onde === 'pes') { g.position.copy(this.art.position).add(V(0, 0.03, 0)); g.rotation.set(-Math.PI / 2, 0, Math.PI / 4); g.scale.multiplyScalar(1.9); return; }
    if (m.c.onde === 'braco') m.c.raiz.getWorldPosition(g.position).add(m.alto);
    else g.position.copy(m.c.raiz.localToWorld(m.alto.clone()));
    // Na lente, a runa fica dentro do vidro; nos outros, no ar e virada para quem joga.
    if (m.noVidro) { m.c.raiz.getWorldQuaternion(g.quaternion); return; }
    g.position.y += Math.sin(this.total * 2) * 0.012;
    g.quaternion.copy(this.camera.quaternion);
  }
  /** A vida da peça, na demonstração: cai com o tempo quando plantada. */
  vidaDaRuna = 1;
  private mostrar(m: Montado, sim: boolean): void {
    if (!sim) m.selo.g.visible = false;
    m.c.raiz.visible = sim;
    for (const p of m.pecas) { p.o.visible = sim && !p.extra; if (p.o.parent !== p.pai) p.pai.add(p.o); p.o.position.copy(p.pos); p.o.quaternion.copy(p.giro); p.o.scale.copy(p.esc); }
  }
  get montado(): Montado | undefined { return this.estado === 'vestido' || this.estado === 'plantado' || this.estado === 'aliado' ? this.montados.get(`${this.id}:${this.estado}`) : undefined; }
  /** O aliado assume o lugar de quem veste (ou o devolve). */
  private trocarPapeis(sim: boolean): void { [this.dono, this.outro] = sim ? [this.amigo, this.artifice] : [this.artifice, this.amigo]; }
  get trocado(): boolean { return this.dono === this.amigo; }
  private roteiro(): Roteiro | undefined { const e = this.estado === 'aliado' ? 'vestido' : this.estado; return ROTEIROS[this.id]?.[e === 'vestido' || e === 'plantado' || e === 'movimento' || e === 'obra' ? e : 'guardado']; }
  /** Troca de construto ou de estado. */
  ir(id: string, estado: Estado): void {
    const antes = this.montado;
    for (const m of this.montados.values()) m.selo.g.visible = false;
    if (estado === 'desmontado' && antes && id === this.id) this.derrubar(antes);
    else if (!(estado === 'arremesso' && this.quedas.length)) { this.limparQuedas(); for (const m of this.montados.values()) if (m.c.raiz.visible || m.pecas.some((p) => p.o.visible)) this.mostrar(m, false); }
    this.tweens = [];
    this.agenda = [];
    for (const e of [...this.efeitos.children]) this.tirar(e);
    this.id = id;
    this.estado = estado;
    this.t = 0;
    this.acao = 0;
    this.carga = null;
    this.mira = null;
    this.nucleoEm = null;
    this.limpar();
    this.vidaDaRuna = 1;
    this.penumbra = 0;
    this.ritmoDasFeras = 1;
    this.obra = null;
    const veio = this.trocado;
    this.trocarPapeis(estado === 'aliado' || ((estado === 'obra' || id.startsWith('salto_')) && this.quem !== 'ele'));
    for (const q of [this.dono, this.outro]) for (const [n, a] of q.clipes) if (n !== 'Idle_Loop') { a.stop(); if (q.atual === n) q.atual = ''; }
    this.art.visible = this.nuc.g.visible = true;
    this.aliado.visible = false;
    this.aliado.position.y = 0;
    this.aliado.rotation.set(0, Math.PI / 2, 0);
    this.posar('Idle_Loop');
    this.posarAliado('Idle_Loop');
    this.lugares([[2.7, -0.5], [3.15, 0.75]]);
    this.art.position.set(-1.5, 0, 0.25);
    this.art.rotation.set(0, Math.PI / 2, 0);
    this.torce = this.inclina = 0;
    const m = this.montado;
    if (m) {
      this.mostrar(m, true);
      if (estado === 'plantado') { m.c.raiz.position.set(0.35, 0, 0); m.c.raiz.rotation.set(0, Math.PI / 2, 0); this.anel(V(0.35, 0.03, 0), 1.1, 0.6); }
    }
    this.roteiro()?.inicio?.(this);
    // Com o aliado vestido, o Artífice fica por perto; e o aliado continua ali quando a peça cai.
    if (estado === 'aliado') { this.aliado.visible = true; this.aliado.position.set(this.art.position.x - 1.05, 0, this.art.position.z + 1); }
    else if (veio && (estado === 'desmontado' || estado === 'arremesso')) { this.aliado.visible = true; this.aliado.position.set(-2.2, 0, -0.75); }
    if (estado === 'arremesso') this.arremessar();
  }
  lugares(l: [number, number][]): void {
    this.feras.forEach((f, i) => {
      const p = l[i];
      f.g.visible = !!p;
      if (!p) return;
      f.casa.set(p[0], 0, p[1]);
      f.g.position.copy(f.casa);
      f.g.rotation.y = Math.atan2(this.art.position.x - p[0], this.art.position.z - p[1]);
      f.susto = f.alto = f.tomba = 0;
      f.cortada = false;
    });
  }
  posar(nome: string, mistura = 0.18, ritmo = 1): void {
    this.animar(this.dono, nome, mistura, ritmo);
  }
  private animar(q: Corpo, nome: string, mistura: number, ritmo: number): void {
    if (q.atual === nome) return;
    const a = q.clipes.get(nome);
    if (!a) { if (!nome) q.atual = ''; return; }
    q.clipes.get(q.atual)?.fadeOut(mistura);
    a.reset().fadeIn(mistura).play();
    a.timeScale = ritmo;
    q.atual = nome;
  }
  posarAliado(nome: string, mistura = 0.18, ritmo = 1): void { this.animar(this.outro, nome, mistura, ritmo); }

  // ---------- peças ----------
  private derrubar(m: Montado): void {
    m.c.raiz.updateMatrixWorld(true);
    const centro = m.c.raiz.getWorldPosition(V());
    if (m.c.onde === 'pes') centro.copy(this.art.position);
    for (const [i, p] of m.pecas.entries()) {
      if (p.brilho) { p.o.visible = false; continue; }
      p.o.visible = true;
      const w = p.o.getWorldPosition(V());
      this.cena.attach(p.o);
      const d = w.clone().sub(centro).setY(0);
      if (d.length() < 0.35) d.set(Math.sin(i * 2.4), 0, Math.cos(i * 2.4));
      d.normalize().multiplyScalar(0.85 + ((p.porte * 37) % 1) * 1.1);
      this.quedas.push({ p, v: d.setY(1.6 + ((p.porte * 53) % 1) * 1.4), w: V(((p.porte * 71) % 1) * 9 - 4, ((p.porte * 13) % 1) * 6 - 3, ((p.porte * 29) % 1) * 9 - 4), t: 0, base: 0.012 + p.meia * p.o.scale.x, pousou: false, giro: ((p.porte * 91) % 1) * 6.28 });
    }
    const c = centro.setY(0.35);
    const selo = m.selo, vida = this.vidaDaRuna;
    selo.g.visible = true;
    // A runa se parte: é isso que solta as peças.
    this.tardio.push(() => this.tween(0.5, (k) => { selo.g.visible = k < 1; selo.por(saida(k) * 0.9, 1 - k * 0.5, vida * (1 - k)); }));
    this.tardio.push(() => { this.estouro(c, 46, 3.4); this.anel(V(c.x, 0.03, c.z), 2, 0.55); this.feras.forEach((f) => { if (f.g.visible && f.g.position.distanceTo(c) < 2.6) f.susto = 1; }); });
  }
  private tardio: (() => void)[] = [];
  private limparQuedas(): void {
    for (const q of this.quedas) { q.p.pai.add(q.p.o); q.p.o.visible = false; q.p.o.position.copy(q.p.pos); q.p.o.quaternion.copy(q.p.giro); q.p.o.scale.copy(q.p.esc); }
    this.quedas = [];
  }
  private arremessar(): void {
    this.posar('Spell_Simple_Shoot', 0.1, 1.1);
    const l = this.quedas.filter((q) => q.p.grande);
    l.forEach((q, i) => {
      const de = q.p.o.position.clone(), a = (i / l.length) * Math.PI * 2, e = q.p.o.scale.clone();
      const roda = (k: number) => V(this.art.position.x + Math.cos(a + k * 4) * 0.75, 0.95 + Math.sin(a * 2) * 0.16, this.art.position.z + Math.sin(a + k * 4) * 0.75);
      this.tween(0.62, (k) => { q.p.o.position.copy(de).lerp(roda(k), suave(k)); q.p.o.position.y += Math.sin(k * Math.PI) * 0.5; q.p.o.rotation.x += 0.12; q.p.o.scale.copy(e).multiplyScalar(1 - 0.25 * k); if (Math.random() < 0.3) this.soltar(q.p.o.position, V(0, 0.2, 0), 0.4, 0); }, () => {
        const f = this.feras[i < 5 ? 0 : 1] as Fera, ini = q.p.o.position.clone(), fim = f.casa.clone().add(V(0, 0.45, 0));
        const meio = ini.clone().lerp(fim, 0.5).add(V(0, 0.35 + (i % 3) * 0.15, ((i % 3) - 1) * 0.5));
        this.em(i * 0.09 + (i < 5 ? 0 : 0.35), () => this.tween(0.3, (k) => {
          q.p.o.position.copy(ini).multiplyScalar((1 - k) ** 2).addScaledVector(meio, 2 * k * (1 - k)).addScaledVector(fim, k * k);
          q.p.o.rotation.x += 0.5; q.p.o.rotation.y += 0.3;
          this.soltar(q.p.o.position, V(0, 0, 0), 0.32, 0);
        }, () => { this.golpe(f, 16); q.p.o.visible = false; }));
      });
    });
  }

  // ---------- efeitos ----------
  tween(d: number, f: (k: number) => void, fim?: () => void): void { this.tweens.push({ t: 0, d, f, fim }); }
  em(t: number, f: () => void): void { this.agenda.push({ t, f }); }
  /** Uma vez a cada `periodo`, a partir de `fase`. */
  private antes = 0;
  cada(periodo: number, fase: number): boolean { return this.t >= fase && Math.floor((this.t - fase) / periodo) !== Math.floor((this.antes - fase) / periodo); }
  soltar(p: THREE.Vector3, v: THREE.Vector3, vida: number, peso: number, cor: THREE.Color = corDaRuna): void {
    const f = this.faisca, i = f.n;
    f.n = (i + 1) % FAISCAS;
    f.pos.set([p.x, p.y, p.z], i * 3);
    (f.v[i] as THREE.Vector3).copy(v);
    f.vida[i] = f.dur[i] = vida;
    f.peso[i] = peso;
    (f.base[i] as THREE.Color).copy(cor);
  }
  private quente = new THREE.Color(0xffc070);
  estouro(p: THREE.Vector3, n = 14, forca = 2.2, metal = true): void {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 1.4 - 0.3; this.soltar(p, V(Math.cos(a) * Math.cos(b), Math.sin(b) + 0.35, Math.sin(a) * Math.cos(b)).multiplyScalar(forca * (0.35 + Math.random() * 0.65)), 0.3 + Math.random() * 0.35, 5, metal && i % 2 ? this.quente : corDaRuna); }
  }
  anel(p: THREE.Vector3, raio: number, dur: number, deitado = true, cor?: THREE.Color): void {
    const m = new THREE.Mesh(new THREE.RingGeometry(raio > 1 ? 0.955 : 0.9, 1, 64), fio.clone());
    if (cor) m.material.color.copy(cor);
    m.position.copy(p);
    if (deitado) m.rotation.x = -Math.PI / 2; else m.rotation.y = Math.PI / 2;
    this.efeitos.add(m);
    this.tween(dur, (k) => { m.scale.setScalar(0.05 + raio * saida(k)); m.material.opacity = 0.75 * (1 - k); }, () => this.tirar(m));
  }
  golpe(f: Fera, n = 12): void { f.susto = 1; this.estouro(f.g.position.clone().add(V(-0.2, 0.45, 0)), n); }
  /** Um disparo: o miolo claro e o rastro. */
  tiro(de: THREE.Vector3, para: THREE.Vector3, o: { d?: number; r?: number; cor?: THREE.Color; arco?: number; fim?: () => void; durante?: (k: number, p: THREE.Vector3) => void } = {}): void {
    const r = o.r ?? 0.07, cor = o.cor ?? corDaRuna;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshBasicMaterial({ color: cor.clone().lerp(new THREE.Color(0xffffff), 0.45), toneMapped: false }));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.brilhoTex, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    h.scale.setScalar(r * 8);
    m.add(h);
    m.lookAt(para.clone().sub(de));
    m.scale.set(1, 1, 2.4);
    this.efeitos.add(m);
    m.position.copy(de);
    m.lookAt(para);
    this.tween(o.d ?? 0.32, (k) => { m.position.copy(de).lerp(para, k); m.position.y += Math.sin(k * Math.PI) * (o.arco ?? 0); for (let i = 0; i < 2; i++) this.soltar(m.position, V((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4), 0.28, 0, cor); o.durante?.(k, m.position); }, () => { this.tirar(m); o.fim?.(); });
  }
  /** Um raio em zigue-zague que pisca. */
  arco(de: THREE.Vector3, para: THREE.Vector3, dur = 0.22, cor?: THREE.Color): void {
    const pts = Array.from({ length: 9 }, (_, i) => { const p = de.clone().lerp(para, i / 8); if (i && i < 8) p.add(V((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)); return p; });
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 40, cor ? 0.016 : 0.009, 5), fio.clone());
    if (cor) m.material.color.copy(cor);
    this.efeitos.add(m);
    this.tween(dur, (k) => { m.material.opacity = 1 - k; }, () => this.tirar(m));
  }
  /** O feixe que atravessa tudo. */
  feixe(de: THREE.Vector3, para: THREE.Vector3, r = 0.1, dur = 0.5, cor?: THREE.Color): void {
    const L = de.distanceTo(para), sobe = de.y < 0.05 && Math.abs(para.x - de.x) + Math.abs(para.z - de.z) < 0.01;
    // Uma coluna se perde no alto; um tiro vai inteiro até o alvo.
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 2.6, r * 2.3, L, 28, 1, true), facho({ cor: (cor ?? corDaRuna).clone(), some: sobe ? 0.75 : 0.06, turb: sobe ? 0.6 : 0.2 }));
    m.position.copy(de).lerp(para, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), para.clone().sub(de).normalize());
    this.efeitos.add(m);
    this.tween(dur, (k) => { m.scale.set(1 - 0.75 * k, 1, 1 - 0.75 * k); opaco(m, 1 - k * k); }, () => this.tirar(m));
  }
  objeto(o: THREE.Object3D): THREE.Object3D { this.efeitos.add(o); return o; }
  tirar(o: THREE.Object3D): void { o.removeFromParent(); o.traverse((x) => (x as THREE.Mesh).geometry?.dispose()); }
  /** A boca do construto atual, no mundo. */
  boca(): THREE.Vector3 { const m = this.montado; return m ? m.c.raiz.localToWorld(m.c.boca.clone()) : this.nuc.g.position.clone(); }
  peito(): THREE.Vector3 { return this.art.position.clone().add(V(0, 0.72, 0)); }
  peca(marca: string): THREE.Object3D | undefined { return this.montado?.pecas.find((p) => p.o.userData[marca])?.o; }
  lugar(x: number, z: number, giro = Math.PI / 2): void { const m = this.montado; if (m) { m.c.raiz.position.set(x, 0, z); m.c.raiz.rotation.y = giro; } }
  /** O básico: o Núcleo vai até a presa e volta. */
  basico(i = 0, fim?: () => void): void {
    const f = this.feras[i];
    if (!f) return;
    const para = f.casa.clone().add(V(-0.25, 0.5, 0));
    // O Núcleo é do Artífice: o aliado usa o golpe dele mesmo.
    if (this.trocado) { this.tiro(this.peito().add(V(0.25, 0.05, 0)), para, { d: 0.3, r: 0.05, cor: new THREE.Color(0xffd79a), fim: () => { this.golpe(f); fim?.(); } }); return; }
    const de = this.nuc.g.position.clone();
    this.tween(0.24, (k) => { this.nucleoEm = de.clone().lerp(para, k * k); this.soltar(this.nucleoEm, V(), 0.3, 0); }, () => {
      this.golpe(f); fim?.();
      this.tween(0.42, (k) => { this.nucleoEm = para.clone().lerp(this.orbita(), saida(k)); if (k > 0.98) this.nucleoEm = null; }, () => { this.nucleoEm = null; });
    });
  }
  private orbita(): THREE.Vector3 { const a = this.total * 1.1; return this.artifice.g.position.clone().add(V(Math.cos(a) * 0.52, 1.02 + Math.sin(this.total * 1.9) * 0.05, Math.sin(a) * 0.52)); }

  private dobrarTronco(): void {
    const frente = new THREE.Euler(0, this.art.rotation.y, 0), lado = V(1, 0, 0).applyEuler(frente);
    const giro = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.torce / 3).multiply(new THREE.Quaternion().setFromAxisAngle(lado, this.inclina / 3));
    for (const n of ['spine_01', 'spine_02', 'spine_03']) {
      const o = this.ossos.get(n);
      if (!o?.parent) continue;
      const w = giro.clone().multiply(o.getWorldQuaternion(new THREE.Quaternion()));
      o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(w));
      o.updateMatrixWorld(true);
    }
  }
  private apontar(alvo: THREE.Vector3): void {
    for (const [a, b] of [['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r']] as const) {
      const o = this.ossos.get(a), f = this.ossos.get(b);
      if (!o || !f || !o.parent) continue;
      o.updateWorldMatrix(true, true);
      const p = o.getWorldPosition(V()), d = f.getWorldPosition(V()).sub(p).normalize(), q = alvo.clone().sub(p).normalize();
      if (a === 'upperarm_r') q.add(V(0, -0.38, 0)).normalize();
      const giro = new THREE.Quaternion().setFromUnitVectors(d, q).multiply(o.getWorldQuaternion(new THREE.Quaternion()));
      o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(giro));
    }
    this.art.updateMatrixWorld(true);
  }

  passo(dt: number): void {
    this.antes = this.t;
    this.t += dt;
    this.total += dt;
    this.acao = this.carga ?? Math.max(0, this.acao - dt * 4);
    for (const f of this.tardio.splice(0)) f();
    const r = this.roteiro();
    if (this.estado !== 'desmontado' && this.estado !== 'arremesso') r?.passo(this, dt);
    const ag = this.agenda;
    this.agenda = [];
    for (const a of ag) { a.t -= dt; if (a.t <= 0) a.f(); else this.agenda.push(a); }
    const tw = this.tweens;
    this.tweens = [];
    for (const x of tw) { x.t += dt; const k = Math.min(1, x.t / x.d); x.f(k); if (k < 1) this.tweens.push(x); else x.fim?.(); }
    this.artifice.mixer.update(dt);
    this.amigo.mixer.update(dt);
    this.art.updateMatrixWorld(true);
    if (this.torce || this.inclina) this.dobrarTronco();
    if (this.mira) this.apontar(this.mira);
    const m = this.montado;
    if (this.estado === 'plantado') this.vidaDaRuna = Math.max(0.12, 1 - this.t * 0.04);
    for (const s of this.soltos) s.t += dt;
    for (const { m, t } of [...(this.montado ? [{ m: this.montado, t: this.t }] : []), ...this.soltos]) {
      this.acender(m, t);
      for (const p of m.pecas) { p.o.position.copy(p.pos); p.o.quaternion.copy(p.giro); p.o.scale.copy(p.esc); }
      m.c.tick(this.total, this.acao);
      this.posicaoDaSerra?.();
      const n = m.pecas.length;
      m.pecas.forEach((p, i) => {
        const k = saida((t - 0.22 - (i / n) * 0.32) / 0.42);
        if (k >= 1) return;
        p.o.position.addScaledVector(p.dir, (1 - k) * (p.pai === m.c.raiz ? 1 : 0.4));
        p.o.scale.multiplyScalar(Math.max(0.001, k));
        p.o.rotateY((1 - k) * 3);
      });
    }
    // o Núcleo: abre enquanto monta
    const alvo = this.nucleoEm ?? this.orbita();
    this.nuc.g.position.lerp(alvo, this.nucleoEm ? 1 : Math.min(1, dt * 9));
    this.nuc.tick(this.total, m ? Math.max(0, 1 - this.t / 0.9) * 0.8 : this.nucleoEm ? 0.35 : 0.04 + 0.04 * Math.sin(this.total * 2));
    this.luzDaRuna.color.copy(corDaRuna);
    if (m && this.estado === 'plantado') m.c.raiz.getWorldPosition(this.luzDaRuna.position).add(V(0, 0.9, 0.6));
    else this.luzDaRuna.position.copy(this.nuc.g.position).add(V(0.1, 0.05, 0.2));
    this.luzDaRuna.intensity = (this.estado === 'desmontado' ? 1.4 : 2.6) + this.acao * 5;
    if (this.forteEm) { this.luzDaRuna.position.copy(this.forteEm); this.luzDaRuna.intensity = 9; this.forteEm = null; }
    // as peças no chão
    for (const q of this.quedas) {
      if (this.estado === 'arremesso' && q.p.grande) continue;
      q.t += dt;
      const o = q.p.o;
      q.v.y -= 11 * dt;
      o.position.addScaledVector(q.v, dt);
      if (o.position.y < q.base) { o.position.y = q.base; q.v.y *= -0.32; q.v.x *= 0.55; q.v.z *= 0.55; q.w.multiplyScalar(0.3); q.pousou = true; }
      o.rotation.x += q.w.x * dt; o.rotation.y += q.w.y * dt; o.rotation.z += q.w.z * dt;
      if (q.pousou) o.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), q.giro).multiply(q.p.deitar), Math.min(1, dt * 11));
      if (!q.p.grande) { const k = Math.max(0, 1 - Math.max(0, q.t - 0.5) / 0.5); o.scale.copy(q.p.esc).multiplyScalar(Math.max(0.001, k)); if (!k) o.visible = false; }
    }
    tempoDaLuz.value += dt;
    this.tempoDasFeras += dt * this.ritmoDasFeras;
    for (const { l, base, cai } of this.luzes) l.intensity = base * (1 - cai * this.penumbra);
    this.cena.environmentIntensity = 0.5 * (1 - 0.35 * this.penumbra);
    this.clarao.intensity = Math.max(0, this.clarao.intensity * (1 - dt * 5) - dt * 2);
    this.tremor = Math.max(0, this.tremor * (1 - dt * 5) - dt * 0.15);
    for (const f of this.feras) {
      if (!f.g.visible) continue;
      f.susto = Math.max(0, f.susto - dt * 3.2);
      f.animar('parado', (this.tempoDasFeras * 0.5 + f.fase) % 1);
      const d = f.casa.clone().sub(this.art.position).setY(0).normalize();
      f.g.position.x = f.casa.x + d.x * f.susto * 0.16;
      f.g.position.z = f.casa.z + d.z * f.susto * 0.16;
      f.g.position.y = f.alto + Math.abs(Math.sin(f.tomba)) * 0.12;
      f.g.rotation.x = -f.susto * 0.14;
      f.g.rotation.z = f.tomba;
    }
    const f = this.faisca;
    for (let i = 0; i < FAISCAS; i++) {
      const vida = f.vida[i] as number;
      if (vida <= 0) { f.cor.fill(0, i * 3, i * 3 + 3); continue; }
      const v = f.v[i] as THREE.Vector3, b = f.base[i] as THREE.Color, k = Math.max(0, vida / (f.dur[i] as number));
      v.y -= (f.peso[i] as number) * dt;
      f.pos[i * 3] = (f.pos[i * 3] as number) + v.x * dt;
      f.pos[i * 3 + 1] = Math.max(0.02, (f.pos[i * 3 + 1] as number) + v.y * dt);
      f.pos[i * 3 + 2] = (f.pos[i * 3 + 2] as number) + v.z * dt;
      f.cor.set([b.r * k, b.g * k, b.b * k], i * 3);
      f.vida[i] = vida - dt;
    }
    (this.pontos.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.pontos.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
  /** A serra plantada corre pelo fio: o roteiro a põe no lugar depois do tick. */
  posicaoDaSerra: (() => void) | null = null;

  girar = 0.62;
  alto = 0.42;
  zoom = 1;
  foco = V(0.85, 0.5, 0);
  /** `largo`: quantas células cabem na largura. */
  enquadrar(w: number, h: number, largo = 5.7): void {
    this.camera.aspect = w / h;
    const fov = (this.camera.fov * Math.PI) / 180;
    const d = Math.max(largo / (2 * Math.tan(fov / 2) * this.camera.aspect), (largo * 0.58) / (2 * Math.tan(fov / 2))) * this.zoom;
    this.camera.position.set(this.foco.x + Math.sin(this.girar) * Math.cos(this.alto) * d, this.foco.y + Math.sin(this.alto) * d, this.foco.z + Math.cos(this.girar) * Math.cos(this.alto) * d);
    this.camera.lookAt(this.foco);
    if (this.tremor > 0.01) this.camera.position.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.tremor * 0.16));
    (this.cena.fog as THREE.Fog).near = d + (this.camera.fov < 20 ? 8 : 3);
    (this.cena.fog as THREE.Fog).far = d + (this.camera.fov < 20 ? 22 : 11);
    this.camera.updateProjectionMatrix();
  }
  desenhar(): void { this.renderer.render(this.cena, this.camera); }
}
export { luz, M, malha, trocarRuna };
