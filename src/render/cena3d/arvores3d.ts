// 20/12/2026. Uma árvore oculta usa a mesma malha, o mesmo material e a
// mesma variação da mata. As peças móveis só nascem quando ela se levanta.
import * as T from 'three';
import type { EstadoJogo } from '../../core/estado';
import { msDe } from '../../core/tempo';
import type { ArvoreViva } from '../../entities/arvore';
import type { AcaoEmCurso, Entidade } from '../../entities/entidade';
import { CELULA_PX } from '../camera-calculo';
import { variarPlanta } from './cenario3d';
import type { AlturaDoChao3d } from './chao-elemental3d';
import type { Regioes3d } from './regioes3d';
import { FOLHAS, GestosDaArvore, laminaDeFolha, RAMOS } from './gestos-arvore';
import { rostoDeCasca } from './rosto-de-casca';

const FRENTE = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 4);
const SUAVE = T.MathUtils.smoothstep;

function criarPecas() {
  return {
    rostos: new Map<string, T.BufferGeometry>(),
    galho: new T.CylinderGeometry(0.65, 1, 1, 5),
    madeira: new T.MeshLambertMaterial(),
    folha: laminaDeFolha(),
    verniz: new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  };
}

function despertar(pecas: ReturnType<typeof criarPecas>, a: ArvoreViva, t: Exemplar, sombras: boolean) {
  const ramos = new T.InstancedMesh(pecas.galho, pecas.madeira, RAMOS);
  ramos.frustumCulled = false;
  ramos.castShadow = ramos.receiveShadow = sombras;
  ramos.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const especie = a.visual.nome.replace(/_\d+$/, '');
  const chave = especie + '-' + a.tipo;
  let g = pecas.rostos.get(chave);
  if (!g) {
    g = rostoDeCasca(a.tipo, t.casca);
    pecas.rostos.set(chave, g);
  }
  const rosto = new T.Mesh(g, t.corpo.material);
  rosto.castShadow = rosto.receiveShadow = sombras;
  const cor = especie === 'outono' || especie === 'morta' ? 0xff852d : especie === 'pinheiro_neve' ? 0x9bfddd : 0x9bdc42;
  const enxame = new T.InstancedMesh(pecas.folha, pecas.verniz, FOLHAS);
  enxame.frustumCulled = false;
  enxame.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return { rosto, ramos, enxame, cor, copa: abrirCopa(t) };
}

interface Exemplar {
  base: T.Group;
  corpo: T.InstancedMesh;
  casca: T.Color;
  visual: ArvoreViva['visual'];
  tipo: ArvoreViva['tipo'];
  porte: number;
  partes?: ReturnType<typeof despertar>;
  ms: number;
  passo: number;
  erguida: number;
  rumo: number;
  golpe: AcaoEmCurso | null;
  mira: number;
  quadro: number;
}

// Afasta só as folhas baixas que cruzam a linha de visão do rosto.
// O giro aleatório e a escala da planta estão na matriz da instância.
function abrirCopa(t: Exemplar) {
  const { corpo, visual } = t;
  const original = corpo.geometry;
  const pos = original.getAttribute('position'), uv = original.getAttribute('uv');
  const matriz = new T.Matrix4();
  corpo.getMatrixAt(0, matriz);
  const p = new T.Vector3();
  const levantar = new Float32Array(pos.count);
  // As agulhas do pinheiro formam leques largos que atravessam o centro.
  const largura = visual.nome.startsWith('pinheiro') ? .76 : .42;
  let baixa = false;
  for (let i = 0; i < pos.count; i++) {
    if (uv.getX(i) > .5 && uv.getY(i) > .5) continue; // Madeira
    p.fromBufferAttribute(pos, i).applyMatrix4(matriz).divideScalar(visual.escala);
    const frente = (p.x + p.z) * Math.SQRT1_2;
    const lado = Math.abs(p.x - p.z) * Math.SQRT1_2;
    const arco = .9 + .56 * frente - .31 * lado * lado;
    const sobe = (arco - p.y) * SUAVE(frente, -.18, .18) * (1 - SUAVE(lado, largura, largura + .47));
    if (sobe <= 0) continue;
    levantar[i] = sobe * visual.escala / matriz.elements[5];
    baixa = true;
  }
  if (!baixa) return;
  const aberta = original.clone();
  const vertices = aberta.getAttribute('position');
  let anterior = 0;
  return {
    animar(erguida: number) {
      if (anterior === erguida) return;
      anterior = erguida;
      corpo.geometry = erguida ? aberta : original;
      if (!erguida) return;
      for (let i = 0; i < pos.count; i++) vertices.setY(i, pos.getY(i) + (levantar[i] ?? 0) * erguida);
      vertices.needsUpdate = true;
    },
    destruir() { aberta.dispose(); },
  };
}

