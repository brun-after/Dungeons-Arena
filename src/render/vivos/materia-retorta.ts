import * as THREE from 'three';

// Três lotes por personagem, independentemente da mistura ou da quantidade de
// gotas. O elenco compartilha malhas e materiais até o encerramento da cena.
export class AcervoDaRetorta {
  readonly gota = new THREE.IcosahedronGeometry(1, 1);
  readonly faceta = new THREE.OctahedronGeometry(1);
  readonly brilho = new THREE.MeshBasicMaterial({ toneMapped: false });
  readonly solido = new THREE.MeshStandardMaterial({ roughness: 0.29, metalness: 0.27, flatShading: true });
  readonly vapor = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, opacity: 0.2, toneMapped: false, blending: THREE.AdditiveBlending,
  });

  destruir() {
    this.gota.dispose();
    this.faceta.dispose();
    this.brilho.dispose();
    this.solido.dispose();
    this.vapor.dispose();
  }
}

class Lote extends THREE.InstancedMesh {
  constructor(nome: string, geometria: THREE.BufferGeometry, material: THREE.Material, capacidade: number) {
    super(geometria, material, capacidade);
    this.name = nome;
    this.frustumCulled = false; // O ator já passa pelo recorte da câmera.
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.setColorAt(0, new THREE.Color());
    this.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    this.count = 0;
  }

  enviar() {
    this.visible = this.count > 0;
    if (!this.visible) return;
    this.instanceMatrix.needsUpdate = true;
    if (this.instanceColor) this.instanceColor.needsUpdate = true;
  }
}

export class MateriaDaRetorta extends THREE.Group {
  readonly luz: Lote;
  readonly metal: Lote;
  readonly vapor: Lote;
  private readonly cor = new THREE.Color();
  private readonly pos = new THREE.Vector3();
  private readonly escala = new THREE.Vector3();
  private readonly giro = new THREE.Quaternion();
  private readonly eixo = new THREE.Vector3(0, 1, 0);
  private readonly direcao = new THREE.Vector3();
  private readonly matriz = new THREE.Matrix4();

  constructor(acervo: AcervoDaRetorta) {
    super();
    this.name = 'efeitos-retorta';
    this.luz = new Lote('liquido-retorta', acervo.gota, acervo.brilho, 48);
    this.metal = new Lote('cristais-retorta', acervo.faceta, acervo.solido, 32);
    this.vapor = new Lote('vapor-retorta', acervo.gota, acervo.vapor, 24);
    this.vapor.renderOrder = 4;
    this.add(this.metal, this.luz, this.vapor);
  }

  iniciar() {
    this.luz.count = this.metal.count = this.vapor.count = 0;
    this.visible = false;
  }

  enviar() {
    this.visible = this.luz.count + this.metal.count + this.vapor.count > 0;
    this.luz.enviar();
    this.metal.enviar();
    this.vapor.enviar();
  }

  volume(lote: Lote, cor: number, x: number, y: number, z: number, raio: number, altura = raio) {
    this.pos.set(x, y, z);
    this.giro.identity();
    this.gravar(lote, cor, raio, altura);
  }

  haste(lote: Lote, cor: number, a: THREE.Vector3, b: THREE.Vector3, raio: number) {
    this.pos.lerpVectors(a, b, 0.5);
    const altura = this.direcao.subVectors(b, a).length() * 0.5;
    if (altura < 0.0001) return;
    this.giro.setFromUnitVectors(this.eixo, this.direcao.normalize());
    this.gravar(lote, cor, raio, altura);
  }

  private gravar(lote: Lote, cor: number, raio: number, altura: number) {
    if (raio < 0.001 || lote.count >= lote.instanceMatrix.count) return;
    this.escala.set(raio, altura, raio);
    this.matriz.compose(this.pos, this.giro, this.escala);
    lote.setMatrixAt(lote.count, this.matriz);
    lote.setColorAt(lote.count++, this.cor.setHex(cor));
  }

  destruir() {
    this.removeFromParent();
    this.luz.dispose();
    this.metal.dispose();
    this.vapor.dispose();
  }
}
