import { Container } from 'pixi.js';
import { DT_MS } from '../core/loop';
import { lerPreferencias } from '../plataforma/preferencias';
import { equipamento3d } from './adornos';
import { Figura3d } from './figura-3d';
import { FormaEspectral } from './forma-espectral';
import { AtlasDePersonagens, existeArma3d, existeAtlas } from './personagens-3d';
import { PosturasElementais } from './posturas-elementais';
import type { EfeitoCanonico } from '../combat/registro-efeitos';
import type { P } from './vfx/cena';

/** A direção do atlas de frente para a câmera. */
const DE_FRENTE = 1;

/**
 * A galeria usa o mesmo material do combate sobre uma figura equipada. 06/12/2026: a figura é o guerreiro do atlas 3D
 * (antes, o token 2D); na vista de cima não há figura.
 */
export class PreviaFormaEspectral {
  readonly corpo = new Container({ label: 'conjurador-espectral-da-galeria' });
  private readonly figura = this.corpo.addChild(new Container());
  private readonly material = new FormaEspectral(this.figura);
  private readonly outras = new PosturasElementais(this.figura, this.corpo);
  private efeitos: { tipo: EfeitoCanonico['tipo']; habilidadeId: string; valor: number; ateTick: number }[] = [];
  private readonly movimento = lerPreferencias().movimentoReduzido;
  private readonly sistema = matchMedia('(prefers-reduced-motion: reduce)');
  private atlas: AtlasDePersonagens | null = null;
  private figura3d: Figura3d | null = null;
  private equipada = false;
  private readonly portador = { morto: false, efeitos: [] as { tipo: 'fantasma'; habilidadeId: string; inicioTick: number; ateTick: number }[] };

  selecionar(ativa: boolean): void {
    this.corpo.visible = ativa;
    this.portador.efeitos.length = 0;
    this.material.destruir();
    this.outras.destruir();
    this.efeitos.length = 0;
    if (ativa && !this.atlas) this.atlas = new AtlasDePersonagens();
  }

  get pronta(): boolean { return !!this.figura3d && this.equipada; }

  aplicar(inicioMs: number, duracaoMs: number): void {
    this.portador.efeitos = [{ tipo: 'fantasma', habilidadeId: 'postura_trevas', inicioTick: inicioMs / DT_MS, ateTick: (inicioMs + duracaoMs) / DT_MS }];
  }
  aplicarPostura(id: string, efeitos: readonly EfeitoCanonico[], inicioMs: number): void {
    this.efeitos = efeitos.map(ef => ({ tipo: ef.tipo, habilidadeId: id, valor: ef.valor, ateTick: (inicioMs + ef.duracaoMs) / DT_MS }));
  }

  quadro(pos: P, iso: boolean, agoraMs: number): boolean {
    if (!this.corpo.visible || !iso || !this.atlas) return false;
    const medidas = this.atlas.medidas('guerreiro');
    if (!medidas) return false;
    if (!this.figura3d) {
      this.figura3d = new Figura3d();
      this.figura.addChild(this.figura3d.raiz);
    }
    const equipamento = equipamento3d('guerreiro', null, existeArma3d, existeAtlas);
    const pronta = this.figura3d.atualizar(this.atlas, {
      modelo: 'guerreiro', estado: 'parado', direcao: DE_FRENTE, indice: 0, escala: medidas.escala, alturaPx: 0, tinta: 0xffffff,
      equipamento, branca: 0, pulso: 0, morto: false, runa: null, agoraMs,
    });
    this.figura3d.raiz.visible = pronta;
    this.equipada = pronta && !!equipamento?.arma.modelo;
    if (!pronta) return false;
    this.corpo.position.set(pos.x, pos.y);
    const reduzido = this.movimento === 'sistema' ? this.sistema.matches : this.movimento === 'sempre';
    this.material.atualizar(this.portador, agoraMs / DT_MS, pos, agoraMs, reduzido);
    this.outras.atualizar(this.efeitos, agoraMs / DT_MS, -37, false, reduzido, agoraMs);
    return true;
  }
}
