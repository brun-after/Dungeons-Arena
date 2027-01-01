import type * as THREE from 'three';
import { type Corpo, V } from '../sombrio-base';
import { superficie } from '../skin-pano';

/** Tronco ajustado à coluna do Bebedor. A seção do peito acompanha a curva
 * entre bacia e pescoço, mesmo quando a cabeça fica quase na altura dos ombros. */
export function troncoDoVazio(c: Corpo, extras: THREE.Object3D[], pele: THREE.Material): void {
  const u = c.u;
  const bacia = c.p('pelvis').lerp(c.p('thigh_l').lerp(c.p('thigh_r'),.5),.72);
  const nuca = c.p('neck_01');
  const alto = c.p('spine_03'), meio = c.p('spine_02'), base = c.p('spine_01');
  const frente = V(0, -.65, .76);
  const anel = (p: THREE.Vector3, rx: number, rz: number) => ({ c: p, rx: rx*u, rz: rz*u });
  const perfil = [
    anel(c.p('Head'), .068, .07), anel(nuca, .085, .079),
    anel(nuca.clone().lerp(alto,.28), .158, .093),
    anel(nuca.clone().lerp(alto,.56), .202, .111),
    anel(alto, .186, .119), anel(alto.clone().lerp(meio,.48), .17, .12),
    anel(meio, .149, .112), anel(meio.clone().lerp(base,.52), .129, .10),
    anel(base, .115, .096), anel(base.clone().lerp(bacia,.5), .126, .093),
    anel(bacia, .146, .098), anel(bacia.clone().add(V(0,-.059*u,.02*u)), .14, .089),
    anel(bacia.clone().add(V(0,-.105*u,.034*u)), .105, .064),
    anel(bacia.clone().add(V(0,-.115*u,.037*u)), .012, .007),
  ];
  const pesos = (i: number): [string, string, number] => {
    if (i < 2) return ['neck_01','Head',i];
    if (i <= 4) return ['spine_03','neck_01',.5+(i-2)*.25];
    if (i <= 6) return ['spine_02','spine_03',(i-4)/2];
    if (i <= 8) return ['spine_01','spine_02',(i-6)/2];
    return ['pelvis','spine_01',i===9?.5:1];
  };
  extras.push(superficie({
    aneis: perfil, colunas: 48, frente, pesos,
    ruga: (i,_j,a) => 1 + Math.max(0, 9-i)*.003*Math.sin(13*a+i*.51),
  },pele));
}
