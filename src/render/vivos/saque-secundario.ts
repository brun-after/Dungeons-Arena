import * as THREE from 'three';
import type { PedidoVivo } from './palco-vivo';

export interface Bainha {
  arma: THREE.Object3D;
  suporte: THREE.Object3D;
  pega: THREE.Quaternion;
  anterior: number;
  instante: number;
}

export function montarBainha(arma: THREE.Object3D, espinha: THREE.Bone, repousoInverso: THREE.Matrix4, centro: THREE.Vector3, caboParaCima: boolean): Bainha {
  // A sela é especificada no referencial do personagem em repouso e passa a acompanhar o tórax.
  const costas = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, Math.PI, (caboParaCima ? Math.PI : 0)-0.54));
  const pos = new THREE.Vector3().setFromMatrixPosition(repousoInverso.clone().invert());
  pos.add(new THREE.Vector3(0.015, -0.092, -0.155)).sub(centro.applyQuaternion(costas));
  const local = repousoInverso.clone().multiply(new THREE.Matrix4().compose(pos, costas, new THREE.Vector3(1,1,1)));
  const suporte = new THREE.Object3D();
  local.decompose(suporte.position, suporte.quaternion, suporte.scale);
  espinha.add(suporte);
  return { arma, suporte, pega:arma.quaternion.clone(), anterior:0, instante:0 };
}

export function faseDoSaque(golpe: PedidoVivo['golpe'], atacando: boolean): number {
  if (!atacando || !golpe?.esquerda) return 0;
  const t = golpe.desdeMs;
  const valor = t === null ? Math.min(1, (golpe.preparo ?? 0)/0.30)
    : Math.min(golpe.comPreparo ? 1 : t/90, 1-Math.max(0,t-165)/190);
  const u = THREE.MathUtils.clamp(valor,0,1);
  return u*u*(3-2*u);
}

const ponto = new THREE.Vector3(), rotacao = new THREE.Quaternion(), pai = new THREE.Quaternion();
export function posarSaque(b: Bainha, pedido: PedidoVivo, atacando: boolean): void {
  const mao = b.arma.parent;
  if (!mao) return;
  const agora = performance.now();
  const alvo = faseDoSaque(pedido.golpe, atacando);
  // Se o clipe termina ou é interrompido, ainda há tempo para guardar a arma.
  const uso = Math.max(alvo, b.anterior - Math.max(0, agora-b.instante)/165);
  b.anterior = uso;
  b.instante = agora;
  const naMao = b.arma.quaternion;
  mao.worldToLocal(b.suporte.getWorldPosition(ponto));
  b.arma.position.copy(ponto).multiplyScalar(1-uso);
  // O cabo descreve um arco por fora do ombro.
  if (uso > 0 && uso < 1) {
    // Converta a subida no eixo vertical do mundo para o referencial animado da mão.
    const alto = mao.getWorldPosition(ponto);
    alto.y += Math.sin(Math.PI*uso)*0.075;
    b.arma.position.add(mao.worldToLocal(alto));
  }
  b.suporte.getWorldQuaternion(rotacao);
  mao.getWorldQuaternion(pai);
  rotacao.premultiply(pai.invert());
  naMao.slerp(rotacao, 1-uso);
}
