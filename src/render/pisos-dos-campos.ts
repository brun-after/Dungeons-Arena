import { Container, Graphics, MeshPlane, type Texture } from 'pixi.js';
import { hash01 } from '../combat/entrega/rota';
import type { CampoTatico } from '../combat/estado-tatico';
import { CELULA_PX } from './camera-calculo';
import { materiaDoCampo } from './campos-comuns';
import type { Projecao } from './projecao';
import { texturaDoCampo, type MateriaDoCampo } from './superficie-magica';

const VERTICES = 4;
interface Piso {
  malha: MeshPlane;
  projecao?: Projecao;
  x?: number;
  y?: number;
  raio?: number;
}

function soltar(piso: Piso): void {
  const geometria = piso.malha.geometry;
  piso.malha.destroy();
  geometria.destroy(true);
}

/** A textura acompanha a projeção e o relevo; o alcance termina na beira das células extremas. */
function assentar(piso: Piso, c: CampoTatico, projecao: Projecao): void {
  if (piso.projecao === projecao && piso.x === c.x && piso.y === c.y && piso.raio === c.raio) return;
  const buffer = piso.malha.geometry.getAttribute('aPosition').buffer;
  const lado = (2 * c.raio + 1) * CELULA_PX;
  const esquerda = (c.x - c.raio) * CELULA_PX, topo = (c.y - c.raio) * CELULA_PX;
  for (let y = 0; y < VERTICES; y++) for (let x = 0; x < VERTICES; x++) {
    const ponto = projecao.projetar(esquerda + x * lado / (VERTICES - 1), topo + y * lado / (VERTICES - 1));
    const i = 2 * (y * VERTICES + x);
    buffer.data[i] = ponto.x; buffer.data[i + 1] = ponto.y;
  }
  buffer.update();
  piso.projecao = projecao; piso.x = c.x; piso.y = c.y; piso.raio = c.raio;
}

function vidaNaSuperficie(g: Graphics, c: CampoTatico, materia: MateriaDoCampo, projecao: Projecao, agora: number, simples: boolean): void {
  const raio = (c.raio + 0.5) * 0.81, iso = projecao.visao === 'iso' ? 0.5 : 1;
  const quantidade = simples ? 4 : Math.min(14, 6 + 2 * c.raio);
  for (let i = 0; i < quantidade; i++) {
    const x = c.x + 0.5 + (2 * hash01(c.id, 2*i) - 1) * raio;
    const y = c.y + 0.5 + (2 * hash01(c.id, 2*i+1) - 1) * raio;
    const p = projecao.projetar(x * CELULA_PX, y * CELULA_PX);
    const fase = (agora / (1250 + i * 74) + hash01(c.id, i+40)) % 1;
    const sino = Math.sin(fase * Math.PI);
    if (materia === 'pantano') {
      const r = 2 + 4 * sino;
      if (fase < 0.78) {
        g.ellipse(p.x, p.y - r * 0.4, r, r * 0.73).fill({ color: 0x415535, alpha: 0.88 });
        const cx = p.x - r*0.09, cy = p.y-r*0.4, reflexo = r*0.57, inicio = Math.PI*1.12;
        g.moveTo(cx + Math.cos(inicio)*reflexo, cy + Math.sin(inicio)*reflexo)
          .arc(cx, cy, reflexo, inicio, Math.PI*1.68).stroke({ color: 0xd0d895, width: 1.2, alpha: 0.78 });
      } else {
        const t = (fase - 0.78) / 0.22;
        g.ellipse(p.x, p.y, 3 + t * 7, (3 + t * 7) * iso).stroke({ color: 0xa0b46c, width: 1, alpha: 0.7 * (1-t) });
      }
    } else if (materia === 'brasas') {
      g.ellipse(p.x, p.y, 3, 1.7 * iso).fill({ color: 0xf69b57, alpha: 0.45 + 0.28 * sino });
      g.circle(p.x + fase * 2, p.y - 8 * fase, 1.25).fill({ color: 0xffc379, alpha: sino * 0.9 });
    } else if (materia === 'geada') {
      const altura = 3 + 2 * sino;
      g.poly([p.x-3,p.y, p.x-1,p.y-altura, p.x+2,p.y-altura-2, p.x+2,p.y-1]).fill({ color: 0xb5dbe5, alpha: 0.8 });
      g.moveTo(p.x-1,p.y).lineTo(p.x+2,p.y-altura-2).stroke({ color: 0xe8fbf7, width: 0.9, alpha: 0.75 });
    } else if (materia === 'consagrado') {
      g.moveTo(p.x, p.y-7*fase).lineTo(p.x,p.y-2-7*fase).stroke({ color: 0xffdb95, width: 1.6, alpha: sino*0.8 });
    } else {
      const escura = materia === 'sombra';
      const deriva = 4 * fase;
      g.moveTo(p.x-8+deriva,p.y).bezierCurveTo(p.x-2,p.y-3-sino*3, p.x+3,p.y+1-deriva, p.x+8+deriva,p.y-3-deriva)
        .stroke({ color: escura ? 0x9b80ae : 0xafc69a, width: escura ? 1.8 : 3.5, alpha: (escura ? 0.58 : 0.32)*sino });
    }
  }
}

export class PisosDosCampos {
  private readonly camada = new Container({ label: 'superficies-dos-campos', zIndex: -Infinity });
  private readonly detalhes = new Graphics();
  private readonly texturas = new Map<MateriaDoCampo, Texture>();
  private readonly pisos = new Map<number, Piso>();
  constructor(pai: Container) {
    pai.addChild(this.camada);
    this.camada.addChild(this.detalhes);
  }

  desenhar(campos: readonly CampoTatico[], tick: number, agora: number, projecao: Projecao, reduzido: boolean, simples: boolean): void {
    if (campos.length === 0 && this.pisos.size === 0) return;
    this.detalhes.clear();
    const vistos = new Set<number>();
    for (const c of campos) {
      if (c.tipo === 'muralha' || c.ateTick <= tick) continue;
      vistos.add(c.id);
      const materia = materiaDoCampo(c);
      let piso = this.pisos.get(c.id);
      let textura = this.texturas.get(materia);
      if (!textura) { textura = texturaDoCampo(materia); this.texturas.set(materia, textura); }
      if (!piso) {
        const malha = new MeshPlane({ texture: textura, verticesX: VERTICES, verticesY: VERTICES });
        malha.autoResize = false;
        piso = { malha };
        this.pisos.set(c.id, piso);
        this.camada.addChildAt(malha, this.camada.children.length - 1);
      }
      if (piso.malha.texture !== textura) piso.malha.texture = textura;
      assentar(piso, c, projecao);
      vidaNaSuperficie(this.detalhes, c, materia, projecao, reduzido ? 0 : agora, simples);
    }
    for (const [id, piso] of this.pisos) if (!vistos.has(id)) {
      soltar(piso);
      this.pisos.delete(id);
    }
  }

  destruir(): void {
    for (const piso of this.pisos.values()) soltar(piso);
    this.pisos.clear();
    this.camada.destroy({ children: true });
    for (const textura of this.texturas.values()) textura.destroy(true);
    this.texturas.clear();
  }
}
