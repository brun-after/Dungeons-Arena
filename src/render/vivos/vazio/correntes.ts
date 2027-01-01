import * as THREE from 'three';
import type { PedidoVivo } from '../classes-vivas';
import { liso } from '../sombrio-base';

const ELOS = 21;
const PASSO = .064;
const PISO = .031;
const PRATA = liso(0x514d60, .47, .76);
const vertical = new THREE.Vector3(0, -1, 0);

/** Elo oval com laterais retas. Os dois lados usam a mesma geometria e um único desenho. */
function eloDeFerro(): THREE.TubeGeometry {
  const pontos = [];
  for (const s of [1,-1]) {
    for (let i=0;i<=6;i++) {
      const a = Math.PI*i/6;
      pontos.push(new THREE.Vector3(s*.027*Math.cos(a), s*(.018+.027*Math.sin(a)), 0));
    }
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos,true),20,.010,6,true);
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
      // O elo de baixo deita ao tocar o piso. A parte apoiada serpenteia
      // atrás do passo, com a onda chegando por último às pontas livres.
      ponto.y = Math.max(ponto.y, PISO);
      let arrasto = 0;
      for (let i=0;i<ELOS;i++) {
        const t = i/(ELOS-1);
        const altura = Math.max(0, ponto.y-PISO);
        const balanco = lado*Math.sin(fase-t*1.5);
        const pendulo = anda ? .25 + .09*balanco : .08 + .035*balanco;
        const inclinacao = pendulo + .55*Math.max(0,1-altura/.18);
        const queda = Math.min(altura/PASSO, Math.cos(inclinacao));
        const plano = Math.sqrt(1-queda*queda);
        const onda = (anda ? .38 : .18)*Math.sin(8*arrasto-fase+.8*lado);
        const dobra = Math.max(0, arrasto-.32);
        // Quando o braço baixa, o excesso se enrola no chão sem cortar o corpo.
        const curva = p.estado === 'morte' ? Math.PI + lado*(.5+onda) :
          lado*(.19 + onda + 4.7*dobra);
        direcao.set(Math.sin(curva)*plano,-queda,-Math.cos(curva)*plano);
        elo.position.copy(ponto).addScaledVector(direcao,PASSO/2);
        elo.quaternion.setFromUnitVectors(vertical,direcao);
        // No piso, os elos alternam a ±45° em torno da tangente da corrente.
        const torcao = Math.atan2(direcao.x, -direcao.z);
        elo.rotateY(-torcao + (i%2 ? 1 : -1)*Math.PI/4 + queda*.2*balanco);
        elo.updateMatrix();
        this.malha.setMatrixAt(indice++,elo.matrix);
        ponto.addScaledVector(direcao,PASSO);
        if (queda < 1) arrasto += PASSO*plano*(1-queda);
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