function soltar(t: Exemplar) {
  t.partes?.copa?.destruir();
  t.base.removeFromParent();
  t.corpo.dispose();
  t.partes?.ramos.dispose();
  t.partes?.enxame.dispose();
}

export class Arvores3d {
  private readonly arvores = new Map<string, Exemplar>();
  private readonly gestos = new GestosDaArvore();
  private pecas?: ReturnType<typeof criarPecas>;
  private desenho = 0;

  constructor(
    private readonly cena: T.Scene,
    private readonly modelo: Regioes3d['modelo'],
    private readonly altura: AlturaDoChao3d,
    private readonly sombras: boolean,
  ) {}

  private montar(a: ArvoreViva, ms: number): Exemplar | null {
    const v = a.visual;
    const m = this.modelo(v.nome);
    const p = m?.tipo === 'malha' && m.partes[0];
    if (!p) return null;
    const base = new T.Group();
    const corpo = new T.InstancedMesh(p.geometria, p.material, 1);
    corpo.castShadow = this.sombras && p.sombra;
    corpo.receiveShadow = this.sombras;
    const giro = new T.Quaternion(), escala = new T.Vector3(), cor = new T.Color();
    variarPlanta(v, giro, escala, cor);
    corpo.setMatrixAt(0, new T.Matrix4().compose(new T.Vector3(), giro, escala));
    corpo.setColorAt(0, cor);
    // A textura de casca e a cor da madeira começam na primeira raiz do modelo.
    const casca = new T.Color().fromBufferAttribute(p.geometria.getAttribute('color'), 0);
    if (!p.geometria.boundingBox) p.geometria.computeBoundingBox();
    const porte = (p.geometria.boundingBox?.max.y ?? 3) * escala.y;
    base.add(corpo);
    this.cena.add(base);
    return {
      base, corpo, casca, porte, visual: v, tipo: a.tipo, ms, passo: v.x + v.y,
      erguida: a.modo === 'dormindo' ? 0 : 1, rumo: Math.PI / 4, golpe: null, mira: 0, quadro: 0,
    };
  }

  quadro(estado: Pick<EstadoJogo, 'entidades' | 'tick'>, vista: readonly number[], ms: number,
    alcancePx?: readonly [number, number, number, number]) {
    this.desenho++;

    const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = vista;
    for (const e of estado.entidades) {
      const a = e.arvore;
      if (!a || e.morto || e.bonecoAte) continue;
      const anterior = this.arvores.get(e.id);
      if (e.px + 5 < x0 || e.py + 5 < y0 || e.px > x1 + 5 || e.py > y1 + 5) {
        // O outro painel da party pode reutilizar o modelo e o passo. Fora da vista não há animação.
        if (anterior && alcancePx && (e.px + 5) * CELULA_PX >= alcancePx[0] && (e.py + 5) * CELULA_PX >= alcancePx[1]
          && (e.px - 5) * CELULA_PX <= alcancePx[2] && (e.py - 5) * CELULA_PX <= alcancePx[3]) {
          anterior.quadro = this.desenho;
          anterior.base.visible = false;
        }
        continue;
      }
      const v = a.visual;
      let t: Exemplar;
      if (!anterior || anterior.tipo !== a.tipo || anterior.visual.nome !== v.nome ||
        anterior.visual.x !== v.x || anterior.visual.y !== v.y || anterior.visual.escala !== v.escala) {
        const nova = this.montar(a, ms);
        if (!nova) continue;
        if (anterior) soltar(anterior);
        this.arvores.set(e.id, nova);
        t = nova;
      } else t = anterior;
      t.quadro = this.desenho;
      t.base.visible = true;
      const x = e.px + v.x - Math.round(v.x), y = e.py + v.y - Math.round(v.y);
      const dx = x + 0.5 - t.base.position.x, dy = y + 0.5 - t.base.position.z;
      if (anterior === t && (dx || dy)) t.rumo = Math.atan2(dx, dy);
      else if (e.rumoX || e.rumoY) t.rumo = Math.atan2(e.rumoX, e.rumoY);
      t.base.position.set(x + 0.5, this.altura(x, y), y + 0.5);
      const dt = Math.min(100, Math.max(0, ms - t.ms));
      t.ms = ms;
      const dorme = a.modo === 'dormindo';
      t.erguida = T.MathUtils.clamp(t.erguida + (dorme ? -dt : dt) / 220, 0, 1);
      if (dorme && !t.erguida) {
        if (t.partes) {
          t.partes.ramos.visible = t.partes.rosto.visible = t.partes.enxame.visible = false;
          t.partes.copa?.animar(0);
          t.corpo.position.y = 0;
          t.corpo.rotation.set(0, 0, 0);
          t.golpe = null;
        }
        continue;
      }
      this.animar(t, a, e, x, y, dt, estado.tick);
    }
    for (const [id, t] of this.arvores) if (t.quadro !== this.desenho) {
      soltar(t);
      this.arvores.delete(id);
    }
  }

