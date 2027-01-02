// Marco 63 (23/12/2026, D-239): os dois materiais da tecnomagia na cena: o corpo (metal, madeira, couro e as peças
// acesas, com a cor de cada vértice) e a luz (runas, vidro, fachos e ondas). Cada cópia tem os uniformes dela (as cores
// das duas runas, a vida que apaga a runa de cima para baixo), mas o programa é um só: trocar de elemento ou montar a
// segunda máquina não compila nada.

import * as THREE from 'three';
import type { Peca } from '../../../combat/artifice/dados';
import { PECAS } from '../../../combat/artifice/dados';
import { tracosDaTecnomagia } from '../../runas-tecnomagia';

export interface UniformesTecno {
  [nome: string]: { value: unknown };
  corA: { value: THREE.Color };
  corB: { value: THREE.Color };
  /** A força da luz (o tiro acende, a queda apaga). */
  forca: { value: number };
  /** A runa acesa: de 0 a 1, até que altura. */
  vida: { value: number };
  /** Em que casa do quadro de runas estão as duas metades. */
  runas: { value: THREE.Vector2 };
  tempo: { value: number };
  quadro: { value: THREE.Texture | null };
}

const CASA = 256;
let quadro: THREE.CanvasTexture | null = null;
/** As sete runas num quadro só (oito casas): os traços no vermelho, a porca do centro também no verde. */
function quadroDeRunas(): THREE.CanvasTexture {
  if (quadro) return quadro;
  const tela = document.createElement('canvas');
  tela.width = CASA * 8;
  tela.height = CASA;
  const g = tela.getContext('2d');
  // O fundo cheio: sem ele, a franja do halo chega à textura com o vermelho inteiro e engorda o traço.
  if (g) { g.fillStyle = '#000000'; g.fillRect(0, 0, tela.width, tela.height); }
  if (g) PECAS.forEach((p, i) => {
    const formas = tracosDaTecnomagia(p), porca = formas.length - 6;
    g.save();
    g.beginPath();
    g.rect(i * CASA, 0, CASA, CASA);
    g.clip();
    g.translate(i * CASA + CASA * 0.09, CASA * 0.09);
    g.scale((CASA * 0.82) / 100, (CASA * 0.82) / 100);
    // Todos os traços num caminho só, para o halo não se somar onde eles se cruzam; depois a porca, por cima.
    const caminho = (de: number, ate: number): Path2D => {
      const c = new Path2D();
      for (const f of formas.slice(de, ate)) {
        for (let j = 0; j + 1 < f.p.length; j += 2) { const [x, y] = [f.p[j] as number, f.p[j + 1] as number]; if (j) c.lineTo(x, y); else c.moveTo(x, y); }
        c.closePath();
      }
      return c;
    };
    g.fillStyle = g.shadowColor = '#b00000';
    g.shadowBlur = CASA * 0.05;
    g.fill(caminho(0, porca));
    g.shadowBlur = 0;
    g.fillStyle = '#ff0000';
    g.fill(caminho(0, porca));
    g.fillStyle = '#ffff00';
    g.fill(caminho(porca, formas.length));
    g.restore();
  });
  quadro = new THREE.CanvasTexture(tela);
  quadro.anisotropy = 4;
  quadro.generateMipmaps = true;
  return quadro;
}
export const casaDaRuna = (p: Peca): number => PECAS.indexOf(p);

export const novosUniformesTecno = (): UniformesTecno => ({
  corA: { value: new THREE.Color(0xe07adf) }, corB: { value: new THREE.Color(0xe07adf) }, forca: { value: 1 }, vida: { value: 1 },
  runas: { value: new THREE.Vector2(0, 0) }, tempo: { value: 0 }, quadro: { value: quadroDeRunas() },
});

/** O corpo: o material padrão com metal, aspereza e luz lidos do vértice. */
export function materialDoCorpo(u: UniformesTecno): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.corA = u.corA;
    s.uniforms.corB = u.corB;
    s.uniforms.forca = u.forca;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tecMat;\nvarying vec4 vTec;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTec = tecMat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTec;\nuniform vec3 corA;\nuniform vec3 corB;\nuniform float forca;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = max(0.06, vTec.y);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vTec.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat acesa = vTec.z + vTec.w;\ndiffuseColor.rgb *= 1.0 - acesa;\ntotalEmissiveRadiance += (corA * vTec.z + corB * vTec.w) * 1.7 * forca + vec3(0.16) * acesa * forca;');
  };
  m.customProgramCacheKey = () => 'tecnomagia-corpo';
  return m;
}

