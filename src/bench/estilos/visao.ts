// O que o robô com estilo vê a cada tick (23/12/2026, D-237): quem é hostil e a que distância, o que está pronto na
// barra, os movimentos da classe com carga e a ultimate. Cada estilo (guerreiro.ts, mago.ts...) decide a partir daqui.
// Puro: só lê o estado; quem age são os comandos que o robô devolve.

import { basicoDeAgora } from '../../combat/artifice/teclas';
import { ehBasico } from '../../combat/basico';
import { acaoBloqueada } from '../../combat/efeitos';
import { excedeLimite } from '../../combat/efeitos-fluxo';
import { alcanceDe, custoDaHabilidade, recargaRestante } from '../../combat/acao';
import { medidorCheio } from '../../combat/carga-ultimate';
import { resistenciaPct } from '../../combat/elementos';
import { modificadorDoArqueiro } from '../../combat/flechas';
import { celulasDaForma } from '../../combat/formas';
import { celulaOcupada, chebyshev } from '../../combat/geometria';
import type { Habilidade } from '../../combat/habilidades';
import { alcanceNoNivel, movimentosDosBotoes, parametros } from '../../combat/movimento-classe';
import { habilidadeDoAtor } from '../../combat/perfil';
import { ultimateDe } from '../../combat/ultimate-do-par';
import type { Celula, Comando } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import { vivo, type Entidade } from '../../entities/entidade';
import { imunePorPlacas, placasRestantes } from '../../entities/criaturas/placas-vida';
import { podeFerir } from '../../modos/relacao';
import { passavel } from '../../world/fase';
import { emDirecao, unitario, type Rumo } from './rumos';

/** Quantas direções o robô compara para fugir ou contornar (a cada 22,5 graus). */
const DIRECOES_AVALIADAS = 16;
/** Quanto pesa cada célula além do raio, ao recuar em volta da horda. */
const PESO_DO_LACO = 0.05;
/** Até onde uma horda ainda é "a luta de agora". */
export const RAIO_DA_LUTA = 10;

export interface Mira {
  /** O que vai no comando: a célula (skill de chão) ou o id do hostil. */
  alvo: Celula | string;
  celula: Celula;
  acertos: number;
}

export interface SkillPronta {
  h: Habilidade;
  custo: number;
  /** A melhor mira de agora; null se ninguém está ao alcance. */
  mira: Mira | null;
}

export class Visao {
  readonly tick: number;
  /** Os hostis vivos, do mais perto para o mais longe (quem invoca antes das invocações dele). */
  readonly hostis: Entidade[];

  /** A imunidade esconde o alvo da mira, mas não da avaliação de perigo ou da fuga. */
  readonly alvos: Entidade[];
  readonly placas: boolean;

  constructor(readonly estado: EstadoJogo, readonly ctx: ContextoSimulacao, readonly eu: Entidade,
    readonly preferir?: (e: Entidade) => boolean) {
    this.tick = estado.tick;
    const doJogador = new Set(estado.entidades.filter((e) => e.controlador !== 'ia').map((e) => e.id));
    const invocada = (e: Entidade) => (e.invocacao && doJogador.has(e.invocacao.donoId) ? 1 : 0);
    this.hostis = estado.entidades
      .filter((e) => e !== eu && vivo(e) && podeFerir(eu, e, ctx.modo))
      .sort((a, b) => invocada(a) - invocada(b) || this.longe(a) - this.longe(b) || (a.id < b.id ? -1 : 1));
    this.alvos = this.hostis.filter(e => !imunePorPlacas(e, this.tick));
    this.placas = this.alvos.some(e => this.celulas(e) <= RAIO_DA_LUTA && placasRestantes(e) > 0);
  }

  /** Evita sobrepor duas janelas que já atravessam a placa. */
  get janela(): boolean {
    return (this.eu.perfuracao?.janelaAte ?? 0) > this.tick;
  }

  /** A distância do corpo (contínua). */
  longe(c: { px: number; py: number }): number {
    return Math.hypot(c.px - this.eu.px, c.py - this.eu.py);
  }

  /** A distância em células (a das regras de alcance). */
  celulas(e: Entidade): number {
    return chebyshev(celulaOcupada(this.eu), celulaOcupada(e));
  }

