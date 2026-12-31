// O Druida joga por turnos, com as formas (23/12/2026, D-237): entra transformado (o golpe de entrada), monta a quimera,
// bate sem parar de se mexer e fica em cada forma até ela acabar (25/12/2026). Sem forma pronta e
// ferido, sai de perto. A ultimate fica para quando ele precisa da cura dela. 25/12/2026 (D-247): persegue a rotação cheia:
// numa forma só, guarda a mana da próxima quimera, encosta para montá-la e não deixa a forma acabar sem ela.

import { custoDaHabilidade, recargaRestante } from '../../combat/acao';
import { habilidadeDoAtor } from '../../combat/perfil';
import type { Comando } from '../../core/comandos';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../../entities/entidade';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, rumoAte, type Rumo } from './rumos';
import type { SkillPronta, Visao } from './visao';

/** Com menos vida que isto, a Forma Primordial cura inteira o que falta. */
const VIDA_PARA_PRIMORDIAL = 0.65;
/** Numa luta grande vale antes: o que sobra da cura vira escudo. */
const VIDA_NA_LUTA_GRANDE = 0.85;
const LUTA_GRANDE = 4;
/** Cercado e ferido assim, sai pisando neles. */
const VIDA_PARA_ESQUIVAR = 0.7;
/** Ferido assim e sem forma pronta, recua. */
const VIDA_PARA_RECUAR = 0.5;
const LONGE = 6;
const ENCOSTADO = 2;
/** Com a forma acabando em menos que isto, monta a quimera mesmo sem pegar ninguém no golpe de entrada. */
const FORMA_ACABANDO_MS = 3000;
/** Com a próxima forma voltando em menos que isto, a mana dela fica guardada. */
const GUARDA_MANA_MS = 5000;
/** Numa forma só, a ultimate acaba em humano: acima desta vida, espera a quimera. */
const VIDA_PARA_ESPERAR = 0.45;

/** Numa forma só, a skill que monta a próxima quimera. */
interface ProximaQuimera {
  id: string;
  pronta: boolean;
  acabando: boolean;
  /** A mana que as outras skills não podem gastar. */
  mana: number;
}

