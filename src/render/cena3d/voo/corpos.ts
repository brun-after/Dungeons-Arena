// O corpo do que voa (27/12/2026, D-255): a lança, a seta, a agulha, a estaca, a esfera... tecidos no shader em volta dos quatro
// nós da haste (fisica.ts), então o corpo verga com ela. Cresce da mão para as pontas ao nascer, gira no próprio eixo, treme
// com o elemento (o raio salta, a fumaça ondula, a chama lambe para trás) e se desfaz comido pela própria matéria. Dois
// desenhos com os mesmos números: a aura por fora e o miolo por cima.

import * as THREE from 'three';
import { Lote } from '../guerreiro/lote';
import { indiceDaMateria, MATERIA, materialMarcial, type MateriaMarcial, type Relogio } from '../guerreiro/materia';
import type { P3 } from './fisica';

/** A ordem é a do shader (`perfil`). O `fio` é o que se enrola ou salta em volta do corpo. */
export const FORMAS = ['lanca', 'seta', 'agulha', 'estaca', 'cristal', 'lamina', 'esfera', 'alma', 'fio'] as const;
export type FormaDoCorpo = (typeof FORMAS)[number];

const LIMITE = 420;
const EM_VOLTA = 12;
const AO_LONGO = 26;

export interface Corpo {
  /** Da ponta (0) à cauda, no mundo. */
  nos: readonly P3[];
  forma: FormaDoCorpo;
  materia: MateriaMarcial;
  /** A segunda matéria da liga (a fusão), em faixa enrolada. */
  liga?: MateriaMarcial | null;
  semente: number;
  /** Meia largura do corpo, em células. */
  raio: number;
  comprimento: number;
  /** 0: ainda não existe; 1: inteiro. Cresce de onde a mão segura; com `daPonta`, da ponta para trás. */
  nasce?: number;
  daPonta?: boolean;
  /** 0: inteiro; 1: comido. */
  desfaz?: number;
  /** Quanto a ponta e o corpo estão acesos (0 a 1,5). */
  calor?: number;
  alfa?: number;
  /** O giro no próprio eixo (radianos). */
  giro?: number;
  /** Só no fio: quanto se afasta do eixo (células); positivo salta como raio, negativo se enrola. */
  trama?: number;
  /** Quanto a aura abre em volta (1 é o normal). */
  aura?: number;
}

