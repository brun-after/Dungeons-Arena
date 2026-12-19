import * as THREE from 'three';
import { aceso, caixa, Corpo, grupoEm, liso, type Ossos, type PecaSombria } from './sombrio-base';
import { bandoleira, capa, cinto, coroa, golaAlta, ombreira, saia } from './pecas-sombrias';

export function mensageiro(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos);
  const couro = liso(0x663824), aba = liso(0x9e5732), latao = liso(0xeeb65c, 0.35, 0.55);
  const extras = cinto(c, couro, latao, 2, aba);
  bandoleira(c, couro, latao, extras, 0.025);
  golaAlta(c, liso(0x136567), 0.095, extras, latao);
  const bolsa = grupoEm(c, c.p('spine_03'));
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
  c.prender('spine_03', bolsa, extras);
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
