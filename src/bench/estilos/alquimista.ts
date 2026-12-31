// O Alquimista circunda a horda (23/12/2026, D-237): dá a volta em torno dela, abusa dos movimentos da classe e
// intercala cada um com uma poção. Prepara, mistura diante de um grupo, arremessa, puxa ou empurra os frascos para cima
// de quem está perto deles e detona. De vez em quando, com a vida baixa, bebe em vez de arremessar.

import { recargaRestante } from '../../combat/acao';
import { raioDeRuptura } from '../../combat/alquimista/alcance';
import { comandoDaFormula, comandoDeMovimento, equipadas } from '../../combat/alquimista/controles';
import { controlavel, formulaDe, idFormula, type Bomba, type Formula } from '../../combat/alquimista/tipos';
import type { Comando } from '../../core/comandos';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../../entities/entidade';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, rumoAte, unitario, type Rumo } from './rumos';
import type { SkillPronta, Visao } from './visao';

/** O raio da volta em torno da horda. */
const RAIO_DA_VOLTA = 4.5;
/** Com menos vida que isto, a próxima poção é bebida. */
const VIDA_PARA_BEBER = 0.6;
/** Um toque de cada vez na retorta, como uma mão. */
const TOQUE_MS = 100;
/** Entre um puxão e outro nos frascos. */
const PUXAR_MS = 300;
/** Quantos pegos fazem valer a detonação antes de o pavio acabar. */
const PEGOS_BASTAM = 3;
/** Depois deste tempo no chão, um pego já basta. */
const FRASCO_VELHO_MS = 1500;
/** Um grupo: tantos a até este raio do alvo. Diante dele, a mistura espera a outra fórmula que já está voltando. */
const GRUPO = 2;
const RAIO_DO_GRUPO = 3;
const ESPERA_MS = 1200;
/** Depois de tantos Solves seguidos, a vez é do rio de prata. */
const SOLVES_POR_DESLIZE = 2;
/** Cercado: salta por cima. */
const ENCOSTADO = 2;

export class EstiloAlquimista implements Estilo {
  private sentido: 1 | -1 = 1;
  private vezDeMover = false;
  private solves = 0;
  private bebendo = false;
  private toque = -Infinity;
  private puxao = -Infinity;

  decidir(v: Visao): Plano {
    const alvo = escolherAlvo(v, v.alcanceDoBasico());
    const bolo = v.bolo();
    if (!alvo || !bolo) return {};
    const volta = this.volta(v);
    const retorta = this.retorta(v, bolo);
    const movimento = retorta ? null : this.mover(v, volta);
    const comum = v.maoLivre && !v.eu.retorta?.preparo ? melhorSkill(v.ofensivas(0, (id) => !!formulaDe(id))) : undefined;
    const acao = v.ultimateNaHorda() ?? suporte(v) ?? (comum && v.perto > ENCOSTADO ? v.usar(comum) : null);
    return { alvo, movimento: retorta ?? movimento, acao, passo: v.perto > RAIO_DA_VOLTA + 3 ? irAte(bolo) : andar(volta) };
  }

  /** O rumo da volta: a tangente do círculo em torno da horda, corrigida para o raio. Batendo na parede, inverte. */
  private volta(v: Visao): Rumo {
    const centro = v.centro() ?? { x: v.eu.px, y: v.eu.py };
    const fora = rumoAte({ px: centro.x, py: centro.y }, { x: v.eu.px, y: v.eu.py });
    const sobra = RAIO_DA_VOLTA - Math.min(v.perto + 1, Math.hypot(v.eu.px - centro.x, v.eu.py - centro.y));
    const pedido = (sentido: number) => unitario({ dx: -fora.dy * sentido + fora.dx * sobra * 0.6, dy: fora.dx * sentido + fora.dy * sobra * 0.6 });
    const quer = pedido(this.sentido);
    const r = v.desviando(quer);
    if (r.dx * quer.dx + r.dy * quer.dy > 0.4) return r;
    this.sentido = this.sentido === 1 ? -1 : 1;
    return v.desviando(pedido(this.sentido));
  }

  /** Um movimento a cada poção: o Solve segue a volta, com o rio de prata de vez em quando; cercado, Vestir Filo salta por cima da horda. */
  private mover(v: Visao, volta: Rumo): Comando | null {
    const livre = (id: string) => {
      const botao = v.botao(id);
      return botao !== null && !comandoDeMovimento(v.estado, v.eu, botao);
    };
    if (v.luta.length === 0 || !v.maoLivre) return null;
    const cercado = v.quantos(ENCOSTADO) >= 2;
    const bebendo = v.eu.retorta?.curas?.some(c => c.ateTick > v.tick);
    // Serve também de abertura para as magias comuns, mesmo antes do primeiro frasco.
    if (!cercado && (v.placas ? v.janela || bebendo || v.eu.retorta?.preparo : !this.vezDeMover)) return null;
    const salto = cercado && livre('vestir_filo') ? v.mover('vestir_filo', { rumo: volta }) : null;
    const daVez = salto ? undefined : (this.solves >= SOLVES_POR_DESLIZE ? ['caminho_de_prata', 'solve_et_coagula'] : ['solve_et_coagula', 'caminho_de_prata']).find(livre);
    const cmd = salto ?? (daVez ? v.mover(daVez, { rumo: volta }) : null);
    if (cmd) this.vezDeMover = false;
    if (cmd && daVez) this.solves = daVez === 'solve_et_coagula' ? this.solves + 1 : 0;
    return cmd;
  }

