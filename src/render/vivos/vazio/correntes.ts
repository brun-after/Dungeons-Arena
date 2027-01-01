import * as THREE from 'three';
import type { PedidoVivo } from '../classes-vivas';
import { liso } from '../sombrio-base';

const ELOS = 9;
const PASSO = .046;
const FOLGA = .095;
const PRATA = liso(0x524c65, .47, .76);
const vertical = new THREE.Vector3(0, -1, 0);

/** Elo oval com laterais retas. Os dois lados usam a mesma geometria e um único desenho. */
function eloDeFerro(): THREE.TubeGeometry {
  const pontos = [];
  for (const s of [1,-1]) {
    for (let i=0;i<=6;i++) {
      const a = Math.PI*i/6;
      pontos.push(new THREE.Vector3(s*.019*Math.cos(a), s*(.013+.019*Math.sin(a)), 0));
    }
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos,true),20,.0068,6,true);
}

export class CorrentesDoVazio {
  readonly malha = new THREE.InstancedMesh(eloDeFerro(), PRATA, 2*ELOS);
  private readonly bracos: { mao: THREE.Bone; cotovelo: THREE.Bone; lado: number }[] = [];
  private readonly ponto = new THREE.Vector3();
  private readonly direcao = new THREE.Vector3();
  private readonly elo = new THREE.Object3D();

  constructor(private readonly raiz: THREE.Object3D, esqueleto: THREE.Skeleton) {
    for (const lado of ['l','r']) {
      const mao = esqueleto.getBoneByName('hand_'+lado);
      const cotovelo = esqueleto.getBoneByName('lowerarm_'+lado);
      if (mao && cotovelo) this.bracos.push({ mao, cotovelo, lado: lado==='l' ? 1 : -1 });
    }
    this.malha.name = 'correntes-do-vazio';
    this.malha.count = this.bracos.length*ELOS;
    this.malha.frustumCulled = false;
    this.malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    raiz.add(this.malha);
  }

  posar(p: PedidoVivo): void {
    const anda = p.estado.startsWith('andar') || p.estado==='correr';
    const ciclo = p.estado==='correr' ? 460 : anda ? 760 : 880;
    const fase = (p.tempoMs % ciclo)*2*Math.PI/ciclo;
    let indice = 0;
    for (const { mao, cotovelo, lado } of this.bracos) {
      const { ponto, direcao, elo } = this;
      // O pivô fica no aro externo do bracelete. A gravidade é local ao corpo,
      // independente do giro do antebraço, da posição no mapa e da câmera.
      this.raiz.worldToLocal(mao.getWorldPosition(ponto));
      this.raiz.worldToLocal(cotovelo.getWorldPosition(direcao));
      ponto.lerp(direcao,.16);
      ponto.x += lado*.046;
      const alto = Math.max(0,ponto.y-FOLGA);
      // Se o pulso desce, o peso vai para trás em arco, sem encolher os elos.
      const recuo = Math.acos(Math.min(1,alto/(PASSO*ELOS)));
      ponto.y = Math.max(ponto.y,FOLGA);
      for (let i=0;i<ELOS;i++) {
        const t = i/(ELOS-1);
        const balanço = lado*Math.sin(fase-t*.94);
        const angulo = recuo+(anda ? .28+.21*balanço : .09+.045*balanço)*(.6+t*.6);
        direcao.set(lado*(.27-.23*t),-Math.cos(angulo),-Math.sin(angulo)).normalize();
        elo.position.copy(ponto).addScaledVector(direcao,PASSO/2);
        elo.quaternion.setFromUnitVectors(vertical,direcao);
        elo.rotateY(lado*(.62+(i%2)*Math.PI/2+t*.35+.16*balanço));
        elo.updateMatrix();
        this.malha.setMatrixAt(indice++,elo.matrix);
        ponto.addScaledVector(direcao,PASSO);
      }
    }
    this.malha.instanceMatrix.needsUpdate = true;
  }

  destruir(): void {
    this.malha.removeFromParent();
    this.malha.geometry.dispose();
    this.malha.dispose();
  }
}