export class EstiloDruida implements Estilo {
  private manobra: { tick: number; rumo: Rumo } | null = null;
  private sentido: 1 | -1 = 1;

  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const marcas = v.eu.movimentoClasse?.marcasTravessia;
    const marcado = v.placas && marcas?.length ? v.alvos.find(e => v.celulas(e) <= alcance &&
      marcas.some(m => m.alvoId === e.id && m.ateTick > v.tick && m.golpePlaca === undefined)) : undefined;
    const alvo = marcado ?? escolherAlvo(v, Math.max(2, alcance));
    if (!alvo) return {};
    const formas = this.formas(v);
    const entrada = this.entrada(v, formas);
    // A troca de placa dura menos que uma rotação. Não montar a quimera só para os reforços.
    const chefe = v.hostis.find(e => e.arquetipo === 'boss' && (e.criatura?.imunePlacaAte ?? 0) > v.tick);
    if (chefe && v.vida() > VIDA_PARA_PRIMORDIAL && v.luta.every(e => e === chefe || e.criatura?.reforcoDoChefe)) {
      const guardar = !!v.eu.perfuracao?.quimera;
      return { alvo, basico: !guardar, passo: v.celulas(chefe) > 2 ? irAte(chefe) : andar(this.aoRedor(v, chefe)) };
    }
    // Termina a cadeia de apoios antes de gastar a entrada. Não cancela a Disparada com um ataque simultâneo.
    if (v.modo?.tipo === 'salto' && v.modo.atingidos) return { alvo };
    const manobra = this.manobra;
    if (manobra && v.modo?.astral && v.tick - manobra.tick < 16 && v.longe(alvo) < 7) {
      return { alvo, passo: andar(manobra.rumo) };
    }
    this.manobra = null;
    if (marcas?.some(m => m.ateTick > v.tick && v.alvos.some(e => e.id === m.alvoId)) && v.maoLivre && !this.primordial(v)) {
      const pronta = entrada ?? formas.map(id => v.pronta(id)).find(s => s && v.ctx.conteudo.druida.porSkill.get(s.h.id) !== v.eu.formaCorpo);
      if (pronta && !v.eu.formaDoador) return { alvo, acao: v.usar(pronta, pronta.mira?.alvo ?? v.eu.id) };
    }
    // O salto comum pode ultrapassar o alvo. Aproximar a pé para marcar antes da primeira transformação.
    if (v.placas && !v.modo && !v.eu.formaCorpo && !this.primordial(v) && v.maoLivre && v.vida() > .55 &&
        v.celulas(alvo) > v.ctx.balance.movimentoClasse.druida.primeiro && v.celulas(alvo) < LONGE &&
        v.perto > ENCOSTADO && v.botao('esquiva') !== null && formas.some(id => v.pronta(id))) {
      return { alvo, passo: irAte(alvo) };
    }
    if (!v.modo && v.maoLivre && !this.primordial(v) && v.perto <= ENCOSTADO && v.vida() > 0.55 &&
        !v.eu.formaDoador && (entrada || this.proxima(v)?.pronta || (v.placas && !v.eu.formaCorpo && formas.some(id => v.pronta(id)))) &&
        (v.placas || v.quantos(5) >= 2) && v.celulas(alvo) > 0) {
      const movimento = v.mover('esquiva', { alvo });
      if (movimento) return { alvo, movimento };
    }
    // Não abandonar a quimera no meio da sequência. Na falta de uma skill, deixar a garra sair.
    if (v.placas && v.eu.formaDoador && (v.eu.perfuracao?.quimera ?? 0) > 0 &&
        v.vida() >= VIDA_PARA_PRIMORDIAL && !this.primordial(v)) {
      const golpe = v.maoLivre && !v.eu.acao && v.luta.length >= LUTA_GRANDE &&
        melhorSkill(v.ofensivas(0, id => formas.includes(id)));
      return { alvo, passo: v.celulas(alvo) > alcance ? irAte(alvo) : andar(this.aoRedor(v, alvo)),
        acao: golpe ? v.usar(golpe) : null };
    }
    const pressao = v.cacadores.length >= 2 || (v.cacadores.length >= 1 && v.vida() < 0.75);
    if (!manobra && !v.modo && v.maoLivre && pressao && v.perto <= 3 && !entrada && !v.ultimate()) {
      const rumo = v.melhorRumo((x, y) => {
        const d = Math.hypot(x - alvo.px, y - alvo.py);
        return -Math.abs(d - 2) - v.hostis.filter(e => Math.hypot(x - e.px, y - e.py) < 1.6).length * 2;
      }, 3.5);
      const movimento = v.mover('disparada', { rumo });
      if (movimento) {
        this.manobra = { rumo, tick: v.tick };
        return { alvo, movimento, passo: andar(rumo) };
      }
    }
    const recuando = !entrada && v.vida() < VIDA_PARA_RECUAR && !this.primordial(v);
    const buscar = !entrada && !!this.proxima(v)?.pronta;
    const passo = buscar && v.perto > 1 ? irAte(alvo) : recuando && v.perto < LONGE - 1 ? andar(v.fuga()) : v.celulas(alvo) > alcance ? irAte(alvo) : andar(this.aoRedor(v, alvo));
    const movimento = this.movimento(v, alvo, recuando);
    if (movimento?.t === 'movimentoClasse' && movimento.botao === v.botao('disparada')) {
      this.manobra = { rumo: v.fuga(), tick: v.tick };
      return { alvo, movimento, passo: andar(this.manobra.rumo) };
    }
    return { alvo, acao: this.agir(v, entrada), movimento, passo };
  }

  private proxima(v: Visao): ProximaQuimera | null {
    const { formaCorpo: corpo, formaDoador: doador, formaAteTick: fim } = v.eu;
    const id = this.formas(v).find((f) => v.ctx.conteudo.druida.porSkill.get(f) !== corpo);
    const h = id && habilidadeDoAtor(v.ctx, v.eu, id, v.tick);
    if (!corpo || doador || !id || !h) return null;
    const volta = recargaRestante(v.estado, v.eu.id, h.id);
    const { custoMana } = custoDaHabilidade(v.ctx, v.eu, h);
    return {
      id,
      pronta: volta <= 0 && v.eu.mana >= custoMana,
      acabando: (fim ?? v.tick) - v.tick < ticksDe(FORMA_ACABANDO_MS),
      mana: volta < ticksDe(GUARDA_MANA_MS) ? custoMana : 0,
    };
  }

  /** Sem ninguém para bater, ainda monta a quimera antes de a forma acabar: voltar a humano zera a rotação. */
  segurar(v: Visao): Comando | null {
    const q = this.proxima(v);
    if (!q?.pronta || !q.acabando || !v.maoLivre || this.primordial(v)) return null;
    const s = v.pronta(q.id);
    return s ? { t: 'usarHabilidade', id: q.id, alvo: s.mira?.alvo ?? v.eu.id } : null;
  }

  private primordial(v: Visao): boolean {
    return (v.eu.giganteAteTick ?? 0) > v.tick;
  }

  private formas(v: Visao): string[] {
    return v.eu.habilidades.filter((id) => v.ctx.conteudo.druida.porSkill.has(id));
  }

  /** A forma pronta que ainda não está vestida e pega alguém no golpe de entrada. */
  private entrada(v: Visao, formas: readonly string[]): SkillPronta | undefined {
    const vestidos = [v.eu.formaCorpo, v.eu.formaDoador];
    if (vestidos[0] && vestidos[1]) return undefined;
    return melhorSkill(formas.flatMap((id) => {
      const s = vestidos.includes(v.ctx.conteudo.druida.porSkill.get(id) ?? null) ? null : v.pronta(id);
      return s ? [s] : [];
    }));
  }

  private agir(v: Visao, entrada: SkillPronta | undefined) {
    if (!v.maoLivre) return null;
    const u = v.ultimate();
    const espera = !!v.eu.formaCorpo && !v.eu.formaDoador && v.vida() > VIDA_PARA_ESPERAR;
    // 29/12/2026. Com a quimera montada, aproveita o escudo antes da pancada
    // da horda mesmo se as entradas mais fortes preservaram toda a vida.
    const horda = v.luta.length >= LUTA_GRANDE;
    const proteger = horda && !!v.eu.formaDoador && v.perto <= ENCOSTADO;
    if (u && !espera && (proteger || v.vida() < (horda ? VIDA_NA_LUTA_GRANDE : VIDA_PARA_PRIMORDIAL)) && v.perto <= ENCOSTADO + 1) return { t: 'usarUltimate' as const, alvo: u.mira?.alvo ?? v.eu.id };
    if (this.primordial(v)) {
      const s = melhorSkill(v.ofensivas(0, (id) => v.ctx.conteudo.druida.porSkill.has(id)));
      return s ? v.usar(s) : suporte(v);
    }
    const urgente = this.segurar(v);
    if (urgente) return urgente;
    const cura = suporte(v);
    if (cura) return cura;
    if (entrada) return v.usar(entrada);
    const comum = melhorSkill(v.ofensivas(this.proxima(v)?.mana ?? 0, (id) => v.ctx.conteudo.druida.porSkill.has(id)));
    return comum ? v.usar(comum) : null;
  }

  private movimento(v: Visao, alvo: Entidade, recuando: boolean) {
    if (!v.maoLivre) return null;
    if (recuando) {
      if (v.perto > ENCOSTADO) return null;
      return v.mover('salto_druida', { rumo: v.fuga() }) ?? v.mover('disparada', { rumo: v.fuga() });
    }
    if (v.perto >= LONGE) return null;
    if (v.perto > ENCOSTADO) return v.mover('salto_druida', { alvo });
    // Cercado, pisa em um deles e sai do outro lado.
    return v.quantos(ENCOSTADO) >= 3 && v.vida() < VIDA_PARA_ESQUIVAR ? v.mover('esquiva', { alvo }) : null;
  }

  /** Bate andando: contorna o alvo sem sair do alcance. */
  private aoRedor(v: Visao, alvo: Entidade): Rumo {
    const r = rumoAte(v.eu, { x: alvo.px, y: alvo.py });
    const longe = Math.hypot(alvo.px - v.eu.px, alvo.py - v.eu.py);
    const quer = { dx: -r.dy * this.sentido + r.dx * (longe - 1.1), dy: r.dx * this.sentido + r.dy * (longe - 1.1) };
    const rumo = v.desviando(quer, 1);
    if (rumo.dx * quer.dx + rumo.dy * quer.dy < 0) this.sentido = this.sentido === 1 ? -1 : 1;
    return rumo;
  }
}
