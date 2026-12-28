// Efeitos visuais do marco 24 (25/10/2026, D-094/D-095), separados de efeitos-habilidade.ts. Só leem eventos e estado:
// - a ultimate: o tremor forte acompanha o lançamento do Grimório;
// - o Guerreiro: o rastro da lâmina na cor da fúria (cinza, vermelho na metade, carmesim no Frenesi), o tremor
//   nos golpes de classe e críticos, as rachaduras incandescentes do
//   Salto esmagador, o anel branco do aparo e, no Frenesi (a aura de ira, D-224), a fumaça vermelha saindo do corpo;
// - o Mago tomado pelo elemento (marco 62, D-225): a matéria que sai do corpo, mais densa a cada estágio da
//   sobrecarga (na dupla, os dois elementos alternados), o anel da sobrecarga cheia e o estouro da descarga;
// - a vertente ligada: runas lentas na cor dela, em volta de quem a montou.
// Partículas sempre (nunca formas planas); o teto e o movimento reduzido valem como nas outras.

import type { Elemento } from '../combat/elementos';
import type { BuscaHabilidade } from '../combat/habilidades';
import type { EstadoJogo } from '../core/estado';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import type { Entidade, PontoVisual } from '../entities/entidade';
import { GuerreiroEmParticulas } from './guerreiro-visual';
import type { ControladorImpacto } from './impacto';
import { corDaFuria, corDaVertente, presetDeImpacto } from './materiais';
import type { SistemaParticulas } from './particulas';
import { PRESETS_ELEMENTOS } from './presets-elementos';
import type { TransformacaoVisual } from './transformacao-elemental';

const INTERVALO_FRENESI_MS = 76;
const INTERVALO_FURIA_MS = 380;
/** D-225: o intervalo das partículas do corpo por estágio da sobrecarga (0 a 3). */
const INTERVALO_TRANSFORMACAO_MS = [520, 340, 210, 120] as const;
const INTERVALO_CHEIA_MS = 650;
const INTERVALO_VERTENTE_MS = 1100;
const SALTO = 'salto_esmagador';

export interface OpcoesEfeitosClasse {
  mundo3d?: boolean;
  particulas: SistemaParticulas;
  impacto: ControladorImpacto;
  habilidades: BuscaHabilidade;
  /** A fúria do Guerreiro em [0, 1] (null: não tem fúria). */
  fracaoFuria: (e: Entidade, tick: number) => number | null;
  /** Marco 62 (D-225): a transformação elemental do Mago (null: nenhuma) e a cor de cada elemento. */
  transformacao: (e: Entidade, tick: number) => TransformacaoVisual | null;
  corElemento: (el: Elemento) => number;
  /** A skill é uma das 8 exclusivas da classe de quem a usou? */
  deClasse: (e: Entidade, habilidadeId: string) => boolean;
  /** O id da vertente ligada (null: nenhuma). */
  vertenteDe: (e: Entidade) => string | null;
}

export class EfeitosDeClasse {
  private readonly ultimo = new Map<string, number>();
  private readonly posicoes = new Map<string, PontoVisual>();
  private alternar = 0;
  private readonly guerreiro: GuerreiroEmParticulas | null;

  constructor(private readonly o: OpcoesEfeitosClasse) {
    this.guerreiro = o.mundo3d ? null : new GuerreiroEmParticulas(o.particulas, o.corElemento);
  }

  private vez(chave: string, agoraMs: number, intervaloMs: number): boolean {
    if (agoraMs - (this.ultimo.get(chave) ?? -Infinity) < intervaloMs) return false;
    this.ultimo.set(chave, agoraMs);
    return true;
  }

