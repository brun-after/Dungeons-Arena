// O Guerreiro vai para cima (23/12/2026, D-237): corre com a Marcha, entra no meio do bolo com o Salto de Guerra (que
// atordoa em volta da queda) e guarda a posição. Cercado, gira. Não recua.

import { chavePostura, posturaAcesa, type Postura } from '../../combat/guerreiro/estado';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, PARAR, rumoAte } from './rumos';
import type { Visao } from './visao';

/** Daqui para mais, vale correr. */
const LONGE = 5;
/** Quantos em volta fazem valer a skill que pega ao redor. */
const CERCADO = 2;

export class EstiloGuerreiro implements Estilo {
  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const alvo = escolherAlvo(v, Math.max(2, alcance));
    if (!alvo) return {};
    const distancia = v.celulas(alvo);
    const movimento = this.entrar(v);
    // Uma ação ofensiva no mesmo tick cancelaria a Marcha antes do primeiro passo.
    const iniciandoMarcha = movimento?.t === 'movimentoClasse' && movimento.botao === v.botao('marcha_de_guerra');
    return { alvo, movimento, acao: iniciandoMarcha ? null : this.bater(v), passo: distancia > alcance ? irAte(alvo) : this.paraOMeio(v) };
  }

  private entrar(v: Visao) {
    const bolo = v.bolo();
    if (!bolo || !v.maoLivre) return null;
    const d = v.celulas(bolo);
    const armada = posturaAcesa(v.eu, v.tick) !== null && v.eu.perfuracao?.postura === undefined;
    // A Marcha também é ofensiva no corpo a corpo. Deixe o primeiro golpe da postura sair antes.
    if (v.placas ? !v.janela && !armada && d <= LONGE + 1 : v.perto >= LONGE) {
      const marcha = v.mover('marcha_de_guerra', { rumo: rumoAte(v.eu, bolo) });
      if (marcha) return marcha;
    }
    const postura = v.placas && (armada || v.janela) ? undefined : this.postura(v);
    if (postura !== undefined) return { t: 'movimentoClasse', botao: 0, postura } as const;
    // O salto cai em cima do bolo; correndo, vai mais longe.
    if (d >= 2 && d <= v.alcanceDoMovimento('salto_de_guerra') + 1) {
      const salto = v.mover('salto_de_guerra', { alvo: bolo });
      if (salto) return salto;
    }
    return null;
  }

  /** D-254: a postura do momento e, quando o efeito acaba, a melhor das que já recarregaram. */
  private postura(v: Visao): Postura | undefined {
    const ordem: Postura[] = v.eu.hp < v.eu.hpMax * .5 ? [1, 0, 2] : v.perto >= LONGE ? [2, 0, 1] : [0, 1, 2];
    const prontas = ordem.filter((p) => (v.eu.movimentoClasse?.cargas[chavePostura(p)]?.[0] ?? 0) <= v.tick);
    const acesa = posturaAcesa(v.eu, v.tick);
    // Revezar posturas depois do acerto, quando uma delas está pronta para outra abertura.
    if (v.placas && v.perto <= 3 && v.eu.perfuracao?.postura !== undefined) return prontas[0];
    return acesa === null ? prontas[0] : ordem[0] !== acesa && prontas[0] === ordem[0] ? prontas[0] : undefined;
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