  /** Os hostis da luta de agora. */
  get luta(): Entidade[] {
    return this.hostis.filter((e) => this.celulas(e) <= RAIO_DA_LUTA);
  }

  quantos(raio: number, centro: Celula = this.eu): number {
    return this.hostis.filter((e) => chebyshev(centro, e) <= raio).length;
  }

  /** Os que vêm atrás de mim. */
  get cacadores(): Entidade[] {
    return this.hostis.filter((e) => e.ia?.alvoId === this.eu.id);
  }

  /** A distância do hostil mais perto (infinita sem ninguém). */
  get perto(): number {
    return this.hostis[0] ? this.celulas(this.hostis[0]) : Infinity;
  }

  vida(): number {
    return this.eu.hp / Math.max(1, this.eu.hpMax);
  }

  /** O hostil no meio do maior bolo da luta (empate: o mais perto). */
  bolo(raio = 2): Entidade | undefined {
    let melhor: Entidade | undefined;
    let maior = 0;
    for (const e of this.alvos) {
      if (this.celulas(e) > RAIO_DA_LUTA) continue;
      const n = this.alvos.filter(a => chebyshev(e, a) <= raio).length;
      if (n > maior) [melhor, maior] = [e, n];
    }
    return melhor ?? this.alvos[0];
  }

  /** O centro dos hostis da luta (null sem ninguém). */
  centro(lista: readonly Entidade[] = this.luta): { x: number; y: number } | null {
    if (lista.length === 0) return null;
    return { x: lista.reduce((s, e) => s + e.px, 0) / lista.length, y: lista.reduce((s, e) => s + e.py, 0) / lista.length };
  }

  /** Pode começar uma skill agora? O básico em conjuração dá a vez a ela. */
  get maoLivre(): boolean {
    return !this.eu.acao || ehBasico(this.eu, this.eu.acao.habilidadeId) || this.ctx.conteudo.artifice.golpes.has(this.eu.acao.habilidadeId) && this.eu.acao.habilidadeId === basicoDeAgora(this.ctx, this.eu) || this.ctx.conteudo.druida.golpes.has(this.eu.acao.habilidadeId);
  }

  get modo() {
    return this.eu.movimentoClasse?.modo;
  }

  alcanceDoBasico(): number {
    const h = habilidadeDoAtor(this.ctx, this.eu, basicoDeAgora(this.ctx, this.eu), this.tick);
    return h ? alcanceDe(this.ctx, this.eu, h, this.tick) : 1;
  }

  /** A skill conhecida, com a mana em caixa, sem recarga e com vaga (armadilhas e invocações têm limite). */
  pronta(id: string, reserva = 0): SkillPronta | null {
    const h = habilidadeDoAtor(this.ctx, this.eu, id, this.tick);
    if (!h || h.passiva || recargaRestante(this.estado, this.eu.id, h.id) > 0 || acaoBloqueada(this.eu, this.tick, h.tipoAtaque)) return null;
    const custo = custoDaHabilidade(this.ctx, this.eu, h).custoMana;
    if (custo + reserva > this.eu.mana || excedeLimite(this.estado, this.ctx, this.eu, h.efeitos)) return null;
    return { h, custo, mira: this.mirar(h) };
  }

  /** As ofensivas prontas da barra, na ordem dela. As flechas já postas na corda esperam o tiro. */
  ofensivas(reserva = 0, exceto: (id: string) => boolean = () => false): SkillPronta[] {
    return this.eu.habilidades.flatMap((id) => {
      if (exceto(id)) return [];
      if (this.eu.flechasProntas && (this.eu.flechasProntas.some((f) => f.id === id) || (this.eu.acao && !modificadorDoArqueiro(this.ctx, this.eu, id)))) return [];
      const s = this.pronta(id, reserva);
      return s && this.ofensiva(s.h) ? [s] : [];
    });
  }

  ofensiva(h: Habilidade): boolean {
    return h.politicaAlvo === 'hostil' || h.politicaAlvo === 'celula' || h.tipoArea === 'ao_redor' || h.id === 'lanca_errante';
  }

