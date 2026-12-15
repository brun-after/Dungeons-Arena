// Flora do Mundo. O gerador 2D e o cenário instanciado usam exatamente a mesma malha.
// As medidas são frações da altura adulta, salvo as cores e os ângulos. Ver docs/FLORA.md.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { AGULHA, atlasFlora, CASCA, FOLHA, PENDENTE } from './atlas-flora';

type Sorteio = () => number;
// Ramos pequenos ocupam poucos pixels. Mantenha a dobra apenas nos leques maiores.
const RETO = [0, 1];
const DOBRADO = [0, 0.5, 1];
const VOLTA = Math.PI * 2;
const ANGULO_AUREO = 2.399963;
const cima = new Vector3(0, 1, 0);
const radial = (a: number, d: number, y: number) => new Vector3(Math.cos(a) * d, y, Math.sin(a) * d);

let material: MeshStandardMaterial | undefined;
function materialFlora(r: Sorteio): MeshStandardMaterial {
  material ??= new MeshStandardMaterial({ map: atlasFlora(r), vertexColors: true, alphaTest: 0.34, shadowSide: DoubleSide, roughness: 1 });
  return material;
}

/** Uma malha indexada por variante. A casca ocupa o quadrante opaco do mesmo atlas das folhas. */
class Ramos {
  private posicoes: number[] = [];
  private normais: number[] = [];
  private cores: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];

  private vertice(p: Vector3, n: Vector3, cor: Color, tipo: number, u: number, v: number): void {
    this.posicoes.push(p.x, p.y, p.z);
    this.normais.push(n.x, n.y, n.z);
    this.cores.push(cor.r, cor.g, cor.b);
    this.uv.push((tipo % 2 + 0.02 + u * 0.96) / 2, (Math.floor(tipo / 2) + 0.02 + v * 0.96) / 2);
  }

  madeira(inicio: Vector3, fim: Vector3, base: number, ponta: number, cor: Color, lados = 3): void {
    const eixo = fim.clone().sub(inicio).normalize();
    const x = new Vector3(1, 0, 0);
    if (Math.abs(eixo.x) > 0.9) x.copy(cima);
    const z = x.clone().cross(eixo).normalize();
    x.crossVectors(eixo, z);
    const pe = cor.clone().multiplyScalar(0.72);
    for (let i = 0; i <= lados; i++) {
      const a = VOLTA * i / lados;
      const n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a));
      const k = this.posicoes.length / 3;
      this.vertice(inicio.clone().addScaledVector(n, base), n, pe, CASCA, i / lados, 0);
      this.vertice(fim.clone().addScaledVector(n, ponta), n, cor, CASCA, i / lados, 1);
      if (i > 0) this.indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }

  /** Ramo em duas seções, com dobra na nervura transversal e luz crescente até as pontas. */
  leque(tipo: number, origem: Vector3, a: number, alcance: number, subida: number, largura: number, arco: number, cor: Color, ponta: Color): void {
    const lado = radial(a + Math.PI / 2, largura / 2, 0);
    const dir = radial(a, alcance, subida);
    const normal = radial(a, tipo === PENDENTE ? 0.6 : 0.28, 1).normalize();
    for (const t of (arco < 0.031 ? RETO : DOBRADO)) {
      const centro = origem.clone().addScaledVector(dir, t);
      if (t === 0.5) centro.y += arco;
      const tom = cor.clone().lerp(ponta, t);
      const k = this.posicoes.length / 3;
      for (const sinal of [-1, 1]) {
        const p = centro.clone().addScaledVector(lado, sinal * (t === 0 ? 0.58 : 1));
        const n = normal.clone().addScaledVector(lado, sinal * 1.6).addScaledVector(dir, t * 1.4).normalize();
        this.vertice(p, n, tom, tipo, sinal < 0 ? 0 : 1, t);
      }
      if (t > 0) this.indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }

  malha(altura: number, mat: MeshStandardMaterial): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.posicoes, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normais, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.cores, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    g.scale(altura, altura, altura);
    return new Mesh(g, mat);
  }
}

const PERFIS = {
  carvalho: { altura: 3.05, casca: 0x79543a, sombra: 0x28432a, sol: 0x94aa43, abertura: 0.31, inicio: 0.34, ramos: 10 },
  faia: { altura: 3.23, casca: 0x998d75, sombra: 0x365e37, sol: 0xb4c759, abertura: 0.16, inicio: 0.31, ramos: 11 },
  outono: { altura: 2.82, casca: 0x664131, sombra: 0x982e18, sol: 0xffb439, abertura: 0.22, inicio: 0.37, ramos: 9 },
  salgueiro: { altura: 2.84, casca: 0x625139, sombra: 0x244533, sol: 0x90aa58, abertura: 0.26, inicio: 0.31, ramos: 10 },
  pinheiro: { altura: 3.58, casca: 0x72462c, sombra: 0x163735, sol: 0x609065, abertura: 0.26, inicio: 0.18, ramos: 60 },
  pinheiro_neve: { altura: 3.32, casca: 0x584032, sombra: 0x193532, sol: 0x548077, abertura: 0.28, inicio: 0.17, ramos: 54 },
  morta: { altura: 2.62, casca: 0x94806c, sombra: 0, sol: 0, abertura: 0.27, inicio: 0.36, ramos: 7 },
  arbusto: { altura: 0.72, casca: 0x76503c, sombra: 0x254329, sol: 0x91ac46, abertura: 0.44, inicio: 0.04, ramos: 7 },
  arbusto_seco: { altura: 0.65, casca: 0x916a43, sombra: 0x70402a, sol: 0xc89548, abertura: 0.46, inicio: 0.04, ramos: 6 },
};
type Especie = keyof typeof PERFIS;
export function ehFlora(nome: string): nome is Especie {
  return Object.hasOwn(PERFIS, nome);
}

