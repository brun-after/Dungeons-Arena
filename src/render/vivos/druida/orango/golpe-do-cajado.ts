// O golpe com o cajado do Orango em humano (26/12/2026, D-248): leva o corpo parado à pose do manejo (manejo.ts). O tronco
// gira e se curva, a bacia desce, os pés firmam, e cada braço se dobra para a mão chegar ao cajado, com a palma nele. O
// cajado aponta para onde a pose manda (no jogo ele andava sempre em pé). Tudo no espaço do corpo, em células.

import * as THREE from 'three';
import { brilhoDoCajado, instanteDoCajado, pesoDoCajado, poseNoInstante } from './manejo';
import type { PedidoVivo } from '../../classes-vivas';

/** A arma em pé do ator (elenco-vivo.ts `emPe`); `golpe` é o giro dela no corpo enquanto o manejo a leva. */
export interface CajadoEmPe { g: THREE.Object3D; giro: THREE.Quaternion; golpe?: THREE.Quaternion | null }
interface Ator { raiz: THREE.Object3D; esqueleto: THREE.Skeleton; emPe: CajadoEmPe[] }

/** Do pulso ao meio da palma (células): o cajado passa por ali, não pelo osso do pulso. */
const PALMA = 0.055;
/** A escala da raiz com que as poses foram medidas (o Orango no tamanho do jogo). */
const ESCALA_DAS_POSES = 0.8559;
/** Quanto o cristal acende e cresce no golpe. */
const ACESO = 1.15, CRESCE = 0.35;
const Y = new THREE.Vector3(0, 1, 0);
const COLUNA = [['spine_01', 0.3], ['spine_02', 0.35], ['spine_03', 0.35]] as const;
const LADOS = [['r', -1], ['l', 1]] as const;

/** O cristal do cajado, que acende no golpe, e a luz dele em repouso. */
interface Cristal { malha: THREE.Object3D; material: THREE.MeshStandardMaterial; luz: number; escala: THREE.Vector3 }
const cristais = new WeakMap<THREE.Object3D, Cristal | null>();
const NOME_DO_CRISTAL = 'cristal-do-orango';
function cristalDe(g: THREE.Object3D): Cristal | null {
  let c = cristais.get(g);
  if (c === undefined) {
    const m = g.getObjectByName(NOME_DO_CRISTAL);
    const material: unknown = m instanceof THREE.Mesh ? m.material : null;
    c = m && material instanceof THREE.MeshStandardMaterial ? { malha: m, material, luz: material.emissiveIntensity, escala: m.scale.clone() } : null;
    cristais.set(g, c);
  }
  return c;
}
function acender(g: THREE.Object3D, brilho: number): void {
  const c = cristalDe(g);
  if (!c) return;
  c.material.emissiveIntensity = c.luz * (1 + (ACESO - 1) * brilho);
  c.malha.scale.copy(c.escala).multiplyScalar(1 + CRESCE * brilho);
}

/** Fora do golpe, o cajado volta à mão em pé. */
export function repousarCajado(a: Pick<Ator, 'emPe'>): void {
  for (const x of a.emPe) {
    if (!x.golpe) continue;
    x.golpe = null;
    x.g.position.set(0, 0, 0);
    acender(x.g, 0);
  }
}

const mundo = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
/** Põe o osso com o giro `q` no mundo. */
function porNoMundo(osso: THREE.Object3D, q: THREE.Quaternion): void {
  if (osso.parent) osso.quaternion.copy(osso.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
  osso.updateMatrixWorld(true);
}
const girar = (osso: THREE.Object3D, giro: THREE.Quaternion) => { porNoMundo(osso, giro.clone().multiply(osso.getWorldQuaternion(new THREE.Quaternion()))); };

/** Dobra o membro `a`-`b`-`c` até `c` chegar em `alvo` (ou o mais perto que der), com o cotovelo ou o joelho para `polo`. */
function dobrar(a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D, alvo: THREE.Vector3, polo: THREE.Vector3): void {
  const pa = mundo(a), pb = mundo(b), pc = mundo(c);
  const cima = pa.distanceTo(pb), baixo = pb.distanceTo(pc);
  const rumo = alvo.clone().sub(pa), longe = rumo.length();
  const d = Math.min((cima + baixo) * 0.995, Math.max(Math.abs(cima - baixo) * 1.05, longe));
  rumo.divideScalar(longe || 1);
  const lado = polo.clone().addScaledVector(rumo, -polo.dot(rumo)).normalize();
  const cos = Math.min(1, Math.max(-1, (cima * cima + d * d - baixo * baixo) / (2 * cima * d)));
  const meio = pa.clone().addScaledVector(rumo, cima * cos).addScaledVector(lado, cima * Math.sqrt(1 - cos * cos));
  const q = new THREE.Quaternion();
  girar(a, q.setFromUnitVectors(pb.sub(pa).normalize(), meio.clone().sub(pa).normalize()));
  const cotovelo = mundo(b);
  girar(b, q.setFromUnitVectors(mundo(c).sub(cotovelo).normalize(), pa.addScaledVector(rumo, d).sub(cotovelo).normalize()));
}

/** Fecha a mão no cajado: os dedos atravessados nele e o indicador do lado do cristal. Devolve para onde vão os dedos. */
function empunhar(mao: THREE.Object3D, antebraco: THREE.Vector3, eixo: THREE.Vector3, dentro: THREE.Vector3): THREE.Vector3 {
  const dedos = antebraco.clone().addScaledVector(eixo, -antebraco.dot(eixo));
  // Com o antebraço na linha do cajado, os dedos o abraçam por dentro.
  dedos.addScaledVector(dentro.clone().addScaledVector(eixo, -dentro.dot(eixo)), Math.max(0, 0.6 - dedos.length())).normalize();
  // No osso da mão, os dedos vão em +y e o indicador fica em +z.
  porNoMundo(mao, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dedos.clone().cross(eixo), dedos, eixo)));
  return dedos;
}