const VERTICE = `
#include <common>
#include <skinning_pars_vertex>
attribute vec4 tecMat;
varying vec4 vTec;
varying vec2 vUv2;
varying vec3 vN;
varying vec3 vO;
varying vec3 vPos;
void main() {
  vTec = tecMat;
  vUv2 = uv;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vPos = transformed;
  #include <project_vertex>
  vN = transformedNormal;
  vO = isOrthographic ? vec3(0.0, 0.0, 1.0) : -mvPosition.xyz;
}`;
const FRAGMENTO = `
uniform vec3 corA;
uniform vec3 corB;
uniform float forca;
uniform float vida;
uniform float tempo;
uniform vec2 runas;
uniform sampler2D quadro;
varying vec4 vTec;
varying vec2 vUv2;
varying vec3 vN;
varying vec3 vO;
varying vec3 vPos;
float grao(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(grao(i), grao(i + vec2(1.0, 0.0)), f.x), mix(grao(i + vec2(0.0, 1.0)), grao(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec3 cor = vTec.w < 1.5 ? corA : vTec.w < 2.5 ? corB : vec3(1.0);
  // Tudo cobre um pouco do que está atrás: só somando, a luz virava branco sobre o chão claro do dia.
  float alfa = vTec.y, cobre = 0.6;
  float frente = abs(dot(normalize(vN), normalize(vO)));
  if (vTec.x < 0.5) {
    alfa *= forca;
  } else if (vTec.x < 1.5) {
    alfa = (vTec.y + vTec.z * pow(1.0 - frente, 2.4)) * forca;
  } else if (vTec.x < 2.5) {
    // A runa: cada metade na casa da peça dela. Acima da vida que resta, só a brasa do traço.
    float direita = step(0.5, vUv2.x);
    float casa = mix(runas.x, runas.y, direita);
    vec4 t = texture2D(quadro, vec2((casa + clamp(vUv2.x, 0.01, 0.99)) / 8.0, vUv2.y));
    float viva = 1.0 - smoothstep(vida - 0.03, vida + 0.03, vUv2.y);
    cor = mix(mix(corA, corB, direita), vec3(1.0, 0.95, 1.0), smoothstep(0.4, 0.9, t.g));
    // O traço aceso com o contorno escuro em volta: de dia, sobre o chão claro, só a luz não se lia.
    float traco = smoothstep(0.5, 0.82, t.r), contorno = smoothstep(0.02, 0.4, t.r);
    cor *= mix(0.1, 1.0, traco) * mix(0.45, 1.0, viva);
    alfa = contorno * vTec.y * mix(0.45, 1.0, viva) * min(1.0, 0.35 + forca);
    cobre = 1.0;
  } else if (vTec.x < 3.5) {
    float corre = ruido(vec2(vUv2.x * 14.0, vUv2.y * 5.0 - tempo * 7.0)) * 0.6 + ruido(vec2(vUv2.x * 31.0, vUv2.y * 11.0 - tempo * 13.0)) * 0.4;
    float ponta = smoothstep(0.0, 0.03, vUv2.y) * (1.0 - smoothstep(0.45, 1.0, vUv2.y));
    cor = mix(cor, vec3(1.0), 0.6 * smoothstep(0.8, 1.0, frente));
    alfa = pow(frente, 1.8) * vTec.y * ponta * mix(1.0, 0.3 + 1.3 * corre, vTec.z) * forca;
  } else {
    // Luz projetada no espaço da máquina. Filtrar as linhas evita cintilação
    // nas vistas distantes. Só a face de entrada acumula cor nos volumes.
    if (!gl_FrontFacing) discard;
    float h = vPos.y + .18*vPos.x;
    float linhas = (.5+.5*cos(h*144.0-tempo*3.0))*(1.0-smoothstep(.018,.055,fwidth(h)));
    float pulso = pow(.5+.5*cos(7.7*h-tempo*4.5),32.0);
    vec2 margem = min(vUv2,1.-vUv2);
    vec2 pixel = margem / max(fwidth(vUv2),vec2(.00001));
    float contorno = (1.-smoothstep(.2,1.15,min(pixel.x,pixel.y)))*step(.0001,min(margem.x,margem.y));
    float borda = max(pow(max(0.,1.0-frente),1.75),contorno*.83);
    float fio = max(vTec.z, max(borda,pulso*.74));
    vec3 base = mix(vec3(.034,.11,.35), vec3(.29,.042,.32), .5+.5*sin(vPos.y*2.3+vPos.z));
    vec3 neon = mix(vec3(.12,.83,1.0),vec3(1.,.16,.53),step(1.5,vTec.w));
    cor = mix(base, mix(neon,cor,.23), min(1.,fio+.12*linhas));
    cor += vec3(.62,.86,1.) * pow(fio,7.)*.66;
    alfa = clamp((vTec.y+.44*borda+.09*linhas+.3*pulso)*forca,0.,.96);
    gl_FragColor = vec4(cor,alfa);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= alfa;
    return;
  }
  alfa = min(alfa, 1.0);
  if (alfa < 0.004) discard;
  gl_FragColor = vec4(cor * alfa, alfa * cobre);
  #include <colorspace_fragment>
}`;
/** A luz: tudo o que brilha sem corpo, num material só, que soma na cena (as runas também cobrem um pouco o fundo). */
export function materialDaLuz(u: UniformesTecno): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
  });
}
