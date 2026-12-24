// A transformação elemental do Mago na cena 3D (marco 62, 13/12/2026, D-225). Uma passada por cima do ator (como a
// tinta e o piscar de vivos3d.ts), com um material só e o padrão do elemento escolhido por uniforme:
// - gelo: cristais facetados tomam METADE do corpo, subindo dos pés com o estágio, com a borda de geada;
// - fogo: o corpo vira uma silhueta negra com veios de brasa, e as chamas lambem a borda subindo;
// - raio: o corpo vira metal polido, cortado por arcos elétricos que piscam;
// - terra: placas de pedra com fendas, subindo dos pés;
// - veneno: uma gosma verde translúcida que borbulha e escorre;
// - trevas: o corpo fica roxo, com veios escuros e a borda violeta (a fumaça negra são partículas);
// - sagrado: o corpo vira luz, com faixas que sobem.
// Na dupla, o corpo se divide pelo meio (a costura é irregular): um lado de cada elemento.
// A posição vem do mundo menos a origem do ator (as peças vestidas têm espaços próprios), na altura dele, e o lado é
// o eixo x do ator; a normal sai das derivadas da posição na vista. Cor pré-multiplicada: a matéria cobre e o brilho soma.
// 24/12/2026 (D-240): o D3D copia cada função em cada chamada, e o shader com um ramo inteiro por elemento e por lado
// levava de 4 a 7 s para compilar. As contas pesadas ficam num lugar só (0,3 s), com o mesmo desenho e o mesmo custo.

import * as THREE from 'three';

const VERTICE = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vMundo;
varying vec3 vVista;
void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vVista = mvPosition.xyz;
  vMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;
}
`;

const FRAGMENTO = /* glsl */ `
uniform float uTempo;
uniform int uA;
uniform int uB;
uniform int uLados;
uniform float uForca;
uniform float uCheia;
uniform bool uForja;
uniform vec3 uOrigem;
uniform vec3 uLado;
uniform float uAltura;
varying vec3 vMundo;
varying vec3 vVista;

float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float ruido(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// Dois fbm no mesmo laço (x e y) e, em z, a primeira oitava de q sem o peso.
vec3 fbm2(vec3 q, vec3 r) {
  vec3 s = vec3(0.0); float a = 0.5;
  for (int i = 0; i < 4; i++) {
    vec2 v = vec2(ruido(q), ruido(r));
    if (i == 0) s.z = v.x;
    s.xy += a * v; q *= 2.03; r *= 2.03; a *= 0.5;
  }
  return s;
}
// Células: x = distância à mais perto, y = à segunda, z = o sorteio da célula.
vec3 celulas(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z)); vec3 o = vec3(hash3(i + g), hash3(i + g + 17.0), hash3(i + g + 31.0));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = hash3(i + g + 5.0); } else if (d < d2) d2 = d;
  }
  return vec3(d1, d2, id);
}

