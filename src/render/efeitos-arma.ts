// O golpe de cada arma em partículas (marco 24, 25/10/2026, D-098). Só lê eventos e estado:
// - no impacto de um golpe de arma (o básico e as skills físicas de perto), o rastro pela natureza dele — corte em leque,
//   machadada com lascas, esmagar com o anel de choque, estocada com o traço da ponta — orientado de quem bate para o alvo;
// - a cor do rastro: o elemento da arma, a fúria (Guerreiro) ou o aço; o material do elemento no alvo;
// - por cima, a forma da arma (Épica, Lendária, Última), mais intensa quanto mais poderosa;
// - o giro (Redemoinho e afins): o vento girando junto do corpo enquanto dura e o anel de lâminas no lançamento;
// - no Guerreiro, o tremor leve também no básico (o golpe pesa mais).
// O que o golpe de arma desenha substitui o impacto genérico da habilidade (o `corte` e as `faiscas`).

import { ehBasico } from '../combat/basico';
import type { Elemento } from '../combat/elementos';
import { emFrenesi } from '../combat/furia';
import type { EstadoJogo } from '../core/estado';
import { msDe } from '../core/tempo';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import type { Entidade, PontoVisual } from '../entities/entidade';
import { DURACAO_GOLPE, type Golpe } from './caminhada';
import type { ControladorImpacto } from './impacto';
import { COR_FRENESI, presetDeImpacto } from './materiais';
import type { SistemaParticulas } from './particulas';
import { PRESETS_ELEMENTOS } from './presets-elementos';
import type { NomePreset } from './presets-particula';

const CORES_DA_FORJA = [0xff7935,0x91eeff,0xffe786,0x92db59,0xe3ba88,0xc8ffee,0xb589ec,0xffed93,0xe69fff,0xd22c45,0x92cfff,0xc5a0ff,0xff6642,0x62db8d,0xf1b85a,0x9289ff];
const COR_ACO = 0xe8ecf2;
const INTERVALO_GIRO_MS = 40;
/** O giro segue soltando vento um pouco depois do lançamento (o corpo ainda roda). */
const GIRO_MS = DURACAO_GOLPE.giro;

/** Marco 27 (D-126): os golpes de longe (disparo, arremesso, leitura) não deixam rastro de arma no alvo. */
const deLonge = (g: Golpe): g is 'disparo' | 'arremesso' | 'leitura' | 'nucleo' => g === 'disparo' || g === 'arremesso' || g === 'leitura' || g === 'nucleo';

const RASTRO: Readonly<Record<Exclude<Golpe, 'disparo' | 'giro' | 'arremesso' | 'leitura' | 'nucleo'>, NomePreset>> = {
  corte: 'golpe_corte',
  corte_pesado: 'golpe_machado',
  contundente: 'golpe_esmagar',
  contundente_leve: 'golpe_cajado',
  estocada: 'golpe_estocada',
  estocada_rapida: 'golpe_estocada_rapida',
  garra: 'golpe_corte',
};

/** Quantas vezes o rastro sai, pela forma da arma (o poder dela), com teto. */
const REPETE: Readonly<Record<string, number>> = { comum: 1, epica: 1, lendaria: 2, ultima: 2 };

export interface ArmaVisual {
  elemento: Elemento | null;
  forma: string | null;
}

export interface OpcoesEfeitosArma {
  mundo3d?: boolean;
  particulas: SistemaParticulas;
  impacto: ControladorImpacto;
  /** O golpe que a ação (pela chave) anima em quem a usa (null: não é golpe de arma). */
  golpeDe: (e: Entidade, chave: string) => Golpe | null;
  /** O elemento e a forma da arma na mão. */
  armaDe: (e: Entidade) => ArmaVisual;
  /** A cor do rastro de quem tem fúria (null: sem fúria). */
  corDaFuria: (e: Entidade, tick: number) => number | null;
  corElemento: (el: Elemento) => number;
}

export class EfeitosDeArma {
  private readonly posicoes = new Map<string, PontoVisual>();
  /** Os giros em curso: quem gira, até quando (ms) e de que cor. */
  private readonly giros = new Map<string, { ateMs: number; cor: number; ultimoMs: number }>();

  constructor(private readonly o: OpcoesEfeitosArma) {}

  /** O impacto genérico da habilidade fica de fora quando o golpe de arma o desenha. */
  cuidaDoImpacto(fonte: Entidade | undefined, chave: string): boolean {
    const g = fonte ? this.o.golpeDe(fonte, chave) : null;
    return g !== null && !deLonge(g);
  }

  private corDoRastro(e: Entidade, tick: number): number {
    // 13/12/2026 (D-224): na aura de ira, o rastro é o vermelho dela, por cima do elemento da arma.
    if (emFrenesi(e, tick)) return COR_FRENESI;
    const arma = this.o.armaDe(e);
    if (arma.elemento) return this.o.corElemento(arma.elemento);
    return this.o.corDaFuria(e, tick) ?? COR_ACO;
  }

