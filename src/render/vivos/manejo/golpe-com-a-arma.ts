// O golpe das skins com a arma delas (26/12/2026, D-248 e D-252): leva o corpo parado à pose do manejo (manejo.ts). O tronco
// gira e se curva, a bacia desce, os pés firmam (ou flutuam), e cada braço se dobra para a mão chegar à arma, com a palma
// nela. A arma aponta para onde a pose manda (no jogo ela andava sempre em pé). Tudo no espaço do corpo.

import * as THREE from 'three';
import { armarCorda, pontoDaCorda } from '../corda-do-arco';
import type { PedidoVivo } from '../classes-vivas';
import { brilhoDoGolpe, instanteDoGolpe, msDoImpacto, pesoDoGolpe, poseNoInstante, suave, type EstiloDeManejo, type V3 } from './manejo';

/** A arma em pé do ator (elenco-vivo.ts `emPe`); `golpe` é o giro dela no corpo enquanto o manejo a leva. */
export interface ArmaEmPe { g: THREE.Object3D; giro: THREE.Quaternion; golpe?: THREE.Quaternion | null }
interface Ator { raiz: THREE.Object3D; esqueleto: THREE.Skeleton; emPe: ArmaEmPe[] }

/** Do pulso ao meio da palma (na medida do esqueleto): a arma passa por ali, não pelo osso do pulso. */
const PALMA = 0.0643;
const Y = new THREE.Vector3(0, 1, 0);
const COLUNA = [['spine_01', 0.3], ['spine_02', 0.35], ['spine_03', 0.35]] as const;
const LADOS = [['r', -1], ['l', 1]] as const;

/**
 * O que acende na arma durante o golpe: o material com `userData.acende` (quantas vezes a luz dele cresce) e a peça com
 * `userData.cresce` (quanto ela aumenta). A luz e o tamanho em repouso ficam guardados aqui.
 */
interface Luzes { materiais: { m: THREE.MeshStandardMaterial; luz: number; vezes: number }[]; pecas: { o: THREE.Object3D; escala: THREE.Vector3; cresce: number }[] }
const luzes = new WeakMap<THREE.Object3D, Luzes>();
function luzesDe(g: THREE.Object3D): Luzes {
  const guardadas = luzes.get(g);
  if (guardadas) return guardadas;
  const l: Luzes = { materiais: [], pecas: [] };
  const vistos = new Set<THREE.Material>();
  g.traverse((o) => {
    if (typeof o.userData.cresce === 'number') l.pecas.push({ o, escala: o.scale.clone(), cresce: o.userData.cresce });
    const m: unknown = o instanceof THREE.Mesh ? o.material : null;
    if (!(m instanceof THREE.MeshStandardMaterial) || typeof m.userData.acende !== 'number' || vistos.has(m)) return;
    vistos.add(m);
    l.materiais.push({ m, luz: m.emissiveIntensity, vezes: m.userData.acende });
  });
  luzes.set(g, l);
  return l;
}
function acender(g: THREE.Object3D, brilho: number): void {
  const l = luzesDe(g);
  for (const { m, luz, vezes } of l.materiais) m.emissiveIntensity = luz * (1 + (vezes - 1) * brilho);
  for (const { o, escala, cresce } of l.pecas) o.scale.copy(escala).multiplyScalar(1 + cresce * brilho);
}

/** O modelo dentro da arma: é ele que some na skin de mãos livres, porque gesto-da-arma.ts religa a arma a cada quadro. */
const modeloDe = (g: THREE.Object3D) => g.children[0] ?? g;

