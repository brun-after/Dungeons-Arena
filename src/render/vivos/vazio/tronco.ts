import * as THREE from 'three';
import { type Corpo, liso, V } from '../sombrio-base';
import { superficie } from '../skin-pano';

/** Tronco ajustado à coluna do Bebedor. A seção do peito acompanha a curva
 * entre bacia e pescoço, mesmo quando a cabeça fica quase na altura dos ombros. */
export function troncoDoVazio(c: Corpo, extras: THREE.Object3D[], tecido: THREE.Material): void {
  const u = c.u;
  const bacia = c.p('pelvis').lerp(c.p('thigh_l').lerp(c.p('thigh_r'),.5),.72);
  const nuca = c.p('neck_01');
  const alto = c.p('spine_03'), meio = c.p('spine_02'), base = c.p('spine_01');
  const frente = V(0, -.65, .76);
  const couro = liso(0x211c2b, .69, .48);
  const prata = liso(0x5d536b, .45, .74);
  const anel = (p: THREE.Vector3, rx: number, rz: number) => ({ c: p, rx: rx*u, rz: rz*u });
  const perfil = [
    anel(c.p('Head'), .068, .07), anel(nuca, .085, .079),
    anel(nuca.clone().lerp(alto,.28), .158, .093),
    anel(nuca.clone().lerp(alto,.56), .202, .111),
    anel(alto, .186, .119), anel(alto.clone().lerp(meio,.48), .17, .12),
    anel(meio, .149, .112), anel(meio.clone().lerp(base,.52), .129, .10),
    anel(base, .115, .096), anel(base.clone().lerp(bacia,.5), .13, .111),
    anel(bacia, .163, .131), anel(bacia.clone().add(V(0,-.059*u,.02*u)), .163, .127),
    anel(bacia.clone().add(V(0,-.105*u,.034*u)), .125, .085),
    anel(bacia.clone().add(V(0,-.123*u,.044*u)), .012, .007),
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
    ruga: (i,_j,a) => 1+.031*Math.sin(13*a+i*.51)+.013*Math.sin(21*a-i*.9),
  },tecido));

  // Faixas sobrepostas e justas. A última termina no quadril.
  for (let j=0;j<5;j++) {
    const t = j/4;
    const p = bacia.clone().lerp(base,1.12*(1-t)-.1*t);
    const w = .125+.044*t, h = .113+.029*t;
    extras.push(superficie({
      aneis: [.026,.019,-.017,-.024].map((y,i) => {
        const r = i===1 || i===2 ? .005 : 0;
        return anel(p.clone().add(V(0,y*u,0)), w+r, h+r);
      }),
      colunas: 48,
      descer: (_i,_k,a) => u*(.024*Math.cos(a+.49*j)+.009*Math.sin(2*a+j)),
      pesos: () => ['pelvis','spine_01',Math.min(1,.15+t*1.28)],
    }, j===2 || j===4 ? couro : tecido));
  }
  // O losango do caixão fecha o cinto.
  for (const [escala,m] of [[1,prata],[.72,liso(0x05040a,.56,.42)]] as const) {
    const o = new THREE.Mesh(new THREE.OctahedronGeometry(1),m);
    o.position.copy(bacia).add(V(0,.014*u,(.151+(1-escala)*.034)*u));
    o.scale.set(.034*u*escala,.066*u*escala,.015*u);
    c.prender('pelvis',o,extras);
  }
}