/** Leva o ator, já na pose parada (ou no passo, com `andando`), à pose do golpe. */
export function golpearComCajado(a: Ator, p: PedidoVivo, andando: boolean): void {
  const cajado = a.emPe[0], osso = (n: string) => a.esqueleto.getBoneByName(n);
  const bacia = osso('pelvis'), maoDireita = osso('hand_r');
  if (!p.manejo || !cajado || !bacia?.parent || !maoDireita) return;
  const k = instanteDoCajado(p), peso = pesoDoCajado(k), alvo = poseNoInstante(p.manejo, k);
  a.raiz.updateMatrixWorld(true);
  const corpo = a.raiz.getWorldQuaternion(new THREE.Quaternion()), chao = mundo(a.raiz), escala = a.raiz.getWorldScale(new THREE.Vector3()).x / ESCALA_DAS_POSES;
  const direcao = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(corpo);
  const ponto = ([x, y, z]: readonly [number, number, number]) => direcao(x, y, z).multiplyScalar(escala).add(chao);
  const mexidos = a.esqueleto.bones.filter((b) => /^(pelvis|spine|neck|thigh|calf|foot|upperarm|lowerarm|hand)/i.test(b.name)).map((b) => ({ b, q: b.quaternion.clone() }));
  const baciaAntes = bacia.position.clone();

  const pes = LADOS.map(([s, lado]) => {
    const pe = osso(`foot_${s}`);
    return pe && { s, lado, onde: mundo(pe), giro: pe.getWorldQuaternion(new THREE.Quaternion()), avanco: s === 'r' ? alvo.peDireito : alvo.peEsquerdo };
  });
  bacia.position.copy(bacia.parent.worldToLocal(mundo(bacia).add(direcao(...alvo.bacia).multiplyScalar(escala))));
  bacia.updateMatrixWorld(true);
  // Andando, as pernas seguem o passo; parado, os pés firmam no chão enquanto a bacia desce.
  if (!andando) for (const pe of pes) {
    const [coxa, canela, tornozelo] = pe ? [osso(`thigh_${pe.s}`), osso(`calf_${pe.s}`), osso(`foot_${pe.s}`)] : [];
    if (!pe || !coxa || !canela || !tornozelo) continue;
    dobrar(coxa, canela, tornozelo, pe.onde.addScaledVector(direcao(0, 0, 1), pe.avanco * escala), direcao(pe.lado * 0.45, 0, 1));
    porNoMundo(tornozelo, pe.giro);
  }
  const lateral = direcao(1, 0, 0), alto = direcao(0, 1, 0), q = new THREE.Quaternion();
  for (const [nome, parte] of COLUNA) {
    const o = osso(nome);
    if (o) girar(o, q.setFromAxisAngle(alto, alvo.giro * parte).multiply(new THREE.Quaternion().setFromAxisAngle(lateral, alvo.curva * parte)));
  }
  // A cabeça continua olhando para o alvo.
  const pescoco = osso('neck_01');
  if (pescoco) girar(pescoco, q.setFromAxisAngle(lateral, -alvo.curva * 0.7).multiply(new THREE.Quaternion().setFromAxisAngle(alto, -alvo.giro * 0.85)));

  const eixo = direcao(...alvo.eixo), palma = ponto(alvo.mao);
  const naEsquerda = ponto(alvo.livre).lerp(palma.clone().addScaledVector(eixo, alvo.naVara * escala), alvo.apoio);
  for (const [s, lado] of LADOS) {
    const [braco, antebraco, mao] = [osso(`upperarm_${s}`), osso(`lowerarm_${s}`), osso(`hand_${s}`)];
    if (!braco || !antebraco || !mao) continue;
    const onde = s === 'r' ? palma : naEsquerda, segura = s === 'r' ? 1 : alvo.apoio, solta = mao.quaternion.clone();
    // O cotovelo cai para fora e um pouco para trás. O pulso depende de como a mão fecha: duas passadas bastam.
    let dedos = new THREE.Vector3();
    for (let i = 0; i < 2; i++) {
      dobrar(braco, antebraco, mao, onde.clone().addScaledVector(dedos, -PALMA * escala), direcao(lado * 0.75, -0.8, -0.35));
      dedos = empunhar(mao, mundo(mao).sub(mundo(antebraco)).normalize(), eixo, direcao(-lado, 0, 0)).multiplyScalar(segura);
    }
    if (segura < 1) { mao.quaternion.slerpQuaternions(solta, mao.quaternion.clone(), segura); mao.updateMatrixWorld(true); }
  }

  for (const { b, q: antes } of mexidos) b.quaternion.slerpQuaternions(antes, b.quaternion.clone(), peso);
  bacia.position.lerpVectors(baciaAntes, bacia.position.clone(), peso);
  a.raiz.updateMatrixWorld(true);
  // O cajado: o giro no corpo (quem o aplica é `endireitar`) e a palma no lugar do pulso.
  const aponta = new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(...alvo.eixo)).multiply(new THREE.Quaternion().setFromAxisAngle(Y, 0.4));
  cajado.golpe = cajado.giro.clone().slerp(aponta, peso);
  cajado.g.position.set(0, (PALMA * escala * peso) / maoDireita.getWorldScale(new THREE.Vector3()).x, 0);
  acender(cajado.g, brilhoDoCajado(k));
}
