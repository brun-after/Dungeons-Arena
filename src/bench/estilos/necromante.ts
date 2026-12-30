// O Necromante luta atrás dos servos (23/12/2026, D-237): põe os mortos entre ele e a horda e guarda a mana para a Seta
// de almas, a que ergue. Deixa um servo num posto longe para trocar de lugar quando encostam; sem posto, troca de corpo
// com o servo mais longe ou some na névoa. A névoa também leva os servos até a horda seguinte.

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
  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const alvo = escolherAlvo(v, alcance);
    if (!alvo) return {};
    const servos = v.estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === v.eu.id);
    return { alvo, movimento: this.movimento(v, servos), acao: this.lancar(v), passo: this.passo(v, alvo, servos, alcance) };
  }

  private lancar(v: Visao) {
    if (!v.maoLivre) return null;
    const ultimate = v.ultimateNaHorda();
    if (ultimate) return ultimate;
    const temSeta = v.eu.habilidades.includes(SETA);
    const seta = temSeta ? v.pronta(SETA) : null;
    if (seta?.mira) return v.usar(seta);
    const custoDaSeta = temSeta ? v.custo(SETA) : 0;
    const s = melhorSkill(v.ofensivas(0, (id) => id === SETA).filter((p) => p.custo + custoDaSeta <= v.eu.mana || (p.mira?.acertos ?? 0) >= VALE_A_MANA));
    return suporte(v) ?? (s ? v.usar(s) : null);
  }

  private movimento(v: Visao, servos: readonly Entidade[]) {
    const livres = servos.filter((s) => !s.invocacao?.posto);
    const noPosto = servos.find((s) => s.invocacao?.posto && !s.invocacao.posto.aliadoId);
    if (v.modo?.tipo === 'nevoa') return v.perto > ENCOSTADO && v.perto <= SETA_ALCANCA ? v.segundoToque('forma_de_nevoa') : null;
    if (v.perto <= ENCOSTADO && v.cacadores.length > 0) {
      if (noPosto && v.folgaEm(noPosto) >= A_SALVO) return v.segundoToque('posto_dos_mortos');
      // A troca vai com o servo mais longe: só vale se ele está a salvo.
      const longe = [...livres].filter((s) => chebyshev(s, v.eu) <= v.alcanceDoMovimento('troca_de_corpo')).sort((a, b) => chebyshev(b, v.eu) - chebyshev(a, v.eu))[0];
      const troca = longe && v.folgaEm(longe) > v.perto ? v.mover('troca_de_corpo') : null;
      return troca ?? (v.quantos(ENCOSTADO) >= CERCADO || v.vida() < VIDA_PARA_SUMIR ? v.mover('forma_de_nevoa') : null);
    }
    if (v.perto >= LONGE && livres.length > 0) return v.mover('forma_de_nevoa');
    // Um servo sai da luta para guardar a saída; com um só, ele faz mais falta lutando.
    if (!noPosto && livres.length >= 2 && v.luta.length > 0) {
      const r = v.fuga(v.luta, 4);
      return v.mover('posto_dos_mortos', { alvo: { x: v.eu.px + r.dx * 7, y: v.eu.py + r.dy * 7 } });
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
    const linha = v.centro(servos.filter((s) => !s.invocacao?.posto));
    const horda = v.centro();
    if (!linha || !horda) return null;
    const r = rumoAte({ px: horda.x, py: horda.y }, linha);
    const rumo = rumoAte(v.eu, { x: linha.x + r.dx * 3, y: linha.y + r.dy * 3 });
    const fuga = v.fuga();
    return rumo.dx * fuga.dx + rumo.dy * fuga.dy > 0 ? rumo : null;
  }
}