// Um padrão: a cor pré-multiplicada (rgb) e a cobertura (a). p.y vai de 0 (pés) a 1 (cabeça). Cada elemento só escolhe as
// coordenadas do ruído (q, r) e das células (s); as contas pesadas aparecem uma vez para todos.
vec4 padrao(int k, vec3 p, vec3 n, float fres, float t, float forca, float lado) {
  float salto = floor(t * 14.0);
  vec3 q = p, r = p, s = p;
  if (k == 0) { q = p * 6.0 + vec3(0.0, -t * 0.6, 0.0); r = p * vec3(5.0, 2.6, 5.0) + vec3(0.0, -t * 2.4, 0.0); }
  else if (k == 1) { q = p * 5.0; r = p * 3.0 + 7.0; s = p * 13.0; }
  else if (k == 2) q = p * 9.0 + vec3(salto * 1.7, 0.0, salto);
  else if (k == 3) { q = p * 4.0; r = p * 30.0; s = p * 8.0; }
  else if (k == 4) { q = vec3(p.x * 8.0, p.y * 2.0 + t * 0.9, p.z * 8.0); s = p * 10.0 + vec3(0.0, t * 0.4, 0.0); }
  else q = p * 6.0 + vec3(0.0, t * 0.5, 0.0);
  vec3 f = vec3(0.0), c = vec3(0.0);
  if (k < 6) f = fbm2(q, r);
  if (k == 1 || k == 3 || k == 4) c = celulas(s);
  vec4 saida;
  if (k == 0) {
    // Veios finos de brasa no carvão e as chamas só na borda (a silhueta fica negra por dentro).
    float veio = 1.0 - smoothstep(0.0, 0.03, abs(f.x - 0.5));
    float labareda = smoothstep(0.5, 0.95, pow(fres, 1.5) * 0.9 + f.y * 0.5) * (0.6 + 0.4 * p.y);
    vec3 brasa = mix(vec3(1.0, 0.3, 0.05), vec3(1.0, 0.85, 0.35), f.y);
    float a = 0.92 * forca;
    vec3 silhueta = vec3(0.02, 0.01, 0.01) * a;
    saida = vec4(silhueta + veio * brasa * forca * 0.9 + labareda * brasa * (0.6 + forca), a);
  } else if (k == 1) {
    // Metade do corpo, tomada dos pés para cima: a frente sobe com a força.
    float frente = forca * 1.15 + (f.x - 0.5) * 0.25;
    float m = smoothstep(-0.04, 0.04, lado + (f.y - 0.5) * 0.18) * smoothstep(frente, frente - 0.06, p.y);
    float aresta = 1.0 - smoothstep(0.0, 0.07, c.y - c.x);
    vec3 face = mix(vec3(0.33, 0.58, 0.88), vec3(0.82, 0.94, 1.0), c.z) * (0.75 + 0.35 * abs(n.y));
    float brilho = step(0.985, hash3(vec3(c.z * 91.0, floor(t * 3.0 + c.z * 10.0), 0.0)));
    vec3 cor = face + aresta * 0.8 + fres * vec3(0.6, 0.85, 1.0) + brilho * 1.2;
    float geada = smoothstep(0.05, 0.0, abs(p.y - frente)) * step(0.0, lado);
    saida = vec4(cor * m * 0.95 + geada * vec3(0.9, 0.97, 1.0) * 0.8, m * 0.95);
  } else if (k == 2) {
    // Metal: o reflexo do céu pela normal e um brilho duro. Os arcos são o meio do ruído, trocado a cada tremida.
    float ceu = 0.5 + 0.5 * n.y;
    vec3 metal = mix(vec3(0.18, 0.2, 0.25), vec3(0.78, 0.84, 0.95), pow(ceu, 1.6));
    metal += pow(max(dot(n, normalize(vec3(0.4, 0.7, 0.6))), 0.0), 28.0) * 1.2;
    metal += sin(p.y * 40.0 + n.x * 6.0) * 0.04;
    float arco = 1.0 - smoothstep(0.0, 0.035, abs(f.z - 0.5));
    arco *= step(0.35, hash3(vec3(salto, 3.0, 1.0)));
    vec3 eletrico = mix(vec3(0.55, 0.75, 1.0), vec3(1.0, 0.95, 0.55), hash3(vec3(salto, 9.0, 2.0)));
    float a = 0.95 * forca;
    saida = vec4(metal * a + arco * eletrico * (1.0 + forca) + fres * eletrico * 0.35 * forca, a);
  } else if (k == 3) {
    float frente = forca * 1.15 + (f.x - 0.5) * 0.2;
    float m = smoothstep(frente, frente - 0.08, p.y);
    float fenda = 1.0 - smoothstep(0.02, 0.09, c.y - c.x);
    vec3 pedra = mix(vec3(0.33, 0.27, 0.22), vec3(0.6, 0.53, 0.45), c.z) * (0.7 + 0.4 * f.y) * (0.7 + 0.3 * n.y);
    vec3 cor = mix(pedra, vec3(0.06, 0.04, 0.03), fenda) + fenda * vec3(1.0, 0.55, 0.15) * uCheia * (0.6 + 0.4 * sin(t * 6.0));
    saida = vec4(cor * m, m);
  } else if (k == 4) {
    float bolha = smoothstep(0.32, 0.12, c.x) * (0.5 + 0.5 * sin(t * 4.0 + c.z * 30.0));
    float escorre = smoothstep(0.55, 0.75, f.x);
    vec3 base = mix(vec3(0.12, 0.45, 0.18), vec3(0.35, 0.85, 0.3), escorre);
    float a = (0.55 + 0.3 * escorre) * forca;
    saida = vec4(base * a + bolha * vec3(0.6, 1.0, 0.4) * 0.8 * forca + fres * vec3(0.4, 1.0, 0.35) * 0.6 * forca, a);
  } else if (k == 5) {
    float veio = smoothstep(0.55, 0.7, f.x);
    vec3 roxo = mix(vec3(0.3, 0.08, 0.45), vec3(0.06, 0.01, 0.1), veio);
    float a = 0.9 * forca;
    float borda = pow(fres, 2.0) * (0.7 + 0.3 * sin(t * 3.0 + p.y * 10.0));
    saida = vec4(roxo * a + borda * vec3(0.75, 0.35, 1.0) * forca, a);
  } else {
    float faixa = 0.5 + 0.5 * sin(p.y * 22.0 - t * 5.0);
    vec3 luz = mix(vec3(1.0, 0.78, 0.4), vec3(1.0, 1.0, 0.95), faixa);
    float a = 0.85 * forca;
    saida = vec4(luz * a * (0.55 + 0.35 * faixa * forca) + pow(fres, 1.5) * vec3(1.0, 0.95, 0.75) * 1.3 * forca, a);
  }
  return saida;
}

