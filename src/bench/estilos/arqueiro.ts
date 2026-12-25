// O Arqueiro abusa do kiting (23/12/2026, D-237): fica no alcance do arco e anda para longe entre um tiro e outro (parado
// só enquanto puxa a corda: a flecha vai para onde o alvo estava quando ele mirou, e correndo de lado ela erra). Quem encosta
// leva o salto para trás, a corda leva para longe (soltando na parte dourada do balanço, que enche a Mira) e, sem saída,
// ele some e espera a Mira encher. Com a Mira cheia, escolhe a linha que atravessa mais gente.

import { balancoDaCorda } from '../../combat/balanco';
import { fracaoMira } from '../../combat/mira';
import type { Entidade } from '../../entities/entidade';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, PARAR, rumoAte } from './rumos';
import type { SkillPronta, Visao } from './visao';

/** Encostaram: hora de saltar. */
const ENCOSTADO = 2;
/** A fração do alcance que ele tenta manter livre, até este tanto de células (a Mira cheia alcança bem mais). */
const FOLGA_DO_ALCANCE = 0.8;
const FOLGA_MAX = 5;
/** Até onde ele se afasta do centro da horda: recua em curva, com ela sempre atrás dele. */
const LACO = 8;
/** Ferido assim, ou com dois em cima, some. */
const VIDA_PARA_SUMIR = 0.6;
/** Quantas células a corda leva antes de ele procurar a parte dourada. */
const CORDA_MIN = 5;
/** Quantas células por segundo um monstro anda, para saber se dá tempo de armar o tiro. */
const PASSO_DO_MONSTRO = 2.5;

export class EstiloArqueiro implements Estilo {
  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const mira = fracaoMira(v.ctx, v.eu, v.tick) ?? 0;
    const carregado = mira === 1 || !!v.eu.flechasProntas?.length;
    const alvo = (carregado ? this.melhorLinha(v, alcance) : undefined) ?? escolherAlvo(v, alcance);
    if (!alvo) return {};
    const escondido = v.modo?.tipo === 'camuflado';
    // Escondido, espera a Mira (atacar revela).
    if (escondido && mira < 1) return { alvo, basico: false, passo: andar(v.fuga()) };
    return { alvo, basico: true, movimento: this.escapar(v, mira), acao: this.lancar(v), passo: this.passo(v, alvo, alcance) };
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

  private escapar(v: Visao, mira: number) {
    const m = v.modo;
    if (m?.id === 'chegada') {
      const b = balancoDaCorda(m, v.alcanceDoMovimento('chegada'));
      return b.impulso && b.andou >= CORDA_MIN ? v.segundoToque('chegada') : null;
    }
    if (v.perto > ENCOSTADO || v.cacadores.length === 0) return null;
    const salto = v.mover('salto_atras', { rumo: v.recuo(LACO) });
    if (salto) return salto;
    const corda = v.mover('chegada', { rumo: v.recuo(LACO, v.luta, 4) });
    if (corda) return corda;
    return mira < 1 && (v.vida() < VIDA_PARA_SUMIR || v.quantos(ENCOSTADO) >= 2) ? v.mover('camuflagem') : null;
  }

  /** Armar o tiro trava os pés: só quando ele sai antes de alguém chegar. */
  private lancar(v: Visao) {
    if (!v.maoLivre) return null;
    const daTempo = (s: SkillPronta) => s.h.mobilidade !== 'trava' || (v.perto - 1) / PASSO_DO_MONSTRO >= s.h.conjuracaoMs / 1000;
    const s = melhorSkill(v.ofensivas().filter(daTempo));
    return v.ultimateNaHorda() ?? suporte(v) ?? (s ? v.usar(s) : null);
  }

  private passo(v: Visao, alvo: Entidade, alcance: number) {
    if (v.eu.acao?.habilidadeId === v.eu.ataqueBasico && v.perto >= ENCOSTADO) return PARAR;
    if (v.perto < Math.min(FOLGA_MAX, alcance * FOLGA_DO_ALCANCE)) return andar(v.recuo(LACO));
    return v.celulas(alvo) > alcance ? irAte(alvo) : PARAR;
  }
}
