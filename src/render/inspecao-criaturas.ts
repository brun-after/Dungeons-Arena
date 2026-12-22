// 22/12/2026. O clique usa os corpos do último quadro, já interpolados e elevados pelo
// relevo. As placas e os modelos vivos do Three também passam por estes rótulos Pixi.
import { Graphics, GraphicsContext, type Container } from 'pixi.js';
import { podeTransportar } from '../combat/alquimista/portadores';
import { especieInspecionavel } from '../combat/segredos-especie';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { vivo, type Entidade, type PontoVisual } from '../entities/entidade';
import { ehNpcAliado } from '../entities/npc-aliado';
import { relacao } from '../modos/relacao';
import type { Marcador } from './sprites';

interface Area {
  e: Entidade;
  npc: boolean;
  x: number;
  z: number;
  raio: number;
  topo: number;
  base: number;
  ponto: Graphics | null;
}

// A direita da barra fica reservada ao estado de combate. O pequeno "i" vai à esquerda.
const RAIO = 6;
const OURO = 0xffdc8e;

export class InspecaoDeCriaturas {
  private readonly alvos: Area[] = [];
  private readonly pontos: Graphics[] = [];
  private usados = 0;
  private mostrarIcones = false;
  private readonly desenho = new GraphicsContext()
    .circle(0, 0, RAIO).fill(0x191321).stroke({ color: OURO, width: 1.25 })
    .circle(0, -2.8, 1.15).rect(-1, -0.7, 2, 4.2).fill(OURO);

  constructor(private readonly camada: Container) {}

  iniciar(mostrarIcones: boolean): void {
    this.mostrarIcones = mostrarIcones;
    this.alvos.length = 0;
    this.usados = 0;
  }

  terminar(): void {
    for (let i = this.usados; i < this.pontos.length; i++) {
      const g = this.pontos[i];
      if (!g?.visible) break;
      g.visible = false;
    }
  }

  private ponto(xEsquerda: number, y: number, alfa: number): Graphics | null {
    if (!this.mostrarIcones) return null;
    const g = this.pontos[this.usados++] ??= this.camada.addChild(new Graphics({ context: this.desenho, label: 'inspecionar-criatura' }));
    const zoom = this.camada.parent?.scale.x ?? 1;
    const escala = Math.min(1.65, Math.max(1, 0.85 / zoom));
    g.position.set(xEsquerda - 3 - RAIO * escala, y);
    g.scale.set(escala);
    g.alpha = alfa;
    g.visible = true;
    return g;
  }

  registrar(estado: EstadoJogo, ctx: ContextoSimulacao, local: Entidade | undefined, m: Marcador, e: Entidade, largura: number, raio: number): void {
    if (!local || m.raiz.alpha <= 0 || !vivo(e) || e.bonecoAte || e.id === local.id) return;
    // Na mira da Manopla o toque no corpo deve valer mesmo acima da célula dos pés.
    const portador = local.retorta?.preparo && (e.arquetipo === 'jogador' || e.invocacao?.necromancia === 'servo')
      && podeTransportar(estado, ctx, local, e);
    if (!portador && (e.controlador !== 'ia' || e.arquetipo === 'jogador' || e.bolsa)) return;
    const npc = !portador && (e.invocacao?.comportamento === 'escoltado' || ehNpcAliado(estado, e));
    if (!portador && !npc && (!especieInspecionavel(ctx, e) || relacao(local, e, ctx.modo) !== 'hostil')) return;
    const { x, y, zIndex: z } = m.raiz;
    const ponto = npc || portador ? null : this.ponto(x - largura / 2, y + m.topo - 6, m.raiz.alpha);
    const base = m.silhueta.visible ? -m.topo : (m.vivo?.visible ? m.vivo.y : m.figura3d?.raiz.y ?? 0) + raio * 0.35;
    this.alvos.push({ e, npc, x, z, raio, topo: y + m.topo, base: y + base, ponto });
  }

  arvore(ctx: ContextoSimulacao, e: Entidade, p: PontoVisual & { z: number }, vida: boolean): void {
    if (!e.arvore || e.arvore.modo === 'dormindo' || !especieInspecionavel(ctx, e)) return;
    const k = e.arvore.visual.escala;
    const ponto = vida ? this.ponto(p.x - 20, p.y + 19, 1) : null;
    this.alvos.push({ e, npc: false, x: p.x, z: p.z, raio: 20 * k, topo: p.y - 68 * k, base: p.y + 6, ponto });
  }

  /** Pixels CSS do canvas. O ponto visível prevalece sobre o corpo de trás. */
  private atingir(tela: PontoVisual) {
    const p = this.camada.toLocal(tela);
    let corpo: Area | undefined, botao: Area | undefined;
    let melhor = Infinity;
    for (const a of this.alvos) {
      if (!vivo(a.e) || a.e.arvore?.modo === 'dormindo') continue;
      if (a.ponto) {
        const d = (p.x - a.ponto.x) ** 2 + (p.y - a.ponto.y) ** 2;
        if (d <= ((RAIO + 3) * a.ponto.scale.x) ** 2 && d < melhor) {
          botao = a;
          melhor = d;
        }
      }
      if (Math.abs(p.x - a.x) <= a.raio && p.y >= a.topo && p.y <= a.base && (!corpo || a.z >= corpo.z)) corpo = a;
    }
    return { alvo: botao ?? corpo, ponto: !!botao };
  }

  inspecionar(tela: PontoVisual) {
    const { alvo, ponto } = this.atingir(tela);
    return alvo && !alvo.npc ? { id: alvo.e.id, preset: alvo.e.preset, ponto } : null;
  }

  npcEm(tela: PontoVisual): Entidade | null {
    const { alvo } = this.atingir(tela);
    return alvo?.npc ? alvo.e : null;
  }

  destruir(): void {
    for (const g of this.pontos) g.destroy();
    this.desenho.destroy();
    this.pontos.length = this.alvos.length = 0;
  }
}