  /** O próximo toque nas poções (null: nada a fazer com elas agora). */
  private retorta(v: Visao, bolo: Entidade): Comando | null {
    if (v.tick - this.toque < ticksDe(TOQUE_MS)) return null;
    const cmd = this.detonar(v) ?? this.preparar(v, bolo) ?? this.puxar(v);
    if (cmd) this.toque = v.tick;
    return cmd;
  }

  private frascos(v: Visao): Bomba[] {
    return (v.estado.bombas ?? []).filter((b) => b.donoId === v.eu.id && !b.detonar && b.acionarEm === undefined);
  }

  private detonar(v: Visao): Comando | null {
    const pegos = new Set<string>();
    let velho = false;
    for (const b of this.frascos(v)) {
      const raio = raioDeRuptura(b);
      const nele = v.alvos.filter((e) => Math.hypot(e.px - b.x, e.py - b.y) <= raio);
      nele.forEach((e) => pegos.add(e.id));
      if (nele.length > 0 && v.tick - b.desdeTick > ticksDe(FRASCO_VELHO_MS)) velho = true;
    }
    if (pegos.size === 0 || (pegos.size < Math.min(PEGOS_BASTAM, v.luta.length) && !velho)) return null;
    // Se não há mistura nem outra janela, instabilizar uma vez antes de detonar.
    if (v.placas && !v.janela && this.frascos(v).some(b => !b.b && !b.instabilidade && controlavel(b) && !b.presa)) {
      const ajustar = this.puxar(v, true);
      if (ajustar) return ajustar;
    }
    return { t: 'movimentoClasse', botao: 2 };
  }

  /** Prepara uma fórmula; diante de um grupo, mistura a outra; arremessa no bolo (ou bebe, com a vida baixa). */
  private preparar(v: Visao, bolo: Entidade): Comando | null {
    if (!v.maoLivre) return null;
    const preparo = v.eu.retorta?.preparo;
    if (!preparo) this.bebendo = v.vida() < (v.placas && !v.janela ? .8 : VIDA_PARA_BEBER) && !v.eu.retorta?.curas?.some((c) => c.ateTick > v.tick);
    const prontas = equipadas(v.eu).flatMap((id): SkillPronta[] => {
      const f = id ? formulaDe(id) : undefined;
      const s = f && id && ['preparar', 'misturar', 'lancar'].includes(comandoDaFormula(v.estado, v.ctx, v.eu, f)) ? v.pronta(id) : null;
      return s && (this.bebendo || s.mira) ? [s] : [];
    });
    if (!preparo) {
      const s = prontas[0];
      return s ? v.usar(s, { x: bolo.x, y: bolo.y }) : null;
    }
    if (this.bebendo) {
      this.bebendo = false;
      this.vezDeMover = true;
      return { t: 'movimentoClasse', botao: 1 };
    }
    const primeira = prontas.find((s) => s.h.id === idFormula(preparo.a));
    if (!primeira?.mira) return null;
    const outra = prontas.find((s) => s !== primeira && s.custo + primeira.custo <= v.eu.mana);
    const grupo = !preparo.b && (v.placas || v.quantos(RAIO_DO_GRUPO, bolo) >= GRUPO);
    if (grupo && outra) return v.usar(outra);
    if (grupo && this.outraVolta(v, preparo.a)) return null;
    if (preparo.b && !outra) return null;
    this.vezDeMover = true;
    return v.usar(primeira);
  }

  /** A outra fórmula fica pronta logo, e há mana para as duas? */
  private outraVolta(v: Visao, a: Formula): boolean {
    const id = equipadas(v.eu).find((x) => x && x !== idFormula(a) && formulaDe(x));
    if (!id) return false;
    const falta = recargaRestante(v.estado, v.eu.id, id);
    return falta > 0 && falta <= ticksDe(ESPERA_MS) && v.custo(id) + v.custo(idFormula(a)) <= v.eu.mana;
  }

  /** Sem poção para arremessar, os frascos longe de todos são puxados (a horda está no caminho) ou empurrados. */
  private puxar(v: Visao, instabilizar = false): Comando | null {
    // Contra um alvo isolado, preservar a trajetória e o ritmo de disparo.
    const grupo = v.luta.length > 1;
    if (v.tick - this.puxao < ticksDe(grupo ? PUXAR_MS : 500)) return null;
    const horda = v.centro();
    // Se o frasco já pega o grupo, detonar tem prioridade. Nos demais, aproximar e instabilizar.
    const solto = this.frascos(v).find(b => {
      if (!controlavel(b) || b.presa || (grupo && v.tick - b.desdeTick < ticksDe(200))) return false;
      if (instabilizar) return !b.b && !b.instabilidade && v.alvos.some(e => Math.hypot(e.px - b.x, e.py - b.y) <= raioDeRuptura(b));
      const pegos = v.hostis.filter(e => Math.hypot(e.px - b.x, e.py - b.y) <= raioDeRuptura(b)).length;
      return !pegos && ((b.instabilidade ?? 0) < 3 || v.tick - this.puxao >= ticksDe(500));
    });
    if (!horda || !solto) return null;
    const dx = solto.x - v.eu.px, dy = solto.y - v.eu.py;
    const alem = grupo ? dx * (horda.x - solto.x) + dy * (horda.y - solto.y) < 0
      : Math.hypot(dx, dy) > Math.hypot(horda.x - v.eu.px, horda.y - v.eu.py);
    const quer = alem ? 'atrair' : 'repelir';
    const id = equipadas(v.eu)[alem ? 0 : 1];
    const f = id ? formulaDe(id) : undefined;
    if (!f || !id || comandoDaFormula(v.estado, v.ctx, v.eu, f) !== quer) return null;
    this.puxao = v.tick;
    return { t: 'usarHabilidade', id, alvo: { x: Math.round(horda.x), y: Math.round(horda.y) } };
  }
}