void main() {
  vec3 p = (vMundo - uOrigem) / uAltura;
  vec3 n = normalize(cross(dFdx(vVista), dFdy(vVista)));
  float fres = 1.0 - abs(n.z);
  float lado = dot(p, uLado);
  float pulso = 1.0 + uCheia * 0.35 * sin(uTempo * 9.0);
  float forca = uForja ? 1.0 : clamp(uForca * pulso, 0.0, 1.2);
  bool inteiro = uForja || uLados > 1;
  // A dupla: um lado de cada elemento, a costura irregular. O gelo, dividido, toma o lado inteiro. O limite do laço vem
  // de fora de propósito: com ele constante, o D3D desenrola o laço e compila os padrões todos duas vezes.
  vec4 c = vec4(0.0);
  for (int i = 0; i < uLados; i++) {
    vec4 x = padrao(i == 0 ? uA : uB, p, n, fres, uTempo, forca, inteiro ? 1.0 : lado);
    if (i == 0) c = x;
    else c = mix(x, c, smoothstep(-0.06, 0.06, lado + (fbm2(p * 4.0 + uTempo * 0.2, p).x - 0.5) * 0.3));
  }
  if (uForja) {
    // O duplo sagrado desaparece a partir das pernas.
    c.rgb *= 0.64 + 0.36 * max(0.0, dot(n, normalize(vec3(-0.45, 0.79, 0.44))));
    c *= 0.52 * smoothstep(0.21, 0.61, p.y);
    if (c.a < 0.01) discard;
  }
  gl_FragColor = vec4(c.rgb, clamp(c.a, 0.0, 1.0));
}
`;

export interface DesenhoDaTransformacao {
  a: number;
  b: number;
  forca: number;
  cheia: boolean;
}

/** O material da passada (um só, os uniformes trocados a cada ator). */
export class Transformacao3d {
  private readonly u = {
    uForja: { value: false },
    uTempo: { value: 0 }, uA: { value: 0 }, uB: { value: -1 }, uLados: { value: 1 }, uForca: { value: 0 }, uCheia: { value: 0 },
    uOrigem: { value: new THREE.Vector3() }, uLado: { value: new THREE.Vector3(1, 0, 0) }, uAltura: { value: 1 },
  };
  readonly material = new THREE.ShaderMaterial({
    vertexShader: VERTICE,
    fragmentShader: FRAGMENTO,
    uniforms: this.u,
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });

  /** Na Forja o modelo usa este material na própria passada de desenho do elenco. */
  constructor(forja = false) {
    if (forja) {
      this.u.uForja.value = true;
      this.material.depthWrite = true;
      this.material.polygonOffset = false;
    }
  }

  /** Põe nos uniformes o desenho de `raiz` (a origem nos pés, o lado pelo eixo x dela, a altura em unidades). */
  preparar(raiz: THREE.Object3D, d: DesenhoDaTransformacao, altura: number, tempoS: number): void {
    const u = this.u;
    raiz.updateMatrixWorld(true);
    u.uOrigem.value.setFromMatrixPosition(raiz.matrixWorld);
    u.uLado.value.setFromMatrixColumn(raiz.matrixWorld, 0).setY(0).normalize();
    u.uAltura.value = Math.max(0.1, altura);
    u.uTempo.value = tempoS % 1000;
    u.uA.value = d.a;
    u.uB.value = d.b;
    u.uLados.value = d.b < 0 ? 1 : 2;
    u.uForca.value = d.forca;
    u.uCheia.value = d.cheia ? 1 : 0;
  }

  destruir(): void {
    this.material.dispose();
  }
}
