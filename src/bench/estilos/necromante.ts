// O Necromante luta atrás dos servos (23/12/2026, D-237): põe os mortos entre ele e a horda e guarda a mana para a Seta
// de almas, a que ergue. Deixa uma cópia no posto para trocar de lugar quando encostam; sem posto, troca de corpo
// com o servo mais longe ou some na névoa. A névoa também leva os servos até a horda seguinte.

import { aliadoProximo } from '../../combat/dominio-mortos';
import { perfuraPorEstado } from '../../combat/perfuracao-placas';
import { barraDaPosse, podePossuir } from '../../combat/posse';
import { acaoDoPosto } from '../../combat/posto-dos-mortos';
import { ticksDe } from '../../core/tempo';
import { chebyshev } from '../../combat/geometria';
import { vivo, type Entidade } from '../../entities/entidade';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, PARAR, rumoAte } from './rumos';
import type { Visao } from './visao';

const SETA = 'dardo_funesto';
/** A esta distância já se luta: a névoa acaba. */
const SETA_ALCANCA = 6;
/** Encostaram. */
const ENCOSTADO = 2;
/** A folga que ele procura. */
const FOLGA = 4;
/** Um lugar está a salvo com esta distância do hostil mais perto. */
const A_SALVO = 4;
/** Daqui para mais, viaja na névoa. */
const LONGE = 9;
/** Cercado por tantos, ou ferido assim, some na névoa: nela não se ataca, então ela é a última saída. */
const CERCADO = 3;
const VIDA_PARA_SUMIR = 0.5;
/** A skill cara que pega tantos paga a Seta que ela atrasa. */
const VALE_A_MANA = 3;

