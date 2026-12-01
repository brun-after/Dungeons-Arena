import * as THREE from 'three';

/** Os dois segmentos têm geometria constante. Cada instância ajusta só suas transformações. */
export function montarCorda(arco: THREE.Group, besta: boolean) {
  const caixa=new THREE.Box3().setFromObject(arco);
  const meio=caixa.getCenter(new THREE.Vector3()), tamanho=caixa.getSize(new THREE.Vector3());
  const corda=new THREE.Group();
  corda.name='corda-armada';
  const comprimento=besta?0.29:Math.min(0.53,tamanho.y*0.73);
  const madeira=new THREE.MeshStandardMaterial({color:0xb99065,roughness:0.81});
  const metal=new THREE.MeshStandardMaterial({color:0xcacbd0,metalness:0.25,roughness:0.40});
  const flecha=new THREE.Group();
  const haste=new THREE.Mesh(new THREE.CylinderGeometry(0.005,0.005,comprimento,6),madeira);
  haste.rotation.z=-Math.PI/2;
  haste.position.x=comprimento/2;
  const ponta=new THREE.Mesh(new THREE.ConeGeometry(0.018,0.058,4),metal);
  ponta.rotation.z=-Math.PI/2; ponta.position.x=comprimento;
  flecha.add(haste,ponta);
  corda.add(flecha);
  const fibra=new THREE.MeshStandardMaterial({color:0xcbbb9e,roughness:0.92});
  const segmento=new THREE.CylinderGeometry(0.0035,0.0035,1,5);
  for(const lado of [-1,1]) {
    const fio=new THREE.Mesh(segmento,fibra);
    const ponta=besta ? [meio.x+0.04,meio.y,lado*tamanho.x*0.40] :
      [meio.x-tamanho.x*0.20,meio.y+lado*tamanho.y*0.465,0.003];
    fio.userData.ponta=ponta;
    corda.add(fio);
  }
  corda.userData.recuo=besta?0.12:comprimento*0.72;
  corda.visible=false;
  arco.add(corda);
}
const inicio=new THREE.Vector3(), fim=new THREE.Vector3(), eixo=new THREE.Vector3(0,1,0);
export function puxarCorda(corda: THREE.Object3D, t: number | null) {
  corda.visible=t!==null;
  if(t===null) return;
  inicio.set(-0.06-(corda.userData.recuo as number)*t,0.015,0.016);
  corda.children[0]?.position.copy(inicio);
  for(const fio of corda.children.slice(1)) {
    fim.fromArray(fio.userData.ponta as number[]).sub(inicio);
    fio.position.copy(inicio).addScaledVector(fim,0.5);
    fio.scale.y=fim.length();
    fio.quaternion.setFromUnitVectors(eixo,fim.normalize());
  }
}
