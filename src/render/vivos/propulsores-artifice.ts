import * as THREE from 'three';
import { criarPlasma } from './plasma-artifice';
import type { PoseArtifice } from '../movimento/voo-artifice';

const JOELHO_DIREITO = new THREE.Vector3(.53, 0, .85).normalize();

/** Sobre o clipe amostrado neste quadro. O braço de titânio conduz a dobra e abre como contrapeso em altitude. */
export function posarArtifice(rig: THREE.Skeleton, p: PoseArtifice, rei: boolean, atacando: boolean): void {
  const osso = (nome: string) => rig.getBoneByName(nome);
  const dobra = p.tipo === 'vortice' ? p.dobra : 0;
  const alto = p.tipo === 'jetpack' ? p.alto : 0;
  const k = p.tipo === 'jetpack' ? p.motor : dobra;
  const arranque = p.tipo === 'jetpack' ? p.impulso : 0;
  const flexao = k * (.26 + .35 * (1 - alto) + .19 * arranque) + .56 * dobra;
  osso('thigh_l')?.rotateX(-flexao * (rei ? .9 : .65));
  osso('calf_l')?.rotateX(flexao);
  osso('foot_l')?.rotateX(-.21 * k);
  osso('thigh_r')?.rotateX(-.17 * k - .53 * dobra);
  osso('calf_r')?.rotateOnAxis(JOELHO_DIREITO, flexao * .92);
  osso('foot_r')?.rotateX(-.28 * k);
  if (atacando) return;
  const inclina = k * (.37 - .31 * alto - .21 * arranque) + .34 * dobra;
  osso('spine_01')?.rotateX(.62 * inclina);
  osso('spine_02')?.rotateX(.38 * inclina);
  osso('neck_01')?.rotateX(-.72 * inclina);
  osso('spine_03')?.rotateY((rei ? -.72 : -.4) * dobra);
  osso('upperarm_l')?.rotateZ(k * (.27 + .43 * alto) - .53 * dobra);
  osso('upperarm_r')?.rotateZ(-k * (.33 + (rei ? .7 : .37) * alto));
  osso('upperarm_r')?.rotateX((rei ? 1.3 : .71) * dobra - .31 * k);
  osso('lowerarm_r')?.rotateZ((rei ? -.81 : -.38) * dobra);
}

type Motor = { pe: THREE.Bone; joelho: THREE.Bone; bocal: THREE.Group; chama: THREE.Mesh; plasma: ReturnType<typeof criarPlasma>; aletas: THREE.Mesh[] };

/** Dois bocais independentes, com aletas articuladas e plasma rosa na KingMachina. */
export class Propulsores {
  private readonly motores: Motor[] = [];
  private readonly apoio = new THREE.Vector3();
  private readonly metal = new THREE.MeshStandardMaterial({color:0x424a58, metalness:.67, roughness:.35});
  private readonly luz = new THREE.MeshBasicMaterial({color:0xfff6ef});
  private readonly bocal = new THREE.CylinderGeometry(.065,.094,.17,10);
  private readonly aro = new THREE.CylinderGeometry(.099,.099,.033,10);
  private readonly jato = new THREE.BoxGeometry(.48,1,.48).translate(0,-.5,0);
  private readonly aleta = new THREE.BoxGeometry(.025,.19,.066).translate(0,-.09,0);

  constructor(private readonly raiz: THREE.Object3D, rig: THREE.Skeleton, rei: boolean) {
    this.luz.color.setHex(rei ? 0xffcedd : 0xccfaff);
    for (const lado of ['l','r']) {
      const pe = rig.getBoneByName('foot_'+lado), joelho = rig.getBoneByName('calf_'+lado);
      if (!pe || !joelho) continue;
      const bocal = new THREE.Group();
      const plasma = criarPlasma(rei, lado === 'l' ? 0 : 4);
      const chama = new THREE.Mesh(this.jato, plasma.material);
      bocal.name = 'propulsor-'+lado;
      const aro = new THREE.Mesh(this.aro,this.luz);
      aro.position.y = -.08;
      chama.position.y = -.09;
      bocal.add(new THREE.Mesh(this.bocal,this.metal),aro,chama);
      const aletas = rei ? [-1,1].map(s => {
        const placa = new THREE.Mesh(this.aleta,this.metal);
        placa.position.set(s*.073,.079,0);
        bocal.add(placa);
        return placa;
      }) : [];
      this.motores.push({pe,joelho,bocal,chama,plasma,aletas});
      raiz.add(bocal);
    }
  }

  atualizar(p: PoseArtifice | undefined): void {
    for (const {pe,joelho,bocal,chama,plasma,aletas} of this.motores) {
      bocal.visible = p?.tipo === 'jetpack' && p.motor > .001;
      if (p?.tipo !== 'jetpack') continue;
      this.raiz.worldToLocal(pe.getWorldPosition(bocal.position));
      this.raiz.worldToLocal(joelho.getWorldPosition(this.apoio));
      bocal.position.lerp(this.apoio,.25);
      bocal.position.z -= .12;
      bocal.scale.setScalar(p.motor);
      bocal.rotation.x = .52 - .43 * p.alto;
      plasma.tempo.value = (p.tempo ?? 0) + plasma.fase;
      chama.scale.y = .64 + .32 * (1 - p.alto) + .25 * p.impulso + .055 * p.pulso;
      for (const a of aletas) a.rotation.z = Math.sign(a.position.x) * (.18 + .75 * p.alto + .25 * p.impulso);
    }
  }

  destruir(): void {
    for (const m of this.motores) {
      m.bocal.removeFromParent();
      m.plasma.material.dispose();
    }
    for (const recurso of [this.bocal,this.aro,this.jato,this.aleta,this.luz,this.metal]) recurso.dispose();
  }
}