  /** Onde a skill pega mais gente (empate: o mais perto). Pula quem é imune ao elemento dela. */
  mirar(h: Habilidade): Mira | null {
    const { ctx, eu } = this;
    if (h.id === 'lanca_errante') {
      // A lança caça sozinha em volta do Mago.
      const acertos = this.alvos.filter(a => this.celulas(a) <= ctx.balance.mago.busca).length;
      return acertos > 0 ? { alvo: eu.id, celula: celulaOcupada(eu), acertos } : null;
    }
    const minha = celulaOcupada(eu);
    const alcance = Math.max(1, h.tipoArea === 'ao_redor' ? h.raioArea : alcanceDe(ctx, eu, h, this.tick));
    const validos = this.alvos.filter((e) => !h.formulaDano || resistenciaPct(ctx, e, h.elemento) < 100);
    const candidatos = validos.filter((e) => this.celulas(e) <= alcance);
    // Desempata por função sem sacrificar o número de alvos atingidos.
    if (this.preferir) candidatos.sort((a,b) => Number(this.preferir?.(b)) - Number(this.preferir?.(a)));
    // Entre duas miras equivalentes, interrompe a fonte dos reforços ou abre o escudo da arena.
    if (this.placas || this.alvos.length < this.hostis.length) {
      const prioridade = (e: Entidade) => Number(!!e.criatura?.vinculo || e.arquetipo === 'boss');
      candidatos.sort((a, b) => prioridade(b) - prioridade(a));
    }
    let melhor: Mira | null = null;
    for (const c of candidatos) {
      const celula = celulaOcupada(c);
      const acertos = h.tipoArea === 'nenhuma' ? 1 : contar(validos, celulasDaForma(h, minha, celula, ctx.fase));
      if (acertos > (melhor?.acertos ?? 0)) melhor = { alvo: h.politicaAlvo === 'celula' ? celula : c.id, celula, acertos };
      if (h.tipoArea === 'ao_redor') break;
    }
    return melhor;
  }

  /** O custo de mana da skill (0 se ela não está na barra). */
  custo(id: string): number {
    const h = this.eu.habilidades.includes(id) ? habilidadeDoAtor(this.ctx, this.eu, id, this.tick) : undefined;
    return h ? custoDaHabilidade(this.ctx, this.eu, h).custoMana : 0;
  }

  /** É uma ofensiva ativa da barra (pronta ou não)? */
  temOfensiva(id: string): boolean {
    const h = habilidadeDoAtor(this.ctx, this.eu, id, this.tick);
    return !!h && !h.passiva && this.ofensiva(h);
  }

  /** A distância entre um lugar e o hostil mais perto dele. */
  folgaEm(c: Celula): number {
    return this.hostis.reduce((m, e) => Math.min(m, chebyshev(c, e)), Infinity);
  }

  usar(s: SkillPronta, alvo: Celula | string | undefined = s.mira?.alvo): Comando {
    return { t: 'usarHabilidade', id: s.h.id, ...(alvo !== undefined && { alvo }) };
  }

  /** A ultimate com o medidor cheio; null sem carga, sem par ou com a mão ocupada. */
  ultimate(): SkillPronta | null {
    if (!this.maoLivre || !medidorCheio(this.ctx, this.eu)) return null;
    const u = ultimateDe(this.ctx, this.eu);
    const h = u && habilidadeDoAtor(this.ctx, this.eu, u.id, this.tick);
    if (!h || acaoBloqueada(this.eu, this.tick, h.tipoAtaque)) return null;
    return { h, custo: 0, mira: this.mirar(h) };
  }

  /** A ultimate quando ela pega três, ou todos os que restam na luta. */
  ultimateNaHorda(): Comando | null {
    const u = this.ultimate();
    if (!u?.mira || u.mira.acertos < Math.min(3, this.luta.length)) return null;
    return { t: 'usarUltimate', alvo: u.mira.alvo };
  }

  /** O segundo toque de um movimento (soltar a corda, voltar ao totem, trocar com o posto): não gasta carga. */
  segundoToque(id: string): Comando | null {
    const botao = movimentosDosBotoes(this.ctx, this.eu).findIndex((m) => m.id === id);
    return botao < 0 ? null : { t: 'movimentoClasse', botao };
  }