const CURVA = `
  attribute vec4 noA, noB, noC, noD, porte, feitio, resto;
  // A curva que passa pelos quatro nós: t = 0 na ponta, 1 na cauda.
  vec3 curva(float t) {
    float a = t - .3333333, b = t - .6666667, c = t - 1.0;
    return noA.xyz * (-4.5 * a * b * c) + noB.xyz * (13.5 * t * b * c) + noC.xyz * (-13.5 * t * a * c) + noD.xyz * (4.5 * t * a * b);
  }
  float sorte(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
  // Meia largura, meia espessura e quantas abas (as penas da seta). u = 0 na cauda, 1 na ponta.
  vec3 perfil(int f, float u) {
    if (f == 0) {
      float x = clamp((u - .62) / .38, 0.0, 1.0);
      float folha = 1.34 * smoothstep(0.0, .26, x) * pow(1.0 - x, .8);
      float haste = (.25 + .2 * smoothstep(.0, .03, u) * (1.0 - smoothstep(.05, .13, u)) + .26 * smoothstep(.585, .61, u) * (1.0 - smoothstep(.63, .67, u)))
        * smoothstep(0.0, .03, u) * (1.0 - smoothstep(.7, .98, u));
      return vec3(max(haste, folha), max(haste, folha * .36), 0.0);
    }
    if (f == 1) {
      float x = clamp((u - .74) / .26, 0.0, 1.0);
      float ponta = 1.25 * smoothstep(0.0, .1, x) * (1.0 - x), pena = 1.15 * smoothstep(0.0, .035, u) * (1.0 - smoothstep(.1, .3, u));
      float haste = .2 * (1.0 - smoothstep(.8, 1.0, u)) * smoothstep(0.0, .02, u);
      return vec3(max(max(haste, ponta), pena), max(max(haste, ponta * .42), pena), smoothstep(.3, .2, u));
    }
    if (f == 2) return vec3(.62 * pow(smoothstep(0.0, .7, u), 1.4) * pow(1.0 - smoothstep(.7, 1.0, u), 1.15) + .1 * smoothstep(0.0, .05, u) * (1.0 - smoothstep(.8, 1.0, u)));
    if (f == 3) return vec3(smoothstep(0.0, .06, u) * mix(.72, 1.0, smoothstep(0.0, .45, u)) * pow(1.0 - smoothstep(.42, 1.0, u), .9)) * vec3(1.0, .82, 0.0);
    if (f == 4) return vec3((u < .66 ? mix(.12, 1.0, pow(u / .66, .85)) : (1.0 - u) / .34) * smoothstep(0.0, .04, u)) * vec3(1.0, .86, 0.0);
    if (f == 5) {
      // Cabo, guarda e folha de um gume só até a ponta.
      float x = clamp((u - .34) / .66, 0.0, 1.0), folha = smoothstep(0.0, .06, x) * (.78 + .3 * x) * pow(1.0 - smoothstep(.62, 1.0, x), .75);
      float cabo = .3 * smoothstep(0.0, .03, u) * (1.0 - smoothstep(.3, .34, u)) + .85 * smoothstep(.27, .295, u) * (1.0 - smoothstep(.325, .35, u));
      return vec3(max(cabo, folha), max(cabo * .55, .16 * step(.34, u) * (1.0 - smoothstep(.7, 1.0, x))), 0.0);
    }
    if (f == 6 || f == 7) {
      float x = (u - .68) / .32;
      return vec3(u > .68 ? sqrt(max(0.0, 1.0 - x * x)) : pow(u / .68, f == 6 ? 1.5 : 1.05)) * vec3(1.0, 1.0, 0.0);
    }
    return vec3(pow(max(0.0, sin(3.14159 * u)), .6)) * vec3(1.0, 1.0, 0.0);
  }
`;

