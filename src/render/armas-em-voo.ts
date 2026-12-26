// As armas de arremesso em voo (marco 32, 31/10/2026, D-131). O projétil do básico de uma arma de arremesso (golpe
// `arremesso`: chakram, shuriken, machadinha, bumerangue…) é desenhado com o modelo da própria arma, no grau dela,
// girando no ar; a adaga e o arpeu voam de ponta. Antes, todas iam ao alvo com o mesmo brilho. Só apresentação.

import { Container, Sprite } from 'pixi.js';
import { ehOmbreira } from './equipamento-3d';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { msDe } from '../core/tempo';
import type { Arma3d } from './adornos';
import { CELULA_PX } from './camera-calculo';
import { golpeDaAcao } from './golpe-visual';
import { ALTURA_NO_AR } from './particulas';
import type { AtlasDePersonagens } from './personagens-3d';
import { centroDaCelula, type Projecao } from './projecao';
import { pontoEm } from '../combat/entrega/rota';
import { armaPorBasico } from '../data/basicos-do-arsenal';
import { CORES_DO_ARSENAL, viradaDaAura } from './arqueiro/arsenal';
import { imagemDoArremesso, texturaDoArremesso } from './texturas-arremessadas';

/** As que voam de ponta (sem girar). */
const DE_PONTA: ReadonlySet<string> = new Set(['adaga', 'arpeu']);
/** Voltas por segundo das que giram. */
const VOLTAS_POR_S: Readonly<Record<string,number>> = {
  chakram:4.5, shuriken:-6.5, machadinha:2.2, duplo:-3.4, falcoeiro:2.8, serrilhado:3.9, bumerangue:2.5,
};
/** Os atlas das armas são de 72 px por célula; o jogo desenha a 48. */
const ESCALA = CELULA_PX / 72;

/** O que o desenho sabe do dono de um projétil: o modelo (a arma de classe) e a arma 3D na mão. */
export interface DonoDoProjetil {
  modelo: string;
  arma: Arma3d | null;
  secundaria?: Arma3d | null;
  acaoSecundaria?: number | undefined;
}

export class ArmasEmVoo {
  private readonly sprites = new Map<number, Sprite>();
  private readonly lancamentos = new Map<number,{modelo:string;grau:number;imagem:string | undefined;ajusteDePonta:number;aura?:number}>();

  constructor(private readonly camada: Container) {}

  desenhar(
    estado: EstadoJogo,
    ctx: ContextoSimulacao,
    alpha: number,
    agoraMs: number,
    proj: Projecao,
    atlas: AtlasDePersonagens | null,
    donoDe: (id: string) => DonoDoProjetil | null,
    /** D-251: na cena 3D, a aura da arma do Arqueiro é da malha dela (cena3d/aura-da-arma3d.ts). */
    auraNo3d = false,
  ): void {
    const vistos = new Set<number>();
    for (const p of estado.projeteis) {
      if (!atlas || (p.saiEm ?? 0)>estado.tick || (p.var?.esperaAte ?? 0)>estado.tick) continue;
      let lancado=this.lancamentos.get(p.id);
      if(!lancado) {
        const dono=estado.entidades.find(e=>e.id===p.donoId), d=donoDe(p.donoId);
        if(!dono||!d) continue;
        const basico=armaPorBasico.get(p.habilidadeId);
        const aura=basico?.voo==='aura';
        if(basico?.voo && (!aura || auraNo3d)) continue;
        const desenho=aura || basico?.familia==='arremesso'?basico.id:undefined;
        if(!desenho && golpeDaAcao(ctx,dono,p.chave,d.modelo)!=='arremesso') continue;
        const secundaria=d.acaoSecundaria === p.acaoId || (!!desenho && d.arma?.modelo!==desenho && d.secundaria?.modelo===desenho);
        const usada=secundaria?d.secundaria:d.arma;
        if(!usada) continue;
        const slot=secundaria?'arma_secundaria':'arma_principal';
        const peca = dono.aparencia?.desenhos?.[slot];
        const imagem=aura?undefined:imagemDoArremesso(peca,dono.aparencia?.acabamentos?.[slot]);
        lancado={modelo:desenho??usada.modelo,grau:usada.grau,imagem,ajusteDePonta:peca === 'fixo-adaga' ? 137*Math.PI/180 : 0.35, ...(aura && {aura:viradaDaAura(basico.id)}),
          ...(aura && usada.modelo!==basico.id && !d.arma?.modelo.startsWith(basico.id) && {modelo:usada.modelo})};
        this.lancamentos.set(p.id,lancado);
      }
      vistos.add(p.id);
      const {modelo}=lancado;
      const t = ehOmbreira(modelo) ? null : atlas.arma(modelo, lancado.grau);
      if (!t) continue;
      let s = this.sprites.get(p.id);
      if (!s) {
        s = new Sprite();
        this.sprites.set(p.id, s);
        this.camada.addChild(s);
      }
      // A posição do tick, adiantada pelo quanto do próximo tick já passou.
      const avanco = (p.velocidade * msDe(alpha)) / 1000;
      const x = p.x + p.dirX * avanco;
      const y = p.y + p.dirY * avanco;
      const c = centroDaCelula(x, y);
      const pt = proj.projetar(c.x, c.y);
      const elevacao=p.rota ? pontoEm(p.rota,p.t ?? 0).z * 0.6 : 0;
      const altura = proj.visao === 'iso' ? (ALTURA_NO_AR + elevacao) * CELULA_PX : 0;
      const propria=texturaDoArremesso(lancado.imagem);
      s.texture = propria ?? t.textura;
      s.anchor.set(0.5);
      s.position.set(pt.x, pt.y - altura);
      // Marco 61 (D-223): o falcoeiro volta ao dono (o falcão do Aventureiro saiu).
      s.zIndex = pt.z + 1;
      s.scale.set(propria ? ESCALA*Math.max(t.textura.width,t.textura.height)/propria.width : ESCALA);
      if (lancado.aura!==undefined) { s.tint=CORES_DO_ARSENAL[modelo] ?? 0xdfe6ea; s.blendMode='add'; s.alpha=0.85; }
      if (DE_PONTA.has(modelo) || lancado.aura!==undefined) {
        const c2 = centroDaCelula(x + p.dirX, y + p.dirY);
        const frente = proj.projetar(c2.x, c2.y);
        s.rotation = Math.atan2(frente.x - pt.x, -(frente.y - pt.y)) + (lancado.aura ?? (propria?lancado.ajusteDePonta:0));
      } else s.rotation = ((agoraMs / 1000) * (VOLTAS_POR_S[modelo] ?? 3) * 2 * Math.PI) % (2 * Math.PI);
    }
    for (const [id, s] of this.sprites) {
      if (vistos.has(id)) continue;
      s.destroy();
      this.sprites.delete(id);
    }
    for(const id of this.lancamentos.keys()) if(!vistos.has(id)) this.lancamentos.delete(id);
  }

  destruir(): void {
    for (const s of this.sprites.values()) s.destroy();
    this.sprites.clear();
    this.lancamentos.clear();
  }
}
