import { Container } from 'pixi.js';
import { DT_MS } from '../core/loop';
import { lerPreferencias } from '../plataforma/preferencias';
import { texturasDoAdorno } from './adornos';
import { pose } from './caminhada';
import { FormaEspectral } from './forma-espectral';
import { PosturasElementais } from './posturas-elementais';
import type { EfeitoCanonico } from '../combat/registro-efeitos';
import { RigToken } from './rig-token';
import type { BibliotecaCriaturas } from './texturas-criaturas';
import type { P } from './vfx/cena';

/** A galeria usa o mesmo material do combate sobre uma figura equipada, nas duas projeções. */
export class PreviaFormaEspectral {
  readonly corpo = new Container({ label: 'conjurador-espectral-da-galeria' });
  private readonly figura = this.corpo.addChild(new Container());
  private readonly material = new FormaEspectral(this.figura);
  private readonly outras = new PosturasElementais(this.figura, this.corpo);
  private efeitos: { tipo: EfeitoCanonico['tipo']; habilidadeId: string; valor: number; ateTick: number }[] = [];
  private readonly movimento = lerPreferencias().movimentoReduzido;
  private readonly sistema = matchMedia('(prefers-reduced-motion: reduce)');
  private biblioteca: Promise<BibliotecaCriaturas | null> | undefined;
  private atlas: BibliotecaCriaturas | null = null;
  private rig: RigToken | null = null;
  private equipada = false;
  private vista: '34' | 'cima' | null = null;
  private readonly portador = { morto: false, efeitos: [] as { tipo: 'fantasma'; habilidadeId: string; inicioTick: number; ateTick: number }[] };

  selecionar(ativa: boolean): void {
    this.corpo.visible = ativa;
    this.portador.efeitos.length = 0;
    this.material.destruir();
    this.outras.destruir();
    this.efeitos.length = 0;
    if (ativa && !this.biblioteca) {
      this.biblioteca = import('./texturas-criaturas').then(modulo => modulo.carregarBiblioteca());
      void this.biblioteca.then(atlas => { this.atlas = atlas; });
    }
  }

  get pronta(): boolean { return !!this.rig && this.equipada; }

  aplicar(inicioMs: number, duracaoMs: number): void {
    this.portador.efeitos = [{ tipo: 'fantasma', habilidadeId: 'postura_trevas', inicioTick: inicioMs / DT_MS, ateTick: (inicioMs + duracaoMs) / DT_MS }];
  }
  aplicarPostura(id: string, efeitos: readonly EfeitoCanonico[], inicioMs: number): void {
    this.efeitos = efeitos.map(ef => ({ tipo: ef.tipo, habilidadeId: id, valor: ef.valor, ateTick: (inicioMs + ef.duracaoMs) / DT_MS }));
  }

  quadro(pos: P, iso: boolean, agoraMs: number): boolean {
    if (!this.corpo.visible) return false;
    const vista = iso ? '34' : 'cima';
    const fonte = this.atlas?.fonte('guerreiro', vista, 0);
    if (!fonte) return false;
    if (!this.rig) {
      this.rig = new RigToken(fonte);
      this.figura.addChild(this.rig.raiz);
    }
    if (vista !== this.vista) {
      this.vista = vista;
      this.rig.trocarFonte(fonte);
      this.rig.aplicar({ pose: pose({ estilo: 'marcha', fase: 0, tMs: 0, andando: false, ataqueMs: null, tiras: false, reduzido: true }),
        alturaPx: 39, sentido: 1, rotacao: 0, direcao: { x: 1, y: 0 }, usarTiras: false, vistaDeCima: !iso });
    }
    const a = texturasDoAdorno('guerreiro', vista, null);
    this.rig.adornar(a?.atras ?? null, a?.frente ?? null, a?.arma ?? null, a?.pivo, null, 0, a?.secundaria ?? null);
    this.equipada = !!a?.arma;
    this.corpo.position.set(pos.x, pos.y);
    const reduzido = this.movimento === 'sistema' ? this.sistema.matches : this.movimento === 'sempre';
    this.material.atualizar(this.portador, agoraMs / DT_MS, pos, agoraMs, reduzido);
    this.outras.atualizar(this.efeitos, agoraMs / DT_MS, iso ? -37 : -16, false, reduzido, agoraMs);
    return true;
  }
}