  ligar(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, agora: () => number): void {
    const p = this.o.particulas;
    const entidade = (id: string) => estado().entidades.find((x) => x.id === id);
    const pos = (id: string): PontoVisual | null => {
      const e = entidade(id);
      return this.posicoes.get(id) ?? (e ? { x: e.x, y: e.y } : null);
    };
    bus.on('poderItem', ev => {
      if (ev.familia >= 16) {
        for (const q of ev.pontos) p.emitir(ev.familia === 19 ? 'golpe_faiscas' : 'vento_giro', q.x, q.y, ev.familia === 48 ? 0xc086ff : 0x91f4ff, undefined, { x: q.x - ev.x, y: q.y - ev.y });
        return;
      }
      const cor = CORES_DA_FORJA[ev.familia] ?? COR_ACO;
      for (const alvo of ev.pontos) {
        const direcao = { x: alvo.x - ev.x, y: alvo.y - ev.y };
        p.emitir(ev.familia === 9 ? 'golpe_corte' : ev.familia === 0 ? 'vento_giro' : 'golpe_faiscas', alvo.x, alvo.y, cor, undefined, direcao);
        if (ev.familia >= 4 && ev.familia !== 9) continue;
        p.emitir(presetDeImpacto(ev.familia === 1 ? 'gelo' : ev.familia === 2 ? 'raio' : ev.familia === 3 ? 'veneno' : 'fogo'), alvo.x, alvo.y, cor);
      }
    });
    bus.on('acaoIniciada', (ev) => {
      const e = entidade(ev.atorId);
      if (!e || ev.preparaGiro || ev.habilidadeId === 'redemoinho' || this.o.golpeDe(e, ev.chave) !== 'giro') return;
      const ate = msDe(ev.lancamentoTick - ev.tick);
      this.giros.set(e.id, { ateMs: agora() + Math.max(0, ate) + GIRO_MS, cor: this.corDoRastro(e, ev.tick), ultimoMs: 0 });
    });
    bus.on('impacto', (ev) => {
      if (ev.indice > 2 || ev.falha || ev.imune || ev.absorveu || ev.giroDaArma || ev.habilidadeId === 'redemoinho') return;
      const fonte = entidade(ev.fonteId);
      if (!fonte) return;
      const golpe = this.o.golpeDe(fonte, ev.chave);
      if (!golpe || deLonge(golpe)) return;
      const de = pos(ev.fonteId);
      const alvo = pos(ev.alvoId);
      if (!de || !alvo) return;
      const cor = this.corDoRastro(fonte, ev.tick);
      const dir = { x: alvo.x - de.x, y: alvo.y - de.y };
      const arma = this.o.armaDe(fonte);
      if (golpe === 'giro') {
        p.emitir('golpe_corte', alvo.x, alvo.y, cor, undefined, dir);
      } else {
        const vezes = REPETE[arma.forma ?? 'comum'] ?? 1;
        for (let i = 0; i < vezes; i++) p.emitir(RASTRO[golpe], alvo.x, alvo.y, cor, undefined, dir);
        if (golpe === 'corte' || golpe === 'corte_pesado') p.emitir('golpe_faiscas', alvo.x, alvo.y, cor, undefined, dir);
      }
      if (arma.elemento && ev.dano > 0) p.emitir(presetDeImpacto(arma.elemento), alvo.x, alvo.y, cor);
      // No 3D a ponta da arma já deixa vapor na trajetória real.
      if (!this.o.mundo3d && emFrenesi(fonte, ev.tick) && ehBasico(fonte, ev.habilidadeId)) {
        const a = p.naTela(de.x, de.y);
        const b = p.naTela(alvo.x, alvo.y);
        const angulo = Math.atan2(b.y - a.y, b.x - a.x);
        const estocada = golpe === 'estocada' || golpe === 'estocada_rapida';
        const n = p.reduzido ? 6 : 12;
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          const r = estocada ? 14 + 30 * t : 35;
          const theta = estocada ? angulo : angulo + (t - 0.5) * 2.1;
          p.emitirNaTela(PRESETS_ELEMENTOS.ira_rastro, a.x + r * Math.cos(theta), a.y + r * Math.sin(theta), COR_FRENESI);
        }
      }
      if (arma.forma === 'epica' || arma.forma === 'lendaria' || arma.forma === 'ultima') p.emitir(`forma_${arma.forma}`, alvo.x, alvo.y, cor, undefined, dir);
      // O Guerreiro: o básico também pesa (o tremor leve), e o crítico treme.
      if (ev.indice === 0 && this.o.corDaFuria(fonte, ev.tick) !== null) {
        this.o.impacto.pedir(ev.critico ? 'golpe' : 'golpe_leve', agora(), ev.fonteId, ev.alvoId);
      }
    });
    bus.on('acaoCancelada', (ev) => {
      this.giros.delete(ev.atorId);
    });
  }

  quadro(estado: EstadoJogo, agoraMs: number, posicao: (e: Entidade) => PontoVisual): void {
    this.posicoes.clear();
    for (const e of estado.entidades) this.posicoes.set(e.id, posicao(e));
    for (const [id, g] of this.giros) {
      if (agoraMs > g.ateMs) {
        this.giros.delete(id);
        continue;
      }
      if (agoraMs - g.ultimoMs < INTERVALO_GIRO_MS) continue;
      g.ultimoMs = agoraMs;
      const onde = this.posicoes.get(id);
      if (onde) this.o.particulas.emitir('vento_giro', onde.x, onde.y, g.cor);
    }
  }

  /** O anel de lâminas na borda do giro, no lançamento (chamado pelo explodir da área). */
  laminasDoGiro(centro: PontoVisual, cor: number): void {
    this.o.particulas.emitir('laminas_giro', centro.x, centro.y, cor);
  }
}
