// O Arqueiro abusa do kiting (23/12/2026, D-237): fica no alcance do arco e anda para longe entre um tiro e outro (parado
// só enquanto puxa a corda: a flecha vai para onde o alvo estava quando ele mirou, e correndo de lado ela erra). Quem encosta
// leva o salto para trás, e a corda leva para longe (soltando na parte dourada do balanço, que enche a Mira). Com a Mira
// cheia, escolhe a linha que atravessa mais gente. 25/12/2026 (D-247): abre com a Chuva, quando a tem, onde a horda vai
// estar e, cercado, dá um toque nela. 26/12/2026 (D-251): abre a Linha do Espelho, que nasce entre ele e o alvo (D-253), e
// atira por ela; copia o elemento do Feixe polar com a Flecha herdeira.

import { alcanceDe } from '../../combat/acao';
import { balancoDaCorda } from '../../combat/balanco';
import { celulaOcupada, chebyshev } from '../../combat/geometria';
import { cruzaEspelho } from '../../combat/linha-do-espelho';
import { fracaoMira } from '../../combat/mira';
import { tempoDePreparo } from '../../combat/preparo';
import type { Entidade } from '../../entities/entidade';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, PARAR, rumoAte } from './rumos';
import type { Mira, SkillPronta, Visao } from './visao';

/** Encostaram: hora de saltar. */
const ENCOSTADO = 2;
/** A fração do alcance que ele tenta manter livre, até este tanto de células (a Mira cheia alcança bem mais). */
const FOLGA_DO_ALCANCE = 0.8;
const FOLGA_MAX = 5;
/** Até onde ele se afasta do centro da horda: recua em curva, com ela sempre atrás dele. */
const LACO = 8;
/** Quantas células a corda leva antes de ele procurar a parte dourada. */
const CORDA_MIN = 5;
/** Quantas células por segundo um monstro anda, para saber se dá tempo de armar o tiro. */
const PASSO_DO_MONSTRO = 2.5;
const CHUVA = 'chuva_de_flechas';
/** Com alguém mais perto que isto, não dá tempo de mirar a Chuva longe. */
const CHUVA_DE_LONGE = 3;

