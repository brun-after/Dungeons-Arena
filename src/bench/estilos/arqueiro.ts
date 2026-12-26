// O Arqueiro abusa do kiting (23/12/2026, D-237): fica no alcance do arco e anda para longe entre um tiro e outro (parado
// só enquanto puxa a corda: a flecha vai para onde o alvo estava quando ele mirou, e correndo de lado ela erra). Quem encosta
// leva o salto para trás, e a corda leva para longe (soltando na parte dourada do balanço, que enche a Mira). Com a Mira
// cheia, escolhe a linha que atravessa mais gente. 25/12/2026 (D-247): abre com a Chuva, quando a tem, onde a horda vai
// estar e, cercado, dá um toque nela. 26/12/2026 (D-251): abre a Linha do Espelho do lado oposto ao alvo, recua para trás
// dela e atira de volta; copia o elemento do Feixe polar com a Flecha herdeira.

import { alcanceDe } from '../../combat/acao';
import { balancoDaCorda } from '../../combat/balanco';
import { celulaOcupada, chebyshev } from '../../combat/geometria';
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
/** Só abre a Linha do Espelho com alguém ao alcance e longe o bastante para dar tempo de chegar atrás dela. */
const ESPELHO_DE = 3;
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
    const alvo = (carregado ? this.melhorLinha(v, alcance) : undefined) ?? escolherAlvo(v, alcance);
    if (!alvo) return {};
    return { alvo, basico: true, movimento: this.escapar(v) ?? this.espelhar(v, alvo, alcance), acao: this.lancar(v), passo: this.passo(v, alvo, alcance) };
  }

  /** O alvo cuja linha atravessa mais gente. */
  private melhorLinha(v: Visao, alcance: number): Entidade | undefined {
    let melhor: Entidade | undefined;
    let maior = 0;
    for (const e of v.hostis) {
      if (v.celulas(e) > alcance) continue;
      const r = rumoAte(v.eu, e);
      const n = v.hostis.filter((o) => {
        const [x, y] = [o.px - v.eu.px, o.py - v.eu.py];
        const ao = x * r.dx + y * r.dy;
        return ao > 0 && ao <= alcance + 0.5 && Math.abs(x * r.dy - y * r.dx) <= 0.6;
      }).length;
      if (n > maior) [melhor, maior] = [e, n];
    }
    return melhor;
  }

  /** A Linha do Espelho, com o alvo à vista: ela se abre atrás dele, no caminho por onde ele já ia recuar. */
  private espelhar(v: Visao, alvo: Entidade, alcance: number) {
    const longe = v.celulas(alvo);
    return v.perto >= ESPELHO_DE && longe <= alcance && !v.modo ? v.mover('linha_do_espelho') : null;
  }

  /** Falta quanto para ele estar do outro lado da linha dele (0: já está, ou não há linha)? */
  private atrasDoEspelho(v: Visao): number {
    const l = v.eu.movimentoClasse?.linha;
    if (!l || l.ateTick <= v.tick) return 0;
    return Math.max(0, 0.8 - ((v.eu.px - l.x) * l.dirX + (v.eu.py - l.y) * l.dirY));
  }

  private escapar(v: Visao) {
    const m = v.modo;
    if (m?.id === 'chegada') {
      const b = balancoDaCorda(m, v.alcanceDoMovimento('chegada'));
      return b.impulso && b.andou >= CORDA_MIN ? v.segundoToque('chegada') : null;
    }
    if (v.perto > ENCOSTADO || v.cacadores.length === 0) return null;
    const salto = v.mover('salto_atras', { rumo: v.recuo(LACO) });
    if (salto) return salto;
    return v.mover('chegada', { rumo: v.recuo(LACO, v.luta, 4) });
  }

  /** Armar o tiro trava os pés: só quando ele sai antes de alguém chegar. */
  private lancar(v: Visao) {
    if (!v.maoLivre) return null;
    const daTempo = (s: SkillPronta) => s.h.mobilidade !== 'trava' || (v.perto - 1) / PASSO_DO_MONSTRO >= s.h.conjuracaoMs / 1000;
    const s = melhorSkill(v.ofensivas(0, (id) => id === CHUVA).filter(daTempo));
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
    const la = v.luta.map((e) => {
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
    const l = v.eu.movimentoClasse?.linha;
    if (l && this.atrasDoEspelho(v) > 0 && v.celulas(alvo) < alcance) return andar(v.desviando({ dx: l.dirX, dy: l.dirY }));
    if (v.perto < Math.min(FOLGA_MAX, alcance * FOLGA_DO_ALCANCE)) return andar(v.recuo(LACO));
    return v.celulas(alvo) > alcance ? irAte(alvo) : PARAR;
  }
}