  /** O botão do movimento, se ele está liberado e com carga (null se não dá para usar agora). */
  botao(id: string): number | null {
    const lista = movimentosDosBotoes(this.ctx, this.eu);
    const i = lista.findIndex((m) => m.id === id);
    const m = lista[i];
    if (!m || this.modo?.id === id || this.modo?.tipo === 'salto' || this.modo?.tipo === 'tirolesa') return null;
    const gastas = (this.eu.movimentoClasse?.cargas[id] ?? []).filter((t) => t > this.tick).length;
    return gastas < Math.max(1, parametros(m, this.eu.nivel).cargas) ? i : null;
  }

  alcanceDoMovimento(id: string): number {
    const m = movimentosDosBotoes(this.ctx, this.eu).find((x) => x.id === id);
    return m ? alcanceNoNivel(parametros(m, this.eu.nivel), this.eu.nivel) : 0;
  }

  /** Aperta o botão do movimento `id` no rumo ou no ponto pedido; null se ele não está pronto. */
  mover(id: string, para: { rumo?: Rumo; alvo?: Celula } = {}): Comando | null {
    const botao = this.botao(id);
    if (botao === null) return null;
    const alvo = para.alvo && { x: Math.round(para.alvo.x), y: Math.round(para.alvo.y) };
    return { t: 'movimentoClasse', botao, ...(para.rumo && emDirecao(para.rumo)), ...(alvo && { alvo }) };
  }

  /** O rumo de afastamento: longe de todos os que estão perto (o mais perto pesa mais), sem se encurralar. */
  fuga(ameacas: readonly Entidade[] = this.luta, passo = 2.5): Rumo {
    return this.melhorRumo((x, y) => ameacas.reduce((s, e) => s - 1 / (0.3 + Math.hypot(x - e.px, y - e.py) ** 2), 0), passo);
  }

  /** Recua sem largar a horda (23/12/2026): longe de quem está perto, mas em curva, a até `raio` células do centro dela.
   *  Fugir em linha reta espalha os monstros, e quem fica para trás desiste da perseguição. */
  recuo(raio: number, ameacas: readonly Entidade[] = this.luta, passo = 2.5): Rumo {
    const c = this.centro(this.hostis);
    if (!c) return this.fuga(ameacas, passo);
    const laco = (x: number, y: number) => PESO_DO_LACO * Math.max(0, Math.hypot(x - c.x, y - c.y) - raio);
    return this.melhorRumo((x, y) => ameacas.reduce((s, e) => s - 1 / (0.3 + Math.hypot(x - e.px, y - e.py) ** 2), 0) - laco(x, y), passo);
  }

  /** O rumo livre mais parecido com o pedido (contorna a parede). */
  desviando(r: Rumo, passo = 1.5): Rumo {
    const u = unitario(r);
    return this.melhorRumo((x, y) => (x - this.eu.px) * u.dx + (y - this.eu.py) * u.dy, passo);
  }

  /** De 16 rumos, o de maior nota no ponto a `passo` células. Parede no caminho elimina; parede logo depois desconta. */
  melhorRumo(nota: (x: number, y: number) => number, passo: number): Rumo {
    const { px, py } = this.eu;
    const livre = (x: number, y: number) => passavel(this.ctx.fase, Math.round(x), Math.round(y));
    let melhor: Rumo = { dx: 0, dy: 0 };
    let maior = -Infinity;
    for (let i = 0; i < DIRECOES_AVALIADAS; i++) {
      const a = (i * 2 * Math.PI) / DIRECOES_AVALIADAS;
      const r = { dx: Math.cos(a), dy: Math.sin(a) };
      if (!livre(px + r.dx, py + r.dy) || !livre(px + r.dx * passo, py + r.dy * passo)) continue;
      const beco = [2, 3.5].filter((k) => !livre(px + r.dx * passo * k, py + r.dy * passo * k)).length;
      const base = nota(px + r.dx * passo, py + r.dy * passo);
      const n = base - beco * 0.15 * Math.max(0.1, Math.abs(base));
      if (n > maior) [melhor, maior] = [r, n];
    }
    return melhor;
  }
}

function contar(hostis: readonly Entidade[], celulas: readonly Celula[]): number {
  const area = new Set(celulas.map((c) => `${c.x},${c.y}`));
  return hostis.filter((e) => area.has(`${e.x},${e.y}`)).length;
}