export class EstiloArqueiro implements Estilo {
  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const mira = fracaoMira(v.ctx, v.eu, v.tick) ?? 0;
    const carregado = mira === 1 || !!v.eu.flechasProntas?.length;
    const linha = v.eu.movimentoClasse?.linha;
    const peloEspelho = v.placas && linha && linha.ateTick > v.tick ? v.alvos.find(e =>
      v.celulas(e) <= alcance && cruzaEspelho(linha, v.ctx.balance.movimentoClasse.espelho.fundo / 2,
        v.eu.px, v.eu.py, e.px, e.py)) : undefined;
    const alvo = peloEspelho ?? (carregado ? this.melhorLinha(v, alcance) : undefined) ?? escolherAlvo(v, alcance);
    if (!alvo) return {};
    const movimento = this.escapar(v) ?? (!peloEspelho ? this.espelhar(v, alvo, alcance) : null);
    const abrindo = movimento?.t === 'movimentoClasse' && movimento.botao === v.botao('linha_do_espelho');
    const oportunidade = v.placas && (abrindo || peloEspelho || v.eu.perfuracao?.aposEsquiva ||
      (v.modo?.id === 'chegada' && v.modo.primeiroDisparo === undefined));
    // Não cancelar um disparo preparado para encaixar outra magia na mesma janela.
    const preservar = oportunidade && v.eu.acao?.habilidadeId === v.eu.ataqueBasico;
    const acao = preservar ? null : this.lancar(v, (abrindo || peloEspelho) && v.placas ? alvo : undefined);
    return { alvo, basico: true, movimento, acao, passo: this.passo(v, alvo, alcance) };
  }

  /** O alvo cuja linha atravessa mais gente. */
  private melhorLinha(v: Visao, alcance: number): Entidade | undefined {
    let melhor: Entidade | undefined;
    let maior = 0;
    for (const e of v.alvos) {
      if (v.celulas(e) > alcance) continue;
      const r = rumoAte(v.eu, e);
      const n = v.alvos.filter((o) => {
        const [x, y] = [o.px - v.eu.px, o.py - v.eu.py];
        const ao = x * r.dx + y * r.dy;
        return ao > 0 && ao <= alcance + 0.5 && Math.abs(x * r.dy - y * r.dx) <= 0.6;
      }).length;
      if (n > maior) [melhor, maior] = [e, n];
    }
    return melhor;
  }

  /** A Linha do Espelho, com o alvo ao alcance: ela se ergue entre os dois, e quem recua continua atirando por ela. */
  private espelhar(v: Visao, alvo: Entidade, alcance: number) {
    return v.celulas(alvo) <= alcance && !v.modo ? v.mover('linha_do_espelho') : null;
  }

  private escapar(v: Visao) {
    const m = v.modo;
    if (m?.id === 'chegada') {
      const b = balancoDaCorda(m, v.alcanceDoMovimento('chegada'));
      if (v.placas && m.primeiroDisparo === undefined && v.eu.acao) return null;
      return b.impulso && b.andou >= CORDA_MIN ? v.segundoToque('chegada') : null;
    }
    if (v.placas && !v.eu.perfuracao?.aposEsquiva) {
      const ameaca = v.cacadores.some(e => e.acao && e.acao.impactoPrevistoTick > v.tick &&
        e.acao.impactoPrevistoTick - v.tick <= 24 && (e.acao.alvoId === v.eu.id ||
          chebyshev(v.eu, { x: e.acao.alvoX, y: e.acao.alvoY }) <= 1));
      if (ameaca) {
        const salto = v.mover('salto_atras', { rumo: v.recuo(LACO) });
        if (salto) return salto;
      }
      if (v.perto <= 3 && !ameaca && v.eu.acao && !m && (v.eu.movimentoClasse?.linha?.ateTick ?? 0) <= v.tick) {
        const corda = v.mover('chegada', { rumo: v.recuo(LACO, v.luta, 4) });
        if (corda) return corda;
      }
    }
    if (v.perto > ENCOSTADO || v.cacadores.length === 0) return null;
    const salto = v.mover('salto_atras', { rumo: v.recuo(LACO) });
    if (salto) return salto;
    return v.mover('chegada', { rumo: v.recuo(LACO, v.luta, 4) });
  }

  /** Armar o tiro trava os pés: só quando ele sai antes de alguém chegar. */
  private lancar(v: Visao, espelho?: Entidade) {
    if (!v.maoLivre) return null;
    const daTempo = (s: SkillPronta) => s.h.mobilidade !== 'trava' || (v.perto - 1) / PASSO_DO_MONSTRO >= s.h.conjuracaoMs / 1000;
    const prontas = v.ofensivas(0, (id) => id === CHUVA).filter(daTempo);
    // Uma área de chão não cruza a faixa. Mirar o disparo no alvo alinhado mesmo se houver um grupo ao lado.
    if (espelho) {
      const tiro = melhorSkill(prontas.filter(p => p.h.politicaImpacto === 'projetil' &&
        p.h.politicaAlvo === 'hostil' && v.celulas(espelho) <= alcanceDe(v.ctx, v.eu, p.h, v.tick)));
      if (tiro) return v.usar(tiro, espelho.id);
      if (v.eu.flechasProntas?.length || v.vida() > .6) return null;
    }
    const s = melhorSkill(prontas);
    return v.ultimateNaHorda() ?? suporte(v) ?? this.chuva(v) ?? (s ? v.usar(s) : null);
  }

  /** Cercado, um toque derruba a Chuva em volta dele; de longe, ela vai onde a horda vai estar. */
  private chuva(v: Visao) {
    const s = v.eu.habilidades.includes(CHUVA) ? v.pronta(CHUVA) : null;
    if (!s) return null;
    const emVolta = v.quantos(this.raioDaChuva(v, s));
    if (emVolta > 0 && emVolta >= Math.min(2, v.luta.length)) return v.usar(s, celulaOcupada(v.eu));
    if ((v.eu.flechasProntas && v.eu.acao) || v.perto < CHUVA_DE_LONGE) return null;
    const mira = this.adiante(v, s);
    return mira ? v.usar(s, mira.celula) : null;
  }

  private raioDaChuva(v: Visao, s: SkillPronta): number {
    return s.h.raioArea + v.ctx.balance.entrega.ceu.raioExtra;
  }

  /** Onde a Chuva pega mais gente quando cair: quem caça anda na direção do Arqueiro enquanto ela é conjurada. */
  private adiante(v: Visao, s: SkillPronta): Pick<Mira, 'celula' | 'acertos'> | null {
    const segundos = (tempoDePreparo(v.ctx, v.eu, s.h, 1, false, v.tick) + v.ctx.balance.entrega.ceu.quedaMs) / 1000;
    const raio = this.raioDaChuva(v, s);
    const alcance = alcanceDe(v.ctx, v.eu, s.h, v.tick);
    const la = v.alvos.filter(e => v.celulas(e) <= 10).map((e) => {
      const [dx, dy] = [v.eu.px - e.px, v.eu.py - e.py];
      const d = Math.hypot(dx, dy);
      const anda = v.cacadores.includes(e) && d > 1 ? Math.min(d - 1, PASSO_DO_MONSTRO * segundos) / d : 0;
      return { x: Math.round(e.px + dx * anda), y: Math.round(e.py + dy * anda) };
    });
    let melhor: Pick<Mira, 'celula' | 'acertos'> | null = null;
    for (const celula of la) {
      if (chebyshev(celula, v.eu) > alcance) continue;
      const acertos = la.filter((o) => chebyshev(o, celula) <= raio).length;
      if (acertos > (melhor?.acertos ?? 0)) melhor = { celula, acertos };
    }
    return melhor;
  }

  private passo(v: Visao, alvo: Entidade, alcance: number) {
    if (v.eu.acao?.habilidadeId === v.eu.ataqueBasico && v.perto >= ENCOSTADO) return PARAR;
    if (v.perto < Math.min(FOLGA_MAX, alcance * FOLGA_DO_ALCANCE)) return andar(v.recuo(LACO));
    return v.celulas(alvo) > alcance ? irAte(alvo) : PARAR;
  }
}