export class EstiloNecromante implements Estilo {
  private proximaComposicao = 0;
  private proximaOrdem = 0;
  private segurarDesde: number | undefined;
  private posseAte = 0;
  private proximaPosse = 0;
  private ofensiva = false;

  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const ultimo = v.eu.dominioMortos?.ultimoGolpe;
    const assistido = ultimo && ultimo.ate > v.tick
      ? v.alvos.find(a => a.id === ultimo.alvo && v.celulas(a) <= alcance) : undefined;
    const dominio = (v.eu.dominioMortos?.pontos ?? 0) > 95;
    const enganado = v.placas && !dominio ? v.alvos.find(e => perfuraPorEstado(v.estado, v.eu, e) && v.celulas(e) <= alcance) : undefined;
    const alvo = enganado ?? v.alvos.find(a => v.ctx.conteudo.presets.get(a.preset)?.apoio && v.celulas(a) <= alcance)
      ?? assistido ?? escolherAlvo(v, alcance);
    if (!alvo) return {};
    const servos = v.estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === v.eu.id);
    if (v.eu.posseId) {
      const servo = servos.find(s => s.id === v.eu.posseId);
      if (!servo || v.tick >= this.posseAte || (!this.ofensiva && !v.cacadores.length) ||
          (this.ofensiva && (servo.perfuracao?.posse !== undefined || dominio)) || v.ultimateNaHorda()) {
        this.ofensiva = false;
        return { movimento: { t: 'possuir', alvo: null } };
      }
      // O corpo segue a invocação. Afasta a dupla do cerco enquanto o corpo mantém o básico.
      if (this.ofensiva) {
        if (servo.acao) return { alvo };
        return { alvo, acao: { t: 'ataqueBasico', alvo: alvo.id }, passo: PARAR };
      }
      const livre = v.fuga(v.cacadores);
      const magia = barraDaPosse(v.estado, v.ctx, servo, v.eu).slice(1).find(id => {
        const h = v.ctx.conteudo.habilidades.get(id);
        return h?.politicaAlvo === 'hostil' && chebyshev(servo, alvo) <= h.alcanceCelulas;
      });
      return { alvo, passo: andar(livre), acao: magia ? { t:'usarHabilidade', id: magia, alvo: alvo.id } : { t: 'ataqueBasico', alvo: alvo.id } };
    }
    let movimento: Plano['movimento'] = this.movimento(v, servos);
    // Aproveitar o tempo entre Setas. Um servo pronto ataca uma vez e devolve o controle.
    if (!movimento && v.placas && !dominio && !enganado && v.maoLivre && v.tick >= this.proximaPosse &&
        v.vida() > .55 && !v.pronta(SETA)?.mira && !v.ultimateNaHorda()) {
      const livre = servos.find(s => podePossuir(v.estado, v.eu, s) && !s.acao &&
        s.perfuracao?.posse === undefined && (s.invocacao?.ataquesRestantes ?? 1) > 0 &&
        (s.ia?.proximoAtaqueTick ?? 0) <= v.tick + ticksDe(200) &&
        chebyshev(s, alvo) <= (s.invocacao?.modo === 'caster' ? 5 : 1));
      if (livre) {
        this.ofensiva = true;
        this.posseAte = v.tick + ticksDe(1500);
        this.proximaPosse = v.tick + ticksDe(2000);
        return { movimento: { t: 'possuir', alvo: livre.id } };
      }
    }
    // O mesmo segundo de pressão que o jogador precisa para alternar a Névoa.
    if (movimento?.t === 'movimentoClasse' && movimento.botao === 2) {
      this.segurarDesde ??= v.tick;
      if (v.tick - this.segurarDesde < ticksDe(1000)) movimento = null;
      else this.segurarDesde = undefined;
    } else this.segurarDesde = undefined;
    const linha = servos.filter(s => s.invocacao?.necromancia && !s.invocacao.copiaPostoDe && !s.invocacao.posto);
    const area = v.luta.some(a => {
      const golpe = a.acao;
      if (!golpe || golpe.impactoPrevistoTick <= v.tick || golpe.impactoPrevistoTick-v.tick > ticksDe(2200)) return false;
      const h = v.ctx.conteudo.habilidades.get(golpe.habilidadeId);
      return h?.politicaImpacto === 'area' && h.formulaDano &&
        linha.some(s=>chebyshev(s,{x:golpe.alvoX,y:golpe.alvoY})<=h.raioArea);
    });
    const exposto = v.cacadores.length > 0 && (v.perto <= 3 || v.vida() < .55);
    const cacado = (v.eu.dominioMortos?.alertaCasterAte ?? 0) > v.tick || linha.some(s =>
      s.invocacao?.modo === 'caster' && v.luta.some(a=>a.ia?.alvoId === s.id && chebyshev(a,s) <= 3));
    if (!movimento && v.tick >= this.proximaOrdem && linha.length && v.luta.length) {
      const aliado = aliadoProximo(v.estado, v.ctx, v.eu);
      const modo = area ? v.eu.formacaoHorda === 'mestre' ? 'livre' : 'mestre'
        : enganado || (v.placas && dominio && !exposto) ? 'alvo'
        : exposto ? 'mestre'
        : aliado && aliado.hp < aliado.hpMax * 0.5 ? 'aliado'
        : v.ctx.conteudo.presets.get(alvo.preset)?.apoio || v.luta.length === 1 ? 'alvo' : 'livre';
      if ((v.eu.formacaoHorda ?? 'livre') !== modo) {
        movimento = { t: 'formacaoHorda', modo };
        this.proximaOrdem = v.tick + ticksDe(3000);
      }
    }
    if (!movimento && linha.length && v.tick >= this.proximaComposicao) {
      const indice = exposto || (cacado && linha.length >= 2) ? 0 :
        linha.length >= 3 && v.perto >= 4 && !area && v.cacadores.length === 0 ? 2 : 1;
      if (v.eu.composicaoHorda !== indice) {
        movimento = {t:'composicaoHorda', indice};
        this.proximaComposicao = v.tick + ticksDe(indice === 0 ? 4500 : 3200);
      }
    }
    if (movimento?.t === 'possuir') return { movimento };
    return { alvo, movimento, acao: this.lancar(v, enganado), passo: this.passo(v, alvo, servos, alcance) };
  }

  private lancar(v: Visao, enganado?: Entidade) {
    if (!v.maoLivre) return null;
    const ultimate = v.ultimateNaHorda();
    if (ultimate) return ultimate;
    const temSeta = v.eu.habilidades.includes(SETA);
    const seta = temSeta ? v.pronta(SETA) : null;
    if (seta?.mira) return v.usar(seta, enganado && v.celulas(enganado) <= seta.h.alcanceCelulas ? enganado.id : seta.mira.alvo);
    const custoDaSeta = temSeta ? v.custo(SETA) : 0;
    const s = melhorSkill(v.ofensivas(0, (id) => id === SETA).filter((p) => p.custo + custoDaSeta <= v.eu.mana || (p.mira?.acertos ?? 0) >= VALE_A_MANA));
    return suporte(v) ?? (s ? v.usar(s) : null);
  }

  private movimento(v: Visao, servos: readonly Entidade[]) {
    const livres = servos.filter((s) => !s.invocacao?.posto && !s.invocacao?.copiaPostoDe);
    const noPosto = servos.filter(s => s.invocacao?.posto && !s.invocacao.posto.aliadoId)
      .sort((a, b) => v.celulas(b) - v.celulas(a) || a.id.localeCompare(b.id))[0];
    const ordem = acaoDoPosto(v.estado, v.eu, v.eu.nivel >= 50 ? 2 : 1);
    if (v.modo?.tipo === 'nevoa') return v.perto > ENCOSTADO && v.perto <= SETA_ALCANCA ? v.segundoToque('forma_de_nevoa') : null;
    if ((v.cacadores.length || (v.eu.dominioMortos?.alertaAte ?? 0) > v.tick) && v.perto <= FOLGA) {
      const despistar = v.placas && (v.eu.dominioMortos?.pontos ?? 0) <= 95 && noPosto &&
        v.cacadores.some(e => chebyshev(e, noPosto) > v.celulas(e) && chebyshev(e, noPosto) <= SETA_ALCANCA);
      if ((despistar || v.perto <= ENCOSTADO || v.luta.length === 1 || v.vida() < 0.75) && ordem === 'trocar' && noPosto &&
          v.folgaEm(noPosto) >= (despistar ? Math.max(3, v.perto + 1) : Math.max(A_SALVO, v.perto + 2))) return v.segundoToque('posto_dos_mortos');
      if (v.tick >= this.proximaPosse && v.maoLivre && (v.vida() < 0.65 || (v.cacadores.length >= 2 && !v.ofensivas().some(s => s.mira))) && !v.ultimateNaHorda()) {
        const servo = livres.filter(s => podePossuir(v.estado, v.eu, s)).sort((a, b) => v.folgaEm(b) - v.folgaEm(a))[0];
        if (servo) {
          this.ofensiva = false;
          this.posseAte = v.tick + ticksDe(1200);
          this.proximaPosse = v.tick + ticksDe(4000);
          return { t: 'possuir' as const, alvo: servo.id };
        }
      }
    }
    if (v.perto <= ENCOSTADO && v.cacadores.length > 0) {
      // A troca vai com o servo mais longe: só vale se ele está a salvo.
      const longe = [...livres].filter((s) => chebyshev(s, v.eu) <= v.alcanceDoMovimento('troca_de_corpo')).sort((a, b) => chebyshev(b, v.eu) - chebyshev(a, v.eu))[0];
      const troca = longe && v.folgaEm(longe) > v.perto ? v.mover('troca_de_corpo') : null;
      return troca ?? (v.quantos(ENCOSTADO) >= CERCADO || v.vida() < VIDA_PARA_SUMIR ? v.mover('forma_de_nevoa') : null);
    }
    if (v.perto >= LONGE && livres.length > 0) return v.mover('forma_de_nevoa');
    // A cópia permite preparar a saída assim que o primeiro servo chegar.
    if (ordem === 'deixar' && v.luta.length > 0) {
      const r = v.fuga(v.luta, 4);
      return v.mover('posto_dos_mortos', { alvo: { x: v.eu.px + r.dx * 4, y: v.eu.py + r.dy * 4 } });
    }
    return null;
  }

  private passo(v: Visao, alvo: Entidade, servos: readonly Entidade[], alcance: number) {
    if (v.perto < FOLGA) {
      const atras = this.atrasDosServos(v, servos);
      return andar(atras ? v.desviando(atras) : v.fuga());
    }
    return v.celulas(alvo) > alcance ? irAte(alvo) : PARAR;
  }

  /** O rumo do ponto a três células dos servos, do lado oposto ao da horda (null se a horda está no caminho). */
  private atrasDosServos(v: Visao, servos: readonly Entidade[]) {
    const linha = v.centro(servos.filter((s) => !s.invocacao?.posto && !s.invocacao?.copiaPostoDe && s.invocacao?.modo !== 'caster'));
    const horda = v.centro();
    if (!linha || !horda) return null;
    const r = rumoAte({ px: horda.x, py: horda.y }, linha);
    const rumo = rumoAte(v.eu, { x: linha.x + r.dx * 3, y: linha.y + r.dy * 3 });
    const fuga = v.fuga();
    return rumo.dx * fuga.dx + rumo.dy * fuga.dy > 0 ? rumo : null;
  }
}
