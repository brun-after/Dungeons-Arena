// O Mago joga por turnos (23/12/2026, D-237): com as skills prontas, finca o totem, avança e solta tudo; sem elas, volta
// ao totem ou voa para longe e recua, batendo de longe enquanto recarregam.

import { raioDaOnda } from '../../combat/sobrecarga';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, PARAR, rumoAte } from './rumos';
import type { SkillPronta, Visao } from './visao';

/** A fração da barra ofensiva que abre o turno de avançar. */
const FRACAO_PARA_AVANCAR = 2 / 3;
/** Perto assim, sai de perto. */
const PERTO = 3;
/** A folga que o Mago procura no turno de recuar. */
const FOLGA = 5;
/** Daqui para mais, avança voando. */
const LONGE = 9;

export class EstiloMago implements Estilo {
  private turno: 'avancar' | 'recuar' = 'avancar';

  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const alvo = escolherAlvo(v, alcance);
    if (!alvo) return {};
    const prontas = v.ofensivas().filter((s) => s.h.id !== 'lanca_errante' || v.luta.length > 1 || alvo.hp >= v.eu.hpMax);
    this.virar(v, prontas.length);
    const primeiro = v.placas && v.modo?.tipo === 'voo' && v.modo.primeiroDisparo === undefined;
    // Uma magia comum com dano aproveita o primeiro voo. Os efeitos elementais já perfuram por si.
    const exclusivas = v.ctx.conteudo.classes.get('mago')?.exclusivas;
    if (v.placas) prontas.sort((a, b) => {
      const prioridade = (s: SkillPronta) => primeiro ? Number(!!s.h.formulaDano && !exclusivas?.includes(s.h.id))
        : Number(exclusivas?.includes(s.h.id));
      return prioridade(b) - prioridade(a);
    });
    const acao = this.lancar(v, prontas);
    const totem = this.totem(v);
    const cheia = (v.eu.sobrecarga ?? 0) >= 100;
    if (cheia && (v.eu.movimentoClasse?.descargaBasicoAte ?? 0) > v.tick && v.perto <= alcance) {
      return { alvo, basico: true, passo: PARAR };
    }
    if (cheia) {
      const centro = v.bolo();
      const aqui = v.alvos.filter(e => v.celulas(e) <= raioDaOnda(v.ctx, v.eu)).length;
      const zona = centro && v.celulas(centro) <= 9 && (aqui < (v.placas ? 1 : 2) || v.modo?.tipo !== 'voo')
        ? v.mover('acelerar', { alvo: centro }) : null;
      if (zona) return { alvo, movimento: zona, passo: this.passoDoAvanco(v, prontas, alcance) };
      if (v.modo?.tipo === 'voo' && (aqui || v.eu.mana < v.eu.manaMax * 0.25)) {
        return { alvo, movimento: v.segundoToque('voo_arcano'), passo: this.passoDoRecuo(v, alcance) };
      }
      if (v.modo?.tipo !== 'voo') {
        const voo = v.mover('voo_arcano', { rumo: rumoAte(v.eu, alvo) });
        if (voo) return { alvo, movimento: voo, passo: irAte(alvo) };
      }
    }
    if (!cheia && totem && (totem.manaGasta ?? 0) > 0 && v.eu.mana < v.eu.manaMax * (v.placas ? .8 : .55) &&
        v.longe({ px: totem.x, py: totem.y }) <= totem.raio && v.folgaEm(totem) >= Math.min(v.perto, PERTO)) {
      return { alvo, movimento: v.segundoToque('ancora_runica'), passo: PARAR };
    }
    // A primeira janela de conjuração em voo acelera a descarga. Conservar o voo até a barra encher.
    if (v.maoLivre && prontas.some(s => s.mira) && (v.eu.sobrecarga ?? 0) < 100 && (totem || v.perto <= PERTO || (v.placas && v.botao('ancora_runica') === null))) {
      const movimento = v.mover('voo_arcano', { rumo: v.perto <= PERTO ? v.fuga() : rumoAte(v.eu, alvo) });
      if (movimento) return { alvo, movimento, acao, passo: this.passoDoAvanco(v, prontas, alcance) };
    }
    return this.turno === 'avancar'
      ? { alvo, acao, movimento: this.avancar(v), passo: this.passoDoAvanco(v, prontas, alcance) }
      : { alvo, acao, movimento: this.recuar(v), passo: this.passoDoRecuo(v, alcance) };
  }

  private virar(v: Visao, prontas: number): void {
    if (this.turno === 'avancar') {
      if (prontas === 0 && v.maoLivre) this.turno = 'recuar';
      return;
    }
    const ofensivas = v.eu.habilidades.filter((id) => v.temOfensiva(id)).length;
    if (prontas >= Math.max(1, Math.ceil(ofensivas * FRACAO_PARA_AVANCAR))) this.turno = 'avancar';
  }

  /** No recuo, a que ficou pronta antes das outras ainda sai, se ninguém está em cima. */
  private lancar(v: Visao, prontas: readonly SkillPronta[]) {
    if (!v.maoLivre) return null;
    const s = this.turno === 'avancar' || v.perto > PERTO || (v.placas && v.modo?.tipo === 'voo') ? melhorSkill(prontas) : undefined;
    return v.ultimateNaHorda() ?? suporte(v) ?? (s ? v.usar(s) : null);
  }

  private totem(v: Visao) {
    const t = v.eu.movimentoClasse?.ancora;
    return t && t.ateTick > v.tick ? t : null;
  }

  private avancar(v: Visao) {
    const bolo = v.bolo();
    if (!bolo) return null;
    if (v.perto >= LONGE) return v.mover('voo_arcano', { rumo: rumoAte(v.eu, bolo) });
    // O totem fica onde o Mago estava a salvo: é para lá que ele volta.
    return !this.totem(v) && v.perto > PERTO ? v.mover('ancora_runica') : null;
  }

  private passoDoAvanco(v: Visao, prontas: readonly SkillPronta[], alcance: number) {
    const bolo = v.bolo();
    if (!bolo) return PARAR;
    const semAlcance = prontas.some((s) => !s.mira);
    if (semAlcance || v.perto > alcance) return irAte(bolo);
    return v.perto <= 1 ? andar(v.fuga()) : PARAR;
  }

  private recuar(v: Visao) {
    const totem = this.totem(v);
    if (totem && v.perto <= PERTO && Math.hypot(totem.x - v.eu.px, totem.y - v.eu.py) <= totem.raio && v.folgaEm(totem) > v.perto + 1) return v.segundoToque('ancora_runica');
    if (v.modo?.tipo === 'voo') return null;
    if (v.cacadores.length === 0) return null;
    if (v.perto < PERTO) {
      const voo = v.mover('voo_arcano', { rumo: v.fuga() });
      if (voo) return voo;
    }
    if (v.perto > PERTO + 1) return null;
    // Reserva a zona para a descarga, salvo se estiver sem mana durante a retirada.
    if (v.eu.mana > v.eu.manaMax * 0.3) return null;
    const r = v.fuga();
    return v.mover('acelerar', { alvo: { x: v.eu.px + r.dx * 3, y: v.eu.py + r.dy * 3 } });
  }

  private passoDoRecuo(v: Visao, alcance: number) {
    if (v.perto < FOLGA) return andar(v.fuga());
    const alvo = v.hostis[0];
    return alvo && v.perto > alcance ? irAte(alvo) : PARAR;
  }
}
