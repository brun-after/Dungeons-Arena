// Os pisos dos campos táticos (o campo de fogo, de gelo, das trevas, a névoa, o pântano, o círculo de cura) e do chão
// amaldiçoado do Alquimista. 13/12/2026 (D-226): sem a textura quadrada esticada na área; cada campo é a mancha do
// elemento, com contorno próprio e a animação dele (render/chao-elemental.ts). Some aos poucos no último segundo.
import { Container, Graphics } from 'pixi.js';
import type { EstadoJogo } from '../core/estado';
import { gravarSelo, pisoDoEncanto, tempoDoEncanto, type Traco } from './selos-mago';
import type { CampoTatico } from '../combat/estado-tatico';
import { DT_MS } from '../core/loop';
import { CELULA_PX } from './camera-calculo';
import { materiaDoCampo } from './campos-comuns';
import { desenharChaoElemental, type PincelDoChao } from './chao-elemental';
import type { Projecao } from './projecao';

/** Quanto o campo leva para sumir no fim (e aparecer no começo). */
const FADE_MS = 600;

export class PisosDosCampos {
  private readonly camada = new Container({ label: 'superficies-dos-campos', zIndex: -Infinity });
  private readonly base = new Graphics();
  private readonly detalhes = new Graphics();
  private comSelos = false;
  private readonly nasceu = new Map<number, number>();

  constructor(pai: Container) {
    pai.addChild(this.camada);
    this.camada.addChild(this.base, this.detalhes);
  }

  desenhar(campos: readonly CampoTatico[], tick: number, agora: number, projecao: Projecao, reduzido: boolean, simples: boolean, estado?: EstadoJogo, emCamera?: (x:number,y:number)=>boolean): void {
    if (campos.length === 0 && this.nasceu.size === 0 && !this.comSelos && !estado?.encantos?.length) return;
    this.comSelos = !!estado?.encantos?.length;
    this.base.clear();
    this.detalhes.clear();
    const ponto = (x: number, y: number) => projecao.projetar((x + 0.5) * CELULA_PX, (y + 0.5) * CELULA_PX);
    const pincel: PincelDoChao = { base: this.base, ar: this.detalhes, plano: ponto, tela: ponto };
    const vistos = new Set<number>();
    for (const c of campos) {
      if (c.tipo === 'muralha' || c.ateTick <= tick) continue;
      vistos.add(c.id);
      const nasceu = this.nasceu.get(c.id) ?? agora;
      this.nasceu.set(c.id, nasceu);
      const falta = (c.ateTick - tick) * DT_MS;
      const alfa = reduzido ? 1 : Math.min(1, 0.3 + (agora - nasceu) / FADE_MS, falta / FADE_MS);
      desenharChaoElemental(pincel, { semente: c.id, x: c.x, y: c.y, raio: c.raio, quadrada: c.tipo !== 'amaldicoado' }, materiaDoCampo(c), reduzido ? 0 : agora, { alfa, simples });
    }
    if (estado?.encantos) {
      const traco: Traco = (x,y,X,Y,largura,color,alpha) => {
        const a = ponto(x,y), b = ponto(X,Y);
        this.detalhes.moveTo(a.x,a.y).lineTo(b.x,b.y).stroke({ color, alpha, width: Math.max(1,largura*CELULA_PX), cap: 'round' });
      };
      for (const c of estado.encantos) {
        if (emCamera && !emCamera(c.x,c.y)) continue;
        const piso = pisoDoEncanto(c);
        if (piso) {
          const alfa = tempoDoEncanto(c,tick,reduzido).alfa * piso.intensidade;
          desenharChaoElemental(pincel,piso,piso.materia,reduzido ? 0 : agora,{ alfa, simples });
        }
        gravarSelo(estado,c,reduzido,traco);
      }
    }
    for (const id of this.nasceu.keys()) if (!vistos.has(id)) this.nasceu.delete(id);
  }

  destruir(): void {
    this.nasceu.clear();
    this.camada.destroy({ children: true });
  }
}
