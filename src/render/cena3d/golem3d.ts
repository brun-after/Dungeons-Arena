import * as THREE from 'three';

// Seções da malha (altura, raio, desvio, cor, opacidade). A luz se perde
// gradualmente no véu das pernas e na ponta da chama em vez de cortar a peça.
type Secao = [number, number, number, number, number];
function perfil(secoes: Secao[]) {
  const pos: number[] = [], cores: number[] = [], indices: number[] = [];
  const cor = new THREE.Color();
  const n = 6;
  for (const [j,[y,r,x,tinta,alfa]] of secoes.entries()) {
    cor.setHex(tinta);
    for (let i=0; i<n; i++) {
      const a = i*Math.PI*2/n, k = j*n+i, vizinho = j*n+(i+1)%n;
      pos.push(x+r*Math.cos(a),y,r*Math.sin(a));
      const f = i%2 ? .72 : 1;
      cores.push(cor.r*f,cor.g*f,cor.b*f,alfa);
      if (j) indices.push(k-n,k,vizinho-n,vizinho-n,k,vizinho);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(cores,4));
  geo.setIndex(indices);
  return geo;
}

export const labareda = () => perfil([
  [-1,0,0,0xff6a04,0], [-.58,1,0,0xff5305,.93], [-.22,.84,.09,0xffc933,1],
  [.19,.63,-.21,0xff8b0a,.98], [.56,.33,.08,0xff5000,.82], [1,0,.3,0xff2500,0],
]);
export const estalactite = () => perfil([
  [-1,0,0,0xffffff,.91], [.12,.68,0,0xb4f1ff,.96], [.63,1,0,0x6fb8f5,1],
  [.85,.83,0,0x4988ca,.99], [1,0,0,0x204761,1],
]);
export const veu = () => perfil([
  [-1,.61,0,0xffffff,0], [-.56,.87,0,0xfff8d2,.07], [.35,1,0,0xffffff,.32],
  [.88,.78,0,0xffffff,.51], [1,0,0,0xffde98,.49],
]);