export function flora(nome: Especie, r: Sorteio, sorteioAtlas: Sorteio): Mesh {
  const perfil = PERFIS[nome];
  const g = new Ramos();
  const altura = perfil.altura * (0.82 + r() * 0.33);
  const arbusto = nome === 'arbusto' || nome === 'arbusto_seco';
  const pinho = nome === 'pinheiro' || nome === 'pinheiro_neve';
  const seca = nome === 'morta';
  const pendente = nome === 'salgueiro';
  const casca = new Color(perfil.casca);
  const sombra = new Color(perfil.sombra);
  const sol = new Color(perfil.sol).offsetHSL((r() - 0.5) * (nome === 'outono' ? 0.105 : 0.045), 0, 0);
  const rumo = r() * VOLTA;
  const inclinacao = (pinho ? 0.04 : 0.16) * r();
  const abertura = perfil.abertura * (0.89 + 0.32 * r());
  const inicio = perfil.inicio * (0.69 + r() * 0.38);
  const espessura = (pinho ? 0.024 : nome === 'faia' ? 0.033 : 0.048) * (0.84 + r() * 0.32);
  const pe = new Vector3();
  const forquilha = radial(rumo, inclinacao * 0.25, inicio);
  const alto = radial(rumo + 0.65, inclinacao, pinho ? 0.96 : 0.77);

  if (!arbusto) {
    for (let i = 0; i < 5; i++) {
      const raiz = radial(rumo + i * VOLTA / 5, espessura * (1.9 + r()), -0.012);
      g.madeira(pe.clone().lerp(forquilha, 0.25), raiz, espessura * 0.61, 0.006, casca);
    }
    g.madeira(pe, forquilha, espessura * 1.35, espessura * 0.85, casca, 8);
    g.madeira(forquilha, alto, espessura * 0.88, 0.006, casca, 7);
  }

  const quantidade = perfil.ramos + Math.floor(r() * 3);
  for (let i = 0; i < quantidade; i++) {
    const t = i / quantidade;
    const a = rumo + i * ANGULO_AUREO + r() * 0.49;
    const base = forquilha.clone().lerp(alto, t);
    const d = abertura * (0.74 + r() * 0.48);
    if (pinho) {
      const comp = d * (1 - t * 0.79);
      const queda = comp * (r() * 0.44 - 0.61 + t * 0.79);
      const verde = sol.clone().multiplyScalar(0.65 + t * 0.55 + r() * 0.35);
      g.leque(AGULHA, base, a, comp, queda, comp * 1.22, comp * 0.12, sombra, verde);
      if (i % 2 === 0) {
        const ramo = base.clone().add(radial(a, comp * 0.25, queda * 0.25));
        g.leque(AGULHA, ramo, a + 0.55, comp * 0.68, queda - 0.07, comp * 0.72, 0.008, sombra, verde);
      }
      if (nome === 'pinheiro_neve' && r() > 0.22) {
        const neve = new Color(0xecf5f9).multiplyScalar(0.7 + r() * 0.3);
        const topo = base.clone().addScaledVector(cima, 0.012);
        g.leque(AGULHA, topo, a, comp * 0.91, queda, comp * 0.82, comp * 0.13, new Color(0x72899a), neve);
      }
      continue;
    }

    const alcance = d * (1 - t ** (nome === 'carvalho' ? 3 : 1.65) * 0.86);
    const dobra = base.clone().add(radial(a, alcance * 0.52, 0.05 + r() * 0.08));
    const ponta = dobra.clone().add(radial(a + r() - 0.5, alcance * 0.48, (0.04 + r() * 0.11) * (1 - t)));
    g.madeira(arbusto ? pe : base, dobra, espessura * (0.59 - t * 0.33), 0.012, casca, 4);
    g.madeira(dobra, ponta, 0.013, 0.005, casca);
    if (seca) {
      for (const lado of [-1, 1]) {
        const bifurcacao = ponta.clone().add(radial(a + lado, 0.035 + r() * 0.08, r() * 0.14));
        g.madeira(ponta, bifurcacao, 0.007, 0.001, casca);
      }
      continue;
    }

    const tamanho = (arbusto ? 0.36 : 0.215) * (0.8 + r() * 0.38);
    const luz = sol.clone().multiplyScalar(0.69 + 0.43 * t + 0.26 * r());
    const leques = arbusto ? 7 : 13;
    for (let j = 0; j < leques; j++) {
      const azimute = a + j * ANGULO_AUREO;
      const dist = tamanho * (0.61 + r() * 0.56);
      const elevacao = tamanho * (r() * 1.37 - 0.47);
      const cor = luz.clone().multiplyScalar(0.81 + elevacao / tamanho * 0.38);
      g.leque(FOLHA, ponta, azimute, dist, elevacao, tamanho * 1.16, tamanho * 0.14, sombra, cor);
    }
    if (pendente) {
      for (let j = -2; j <= 2; j++) {
        const dir = a + j * 0.62;
        const origem = ponta.clone().add(radial(dir, tamanho * 0.64, 0.04));
        g.leque(PENDENTE, origem, dir, 0.089, -0.21 - r() * 0.24, 0.12, 0.02, luz, sol.clone().multiplyScalar(0.65));
      }
    }
  }
  return g.malha(altura, materialFlora(sorteioAtlas));
}