  private animar(t: Exemplar, a: ArvoreViva, e: Entidade, x: number, y: number, dt: number, tick: number) {
    this.pecas ??= criarPecas();
    if (!t.partes) {
      t.partes = despertar(this.pecas, a, t, this.sombras);
      t.base.add(t.partes.rosto, t.partes.ramos, t.partes.enxame);
    }
    const { rosto, ramos, enxame, cor } = t.partes;
    const erguida = SUAVE(t.erguida, 0, 1);
    const k = a.visual.escala;
    const bipes = a.tipo === 'fujona', corre = a.modo === 'fugindo';
    t.passo += dt * (corre ? 0.021 : bipes ? 0.011 : e.acao ? 0.003 : 0.008);
    const balanco = Math.sin(t.passo);
    const subida = bipes ? 0.62 + 0.19 * Math.abs(balanco) : 0.21 + 0.049 * balanco;
    const elevacao = subida * k * erguida;

    // O golpe é publicado durante a conjuração. Conservamos a direção na
    // recuperação, depois que a simulação já retirou a ação da ficha.
    if (e.acao) {
      t.golpe = e.acao;
      t.mira = Math.atan2(e.acao.alvoX - e.px, e.acao.alvoY - e.py);
    } else if (t.golpe && (tick < t.golpe.lancamentoTick || msDe(tick - t.golpe.lancamentoTick) > 340)) t.golpe = null;
    const golpe = t.golpe;
    const preparo = golpe ? Math.min(1, (tick - golpe.inicioTick) / Math.max(1, golpe.lancamentoTick - golpe.inicioTick)) : 0;
    const solta = golpe ? Math.max(0, msDe(tick - golpe.lancamentoTick) / 340) : 0;
    const rumo = golpe ? t.mira : t.rumo;
    const cabecada = golpe?.habilidadeId === 'cabecada_arvore';
    const vento = golpe?.habilidadeId === 'folhas_arvore';
    const avanco = cabecada
      ? (0.95 * SUAVE(preparo, 0.66, 1) - 0.21 * SUAVE(preparo, 0, 0.6)) * (1 - SUAVE(solta, 0, 1))
      : corre ? 0.23 : 0.055 * erguida;
    const oscilacao = (bipes ? 0.14 : 0.04) * balanco * erguida;
    const sx = Math.sin(rumo), sz = Math.cos(rumo);
    t.corpo.position.y = elevacao;
    t.corpo.rotation.set(avanco * sz + oscilacao * sx, vento ? 0.31 * Math.sin(preparo * Math.PI) : 0, -avanco * sx + oscilacao * sz);

    ramos.visible = rosto.visible = erguida > 0;
    if (!erguida) {
      enxame.visible = false;
      return;
    }
    ramos.scale.setScalar(k * erguida);
    if (bipes) {
      ramos.rotation.y = rumo;
      this.gestos.correr(ramos, t.casca, t.passo, subida, corre);
    } else {
      this.gestos.arrastar(ramos, t.casca, t.passo, subida, rumo, x, y, k * erguida, this.altura);
    }
    t.partes.copa?.animar(erguida);
    rosto.scale.setScalar(k * erguida);
    rosto.position.copy(t.corpo.position);
    rosto.quaternion.copy(t.corpo.quaternion).multiply(FRENTE);
    enxame.visible = vento;
    if (vento) {
      enxame.rotation.y = rumo;
      this.gestos.folhas(enxame, preparo, solta, cor, t.porte);
    }
  }

  cobre(x: number, y: number) {
    for (const { base } of this.arvores.values()) {
      if (!base.visible) continue;
      const dx = base.position.x - x - 0.5, dy = base.position.z - y - 0.5;
      if (dx >= -1 && dy >= -1 && dx <= 3 && dy <= 3) return true;
    }
    return false;
  }

  destruir() {
    for (const t of this.arvores.values()) soltar(t);
    this.arvores.clear();
    if (!this.pecas) return;
    const p = this.pecas;
    p.folha.dispose();
    p.verniz.dispose();
    p.galho.dispose();
    p.madeira.dispose();
    for (const g of p.rostos.values()) g.dispose();
  }
}
