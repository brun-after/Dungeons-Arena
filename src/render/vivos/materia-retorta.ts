import * as THREE from 'three';
import { AmpolaNaMao, moldarAmpola, texturaDaRetorta } from './vidro-retorta';

// Cortes assimétricos. A cauda do líquido estica no sentido do fluxo,
// a pluma abre em espiral e o cristal recebe duas pontas de alturas distintas.
function modelar(tipo: 'gota' | 'vapor' | 'lasca') {
  const pontos: number[] = [], cores: number[] = [], uv: number[] = [], faces: number[] = [];
  const lados = tipo === 'lasca' ? 6 : 9;
  function perfil(raios: number[], satelite: boolean) {
    for (const [j, r] of raios.entries()) {
      const t = j / (raios.length-1);
      for (let i = 0; i <= lados; ++i) {
        const a = i*Math.PI*2/lados;
        let x = r*Math.sin(a), y = 2*t-1, z = r*Math.cos(a);
        if (tipo === 'lasca') {
          x += 0.24*t*t;
          z *= 0.58;
          y += r*Math.sin(a+1)*0.16;
          if (satelite) { x = x*0.51 - 0.86*t; z = z*0.58 + 0.27; y = y*0.62 - 0.27; }
        } else if (tipo === 'vapor') {
          x += 0.44*Math.cos(t*5.6) + 0.12*Math.sin(3*a);
          z += 0.27*Math.sin(t*6.2);
        } else x += 0.24*t*t;
        const k = pontos.length/3;
        if (j && i) faces.push(k-lados-2,k-lados-1,k, k-lados-2,k,k-1);
        pontos.push(x, y, z);
        const luz = tipo === 'vapor' ? 1 : 0.28 + t*0.78 + 0.32*Math.max(0, Math.cos(a*2 + 0.3));
        cores.push(luz, luz*(0.93 + t*0.07), luz*(0.85 + t*0.15));
        uv.push(i/lados, t);
      }
    }
  }
  if (tipo === 'lasca') {
    perfil([0,0.7,0.89,0.76,0], false);
    perfil([0,0.73,0.94,0], true);
  } else perfil(tipo === 'vapor' ? [0,0.66,0.84,1,0.86,0.63,0.22,0] : [0,0.82,1,0.84,0.48,0.15,0], false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pontos,3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// Três lotes e, se estiver na mão, um frasco. A cena inteira compartilha as
// malhas, a pátina e a textura do vapor até o encerramento do elenco.
export class AcervoDaRetorta {
  readonly ampola = moldarAmpola();
  readonly gota = modelar('gota');
  readonly faceta = modelar('lasca');
  readonly pluma = modelar('vapor');
  readonly patina = texturaDaRetorta('patina');
  readonly fumaca = texturaDaRetorta('fumaca');
  readonly brilho = new THREE.MeshStandardMaterial({
    vertexColors: true, map: this.patina, roughness: 0.21, metalness: 0.29,
    transparent: true, opacity: 0.91, depthWrite: false,
  });
  readonly solido = new THREE.MeshStandardMaterial({
    vertexColors: true, map: this.patina, roughness: 0.38, metalness: 0.46, flatShading: true,
  });
  readonly vapor = new THREE.MeshBasicMaterial({
    map: this.fumaca, transparent: true, depthWrite: false, opacity: 0.46,
  });

  destruir() {
    this.ampola.dispose();
    this.gota.dispose();
    this.faceta.dispose();
    this.pluma.dispose();
    this.patina.dispose();
    this.fumaca.dispose();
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
  ampola?: AmpolaNaMao;
  private readonly cor = new THREE.Color();
  private readonly pos = new THREE.Vector3();
  private readonly escala = new THREE.Vector3();
  private readonly giro = new THREE.Quaternion();
  private readonly eixo = new THREE.Vector3(0, 1, 0);
  private readonly direcao = new THREE.Vector3();
  private readonly matriz = new THREE.Matrix4();

  constructor(private readonly acervo: AcervoDaRetorta) {
    super();
    this.name = 'efeitos-retorta';
    this.luz = new Lote('liquido-retorta', acervo.gota, acervo.brilho, 48);
    this.metal = new Lote('cristais-retorta', acervo.faceta, acervo.solido, 32);
    this.vapor = new Lote('vapor-retorta', acervo.pluma, acervo.vapor, 24);
    this.vapor.renderOrder = 4;
    this.add(this.metal, this.luz, this.vapor);
  }

  iniciar() {
    if (this.ampola) this.ampola.visible = false;
    this.luz.count = this.metal.count = this.vapor.count = 0;
    this.visible = false;
  }

  enviar() {
    this.visible = !!this.ampola?.visible || this.luz.count + this.metal.count + this.vapor.count > 0;
    this.luz.enviar();
    this.metal.enviar();
    this.vapor.enviar();
  }

  frasco() {
    if (!this.ampola) {
      this.ampola = new AmpolaNaMao(this.acervo.ampola);
      this.add(this.ampola);
    }
    return this.ampola;
  }

  volume(lote: Lote, cor: number, x: number, y: number, z: number, raio: number, altura = raio) {
    this.pos.set(x, y, z);
    this.giro.identity();
    this.gravar(lote, cor, raio, altura);
  }

  haste(lote: Lote, cor: number, a: THREE.Vector3, b: THREE.Vector3, raio: number, alongar = 1) {
    this.pos.lerpVectors(a, b, 0.5);
    const altura = this.direcao.subVectors(b, a).length() * 0.5;
    if (altura < 0.0001) return;
    this.giro.setFromUnitVectors(this.eixo, this.direcao.normalize());
    this.gravar(lote, cor, raio, altura*alongar);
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
    this.ampola?.destruir();
    this.luz.dispose();
    this.metal.dispose();
    this.vapor.dispose();
  }
}
