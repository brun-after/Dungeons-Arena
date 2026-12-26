import { desenharEncantos } from './encantos';
import type { Destrocos3d } from './cena3d/destrocos3d';
import type { SistemaParticulas } from './particulas';
import type { NomePreset } from './presets-particula';
// Marco 19 (17/10/2026): 35 composições exclusivas e campos reais; lê apenas eventos e estado.
import { Graphics, type Container } from 'pixi.js';
import dados from '../data/combos.json';
import { ticksDe } from '../core/tempo';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import { centroDaCelula, type Projecao } from './projecao';
import { LoteDestrocos } from './lote-destrocos';
import { desenharTelecinese } from './telecinese';
import { desenharRetorta } from './vfx/ultimates/retorta2d';
import { TrilhasDeResina } from './vfx/ultimates/retorta-resina';
import { desenharMuralha } from './campos-comuns';
import { PisosDosCampos } from './pisos-dos-campos';
import { desenharFormaCombo } from './desenhos-combo';

export const VISUAIS_COMBO = new Map(dados.combos.map((c) => [c.id, c.visual]));
interface Ativo { id: string; x: number; y: number; ox: number; oy: number; ax: number; ay: number; mx: number; my: number; inicio: number }
export class CamadaCombosTaticos {
  private readonly g = new Graphics();
  private readonly resina = new TrilhasDeResina();
  private ativos: Ativo[] = [];
  private readonly fragmentos: LoteDestrocos;
  private readonly pisos: PisosDosCampos;
  constructor(camada: Container, private readonly projecao: () => Projecao, private readonly reduzido: () => boolean, private readonly simples: () => boolean, private readonly limite = 24, private readonly particulas?: SistemaParticulas, chao = camada, private readonly chaoNo3d: () => boolean = () => false, private readonly emCamera?: (x: number, y: number) => boolean) {
    this.pisos = new PisosDosCampos(chao);
    camada.addChild(this.g);
    this.fragmentos = new LoteDestrocos(camada, particulas);
  }
  ligar(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, agora: () => number): void {
    bus.on('comboFeito', (ev) => {
      const ator = estado().entidades.find((e) => e.id === ev.id);
      const alvo = estado().entidades.find((e) => e.id === ev.alvoId);
      this.ativos.push({ id: ev.combo, x: ev.x ?? alvo?.x ?? ator?.x ?? 0, y: ev.y ?? alvo?.y ?? ator?.y ?? 0, ox: ev.origemX ?? ator?.x ?? 0, oy: ev.origemY ?? ator?.y ?? 0, ax: ev.atorX ?? ator?.x ?? 0, ay: ev.atorY ?? ator?.y ?? 0, mx: ev.miraX ?? ev.x ?? alvo?.x ?? 0, my: ev.miraY ?? ev.y ?? alvo?.y ?? 0, inicio: agora() });
      this.ativos = this.ativos.slice(-this.limite);
      const visual = VISUAIS_COMBO.get(ev.combo);
      const emissao: Record<string, NomePreset> = { espiral: 'vento', estandarte: 'runas', flechas: 'chuva', cristais: 'cristais', silhuetas: 'sombra', hexagonos: 'cristais', orbita: 'runas', leque: 'leque', lascas: 'pedra', chifres: 'chamas', elos: 'faiscas', fissuras: 'pedra', casulo: 'cristais', escudo: 'sagrado', runas: 'runas', constelacao: 'estrelas', raizes: 'pedra', muralha: 'pedra', fumaca: 'sombra', faiscas: 'sangue', gotas: 'sagrado', selo: 'sagrado', gota: 'bolhas', jaula: 'bolhas', eclipse: 'sombra', triangulo: 'corte', filamentos: 'bolhas', proa: 'cristais', tres_aneis: 'runas', fio: 'sombra' };
      const desenho = visual?.formas[0];
      if (visual && desenho && !this.reduzido()) this.particulas?.emitir(emissao[desenho] ?? 'faiscas', ev.x ?? alvo?.x ?? ator?.x ?? 0, ev.y ?? alvo?.y ?? ator?.y ?? 0, Number.parseInt(visual.cor.slice(1), 16));
    });
  }
  desenhar(estado: EstadoJogo, agora: number, alpha = 0, cena3d?: Destrocos3d, ctx?: ContextoSimulacao): void {
    const g = this.g.clear();
    const projetar = (x: number, y: number) => { const p = centroDaCelula(x, y); return this.projecao().projetar(p.x, p.y); };
    desenharEncantos(g, estado, projetar, !!cena3d, this.reduzido(), this.emCamera);
    this.fragmentos.comecar();
    for (const t of estado.telecineses ?? []) {
      const ator = t.esperaAte !== undefined ? buscarEntidade(estado, t.fonte.id) : undefined;
      const voo = ator ? { ...t, x: ator.px, y: ator.py } : t;
      desenharTelecinese(this.fragmentos, voo, estado.tick + alpha, projetar, this.reduzido(), this.emCamera, cena3d);
    }
    this.fragmentos.terminar();
    desenharRetorta(g, estado, projetar, alpha, !!cena3d, this.reduzido(), this.emCamera, this.resina, ctx);
    const campos = estado.camposTaticos ?? [];
    // 14/12/2026 (D-226): com a cena 3D, o chão dos campos é desenhado no mundo (render/cena3d/chao-elemental3d.ts).
    this.pisos.desenhar(this.chaoNo3d() ? [] : campos, estado.tick, agora, this.projecao(), this.reduzido(), this.simples(), cena3d ? undefined : estado, this.emCamera);
    const paredes = campos.filter(c => c.tipo === 'muralha' && !(c.construto && !c.habilidadeId) && c.ateTick > estado.tick);
    paredes.sort((a,b) => projetar(a.x,a.y).y - projetar(b.x,b.y).y);
    for (const c of paredes) {
      if (c.elemento === 'terra' && this.chaoNo3d()) continue;
      const altura = c.elemento === 'terra' && !this.reduzido()
        ? Math.min(1, (estado.tick - c.proximoPulso + 1) / ticksDe(280), (c.ateTick - estado.tick) / ticksDe(360)) : 1;
      desenharMuralha(g, c.habilidadeId, c.x, c.y, projetar, altura);
    }
    this.ativos = this.ativos.filter((a) => agora - a.inicio < (VISUAIS_COMBO.get(a.id)?.duracaoMs ?? 800));
    for (const a of this.ativos) {
      const v = VISUAIS_COMBO.get(a.id);
      if (!v) continue;
      const t = this.reduzido() || this.simples() ? .5 : (agora - a.inicio) / v.duracaoMs;
      const origem = projetar(a.ox, a.oy);
      const cor = Number.parseInt(v.cor.slice(1), 16);
      const escala = v.movimento === 'expandir' ? .55 + t * .6 : v.movimento === 'contrair' || v.movimento === 'convergir' ? 1.2 - t * .55 : v.movimento === 'pulsar' ? .9 + Math.sin(t * Math.PI * 4) * .15 : 1;
      const giro = v.movimento === 'girar' ? t * Math.PI : 0;
      for (const [i, forma] of v.formas.entries()) {
        const destino = v.destinos[i];
        const fim = destino === 'ator' ? projetar(a.ax, a.ay) : destino === 'mira' ? projetar(a.mx, a.my) : destino === 'origem' ? origem : projetar(a.x, a.y);
        const yBase = v.movimento === 'avancar' ? origem.y + (fim.y - origem.y) * Math.min(1, t * 2) : fim.y;
        const y = yBase + (v.movimento === 'subir' ? -t * 20 : v.movimento === 'cair' ? (t - 1) * 20 : 0);
        const x = v.movimento === 'avancar' ? origem.x + (fim.x - origem.x) * Math.min(1, t * 2) : fim.x;
        desenharFormaCombo(g, forma, x, y, (i === 0 ? 26 : 19) * escala, giro, i === 0 ? cor : 0xe9e3d9, this.reduzido() ? .7 : Math.min(.85, 1 - t * .7));
      }
    }
  }
  destruir(): void { this.fragmentos.destruir(); this.pisos.destruir(); this.g.destroy(); this.ativos = []; }
}
