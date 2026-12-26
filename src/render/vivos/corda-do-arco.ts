import * as THREE from 'three';

// 14/12/2026: o tiro do arco em três tempos. A flecha sai da aljava e encaixa na corda, a corda é puxada com a flecha
// até o rosto e, na soltura, a flecha some (o projétil voa no jogo) e a corda volta tremendo até parar. Enquanto a
// corda armada aparece, a corda reta do modelo (`CORDA_EM_REPOUSO`) se esconde, para não haver corda dupla.
// As pontas da corda saem da própria corda reta, depois que a forma do desenho entortou o arco.

/** O nome da corda reta do arco e da besta nos modelos 3D (armas3d.ts, armas-de-metal-e-folha.ts, skin-arco.ts). */
export const CORDA_EM_REPOUSO = 'corda-em-repouso';

/** Onde o tiro está: o encaixe da flecha (0 a 1), a puxada (0 a 1) e quanto tempo faz que soltou. */
export interface FaseDoArco {
  encaixe: number;
  puxada: number;
  soltaMs: number | null;
}

/** Quanto a corda treme depois de soltar. */
const TREMOR_MS = 260;

type Trio = [number, number, number];
interface DadosDaCorda {
  a: Trio;
  b: Trio;
  meio: Trio;
  frente: Trio;
  recuo: number;
}

/** As pontas da corda reta no espaço do arco: os vértices dos extremos ao longo do eixo da corda. */
function pontasDaCorda(arco: THREE.Group, eixo: 0 | 1): [THREE.Vector3, THREE.Vector3] | null {
  const reta = arco.getObjectByName(CORDA_EM_REPOUSO);
  if (!(reta instanceof THREE.Mesh)) return null;
  const pos = (reta.geometry as THREE.BufferGeometry).getAttribute('position');
  const paraOArco = arco.matrixWorld.clone().invert().multiply(reta.matrixWorld);
  const v = new THREE.Vector3();
  let menor: THREE.Vector3 | null = null, maior: THREE.Vector3 | null = null;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(paraOArco);
    if (!menor || v.getComponent(eixo) < menor.getComponent(eixo)) menor = v.clone();
    if (!maior || v.getComponent(eixo) > maior.getComponent(eixo)) maior = v.clone();
  }
  return menor && maior ? [menor, maior] : null;
}

/** Os dois segmentos e a flecha têm geometria constante. Cada instância ajusta só as transformações. `daFlecha` é o tamanho dela e
 *  `feitaDe`, o material de cada parte (sem ele, madeira, aço e pena). */
export function montarCorda(arco: THREE.Group, besta: boolean, daFlecha?: number, feitaDe?: Record<'haste' | 'ponta' | 'pena' | 'fibra', THREE.Material>): void {
  arco.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(arco);
  const centro = caixa.getCenter(new THREE.Vector3()), tamanho = caixa.getSize(new THREE.Vector3());
  // O arco atira para +x (a corda em x = 0, o punho na barriga); a besta, para +y (a corda atravessa a coronha).
  const pontas = pontasDaCorda(arco, besta ? 0 : 1) ?? (besta
    ? [new THREE.Vector3(centro.x - tamanho.x * 0.4, centro.y, 0), new THREE.Vector3(centro.x + tamanho.x * 0.4, centro.y, 0)]
    : [new THREE.Vector3(0, centro.y - tamanho.y * 0.465, 0), new THREE.Vector3(0, centro.y + tamanho.y * 0.465, 0)]);
  const [a, b] = pontas;
  const meio = a.clone().add(b).multiplyScalar(0.5);
  const comprimento = daFlecha ?? (besta ? 0.29 : Math.min(0.53, a.distanceTo(b) * 0.73));
  const corda = new THREE.Group();
  corda.name = 'corda-armada';
  const madeira = feitaDe?.haste ?? new THREE.MeshStandardMaterial({ color: 0xb99065, roughness: 0.81 });
  const metal = feitaDe?.ponta ?? new THREE.MeshStandardMaterial({ color: 0xcacbd0, metalness: 0.25, roughness: 0.4 });
  const pena = feitaDe?.pena ?? new THREE.MeshStandardMaterial({ color: 0xcbb193, roughness: 0.9, side: THREE.DoubleSide });
  // A flecha deitada em +x, com o encaixe (o fim da haste) na origem.
  const flecha = new THREE.Group();
  flecha.name = 'flecha-na-corda';
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, comprimento, 6), madeira);
  haste.rotation.z = -Math.PI / 2;
  haste.position.x = comprimento / 2;
  const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 4), metal);
  ponta.rotation.z = -Math.PI / 2;
  ponta.position.x = comprimento;
  flecha.add(haste, ponta);
  if (!besta) for (let i = 0; i < 3; i++) {
    const asa = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.018), pena);
    asa.position.set(0.045, 0, 0);
    const giro = new THREE.Group();
    giro.rotation.x = i * Math.PI * 2 / 3;
    asa.position.y = 0.01;
    giro.add(asa);
    flecha.add(giro);
  }
  corda.add(flecha);
  const fibra = feitaDe?.fibra ?? new THREE.MeshStandardMaterial({ color: 0xcbbb9e, roughness: 0.92 });
  const segmento = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5);
  for (let i = 0; i < 2; i++) corda.add(new THREE.Mesh(segmento, fibra));
  const dados: DadosDaCorda = {
    a: a.toArray(), b: b.toArray(), meio: meio.toArray(),
    frente: besta ? [0, 1, 0] : [1, 0, 0],
    recuo: besta ? 0.12 : comprimento * 0.72,
  };
  corda.userData.arco = dados;
  corda.visible = false;
  arco.add(corda);
}

