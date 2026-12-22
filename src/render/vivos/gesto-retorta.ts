import { Matrix4, Quaternion, Vector3, type Bone, type Object3D, type Skeleton } from 'three';

// O sistema local tem a altura da classe em unidades da arena. Os ossos do
// modelo importado, a miniatura e o personagem no mundo podem ter escalas diferentes.
export class GestoDaRetorta {
  readonly direita = new Vector3();
  readonly esquerda = new Vector3();
  readonly peito = new Vector3();
  readonly boca = new Vector3();
  readonly bico = new Vector3();
  readonly bracoD = new Vector3();
  readonly bracoE = new Vector3();
  readonly peD = new Vector3();
  readonly peE = new Vector3();
  readonly alvo = new Vector3();
  private readonly maoD: Bone | undefined;
  private readonly maoE: Bone | undefined;
  private readonly cotovelo: Bone | undefined;
  private readonly cotoveloD: Bone | undefined;
  private readonly tornozeloD: Bone | undefined;
  private readonly tornozeloE: Bone | undefined;
  private readonly ombro: Bone | undefined;
  private readonly ombroD: Bone | undefined;
  private readonly cranio: Bone | undefined;
  private readonly lombar: Bone | undefined;
  private readonly costas: Bone | undefined;
  private readonly pescoco: Bone | undefined;
  private readonly tronco: Bone | undefined;
  private readonly inversa = new Matrix4();
  private readonly eixo = new Vector3();
  private readonly de = new Vector3();
  private readonly ate = new Vector3();
  private readonly giro = new Quaternion();
  private readonly orientacao = new Quaternion();

  constructor(esqueleto: Skeleton) {
    this.maoD = esqueleto.getBoneByName('hand_r');
    this.maoE = esqueleto.getBoneByName('hand_l');
    this.cotovelo = esqueleto.getBoneByName('lowerarm_l');
    this.cotoveloD = esqueleto.getBoneByName('lowerarm_r');
    this.tornozeloD = esqueleto.getBoneByName('foot_r');
    this.tornozeloE = esqueleto.getBoneByName('foot_l');
    this.ombro = esqueleto.getBoneByName('upperarm_l');
    this.ombroD = esqueleto.getBoneByName('upperarm_r');
    this.cranio = esqueleto.getBoneByName('Head') ?? esqueleto.getBoneByName('head');
    this.tronco = esqueleto.getBoneByName('spine_03');
    this.lombar = esqueleto.getBoneByName('spine_01');
    this.costas = esqueleto.getBoneByName('spine_02');
    this.pescoco = esqueleto.getBoneByName('neck_01');
  }

  atualizar(grupo: Object3D, arma: Object3D | undefined, levantar: number, inclinar: number) {
    grupo.updateWorldMatrix(true, false);
    this.inversa.copy(grupo.matrixWorld).invert();
    this.peito.set(0, 0.79, 0);
    this.direita.set(-0.23, 0.57, 0.11);
    this.esquerda.set(0.23, 0.57, 0.11);
    if (this.tronco) this.tronco.getWorldPosition(this.peito).applyMatrix4(this.inversa);
    if (this.maoD) this.maoD.getWorldPosition(this.direita).applyMatrix4(this.inversa);
    this.boca.copy(this.peito);
    if (this.cranio) this.cranio.getWorldPosition(this.boca).applyMatrix4(this.inversa);
    else this.boca.y += 0.14;
    this.boca.y += 0.052;
    this.boca.z += 0.092;
    if (arma) {
      arma.updateWorldMatrix(true, false);
      this.bico.set(0, 0.31, 0).applyMatrix4(arma.matrixWorld).applyMatrix4(this.inversa);
    } else {
      this.bico.copy(this.direita);
      this.bico.z += 0.13;
    }
    if (!this.maoE) return;
    this.maoE.getWorldPosition(this.esquerda);
    if (levantar > 0 && this.ombro && this.cotovelo) {
      // A garrafa sai da mão esquerda e gira pelo centro do bojo. Primeiro
      // aproxima o gargalo, depois sobe o fundo enquanto a boca fica no lugar.
      this.alvo.copy(this.boca);
      this.alvo.x += 0.058;
      this.alvo.z += 0.118;
      this.alvo.y += -0.063 + 0.114 * inclinar;
      this.alvo.applyMatrix4(grupo.matrixWorld).lerp(this.esquerda, 1 - levantar);
      for (let i = 0; i < 4; i++) {
        this.apontar(this.cotovelo, this.maoE);
        this.apontar(this.ombro, this.maoE);
      }
      this.maoE.getWorldPosition(this.esquerda);
    }
    this.esquerda.applyMatrix4(this.inversa);
  }