/** Fora do golpe, a arma volta à mão em pé (ou some, na skin de mãos livres). */
export function repousarArma(a: Pick<Ator, 'emPe'>, estilo: EstiloDeManejo | null | undefined): void {
  for (const x of a.emPe) {
    if (estilo?.pecas) modeloDe(x.g).visible = false;
    if (!x.golpe) continue;
    x.golpe = null;
    x.g.position.set(0, 0, 0);
    acender(x.g, 0);
    const corda = x.g.getObjectByName('corda-armada');
    if (corda) armarCorda(corda, null);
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
export function dobrar(a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D, alvo: THREE.Vector3, polo: THREE.Vector3): void {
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

/** Fecha a mão na arma: os dedos atravessados nela e o indicador do lado da ponta. Devolve para onde vão os dedos. */
export function empunhar(mao: THREE.Object3D, antebraco: THREE.Vector3, eixo: THREE.Vector3, dentro: THREE.Vector3): THREE.Vector3 {
  const dedos = antebraco.clone().addScaledVector(eixo, -antebraco.dot(eixo));
  // Com o antebraço na linha da arma, os dedos a abraçam por dentro.
  dedos.addScaledVector(dentro.clone().addScaledVector(eixo, -dentro.dot(eixo)), Math.max(0, 0.6 - dedos.length())).normalize();
  // No osso da mão, os dedos vão em +y e o indicador fica em +z.
  porNoMundo(mao, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dedos.clone().cross(eixo), dedos, eixo)));
  return dedos;
}

/** O giro da arma no corpo: a ponta no `eixo` e o lado que corta no `fio`. */
function giroDaArma(eixo: V3, fio: V3, rolagem: number | undefined): THREE.Quaternion {
  const y = new THREE.Vector3(...eixo);
  if (rolagem !== undefined) return new THREE.Quaternion().setFromUnitVectors(Y, y).multiply(new THREE.Quaternion().setFromAxisAngle(Y, rolagem));
  const x = new THREE.Vector3(...fio);
  x.addScaledVector(y, -x.dot(y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

/** Leva o ator, já na pose parada (ou no passo, com `andando`), à pose do golpe. */
export function golpearComArma(a: Ator, p: PedidoVivo, estilo: EstiloDeManejo, classe: string, andando: boolean): void {
  const arma = a.emPe[0], osso = (n: string) => a.esqueleto.getBoneByName(n);
  const bacia = osso('pelvis'), maoDireita = osso('hand_r');
  if (!p.manejo || !arma || !bacia?.parent || !maoDireita) return;
  const k = instanteDoGolpe(p, classe), peso = pesoDoGolpe(k), alvo = poseNoInstante(estilo.poses[p.manejo], k);
  // As contas são no corpo sem o afinamento da skin (a largura): ele entortaria os giros. A escala volta no fim.
  const afinada = a.raiz.scale.clone();
  a.raiz.scale.setScalar(afinada.y);
  a.raiz.updateMatrixWorld(true);
  const corpo = a.raiz.getWorldQuaternion(new THREE.Quaternion()), chao = mundo(a.raiz);
  /** O tamanho do corpo no mundo, a medida das poses nele e a da palma. */
  const tamanho = a.raiz.getWorldScale(new THREE.Vector3()).y, escala = tamanho / estilo.unidade, palmaNoMundo = PALMA * tamanho;
  const direcao = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(corpo);
  const ponto = ([x, y, z]: V3) => direcao(x, y, z).multiplyScalar(escala).add(chao);
  const mexidos = a.esqueleto.bones.filter((b) => /^(pelvis|spine|neck|thigh|calf|foot|upperarm|lowerarm|hand)/i.test(b.name)).map((b) => ({ b, q: b.quaternion.clone() }));
  const baciaAntes = bacia.position.clone();

  const pes = LADOS.map(([s, lado]) => {
    const pe = osso(`foot_${s}`);
    return pe && { s, lado, onde: mundo(pe), giro: pe.getWorldQuaternion(new THREE.Quaternion()), avanco: s === 'r' ? alvo.peDireito : alvo.peEsquerdo };
  });
  const desvio = direcao(...alvo.bacia).multiplyScalar(escala);
  bacia.position.copy(bacia.parent.worldToLocal(mundo(bacia).add(desvio)));
  bacia.updateMatrixWorld(true);
  // Andando, as pernas seguem o passo; parado, os pés firmam no chão enquanto a bacia desce. No ar, eles vão com ela.
  if (!andando) for (const pe of pes) {
    const [coxa, canela, tornozelo] = pe ? [osso(`thigh_${pe.s}`), osso(`calf_${pe.s}`), osso(`foot_${pe.s}`)] : [];
    if (!pe || !coxa || !canela || !tornozelo) continue;
    if (estilo.noAr) pe.onde.addScaledVector(desvio, 0.75);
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

  const eixo = direcao(...alvo.eixo), palma = ponto(alvo.mao), aponta = giroDaArma(alvo.eixo, alvo.fio, estilo.rolagem);
  // De onde a palma pega até a origem do modelo: a pega ao longo da arma e o punho fora do cabo.
  const daPegaAOrigem = direcao(...alvo.eixo).multiplyScalar(-alvo.pega * escala);
  const tamanhoDaArma = modeloDe(arma.g).getWorldScale(new THREE.Vector3()).y;
  if (estilo.punho) daPegaAOrigem.addScaledVector(new THREE.Vector3(...estilo.punho).applyQuaternion(aponta).applyQuaternion(corpo), -tamanhoDaArma);
  const naEsquerda = ponto(alvo.livre).lerp(palma.clone().addScaledVector(eixo, alvo.naVara * escala), alvo.apoio);
  // A corda do arco: a esquerda a segura até o impacto e a solta; a corda volta tremendo sozinha.
  const modo = estilo.corda?.[p.manejo], corda = modo ? arma.g.getObjectByName('corda-armada') : undefined;
  let naCorda = 0;
  if (corda && modo) {
    const solta = msDoImpacto(p, k);
    armarCorda(corda, { encaixe: Math.min(1, k / 0.5), puxada: alvo.puxada, soltaMs: solta });
    const flecha = corda.getObjectByName('flecha-na-corda');
    if (flecha && modo === 'corda') flecha.visible = false;
    naCorda = solta === null ? 1 : 1 - suave((k - 2) / 0.6);
    const nela = pontoDaCorda(corda, alvo.puxada).applyQuaternion(aponta).applyQuaternion(corpo).multiplyScalar(tamanhoDaArma).add(palma).add(daPegaAOrigem);
    naEsquerda.lerp(nela, naCorda);
  }
  for (const [s, lado] of LADOS) {
    const [braco, antebraco, mao] = [osso(`upperarm_${s}`), osso(`lowerarm_${s}`), osso(`hand_${s}`)];
    if (!braco || !antebraco || !mao) continue;
    const direita = s === 'r', onde = direita ? palma : naEsquerda, segura = direita ? 1 - alvo.solta : Math.max(alvo.apoio, naCorda), solta = mao.quaternion.clone();
    // O cotovelo cai para fora e um pouco para trás. O pulso depende de como a mão fecha: duas passadas bastam.
    const polo = direita ? direcao(-0.75, -0.8, -0.35) : direcao(...alvo.cotovelo);
    let dedos = new THREE.Vector3();
    for (let i = 0; i < 2; i++) {
      dobrar(braco, antebraco, mao, onde.clone().addScaledVector(dedos, -palmaNoMundo), polo);
      dedos = empunhar(mao, mundo(mao).sub(mundo(antebraco)).normalize(), eixo, direcao(-lado, 0, 0)).multiplyScalar(segura);
    }
    if (segura < 1) { mao.quaternion.slerpQuaternions(solta, mao.quaternion.clone(), segura); mao.updateMatrixWorld(true); }
  }

  // Onde a arma fica em relação à mão da pose cheia: na palma, na pega dela, ou solta no ar.
  const origem = palma.add(daPegaAOrigem).lerp(ponto(alvo.flutua), alvo.solta);
  maoDireita.updateMatrixWorld(true);
  const naMao = maoDireita.worldToLocal(origem);
  for (const { b, q: antes } of mexidos) b.quaternion.slerpQuaternions(antes, b.quaternion.clone(), peso);
  bacia.position.lerpVectors(baciaAntes, bacia.position.clone(), peso);
  a.raiz.scale.copy(afinada);
  a.raiz.updateMatrixWorld(true);
  // O giro no corpo quem aplica é `endireitar` (elenco-vivo.ts).
  arma.golpe = arma.giro.clone().slerp(aponta, peso);
  arma.g.position.copy(naMao).multiplyScalar(peso);
  acender(arma.g, brilhoDoGolpe(k));
  if (estilo.pecas) {
    const modelo = modeloDe(arma.g);
    modelo.visible = peso > 0.02;
    for (const x of modelo.children) {
      // O que se lança sai da mão no impacto.
      x.visible = x.name === estilo.pecas[p.manejo] && !(p.manejo === 'lancar' && k >= 2);
      // A peça cresce na mão enquanto o golpe se arma e some do mesmo jeito.
      if (x.visible) x.scale.setScalar(Math.max(0.05, suave(peso * 1.6)));
    }
  }
}
