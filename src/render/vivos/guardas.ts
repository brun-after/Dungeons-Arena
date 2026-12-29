import * as THREE from 'three';
import { armaduraDaGuarda } from './armaduras-sombrias';
import { aceso, anel, caixa, Corpo, grupoEm, liso, type Ossos, type PecaSombria } from './sombrio-base';

// Aço, tecido e brasão. Os ornamentos acompanham os ossos do elmo e das ombreiras.
export const LIBREAS = {
  vila_do_centro: [0x8196a5, 0x942335, 0xffcc66],
  encosta_do_leste: [0x565567, 0x783415, 0xf69850],
  eclipse_baluarte: [0xe1cc95, 0xf9ebc8, 0xffb52c],
  eclipse_exilados: [0x436957, 0x193b31, 0xbadc5d],
  eclipse_crepusculo: [0x50496d, 0x392251, 0xe0a2ff],
  eclipse_geleiras: [0x89bdd5, 0x184676, 0xaff6ff],
} as const;

export function trajeDaGuarda(ossos: Ossos, regiao: keyof typeof LIBREAS): PecaSombria {
  const c = new Corpo(ossos);
  const [aco, pano, cor] = LIBREAS[regiao];
  const borda = liso(cor, .35, .38), tecido = liso(pano);
  const traje = armaduraDaGuarda(c, liso(aco, .46, .56), tecido, borda);
  const elmo = grupoEm(c, c.p('Head'));
  const gema = (g: THREE.Group, m: THREE.Material, x: number, y: number, z: number, r: number, h: number, giro: number) => {
    const p = new THREE.Mesh(new THREE.OctahedronGeometry(1), m);
    p.scale.set(r, h, r);
    p.position.set(x, y, z);
    p.rotation.z = giro;
    g.add(p);
  };
  if (regiao === 'vila_do_centro') {
    // Penacho carmesim sobre nervura dourada.
    elmo.add(caixa(.056, .05, .22, borda, 0, .25, 0));
    for (let i = 0; i < 6; i++) {
      const pluma = new THREE.Mesh(new THREE.OctahedronGeometry(1), i % 2 ? tecido : liso(0xe0403d));
      pluma.scale.set(.043, .137, .06);
      pluma.position.set(0, .34 - .008 * i * i, .06 - i * .055);
      pluma.rotation.x = -.16 - i * .36;
      elmo.add(pluma);
    }
  } else if (regiao === 'eclipse_baluarte') {
    const sol = anel(.214, .018, borda);
    sol.position.set(0, .151, -.105);
    elmo.add(sol);
    for (let i = -4; i <= 4; i++) {
      const a = i * Math.PI / 9;
      gema(elmo, borda, .244 * Math.sin(a), .151 + .244 * Math.cos(a), -.105, .026, i % 2 ? .056 : .092, -a);
    }
  } else if (regiao === 'eclipse_crepusculo') {
    const lua = new THREE.Mesh(new THREE.TorusGeometry(.172, .032, 6, 22, Math.PI * 1.32), borda);
    lua.position.set(0, .37, -.06);
    lua.rotation.z = Math.PI * .84;
    elmo.add(lua);
    gema(elmo, aceso(0xf195ff, .65), 0, .337, 0, .035, .071, 0);
  }
  for (const lado of ['l', 'r'] as const) {
    const s = lado === 'l' ? 1 : -1;
    const ombro = grupoEm(c, c.p('upperarm_' + lado));
    if (regiao === 'eclipse_geleiras') {
      for (let i = -1; i <= 1; i++) {
        const h = i === 0 ? .31 : .18;
        const gelo = new THREE.Mesh(new THREE.ConeGeometry(.054, h, 5), i ? borda : liso(0xe3ffff, .2));
        gelo.rotation.z = Math.PI + s * .24;
        gelo.position.set(s * (.20 - .024 * Math.abs(i)), .08 - h / 2, .055 + i * .085);
        ombro.add(gelo);
        gema(elmo, borda, s * .083, .25, i * .07, .042, h * .56, -s * .35);
      }
      gema(ombro, borda, s * .11, .159, 0, .071, .149, -s * .74);
    } else if (regiao === 'encosta_do_leste') {
      for (let i = -1; i <= 1; i++) {
        const rocha = new THREE.Mesh(new THREE.DodecahedronGeometry(.098), i ? liso(0x957664) : liso(0xb5a795));
        rocha.position.set(.128 * s, .08, i * .097);
        ombro.add(rocha);
        elmo.add(caixa(.062, i ? .086 : .13, .072, borda, .089 * s, .249, i * .091));
      }
    } else if (regiao === 'eclipse_exilados') {
      for (let i = 0; i < 4; i++) {
        const folha = i % 2 ? borda : liso(0x59a656);
        gema(ombro, folha, s * .148, .12 - .04 * i, .078 - .041 * i, .056, .161, -s * (1 + i * .33));
        gema(elmo, folha, s * (.133 + i * .018), .19 + .036 * i, .056 - .058 * i, .042, .116, -s * (.68 - i * .16));
      }
    } else {
      gema(ombro, borda, s * .104, .075, .1, .041, .079, -s * .42);
    }
    c.prender('upperarm_' + lado, ombro, traje.extras);
  }
  c.prender('Head', elmo, traje.extras);
  return traje;
}
