import * as T from 'three';
import type { EstadoJogo } from '../../core/estado';
import { SELOS } from '../../mundo/selos';
import { luzDoSelo } from '../protecoes';
import { CELULA_PX } from '../camera-calculo';

// Barraca de campanha em gomos, com duas abas abertas e o interior habitável.
// Uma única geometria colorida por vértice, compartilhada pelas barracas da cena.
export function modeloBarraca(lona?: import('../../mundo/barracas').Lona) {
  const perfil = lona?.formato === 'triangular' ? [0,.24,.48,.72,.98] :
    lona?.formato === 'pavilhao' ? [0,.55,.95,.98,.98] : [0,.39,.72,.88,.98];
  const tinta = new T.Color(lona?.cor ?? 0x396f71);
  const pos: number[] = [], cores: number[] = [];
  type P = [number, number, number];
  function face(cor: number, a: P, b: P, c: P, d?: P) {
    const tinta = new T.Color(cor);
    for (const p of d ? [a,b,c,a,c,d] : [a,b,c]) {
      pos.push(...p);
      cores.push(tinta.r, tinta.g, tinta.b);
    }
  }
  function haste(a: P, b: P, raio: number, cor: number) {
    const eixo = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u = new T.Vector3(0,0,1).cross(eixo);
    if (u.lengthSq() < 0.001) u.set(1,0,0);
    u.normalize();
    const v = eixo.clone().cross(u);
    function p(base: P, i: number): P {
      const ang = i * Math.PI / 3;
      return new T.Vector3(...base).addScaledVector(u, raio * Math.cos(ang)).addScaledVector(v, raio * Math.sin(ang)).toArray();
    }
    for (let i = 0; i < 6; i++) face(cor, p(a,i), p(a,i+1), p(b,i+1), p(b,i));
  }
  const ouro = 0xe9b65e, couro = 0x673e2a, linho = 0xf2d5a1;
  for (const lado of [-1,1]) {
    const ponto = (i: number, z: number): P => {
      const x = perfil[i] ?? 0;
      const y = (lona?.formato === 'triangular' ? [1.89,1.43,.97,.51,.04] : [1.89,1.68,1.23,.62,.04])[i] ?? 0;
      return [x * lado, y - (z === 0 ? .07 : 0), z];
    };
    for (let i = 0; i < 4; i++) {
      for (const z of [-.82,0]) face(tinta.clone().multiplyScalar(1-i*.13).getHex(),
        ponto(i,z),ponto(i+1,z),ponto(i+1,z+.82),ponto(i,z+.82));
      if (lona?.aberta === false) face(tinta.getHex(),ponto(i,.825),ponto(i+1,.825),[0,.04,.825]);
      face(0x233942,ponto(i,-.82),ponto(i+1,-.82),[0,.04,-.82]);
      for (const z of [-.82,.82]) haste(ponto(i,z),ponto(i+1,z),.043,ouro);
      haste(ponto(i,0),ponto(i+1,0),.017,linho);
    }
    if (lona?.aberta === false) haste([0,.04,.84],[0,1.89,.84],.018,linho);
    const canto: P = [lado*(perfil[3] ?? .86),.62,.86];
    face(0xac6435,ponto(0,.82),ponto(1,.82),ponto(2,.82),canto);
    face(0xca8140,ponto(2,.82),ponto(4,.82),[lado*.77,.04,.87],canto);
    haste(ponto(0,.82),canto,.022,linho);
    haste([lado*.74,.64,.855],[lado*.96,.65,.85],.04,ouro);
    for (const z of [-.73,.73]) {
      haste([lado*.75,1.2,z],[lado*1.19,.04,z],.012,linho);
      haste([lado*1.19,0,z],[lado*1.2,.18,z],.04,couro);
    }
    haste([lado*.69,.03,.75],[lado*.69,1.2,.75],.038,couro);
    haste([lado*.69,1.2,.75],[0,1.83,.75],.038,couro);
  }
  haste([0,1.89,-.97],[0,1.89,.98],.06,couro);
  haste([0,1.9,-.65],[0,2.34,-.65],.027,ouro);
  face(0xc65331,[0,2.33,-.65],[.58,2.2,-.62],[0,2.08,-.65]);
  face(0x90402e,[-.62,.06,-.77],[.62,.06,-.77],[.62,.06,1.04],[-.62,.06,1.04]);
  haste([-.58,.075,.97],[.58,.075,.97],.023,ouro);
  haste([-.44,.15,-.57],[.44,.15,-.57],.14,linho);
  haste([.72,.26,.94],[.72,.55,.94],.105,0xffba49);
  for (const h of [.25,.56]) haste([.72,h,.94],[.72,h+.04,.94],.13,couro);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color', new T.Float32BufferAttribute(cores,3));
  g.computeVertexNormals();
  return g.rotateY(Math.PI/4);
}