  /** Cada braço busca um lado da base do bojo e acompanha o impulso depois da soltura. */
  sustentar(grupo: Object3D, centro: Vector3, raio: number, peso: number, seguir: number, tronco: number) {
    this.lombar?.rotateX(tronco*0.64);
    this.costas?.rotateX(tronco*0.36);
    this.pescoco?.rotateX(-tronco*0.7);
    for (const lado of [-1, 1]) this.alcancar(grupo,lado,peso,lado*(raio*0.39 + 0.09*seguir),
      centro.y-raio*0.91-0.19*seguir,centro.z-raio*0.22+0.16*seguir);
  }

  /** A manopla conduz o movimento. O outro braço contrabalança o tronco sem interromper a passada. */
  controlar(grupo: Object3D, extensao: number, peso: number) {
    const impulso = (2*extensao-1)*peso;
    this.lombar?.rotateX(0.09*impulso);
    this.costas?.rotateX(0.11*impulso);
    this.costas?.rotateY(0.24*impulso);
    this.pescoco?.rotateX(-0.13*impulso);
    this.alcancar(grupo,-1,peso,-0.17+0.082*extensao,this.peito.y-0.035+0.095*extensao,0.14+0.36*extensao);
    this.alcancar(grupo,1,0.76*peso,0.22+0.115*extensao,this.peito.y-0.07-0.12*extensao,0.24-0.31*extensao);
  }

  private alcancar(grupo: Object3D, lado: number, peso: number, x: number, y: number, z: number) {
    const mao = lado > 0 ? this.maoE : this.maoD;
    const ombro = lado > 0 ? this.ombro : this.ombroD;
    const cotovelo = lado > 0 ? this.cotovelo : this.cotoveloD;
    if (!mao || !ombro || !cotovelo || peso <= 0) return;
    const pos = lado > 0 ? this.esquerda : this.direita;
    // Triângulo ombro, cotovelo e mão. O cotovelo abre para fora no plano
    // perpendicular à pega, mesmo quando o frasco passa por cima da cabeça.
    const topo = ombro.getWorldPosition(this.eixo);
    const meio = cotovelo.getWorldPosition(lado > 0 ? this.bracoE : this.bracoD);
    const a = topo.distanceTo(meio), b = mao.getWorldPosition(this.de).distanceTo(meio);
    pos.set(x,y,z).applyMatrix4(grupo.matrixWorld).lerp(this.de,1-peso);
    const direcao = this.de.subVectors(pos,topo).normalize();
    const d = Math.max(1e-5,Math.min(a+b,topo.distanceTo(pos)));
    const projecao = Math.min(a,(a*a-b*b+d*d)/(2*d));
    const lateral = this.ate.set(lado,-0.35,0.25).transformDirection(grupo.matrixWorld);
    lateral.addScaledVector(direcao,-lateral.dot(direcao)).normalize();
    this.alvo.copy(topo).addScaledVector(direcao,projecao)
      .addScaledVector(lateral,Math.sqrt(Math.max(0,a*a-projecao*projecao))).lerp(meio,1-peso);
    this.apontar(ombro, cotovelo);
    this.alvo.copy(pos);
    this.apontar(cotovelo, mao);
    mao.getWorldPosition(pos).applyMatrix4(this.inversa);
  }

  antebraco(esquerda: boolean) {
    const osso = esquerda ? this.cotovelo : this.cotoveloD;
    const p = esquerda ? this.bracoE : this.bracoD;
    if (osso) return osso.getWorldPosition(p).applyMatrix4(this.inversa);
    return p.lerpVectors(this.peito, esquerda ? this.esquerda : this.direita, 0.5);
  }

  pe(esquerda: boolean) {
    const osso = esquerda ? this.tornozeloE : this.tornozeloD;
    const p = esquerda ? this.peE : this.peD;
    if (osso) return osso.getWorldPosition(p).applyMatrix4(this.inversa);
    return p.set(esquerda ? 0.14 : -0.14, 0.08, 0);
  }

  private apontar(junta: Bone, mao: Bone) {
    if (!junta.parent) return;
    junta.getWorldPosition(this.eixo);
    mao.getWorldPosition(this.de).sub(this.eixo).normalize();
    this.ate.copy(this.alvo).sub(this.eixo).normalize();
    this.giro.setFromUnitVectors(this.de, this.ate);
    junta.getWorldQuaternion(this.orientacao).premultiply(this.giro);
    junta.quaternion.copy(junta.parent.getWorldQuaternion(this.giro).invert().multiply(this.orientacao));
  }
}