const VERTICE = `
  ${CURVA}
  varying vec3 vN;
  varying vec3 vV;
  varying vec4 vP;
  varying vec4 vE;
  varying vec4 vR;
  void main() {
    int f = int(noA.w + .5), m = int(noB.w + .5);
    float u = uv.y, t = 1.0 - u, s = noC.w, ang = uv.x * 6.2831853;
    vec3 c = curva(t), eixo = normalize(curva(max(0.0, t - .03)) - curva(min(1.0, t + .03)) + vec3(1e-5));
    vec3 lado = normalize(cross(eixo, abs(eixo.y) > .94 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), cima = cross(lado, eixo);
    float trama = feitio.z, env = pow(max(0.0, sin(3.14159 * u)), .55);
    if (trama > 0.0) {
      // O raio não ondula: salta. Um desenho novo dezenas de vezes por segundo, com quinas vivas.
      float k = u * 8.0 + s * 9.0, i = floor(k), salto = floor(uT * 22.0 + s * 13.0) * 7.31, q = fract(k);
      vec2 a = vec2(sorte(i + salto), sorte(i + salto + 51.7)) - .5, b = vec2(sorte(i + 1.0 + salto), sorte(i + 52.7 + salto)) - .5;
      vec2 d = mix(a, b, q) * 2.0 * trama * env;
      c += lado * d.x + cima * d.y;
    } else if (trama < 0.0) {
      float g = u * 8.2 + feitio.x + s * 6.2831853;
      c += (lado * cos(g) + cima * sin(g)) * -trama * env;
    }
    // Cresce de onde a mão segura (ou da ponta): a beira que avança é fina e vai engrossando atrás dela.
    float ordem = porte.y < 0.0 ? t : abs(u - .38) / .62, nasce = abs(porte.y);
    float cresce = smoothstep(0.0, .34, nasce * 1.36 - ordem);
    vec3 p = perfil(f, u);
    float volta = ang + feitio.x + (f == 3 || f == 4 ? 0.0 : u * .5);
    float aba = mix(1.0, .16 + .84 * pow(.5 + .5 * cos(3.0 * ang), 2.0), p.z);
    vec2 r = p.xy * porte.x * cresce * aba;
    if (f == 3) {
      // A rocha: seis quinas que mudam de anel em anel, em planos grandes, e o fundo quebrado.
      float g = 3.14159 / 3.0, q = mod(floor(ang / g + .5), 6.0), anel = u * 4.2 + s * 3.0, k = floor(anel);
      volta = q * g + feitio.x + u * .4;
      r *= .56 + .62 * mix(sorte(q * 3.7 + k * 11.3 + s * 57.0), sorte(q * 3.7 + (k + 1.0) * 11.3 + s * 57.0), fract(anel));
      c += lado * (sorte(k + s * 31.0) - .5) * porte.x * .3 * (1.0 - u);
    }
    if (f == 6 || f == 7) r *= 1.0 + .17 * sin(u * 9.0 - uT * 11.0 + ang * 2.0 + s * 20.0) * (1.1 - u);
    if (f == 7) c += lado * sin(u * 7.0 + uT * 7.0 + s * 9.0) * .09 * t + cima * cos(u * 6.0 + uT * 5.0) * .06 * t;
    // As faces do cristal: seis quinas, não uma roda.
    if (f == 4) { float g = 3.14159 / 3.0; volta = floor(ang / g + .5) * g + feitio.x; }
    vec3 raio = lado * cos(volta) + cima * sin(volta);
    // A lâmina é chata no plano que gira com o corpo.
    vec3 A = lado * cos(feitio.x) + cima * sin(feitio.x), B = cross(A, eixo);
    bool quinas = f == 3 || f == 4;
    float cs = quinas ? cos(volta - feitio.x) : cos(ang), sn = quinas ? sin(volta - feitio.x) : sin(ang);
    vec3 fora = A * cs * r.x + B * sn * r.y;
    vec3 n = normalize(A * cs * max(r.y, 1e-4) + B * sn * max(r.x, 1e-4) + eixo * .001);
#ifdef AURA
    float j = uJeito[m].z, lambe = ruido(vec2(u * 5.0 + uT * j * 1.6 + s * 30.0, uv.x * 6.0 + s * 9.0));
    float folga = (porte.x * .5 + .035) * resto.y * cresce;
    fora += n * folga * (.55 + .9 * lambe) * mix(1.25, .75, u);
    c -= eixo * folga * lambe * 1.8 * t;
#endif
    vec3 mundo = c + fora;
    vec4 v = viewMatrix * vec4(mundo, 1.0);
    vN = normalize((viewMatrix * vec4(n, 0.0)).xyz);
    vV = v.xyz;
    vP = vec4(uv.x, u, nasce * 1.36 - ordem, max(r.x, r.y));
    vE = vec4(noB.w, s, noD.w, porte.w);
    vR = vec4(porte.z, feitio.y, feitio.w, noA.w);
    gl_Position = projectionMatrix * v;
  }
`;

