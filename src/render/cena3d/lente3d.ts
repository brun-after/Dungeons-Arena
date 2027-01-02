import * as THREE from 'three';
import type { Container } from 'pixi.js';
import { projetarLente, REFRACAO, type Lente } from '../vfx/grimorio/espaco';

// O 3D está em outro canvas. Copiamos a região do cenário já iluminado
// na GPU e a reamostramos na mesma projeção da camada de efeitos.
export class Lente3d {
  private readonly cena = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly tamanho = new THREE.Vector2();
  private readonly canto = new THREE.Vector2();
  private readonly tela = new THREE.Vector2();
  private readonly vortices = new Float32Array(3);
  private readonly a = new Float32Array(4);
  private readonly b = new Float32Array(4);
  private readonly c = new Float32Array(4);
  private readonly geometria = new THREE.PlaneGeometry(2, 2);
  private readonly material = new THREE.ShaderMaterial({
    uniforms: {
      imagem: { value: null as THREE.FramebufferTexture | null },
      tela: { value: this.tela }, tamanho: { value: this.tamanho }, canto: { value: this.canto },
      uVortices: { value: this.vortices },
      uA: { value: this.a }, uB: { value: this.b }, uC: { value: this.c },
    },
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: `
      uniform vec2 tamanho, canto, tela;
      void main(){
        vec2 pixel = canto + uv * tamanho;
        gl_Position = vec4(pixel * 2.0 / tela - 1.0, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform vec2 tamanho, canto, tela;
      uniform vec4 uA, uB, uC;
      uniform sampler2D imagem;
      ${REFRACAO}
      void main(){
        vec2 p = vec2(gl_FragCoord.x, tela.y - gl_FragCoord.y);
        vec4 luz;
        vec2 uv = (gl_FragCoord.xy - canto + vec2(1., -1.) * dobra(p, uA, uB, uC, luz)) / tamanho;
        gl_FragColor = refratar(texture2D(imagem, uv), luz);
      }`,
  });

  constructor() {
    const m = new THREE.Mesh(this.geometria, this.material);
    m.frustumCulled = false;
    this.cena.add(m);
  }

  /** O programa pronto antes do primeiro golpe que dobra o espaço (24/12/2026, D-239). */
  preparar(r: THREE.WebGLRenderer): void {
    r.compile(this.cena, this.camera);
  }

  desenhar(r: THREE.WebGLRenderer, mundo: Container, lentes: readonly Lente[]): void {
    if (!lentes.length) return;
    r.getDrawingBufferSize(this.tela);
    const dpr = r.getPixelRatio();
    let x0 = this.tela.x, y0 = this.tela.y, x1 = 0, y1 = 0;
    for (const [i, v] of [this.a, this.b, this.c].entries()) {
      this.vortices[i] = lentes[i]?.vortice ?? 0;
      projetarLente(mundo, lentes[i], v);
      v[0] = (v[0] ?? 0) * dpr;
      v[1] = (v[1] ?? 0) * dpr;
      v[2] = (v[2] ?? 0) * dpr;
      if (!v[2]) continue;
      const s = v[2] + 3;
      x0 = Math.min(x0, v[0] - s); y0 = Math.min(y0, v[1] - s);
      x1 = Math.max(x1, v[0] + s); y1 = Math.max(y1, v[1] + s);
    }
    if (x0 >= this.tela.x || y0 >= this.tela.y || x1 <= 0 || y1 <= 0) return;
    // Blocos reutilizáveis para evitar realocações a cada passo da onda.
    const w = Math.min(this.tela.x, Math.ceil((x1 - x0) / 128) * 128);
    const h = Math.min(this.tela.y, Math.ceil((y1 - y0) / 128) * 128);
    this.canto.set(Math.max(0, Math.min(this.tela.x - w, Math.floor(x0))),
      Math.max(0, Math.min(this.tela.y - h, Math.floor(this.tela.y - y1))));
    const u = this.material.uniforms.imagem;
    if (!u) return;
    if (this.tamanho.x !== w || this.tamanho.y !== h) {
      this.tamanho.set(w, h);
      this.textura?.dispose();
      this.textura = new THREE.FramebufferTexture(w, h);
      this.textura.magFilter = this.textura.minFilter = THREE.LinearFilter;
      u.value = this.textura;
    }
    if (!this.textura) return;
    r.copyFramebufferToTexture(this.textura, this.canto);
    const limpar = r.autoClear;
    r.autoClear = false;
    try { r.render(this.cena, this.camera); } finally { r.autoClear = limpar; }
  }

  private textura?: THREE.FramebufferTexture;

  destruir(): void {
    this.textura?.dispose();
    this.material.dispose();
    this.geometria.dispose();
  }
}