  ligar(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, agora: () => number): void {
    const p = this.o.particulas;
    const entidade = (id: string) => estado().entidades.find((x) => x.id === id);
    const pos = (id: string): PontoVisual | null => {
      const e = entidade(id);
      return this.posicoes.get(id) ?? (e ? { x: e.x, y: e.y } : null);
    };
    bus.on('ultimateUsada', (ev) => {
      const onde = pos(ev.id);
      if (!onde) return;
      this.o.impacto.pedir('ultimate', agora(), ev.id);
    });
    bus.on('efeitoResultado', ev => {
      if (ev.tipo !== 'dano_direto' || !ev.habilidadeId?.startsWith('colisao_') || ev.dano <= 0) return;
      const ponto = pos(ev.alvoId);
      if (!ponto) return;
      if (!this.o.mundo3d) p.emitir('rachadura', ponto.x, ponto.y, 0xf8bf7c); // 26/12/2026 (D-254): na cena 3D, guerreiro3d.ts
      this.o.impacto.pedir('golpe', agora(), ev.origemId, ev.alvoId);
    });
    bus.on('impacto', (ev) => {
      if (ev.dano <= 0 || ev.indice > 0) return;
      const fonte = entidade(ev.fonteId);
      const h = this.o.habilidades(ev.chave);
      if (!fonte || !h) return;
      const fracao = this.o.fracaoFuria(fonte, ev.tick);
      if (fracao === null) return;
      const alvo = pos(ev.alvoId);
      const v = fonte.guerreiro?.visual;
      const frenesi = (fonte.furia?.frenesiAteTick ?? 0) > ev.tick || (!!v?.frenesi && v.id === h.id && v.ate > ev.tick);
      // O rastro da lâmina (na cor da fúria) é do golpe de arma (efeitos-arma.ts); aqui, o que é só do Guerreiro.
      if (alvo && frenesi) p.emitir('brasas', alvo.x, alvo.y, corDaFuria(1, true));
      if (h.id === SALTO && alvo && !this.o.mundo3d) p.emitir('rachadura', alvo.x, alvo.y, corDaFuria(fracao, frenesi));
      // O tremor nos golpes fortes: as skills de classe (nem o básico nem as gerais) e os críticos.
      if (this.o.deClasse(fonte, h.id) || ev.critico) this.o.impacto.pedir('golpe', agora(), ev.fonteId, ev.alvoId);
    });
    // Marco 62 (D-225): a sobrecarga cheia (o anel no corpo) e a descarga (o estouro no lugar e o tremor).
    bus.on('sobrecargaCheia', (ev) => {
      const e = entidade(ev.id), onde = pos(ev.id);
      const t = e ? this.o.transformacao(e, ev.tick) : null;
      if (onde && t) p.emitir('sobrecarga_cheia', onde.x, onde.y, this.o.corElemento(t.a));
    });
    bus.on('descargaElemental', (ev) => {
      for (const el of ev.elementos) p.emitir(presetDeImpacto(el), ev.x, ev.y, this.o.corElemento(el));
      // A onda: no instante da descarga, a matéria corre pelo contorno do raio dela, em volta do Mago.
      const centro = pos(ev.id) ?? { x: ev.origemX, y: ev.origemY };
      p.emitir('sobrecarga_cheia', centro.x, centro.y, this.o.corElemento(ev.elementos[0] ?? 'fogo'));
      const passos = Math.max(8, Math.round(ev.raioOnda * 10));
      for (let i = 0; i < passos; i++) {
        const ang = (i / passos) * Math.PI * 2;
        const el = ev.elementos[i % ev.elementos.length] ?? 'fogo';
        p.emitir(i % 2 === 0 ? presetDeImpacto(el) : 'onda_sobrecarga', centro.x + Math.cos(ang) * ev.raioOnda, centro.y + Math.sin(ang) * ev.raioOnda, this.o.corElemento(el));
      }
      this.o.impacto.pedir('ultimate', agora(), ev.id);
    });
    bus.on('efeitoAplicado', (ev) => {
      if (ev.tipo !== 'resposta_aparo') return;
      const onde = pos(ev.alvoId);
      if (!onde) return;
      p.emitir('aparo', onde.x, onde.y, 0xffffff);
      this.o.impacto.pedir('golpe', agora(), ev.alvoId);
    });
  }

  quadro(estado: EstadoJogo, agoraMs: number, posicao: (e: Entidade) => PontoVisual): void {
    const p = this.o.particulas;
    // Marco 26 (29/10/2026, D-122): as marcas por id (frenesi:, furia:, dupla:…) não crescem sem fim.
    if (this.ultimo.size > 4 * estado.entidades.length + 64) {
      for (const [chave, ms] of this.ultimo) if (agoraMs - ms > 10_000) this.ultimo.delete(chave);
    }
    this.posicoes.clear();
    this.guerreiro?.quadro(estado, agoraMs, posicao);
    for (const e of estado.entidades) {
      if (e.morto) continue;
      const onde = posicao(e);
      this.posicoes.set(e.id, onde);
      const frenesi = (e.furia?.frenesiAteTick ?? 0) > estado.tick;
      if (frenesi && !this.o.mundo3d && this.vez(`frenesi:${e.id}`, agoraMs, INTERVALO_FRENESI_MS)) {
        const centro = p.naTela(onde.x, onde.y);
        for (const lado of [-1, 1]) {
          const h = Math.random();
          const largura = p.iso ? 7 + h * 6 : 11;
          p.emitirNaTela(PRESETS_ELEMENTOS.frenesi, centro.x + largura * lado, centro.y + (p.iso ? 10 - 32 * h : 8 - 16 * h), corDaFuria(1, true));
        }
      } else if (!frenesi && e.furia && this.vez(`furia:${e.id}`, agoraMs, INTERVALO_FURIA_MS)) {
        const f = this.o.fracaoFuria(e, estado.tick);
        if (f !== null && f >= 0.5) p.emitir('furia_meia', onde.x, onde.y, corDaFuria(f, false));
      }
      const t = e.encarnacao ? this.o.transformacao(e, estado.tick) : null;
      // 27/12/2026 (D-255): na cena 3D, a matéria que escapa do corpo é de cena3d/voo/corpo-tomado3d.ts.
      if (t && !this.o.mundo3d && this.vez(`trans:${e.id}`, agoraMs, INTERVALO_TRANSFORMACAO_MS[t.estagio] ?? 120)) {
        this.alternar = 1 - this.alternar;
        const el = t.b && this.alternar === 1 ? t.b : t.a;
        p.emitir(`trans_${el}`, onde.x, onde.y, this.o.corElemento(el));
      }
      // D-225: cheia, o corpo pulsa um anel de energia (a Descarga está pronta no próximo básico).
      if (t?.cheia && this.vez(`cheia:${e.id}`, agoraMs, INTERVALO_CHEIA_MS)) p.emitir('sobrecarga_cheia', onde.x, onde.y, this.o.corElemento(t.a));
      if (e.bolsa && this.vez(`vertente:${e.id}`, agoraMs, INTERVALO_VERTENTE_MS)) {
        const v = this.o.vertenteDe(e);
        if (v) p.emitir('aura_vertente', onde.x, onde.y, corDaVertente(v));
      }
    }
  }
}
