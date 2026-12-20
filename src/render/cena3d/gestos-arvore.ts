// 20/12/2026. Os segmentos de madeira e as folhas são instâncias das mesmas
// duas peças por cena. A animação só escreve matrizes, inclusive nas bifurcações.
import * as T from 'three';

const CIMA = new T.Vector3(0, 1, 0);
export const FOLHAS = 24;
export const RAMOS = 40;

export function laminaDeFolha() {
  const g = new T.BufferGeometry();
  // A dobra da nervura deixa duas faces legíveis mesmo vistas de lado.
  g.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, -1, -0.46, 0, -0.18, 0, 0.29, 0.03, 0.46, 0, -0.18, 0, 0, 1.12,
  ], 3));
  g.setAttribute('color', new T.Float32BufferAttribute([
    0.25, 0.35, 0.13, 0.45, 0.65, 0.4, 1.6, 1.65, 0.65, 0.78, 1, 0.6, 1.8, 1.8, 1,
  ], 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]);
  return g;
}

export class GestosDaArvore {
  private readonly pose = new T.Object3D();
  private readonly eixo = new T.Vector3();
  private readonly tom = new T.Color();

  /** Tronco até o chão: cada raiz desliza com atraso crescente em direção à ponta. */
  arrastar(pecas: T.InstancedMesh, casca: T.Color, passo: number, levantar: number,
    rumo: number, x: number, y: number, escala: number, altura: (x: number, y: number) => number) {
    pecas.count = 0;
    const chao = altura(x, y);
    const frente = Math.sin(rumo), lado = Math.cos(rumo);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.35;
      const u = Math.sin(a), v = Math.cos(a);
      let ax = u * 0.06, az = v * 0.06, ay = levantar + 0.09;
      const ciclo = passo + i * 2.74;
      const comprimento = 0.66 + (i % 3) * 0.06;
      for (let j = 1; j <= 5; j++) {
        const f = j / 5;
        const onda = Math.sin(ciclo - 4 * f);
        const tracao = 0.14 * Math.cos(ciclo - 2 * f) - 0.17 * f;
        const bx = f * (comprimento * u + tracao * frente + 0.13 * onda * v);
        const bz = f * (comprimento * v + tracao * lado - 0.13 * onda * u);
        const nivel = (altura(x + bx * escala, y + bz * escala) - chao) / escala;
        const by = nivel + 0.025 + (1 - f) ** 2 * (levantar + 0.28 + 0.16 * onda);
        this.segmento(pecas, casca, ax, ay, az, bx, by, bz, 0.122 - 0.10 * f, 1.3 - f * 0.5);
        if (j === 4) {
          const pontaX = bx - 0.16 * v, pontaZ = bz + 0.16 * u;
          this.segmento(pecas, casca, ax, ay, az, pontaX, by, pontaZ, 0.028, 1);
        }
        ax = bx; ay = by; az = bz;
      }
    }
    this.atualizar(pecas);
  }

  /** A fujona dispara com os joelhos no alto, as solas à frente e as mãos abertas. */
  correr(pecas: T.InstancedMesh, casca: T.Color, passo: number, quadril: number, susto: boolean) {
    pecas.count = 0;
    const pressa = susto ? 1 : 0.65;
    for (const lado of [-1, 1]) {
      const balanco = lado * Math.sin(passo);
      const dobra = Math.max(0, lado * Math.cos(passo));
      const joelho = 0.14 + pressa * balanco * 0.28;
      const sola = pressa * (0.5 * balanco - 0.28 * dobra);
      const peY = 0.08 + pressa * (dobra * 0.36 + 0.15 * Math.abs(balanco));
      const y = (peY + quadril) / 2 + dobra * 0.13;
      this.segmento(pecas, casca, lado * 0.085, quadril + 0.075, 0, lado * 0.18, y, joelho, 0.12);
      this.segmento(pecas, casca, lado * 0.18, y, joelho, lado * 0.18, peY, sola, 0.084);
      this.segmento(pecas, casca, lado * 0.18, peY, sola - 0.09, lado * 0.185, peY + 0.12 * balanco, sola + 0.26, 0.107, 1.55);

      const ombro = quadril + 0.38;
      const cotovelo = ombro + (susto ? 0.10 : -0.22) + 0.14 * balanco;
      const maoY = cotovelo + (susto ? 0.32 : -0.14);
      const maoX = lado * (0.54 + 0.14 * dobra);
      const maoZ = -balanco * 0.48 * pressa;
      this.segmento(pecas, casca, lado * 0.09, ombro, 0, lado * 0.43, cotovelo, maoZ * 0.56, 0.10);
      this.segmento(pecas, casca, lado * 0.43, cotovelo, maoZ * 0.56, maoX, maoY, maoZ, 0.082);
      this.segmento(pecas, casca, maoX, maoY - 0.06, maoZ, maoX, maoY + 0.085, maoZ, 0.104, 1.4);
      for (let i = -1; i <= 1; i++) {
        this.segmento(pecas, casca, maoX, maoY, maoZ, maoX + 0.13 * i, maoY + (susto ? 0.19 : -0.15),
          maoZ + 0.06 * i, 0.036, 1.75);
      }
    }
    this.atualizar(pecas);
  }

  private segmento(lote: T.InstancedMesh, cor: T.Color, ax: number, ay: number, az: number,
    bx: number, by: number, bz: number, largura: number, luz = 1.15) {
    const o = this.pose;
    this.eixo.set(bx - ax, by - ay, bz - az);
    o.scale.set(largura, this.eixo.length() + largura * 0.5, largura);
    o.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    o.quaternion.setFromUnitVectors(CIMA, this.eixo.normalize());
    o.updateMatrix();
    if (!lote.instanceColor?.version) lote.setColorAt(lote.count, this.tom.copy(cor).multiplyScalar(luz));
    lote.setMatrixAt(lote.count++, o.matrix);
  }

  /** A folhagem se reúne num vórtice. No fim do preparo ela abre um leque no rumo da mira. */
  folhas(lote: T.InstancedMesh, preparo: number, disparo: number, tom: number, altura: number) {
    const o = this.pose;
    const fase = preparo * 10 + disparo * 3;
    const abre = T.MathUtils.smoothstep(disparo, 0, 1);
    const porte = Math.min(preparo * 3, (1 - disparo) * 4, 1);
    const raio = 0.8 + 0.42 * preparo;
    for (let i = 0; i < FOLHAS; i++) {
      const a = fase + i * 2.4;
      const rumo = (i % 8 - 3.5) * 0.23;
      const d = (4 - 0.45 * Math.floor(i / 8)) * Math.min(1, abre * 1.42);
      const y = altura * (0.72 + 0.18 * Math.sin(a + i)) * (1 - preparo * 0.47);
      o.position.set(Math.sin(a) * raio * (1 - abre) + Math.sin(rumo) * d,
        y * (1 - abre) + abre * (0.48 + 0.24 * Math.sin(a * 2)),
        Math.cos(a) * raio * (1 - abre) + Math.cos(rumo) * d);
      o.rotation.set(0.35 * Math.cos(a), (a + Math.PI / 2) * (1 - abre) + rumo * abre, i + fase * 0.65);
      o.scale.setScalar(porte * (0.14 + 0.035 * (i % 3)));
      o.updateMatrix();
      lote.setMatrixAt(i, o.matrix);
      if (!lote.instanceColor?.version) lote.setColorAt(i, this.tom.setHex(i % 4 === 0 ? 0xffdb60 : tom));
    }
    this.atualizar(lote);
  }

  private atualizar(lote: T.InstancedMesh) {
    lote.instanceMatrix.needsUpdate = true;
    // Os índices, a casca e a luz de cada segmento são fixos durante a vida do lote.
    if (lote.instanceColor?.version === 0) lote.instanceColor.needsUpdate = true;
  }
}