const FRAGMENTO = `
  varying vec3 vN;
  varying vec3 vV;
  varying vec4 vP;
  varying vec4 vE;
  varying vec4 vR;
  ${MATERIA}
  void main() {
    int m = int(vE.x + .5), f = int(vR.w + .5);
    float u = vP.y, s = vE.y, ang = vP.x * 6.2831853;
    // Sem emenda em volta: o desenho anda num círculo, não numa tira que acaba.
    vec2 q = vec2(cos(ang) * .42 + sin(ang) * .2, u * vR.y * 1.5 + sin(ang) * .32);
    // A liga: a segunda matéria sobe enrolada na primeira.
    if (vR.z > -.5 && sin(ang + u * 11.0 - uT * 3.0 + s * 9.0) > .25) m = int(vR.z + .5);
    vec2 t = tecido(q, m, s);
    if (vP.w < .0006) discard;
    float corte = t.x * .55 + ruido(q * 5.3 + s * 40.0) * .45, some = vR.x * 1.35 - .2;
    if (corte < some) discard;
    float beira = 1.0 - smoothstep(0.0, .16, corte - some);
    float brasa = step(.001, vR.x) * beira + (1.0 - smoothstep(0.0, .3, vP.z)) * step(abs(vP.z), .34) ;
    float ponta = smoothstep(.55, 1.0, u);
#ifdef AURA
    float frente = pow(abs(normalize(vN).z), 1.5);
    float quanto = frente * (.16 + .62 * t.x * t.x) * vE.z * mix(1.0, .75, u);
    gl_FragColor = tinta(m, quanto, t.y * .72 + .2 * vE.w * ponta + .1 * frente);
#else
    vec3 N = normalize(vN);
    if (uQuebra[m].x > .5 || f == 3 || f == 4) N = normalize(mix(N, normalize(cross(dFdx(vV), dFdy(vV))), .85));
    if (N.z < 0.0) N = -N;
    float brilho = uJeito[m].x, solido = 1.0 - smoothstep(.62, .82, brilho);
    float luz = clamp(dot(N, vec3(-.42, .78, .46)), 0.0, 1.0), rasante = pow(1.0 - N.z, 2.4);
    float lustro = pow(clamp(dot(N, vec3(-.25, .55, .8)), 0.0, 1.0), 26.0);
    float duro = .06 + .66 * luz * luz + .34 * rasante + .8 * lustro + .26 * (t.y - .5);
    // O cabo da lâmina é escuro: a folha é que brilha.
    if (f == 5) duro = u < .33 ? .05 + .3 * luz : duro + .22;
    // A luz não é chapada: o cerne claro, os lados na cor e a beira escura desenham a silhueta.
    float vivo = .1 + .5 * t.y + .4 * N.z * N.z * N.z;
    float quente = mix(vivo, duro, solido) + vE.w * (.1 + .34 * ponta) + .75 * brasa;
    float quanto = mix(mix(.55, .8, t.x) + .3 * N.z, 1.0, solido);
    gl_FragColor = tinta(m, quanto * vE.z, quente);
#endif
  }
`;

const CAMPOS = { noA: 4, noB: 4, noC: 4, noD: 4, porte: 4, feitio: 4, resto: 4 };

export class Corpos {
  private readonly miolo: Lote;
  private readonly aura: Lote;

  constructor(cena: THREE.Object3D, relogio: Relogio) {
    const base = new THREE.PlaneGeometry(1, 1, EM_VOLTA, AO_LONGO);
    const material = (aura: boolean) => {
      const define = aura ? '#define AURA\n' : '';
      const m = materialMarcial(relogio, `${define}${MATERIA}${VERTICE}`, `${define}${FRAGMENTO}`);
      m.side = THREE.FrontSide;
      return m;
    };
    this.aura = new Lote(cena, 'aura-do-que-voa', base, material(true), CAMPOS, LIMITE, 5);
    this.miolo = new Lote(cena, 'corpo-do-que-voa', base, material(false), CAMPOS, LIMITE, 6);
  }

  por(c: Corpo): void {
    const [a, b, d, e] = c.nos;
    const alfa = c.alfa ?? 1, nasce = c.nasce ?? 1, desfaz = c.desfaz ?? 0, aura = c.aura ?? 1;
    if (!a || !b || !d || !e || alfa <= 0.01 || nasce <= 0.01 || desfaz >= 1) return;
    const v = [a.x, a.y, a.z, FORMAS.indexOf(c.forma), b.x, b.y, b.z, indiceDaMateria(c.materia), d.x, d.y, d.z, c.semente, e.x, e.y, e.z, alfa,
      c.raio, c.daPonta ? -nasce : nasce, Math.max(0, desfaz), c.calor ?? 0, (c.giro ?? 0) % (Math.PI * 2), c.comprimento, c.trama ?? 0, c.liga ? indiceDaMateria(c.liga) : -1, 0, aura, 0, 0];
    if (aura > 0) this.aura.juntar(...v);
    this.miolo.juntar(...v);
  }

  quadro(): void {
    this.aura.terminar();
    this.miolo.terminar();
  }

  destruir(): void {
    this.aura.destruir();
    this.miolo.destruir();
  }
}