const repousos = new WeakMap<THREE.Object3D, THREE.Object3D | null>();
function cordaReta(corda: THREE.Object3D): THREE.Object3D | null {
  let reta = repousos.get(corda);
  if (reta === undefined) {
    reta = corda.parent?.getObjectByName(CORDA_EM_REPOUSO) ?? null;
    repousos.set(corda, reta);
  }
  return reta;
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Vector3(), F = new THREE.Vector3();
const encaixe = new THREE.Vector3(), trecho = new THREE.Vector3(), eixoY = new THREE.Vector3(0, 1, 0), eixoX = new THREE.Vector3(1, 0, 0);
const giroDaAljava = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9, 0.5, -1.1));
const mira = new THREE.Quaternion();

function esticar(fio: THREE.Object3D | undefined, de: THREE.Vector3, ate: THREE.Vector3): void {
  if (!fio) return;
  trecho.copy(ate).sub(de);
  fio.position.copy(de).addScaledVector(trecho, 0.5);
  fio.scale.y = Math.max(0.001, trecho.length());
  fio.quaternion.setFromUnitVectors(eixoY, trecho.normalize());
}

/** Onde a mão segura a corda com a `puxada` (0 a 1), no espaço do arco (26/12/2026, D-252: o golpe da Muse Elf). */
export function pontoDaCorda(corda: THREE.Object3D, puxada: number): THREE.Vector3 {
  const dados = corda.userData.arco as DadosDaCorda | undefined;
  return dados ? new THREE.Vector3(...dados.meio).addScaledVector(new THREE.Vector3(...dados.frente), -dados.recuo * puxada) : new THREE.Vector3();
}

/** Posa a corda armada e a flecha na fase do tiro; `null` (ou o tremor acabado) volta à corda reta do modelo. */
export function armarCorda(corda: THREE.Object3D, fase: FaseDoArco | null): void {
  const dados = corda.userData.arco as DadosDaCorda | undefined;
  const ativa = !!dados && fase !== null && (fase.soltaMs === null || fase.soltaMs < TREMOR_MS);
  corda.visible = ativa;
  const reta = cordaReta(corda);
  if (reta) reta.visible = !ativa;
  if (!dados || !fase || !ativa) return;
  A.fromArray(dados.a); B.fromArray(dados.b); M.fromArray(dados.meio); F.fromArray(dados.frente);
  const [flecha, fioA, fioB] = corda.children;
  if (fase.soltaMs === null) {
    // a puxada só começa com a flecha encaixada
    const puxada = fase.encaixe < 1 ? 0 : Math.max(0, Math.min(1, fase.puxada));
    encaixe.copy(M).addScaledVector(F, -dados.recuo * puxada);
    if (flecha) {
      flecha.visible = true;
      mira.setFromUnitVectors(eixoX, F);
      const e = Math.max(0, Math.min(1, fase.encaixe)), resta = 1 - e * e * (3 - 2 * e);
      // vem de trás e de lado (da aljava nas costas) e gira até deitar na corda
      flecha.position.copy(encaixe).addScaledVector(F, -0.16 * resta);
      flecha.position.z -= 0.14 * resta;
      flecha.quaternion.copy(mira).slerp(giroDaAljava, resta);
    }
  } else {
    // a corda volta e treme, cada vez menos
    const t = fase.soltaMs;
    encaixe.copy(M).addScaledVector(F, -dados.recuo * 0.16 * Math.exp(-t / 70) * Math.cos(t / 13));
    if (flecha) flecha.visible = false;
  }
  esticar(fioA, A, encaixe);
  esticar(fioB, encaixe, B);
}
