import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { aceso, anel, caixa, Corpo, grupoEm, liso, type Ossos, type PecaSombria } from './sombrio-base';
import { bandoleira, capa, cinto, coroa, golaAlta, ombreira, saia } from './pecas-sombrias';

function trajeDeViagem(ossos: Ossos) {
  const c = new Corpo(ossos);
  const couro = liso(0x663824), aba = liso(0x9e5732), latao = liso(0xeeb65c, 0.35, 0.55);
  const extras = cinto(c, couro, latao, 2, aba);
  bandoleira(c, couro, latao, extras, 0.025);
  golaAlta(c, liso(0x136567), 0.095, extras, latao);
  const bolsa = grupoEm(c, c.p('spine_03'));
  c.prender('spine_03', bolsa, extras);
  return { extras, bolsa, couro, aba, latao };
}

/** Carga alta do mercador, com os volumes presos à armação de couro. */
export function ambulante(ossos: Ossos): PecaSombria {
  const { extras, bolsa, couro, aba, latao } = trajeDeViagem(ossos);
  const tira = liso(0x382015), ferro = liso(0x78808a, 0.45, 0.45);
  const volume = (l: number, h: number, p: number, m: THREE.Material, x: number, y: number, z: number) => {
    const parte = new THREE.Mesh(new RoundedBoxGeometry(l, h, p, 1, 0.065), m);
    parte.position.set(x, y, z);
    bolsa.add(parte);
  };
  volume(0.89, 1.19, 0.54, couro, 0, 0.07, -0.46);
  volume(0.95, 0.38, 0.6, aba, 0, 0.51, -0.47);
  volume(0.68, 0.38, 0.19, aba, 0, -0.25, -0.79);
  const cobertor = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 1.25, 12), liso(0x9e3327));
  cobertor.rotation.z = Math.PI / 2;
  cobertor.position.set(0, 0.85, -0.47);
  bolsa.add(cobertor);
  for (const lado of [-1, 1]) {
    const x = lado * 0.29;
    const cinta = anel(0.178, 0.028, tira);
    cinta.rotation.y = Math.PI / 2;
    cinta.position.set(x, 0.85, -0.47);
    bolsa.add(cinta, caixa(0.075, 0.7, 0.04, tira, x, 0.35, -0.78),
      caixa(0.126, 0.105, 0.05, latao, x, 0.26, -0.81));
    volume(0.21, 0.49, 0.4, aba, lado * 0.51, -0.19, -0.44);
    bolsa.add(caixa(0.05, 0.4, 0.05, tira, lado * 0.51, 0.33, -0.42));
  }
  const panela = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.145, 0.11, 12), ferro);
  panela.rotation.z = -Math.PI / 2;
  panela.position.set(-0.56, 0.21, -0.42);
  bolsa.add(panela, caixa(0.15, 0.21, 0.15, aceso(0xffac38, 1.5), 0.56, 0.22, -0.42));
  for (const y of [0.1, 0.34]) bolsa.add(caixa(0.21, 0.05, 0.21, latao, 0.56, y, -0.42));
  return { extras };
}

export function mensageiro(ossos: Ossos): PecaSombria {
  const { extras, bolsa, couro, aba, latao } = trajeDeViagem(ossos);
  bolsa.add(caixa(0.43, 0.49, 0.25, couro, 0, -0.08, -0.26),
    caixa(0.46, 0.19, 0.28, aba, 0, 0.085, -0.27),
    caixa(0.09, 0.1, 0.035, latao, 0, 0, -0.42));
  for (const x of [0, -0.17, 0.17]) {
    const rolo = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, x ? 0.045 : 0.58, 10), x ? couro : liso(0xe1c791));
    rolo.rotation.z = Math.PI / 2;
    rolo.position.set(x, 0.25, -0.27);
    if (x) rolo.scale.set(1.07, 1, 1.07);
    bolsa.add(rolo);
  }
  return { extras };
}

export function banqueiro(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos);
  const ouro = liso(0xe4ad54, 0.3, 0.5), azul = liso(0x22365b);
  const extras = cinto(c, azul, ouro, 2);
  golaAlta(c, azul, 0.11, extras, ouro);
  bandoleira(c, ouro, azul, extras);
  return { extras };
}

export function alvorada(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos);
  const marfim = liso(0xfff5da), ouro = liso(0xeab658, 0.3, 0.55), luz = aceso(0xffd471, 1.5);
  const extras = capa(c, 5, { panos: [marfim, marfim, marfim], forro: ouro, fecho: luz, gola: { tipo: 'alta', m: ouro } });
  extras.push(...saia(c, 0.92, marfim), ...cinto(c, ouro, luz));
  for (const lado of ['l', 'r'] as const) ombreira(c, lado, 'placa', ouro, luz, extras, 2);
  coroa(c, ouro, 7, 0.1, extras, 0.19, 0.129, luz);
  return { extras };
}
