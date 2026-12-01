import * as THREE from 'three';

const membros = ['upperarm', 'lowerarm', 'hand'];
interface Junta {
  osso: THREE.Bone;
  repouso: THREE.Quaternion;
  alvo: THREE.Quaternion;
}
interface Referencia { peito: Junta; pares: [Junta,Junta][] }
const referencias = new WeakMap<THREE.Skeleton,Referencia | null>();
function preparar(esqueleto: THREE.Skeleton): Referencia | null {
  const junta = (nome: string): Junta | undefined => {
    const i = esqueleto.bones.findIndex(b => b.name === nome);
    const osso = esqueleto.bones[i], inversa = esqueleto.boneInverses[i];
    if (!osso || !inversa) return;
    const repouso = new THREE.Quaternion();
    inversa.clone().invert().decompose(new THREE.Vector3(),repouso,new THREE.Vector3());
    return {osso,repouso,alvo:new THREE.Quaternion()};
  };
  const peito = junta('spine_03');
  if (!peito) return null;
  const pares: [Junta,Junta][] = [];
  for (const nome of membros) {
    const l = junta(nome+'_l'), r = junta(nome+'_r');
    if (l && r) pares.push([l,r]);
  }
  return {peito,pares};
}

const paraRepouso = new THREE.Quaternion(), paraPose = new THREE.Quaternion(), q = new THREE.Quaternion();
// Os clipes do rig atacam com a direita. Refletimos o deslocamento de cada junta no
// referencial do tórax, preservando os eixos de repouso próprios de cada ombro e punho.
export function espelharBracos(esqueleto: THREE.Skeleton): void {
  if (!referencias.has(esqueleto)) referencias.set(esqueleto,preparar(esqueleto));
  const ref = referencias.get(esqueleto);
  if (!ref) return;
  ref.peito.osso.getWorldQuaternion(q);
  paraRepouso.copy(ref.peito.repouso).multiply(q.invert());
  paraPose.copy(paraRepouso).invert();
  function refletir(origem: Junta, destino: Junta) {
    origem.osso.getWorldQuaternion(q).premultiply(paraRepouso);
    destino.alvo.copy(origem.repouso).invert().premultiply(q);
    destino.alvo.y *= -1;
    destino.alvo.z *= -1;
    destino.alvo.multiply(destino.repouso).premultiply(paraPose);
  }
  for (const [l,r] of ref.pares) { refletir(r,l); refletir(l,r); }
  for (const par of ref.pares) for (const j of par) {
    j.osso.parent?.getWorldQuaternion(q);
    j.osso.quaternion.copy(q.invert()).multiply(j.alvo);
  }
}
