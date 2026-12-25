// O Guerreiro vai para cima (23/12/2026, D-237): corre com a Marcha, entra no meio do bolo com o Salto de Guerra (que
// atordoa em volta da queda) e pula de um inimigo para o outro com a Arremetida. Cercado, gira. Não recua.

import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, PARAR, rumoAte } from './rumos';
import type { Visao } from './visao';

/** Daqui para mais, vale correr. */
const LONGE = 7;
/** Quantos em volta fazem valer a skill que pega ao redor. */
const CERCADO = 2;

export class EstiloGuerreiro implements Estilo {
  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const alvo = escolherAlvo(v, Math.max(2, alcance));
    if (!alvo) return {};
    const distancia = v.celulas(alvo);
    return { alvo, movimento: this.entrar(v), acao: this.bater(v), passo: distancia > alcance ? irAte(alvo) : this.paraOMeio(v) };
  }

  private entrar(v: Visao) {
    const bolo = v.bolo();
    if (!bolo || !v.maoLivre) return null;
    const d = v.celulas(bolo);
    if (v.perto >= LONGE) return v.mover('marcha_de_guerra', { rumo: rumoAte(v.eu, bolo) });
    // O salto cai em cima do bolo; correndo, vai mais longe.
    if (d >= 2 && d <= v.alcanceDoMovimento('salto_de_guerra') + 1) {
      const salto = v.mover('salto_de_guerra', { alvo: bolo });
      if (salto) return salto;
    }
    return v.perto >= 2 ? v.mover('arremetida', { alvo: bolo }) : null;
  }

  private bater(v: Visao) {
    if (!v.maoLivre) return null;
    const prontas = v.ofensivas().filter((s) => s.h.tipoArea !== 'ao_redor' || (s.mira?.acertos ?? 0) >= Math.min(CERCADO, v.luta.length));
    const s = melhorSkill(prontas);
    return v.ultimateNaHorda() ?? suporte(v) ?? (s ? v.usar(s) : null);
  }

  /** Sozinho com um deles enquanto os outros estão a um passo, anda para o meio sem parar de bater. */
  private paraOMeio(v: Visao) {
    if (v.quantos(1) >= CERCADO) return PARAR;
    const vizinhos = v.hostis.filter((e) => v.celulas(e) <= 4);
    const meio = v.centro(vizinhos);
    if (!meio || vizinhos.length < 2) return PARAR;
    return andar(v.desviando(rumoAte(v.eu, meio)));
  }
}
