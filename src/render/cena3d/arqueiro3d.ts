// O Arqueiro no mundo 3D (26/12/2026, D-251): a linha de mira, os tiros de precisão, a Linha do Espelho, o Feixe polar e as
// marcas numa malha só (o desenho é o de render/arqueiro/), mais a aura das armas que ele empunha e o véu do espelho.

import type * as THREE from 'three';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import { QuadroDoArqueiro } from '../arqueiro/quadro';
import type { P } from '../vfx/cena';
import { AurasDeArma3d, type ArmaNaMao } from './aura-da-arma3d';
import { MalhaExtraordinaria } from './malha-extraordinaria';
import { VeusDoEspelho3d } from './veu-do-espelho3d';

/** A partir de quantos projéteis no ar o desenho se simplifica. */
const MUITOS = 60;

export class Arqueiro3d {
  private readonly malha: MalhaExtraordinaria;
  private readonly desenho = new QuadroDoArqueiro();
  private readonly auras: AurasDeArma3d;
  private readonly veus: VeusDoEspelho3d;

  constructor(cena: THREE.Scene, altura: (x: number, y: number) => number, private readonly ctx: ContextoSimulacao,
    private readonly pes: (id: string) => P | undefined, naMao: ArmaNaMao) {
    this.malha = new MalhaExtraordinaria(cena, altura);
    this.auras = new AurasDeArma3d(cena, altura, naMao);
    this.veus = new VeusDoEspelho3d(cena, altura);
  }

  quadro(estado: EstadoJogo, agoraMs: number, vista: readonly number[], idLocal: string | null, reduzido: boolean): void {
    const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = vista;
    const naVista = (p: P, folga: number) => p.x > x0 - folga && p.x < x1 + folga && p.y > y0 - folga && p.y < y1 + folga;
    const simples = estado.projeteis.length > MUITOS;
    this.desenho.desenhar(this.malha, { estado, ctx: this.ctx, idLocal, tempoMs: agoraMs, simples, reduzido, naVista, veu3d: true,
      onde: (e) => this.pes(e.id) ?? { x: e.px, y: e.py } });
    this.malha.exibir();
    this.veus.quadro(this.desenho.veus, reduzido ? 0 : agoraMs / 1000);
    this.auras.quadro(estado, reduzido ? 0 : agoraMs, simples || reduzido, (p) => naVista(p, 2));
  }

  destruir(): void {
    this.malha.destruir();
    this.auras.destruir();
    this.veus.destruir();
  }
}
