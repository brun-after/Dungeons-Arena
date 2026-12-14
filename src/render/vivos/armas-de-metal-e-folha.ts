import * as THREE from 'three';
import type { Kit } from './armas3d';
import { CORDA_EM_REPOUSO } from './corda-do-arco';

// Secções em losango: cada face recebe a luz de forma distinta no giro do golpe.
function laminaFacetada(k: Kit, forma: (t: number) => [number, number, number], material: THREE.Material): void {
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, [x, y, raio] = forma(t);
    for (const [dx, dz] of [[-1, 0], [0, 0.28], [1, 0], [0, -0.28]] as const) {
      pos.push(x + dx * raio, y, dz * raio);
      uv.push((dx + 1) / 2, t);
    }
    if (!i) continue;
    for (let j = 0; j < 4; j++) {
      const b = i*4+j, d = i*4+(j+1)%4;
      indices.push(b-4,d-4,b, d-4,d,b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const faces = geo.toNonIndexed();
  faces.computeVertexNormals();
  k.add(new THREE.Mesh(faces, material));
}

export function montanteOndulado(k: Kit): void {
  k.cabo(-0.165, 0.043, 0.017);
  k.pomo(-0.175, 0.026);
  for (const s of [-1, 1]) {
    k.perfil([[0,0.039],[s*0.072,0.036],[s*0.149,0.079],[s*0.166,0.064],[s*0.154,0.041],[s*0.145,0.057],[s*0.075,0.019],[0,0.018]], 0.016, k.enfeite());
  }
  laminaFacetada(k, t => [
    0.021*Math.sin(t*Math.PI*6)*Math.sin(Math.PI*t), 0.046+t*0.78,
    0.034*(1-0.4*t)*Math.min(1,(1-t)*7)+0.0003,
  ], k.mat(0xbab6aa,{metalness:0.61,roughness:0.33}));
  if (k.n >= 3) k.bola(0.015, k.brilho(), 0, 0.044, 0.016);
  k.runas(0.067, 0.17, 0.013);
}

export function sabreDeCesta(k: Kit): void {
  k.cabo(-0.102,0.037,0.016);
  const latao = k.mat(0xb8924c,{metalness:0.59,roughness:0.38});
  k.bola(0.021,latao,0,-0.112);
  // Arcos de latão passam ao redor dos dedos e se encontram junto ao pomo.
  for (let i = -2; i <= 2; i++) {
    const a = i*0.54;
    const pontos = Array.from({length:13}, (_,j) => {
      const t=j/12, r=0.078*Math.sin(t*Math.PI);
      return new THREE.Vector3(r*Math.cos(a), -0.11+t*0.152, r*Math.sin(a));
    });
    k.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos),12,0.0055,5,false),latao));
  }
  k.cil(0.038,0.028,0.045,latao,0,0,0.045);
  if (k.n >= 3) k.bola(0.014,k.brilho(),0.008,-0.111,0.009);
  laminaFacetada(k,t=>[0.146*t*t,0.045+0.57*t,0.023*(1+0.33*t)*Math.min(1,(1-t)*5)+0.0003],
    k.mat(0xb1b0a8,{metalness:0.57,roughness:0.31}));
}

export function arcoDeRamos(k: Kit): void {
  k.cabo(-0.06,0.06,0.016);
  const casca=k.mat(0x695037,{roughness:0.79}), folha=k.mat(0x637348,{roughness:0.72});
  for (const lado of [-1,1]) {
    const ramo=new THREE.CatmullRomCurve3([
      new THREE.Vector3(0,lado*0.048,0),new THREE.Vector3(0.013,lado*0.123,0.002),
      new THREE.Vector3(-0.024,lado*0.22,-0.008),new THREE.Vector3(-0.105,lado*0.33,0),
      new THREE.Vector3(-0.115,lado*0.407,0),
    ]);
    const geo=new THREE.TubeGeometry(ramo,20,0.021,9,false), pos=geo.getAttribute('position');
    const ponto=new THREE.Vector3();
    for(let i=0;i<=20;i++){
      const centro=ramo.getPointAt(i/20);
      for(let j=0;j<=9;j++){
        const n=i*10+j;
        ponto.fromBufferAttribute(pos,n).sub(centro).multiplyScalar(1-i/25).add(centro);
        pos.setXYZ(n,ponto.x,ponto.y,ponto.z);
      }
    }
    geo.computeVertexNormals();
    k.add(new THREE.Mesh(geo,casca));
    for(let i=0;i<5;i++){
      const p=ramo.getPointAt(0.19+i*0.133), s=i%2===0?1:-1;
      const f=k.perfil([[0,0],[s*0.023,lado*0.009],[s*0.044,lado*0.061],[s*0.015,lado*0.044]],0.006,folha);
      f.position.copy(p); f.rotation.y=s*0.34;
    }
    const broto=k.bola(0.014,k.enfeite(),0,lado*0.065,0);
    broto.scale.set(1.21,0.76,1.21);
  }
  k.cil(0.002,-0.407,0.407,k.mat(0xbfb69b),-0.115).name = CORDA_EM_REPOUSO;
  if(k.n>=3) k.bola(0.012,k.brilho(0x83ac70,0.28),0.014,0.095,0.015);
}
