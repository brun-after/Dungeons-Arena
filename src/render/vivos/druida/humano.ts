import * as THREE from 'three';
import { Corpo, grupoEm, type Ossos, type PecaSombria, V } from '../sombrio-base';
import { Escultura } from './escultura';

/** Só a forma humana troca o capuz do GLB por cabelo e barba curtos.
 * O nome da malha permite que cada equipamento aplique a mesma máscara de cabelo
 * dos demais personagens, inclusive ao tirar o elmo ou trocar por uma coroa. */
export function prepararDruidaHumano(ossos: Ossos, modelo: THREE.Object3D, encaixe: THREE.Matrix4 | null): void {
  const cabeca = ossos.get('Head');
  if (!cabeca || !encaixe) return;
  modelo.getObjectByName('Male_Ranger_Head_Hood')?.removeFromParent();
  const c = new Corpo(ossos);
  // Mesma referência dos elmos, sem depender da direção dos pés na animação.
  const g = grupoEm(c, c.p('Head').addScaledVector(V(0, 0.105, 0.012), c.u));
  const a = new Escultura();
  const cabelo = 0x392d26;
  a.perfil(cabelo, [[-0.149, 0.018, 0, 0], [-0.113, 0.054, 0.084, 0.083],
    [-0.057, 0.096, 0.104, 0.07], [0.018, 0.099, 0.105, 0.064],
    [0.078, 0.082, 0.078, 0.049], [0.12, 0.055, 0, 0]]);
  for (const s of [-1, 1]) {
    a.arco(cabelo, [s * 0.069, 0.087, 0.051], [s * 0.108, 0.034, 0.024], [s * 0.088, -0.046, 0.046], 0.019, 0.022);
    a.arco(cabelo, [0, -0.074, 0.114], [s * 0.036, -0.073, 0.12], [s * 0.059, -0.1, 0.088], 0.012, 0.012);
    for (let i = 0; i < 7; i++) {
      const x = s * (i + 0.5) * 0.012;
      a.arco(i % 3 ? cabelo : 0x584b40, [x, -0.108 + i * 0.008, 0.108 - i * 0.009],
        [x, -0.138 + i * 0.005, 0.118 - i * 0.007], [x * 0.84, -0.167 + i * 0.004, 0.081 - i * 0.005], 0.016, 0.018);
      a.arco(i % 3 ? cabelo : 0x483931, [x, 0.051, 0.117 - i * 0.007],
        [x * 1.47, 0.196 - i * 0.012, 0.038], [x * 1.14, 0.098 - i * 0.005, -0.113], 0.022, 0.022);
    }
  }
  a.montar(g).name = 'Hair_Druida';
  g.applyMatrix4(encaixe);
  cabeca.attach(g);
}

/** As bordas dos ícones são transparentes. Amostramos o painel central da roupa
 * e cada perna da calça separadamente para manter o tecido contínuo. */
function ajustarPainel(painel: THREE.Object3D, geo: THREE.PlaneGeometry, slot: string, lado: string): void {
  const uv = geo.getAttribute('uv');
  const pos = geo.getAttribute('position');
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i), y = uv.getY(i);
    if (slot === 'corpo') uv.setXY(i, 0.52 + (x - 0.5) * 0.4, 0.13 + 0.74 * y);
    if (slot === 'pernas') {
      const centro = lado === 'l' ? 0.715 : 0.275;
      uv.setXY(i, centro + (x - centro) * 0.52, 0.18 + 0.66 * y);
    }
    if (slot === 'pes') {
      uv.setXY(i, 0.61 + (x - 0.5) * 0.29, 0.25 + 0.60 * y);
      // O bico da bota termina abaixo do tornozelo, sem deixar o cano aberto na frente.
      const t = THREE.MathUtils.smoothstep(pos.getZ(i), 0, 0.13);
      const altura = (pos.getY(i) + 0.085) / 0.17;
      pos.setY(i, pos.getY(i) - 0.092 * t * altura);
      pos.setZ(i, pos.getZ(i) - 0.044 * t * altura ** 4);
    }
  }
  if (slot === 'corpo') painel.scale.set(1.04, 1.01, 1.04);
  if (slot === 'pes') {
    geo.computeVertexNormals();
    painel.scale.set(1.04, 1.08, 1.2);
    painel.position.set(0, -0.012, 0.086);
  }
  if (slot === 'pernas') {
    painel.scale.set(1.15, 1.12, 1.17);
    painel.position.y = -0.21;
  }
}

/** O GLB do Druida repousa com uma perna avançada e o peito girado.
 * Alinha as peças antes de fundi-las aos ossos. Só é executado ao montar cada peça. */
export function ajustarPecaDruida(ossos: Ossos, chave: string, peca: PecaSombria): void {
  const [slot, , desenho] = chave.split('|');
  // A capa já usa o eixo entre os ombros em suporteDaCapa.
  if (slot !== 'corpo' && slot !== 'pernas' && slot !== 'pes') return;
  if ((slot === 'pes' || slot === 'pernas') && !desenho) return;
  const c = new Corpo(ossos);
  const ombros = c.p('upperarm_l').sub(c.p('upperarm_r'));
  const giro = -Math.atan2(ombros.z, ombros.x);
  for (const extra of peca.extras) {
    const osso = extra.parent;
    if (!osso) continue;
    const lado = osso.name.endsWith('_l') ? 'l' : 'r';
    const painel = extra.children[0];
    const geo: unknown = painel instanceof THREE.Mesh ? painel.geometry : null;
    if (painel && geo instanceof THREE.PlaneGeometry) {
      ajustarPainel(painel, geo, slot, lado);
    }
    const eixo = c.p(osso.name);
    const rotacao = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), giro);
    const deslocamento = V();
    if (osso.name.startsWith('upperarm_')) {
      deslocamento.y = -0.052;
    } else if (osso.name.startsWith('foot_')) {
      const rumo = c.p('ball_' + lado).sub(eixo);
      rotacao.setFromAxisAngle(V(0, 1, 0), Math.atan2(rumo.x, rumo.z));
    } else if (osso.name.startsWith('calf_')) {
      rotacao.setFromUnitVectors(V(0, -1, 0), c.p('foot_' + lado).sub(eixo).normalize());
    } else if (osso.name === 'pelvis' || osso.name.startsWith('spine_')) {
      deslocamento.z = -0.021;
    } else continue;
    const local = osso.matrixWorld.clone().invert()
      .multiply(new THREE.Matrix4().makeTranslation(eixo.clone().addScaledVector(deslocamento, c.u)))
      .multiply(new THREE.Matrix4().makeRotationFromQuaternion(rotacao))
      .multiply(new THREE.Matrix4().makeTranslation(eixo.negate()))
      .multiply(osso.matrixWorld);
    extra.applyMatrix4(local);
  }
}