function cupula() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, forceSinglePass: true,
    uniforms: { tempo: { value: 0 }, impacto: { value: 0 }, ataque: { value: 0 }, tinta: { value: new T.Color() } },
    vertexShader: 'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 p;
      uniform float tempo, impacto, ataque;
      uniform vec3 tinta;
      void main(){
        float h = max(0.,p.y);
        float a = atan(p.z,p.x);
        vec2 q = vec2(a*5.72958, asin(min(h,.999))*5.5);
        vec2 s = vec2(1.,1.73205);
        vec2 u = mod(q,s)-.5*s, v = mod(q+.5*s,s)-.5*s;
        vec2 c = abs(dot(u,u)<dot(v,v)?u:v);
        float borda = max(c.x,dot(c,vec2(.5,.866)));
        float favo = smoothstep(.449,.495,borda)*(1.-smoothstep(.6,.97,h));
        float onda = pow(max(0.,cos(14.*h - tempo*2.)),14.);
        float faixa = exp(-34.*h)+.32*exp(-130.*abs(h-.085));
        float runas = pow(abs(cos(8.*a+tempo*.3)),18.)*exp(-12.*h);
        float impactoLocal = impacto*exp(-8.*abs(h-(1.-impacto)*.75));
        float pulso = ataque*exp(-10.*abs(h-ataque));
        float alfa = .019 + faixa*.38 + runas*.42 + onda*.038 + favo*(.10+.14*impacto+.09*ataque);
        gl_FragColor=vec4(mix(tinta,vec3(1.,.87,.7),impacto*.75),alfa+impactoLocal*.22+pulso*.26);
        #include <colorspace_fragment>
      }`
  });
}

export class Acampamentos3d {
  private readonly lonas = new Map<string,T.BufferGeometry>();
  private readonly tecido = new T.MeshStandardMaterial({ color: 0xaaaaaa, vertexColors: true, roughness: .94, side: T.DoubleSide });
  private readonly esfera = new T.SphereGeometry(1,48,18,0,Math.PI*2,0,Math.PI/2);
  private readonly objetos = new Map<string,T.Mesh>();
  constructor(private cena: T.Scene, private altura: (x: number, y: number) => number) {}

  quadro(estado: EstadoJogo, vista: readonly number[], ms: number) {
    const vistos = new Set<string>();
    for (const o of estado.objetos) {
      if ((o.surgeTick ?? 0) > estado.tick) continue;
      const barraca = o.tipo === 'barraca_acampamento';
      const p = o.protecao;
      const impacto = Math.max(0,1-(estado.tick-(o.impactoRunicoTick ?? -1000))/35);
      if (!barraca && (!p || (!p.circulo && !p.selos.length && !impacto))) continue;
      const r = p?.raio ?? 3;
      if (o.x+r+2 < (vista[0] ?? 0)/CELULA_PX || o.y+r+2 < (vista[1] ?? 0)/CELULA_PX ||
          o.x-r-2 > (vista[2] ?? 0)/CELULA_PX || o.y-r-2 > (vista[3] ?? 0)/CELULA_PX) continue;
      vistos.add(o.objetoId);
      let m = this.objetos.get(o.objetoId);
      if (!m) {
        m = barraca ? new T.Mesh(this.geometria(o.lona),this.tecido) : new T.Mesh(this.esfera,cupula());
        m.castShadow = m.receiveShadow = barraca;
        this.objetos.set(o.objetoId,m);
        this.cena.add(m);
      }
      if (barraca) m.geometry = this.geometria(o.lona);
      m.position.set(o.x+.5,this.altura(o.x,o.y),o.y+.5);
      if (m.material instanceof T.ShaderMaterial) {
        m.scale.set(r,Math.min(4,r*.82),r);
        const tipo = p?.selos[0], elemento = tipo && SELOS[tipo].elemento;
        const u = m.material.uniforms;
        if (u.tinta && u.tempo && u.impacto && u.ataque) {
          (u.tinta.value as T.Color).setHex(elemento ? luzDoSelo[elemento] : 0x80caff);
          u.tempo.value = ms/1000;
          u.impacto.value = impacto;
          u.ataque.value = Math.max(0,1-(estado.tick-(o.ataqueRunicoTick ?? -1000))/32);
        }
      }
    }
    for (const [id,m] of this.objetos) if (!vistos.has(id)) {
      this.cena.remove(m);
      if (m.material instanceof T.ShaderMaterial) m.material.dispose();
      this.objetos.delete(id);
    }
  }

  private geometria(lona?: import('../../mundo/barracas').Lona) {
    const chave = lona ? [lona.formato,lona.cor,lona.aberta].join('/') : '';
    let g = this.lonas.get(chave);
    if (!g) { g = modeloBarraca(lona); this.lonas.set(chave,g); }
    return g;
  }

  destruir() {
    for (const m of this.objetos.values()) {
      this.cena.remove(m);
      if (m.material instanceof T.ShaderMaterial) m.material.dispose();
    }
    this.objetos.clear();
    this.esfera.dispose();
    this.tecido.dispose();
    for (const g of this.lonas.values()) g.dispose();
  }
}
