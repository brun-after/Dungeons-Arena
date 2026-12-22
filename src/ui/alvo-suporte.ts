import { vetorDoOlhar } from '../combat/orientacao';
import { tiroLivre } from '../combat/linha-de-tiro';
import { noLimiteDeBombas } from '../combat/alquimista/controles';
import { podeTransportar, portadorEm } from '../combat/alquimista/portadores';
import { formulaDe, idFormula } from '../combat/alquimista/tipos';
// O alvo das habilidades de suporte de alvo único (09/11/2026, D-144): buffs, curas e escudos. Por padrão vão no
// próprio personagem; com Shift, no aliado ou invocação por perto com a menor vida (jogadores primeiro); e quem tocou
// ou clicou num aliado (ou invocação) antes da habilidade a manda nele (o jeito do celular, sem Shift). O núcleo só
// recebe o id do alvo no comando e confere (alcance, relação), como em qualquer pedido.

import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { alcanceDe, alvoDeSuporteValido, alvoOfensivoValido, autoAlvo } from '../combat/acao';
import { celulaOcupada, chebyshev } from '../combat/geometria';
import { habilidadeDoAtor } from '../combat/perfil';
import { arvoreNatural } from '../entities/arvore';
import { curaArvore } from '../combat/formas';
import { vivo, type Entidade } from '../entities/entidade';

export interface OpcoesAlvoDeSuporte {
  ctx: ContextoSimulacao;
  estado: () => EstadoJogo;
  jogador: () => Entidade | undefined;
  /** Mostra quem ficou escolhido (o nome) ou que a escolha acabou (null). */
  aoEscolher: (nome: string | null) => void;
  /** Marco 40 (13/11/2026): a célula sob o cursor (ou do último toque), onde as armadilhas são postas. */
  toque?: boolean;
  cursor?: (sobreMapa?: boolean) => Celula | null;
}

export interface AlvoDeSuporte {
  readonly escolhido: EntidadeId | null;
  /**
   * O alvo a pedir para a habilidade (undefined: o núcleo decide). As de suporte de alvo único pedem o aliado; as de
   * armadilha (marco 40, 13/11/2026), a célula do cursor, puxada para dentro do alcance.
   */
  alvoPara(habilidadeId: string): EntidadeId | Celula | undefined;
  /** Toque ou clique numa célula: no aliado, escolhe-o e devolve true; fora dele, esquece a escolha. */
  tocar(c: Celula, id?: EntidadeId): boolean;
  esquecer(): void;
  mirarChao(c: Celula): boolean;
  destruir(): void;
}

/** O aliado ou invocação no alcance com a menor fração de vida, jogadores antes das invocações (sem contar o próprio). */
export function aliadoMaisFeridoPerto(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade, alcance: number): Entidade | null {
  const origem = celulaOcupada(eu);
  const candidatos = estado.entidades.filter((e) => e.id !== eu.id && !arvoreNatural(e) && alvoDeSuporteValido(ctx, eu, e) && chebyshev(origem, celulaOcupada(e)) <= alcance);
  const fracao = (e: Entidade) => e.hp / Math.max(1, e.hpMax);
  candidatos.sort((a, b) => Number(!!a.invocacao) - Number(!!b.invocacao) || fracao(a) - fracao(b) || a.id.localeCompare(b.id));
  return candidatos[0] ?? null;
}

/** A célula mirada, puxada na linha até o alcance quando passa dele. */
export function dentroDoAlcance(origem: Celula, c: Celula, alcance: number): Celula {
  const d = chebyshev(origem, c);
  if (d <= alcance || d === 0) return c;
  const k = alcance / d;
  return { x: origem.x + Math.round((c.x - origem.x) * k), y: origem.y + Math.round((c.y - origem.y) * k) };
}

export function criarAlvoDeSuporte(o: OpcoesAlvoDeSuporte): AlvoDeSuporte {
  let escolhido: EntidadeId | null = null;
  let terreno: Celula | undefined;
  let shift = false;
  const teclas = (ev: KeyboardEvent) => { shift = ev.shiftKey; };
  const soltar = () => { shift = false; };
  addEventListener('keydown', teclas);
  addEventListener('keyup', teclas);
  addEventListener('blur', soltar);

  const valido = (eu: Entidade, id: EntidadeId | null): Entidade | null => {
    const e = id ? o.estado().entidades.find((x) => x.id === id) : undefined;
    return e && e.id !== eu.id && vivo(e) && alvoDeSuporteValido(o.ctx, eu, e) ? e : null;
  };
  const esquecer = () => {
    terreno = undefined;
    if (escolhido === null) return;
    escolhido = null;
    o.aoEscolher(null);
  };

  return {
    get escolhido() { return escolhido; },
    esquecer,
    mirarChao: (c) => {
      const eu = o.jogador();
      if (!eu?.retorta?.preparo || noLimiteDeBombas(o.estado(),o.ctx,eu)) return false;
      esquecer();
      terreno = c;
      return true;
    },
    alvoPara: (habilidadeId) => {
      const eu = o.jogador();
      const estado = o.estado();
      const hab = eu ? habilidadeDoAtor(o.ctx, eu, habilidadeId, estado.tick) : undefined;
      // A mira livre também distingue o portador na célula de destino.
      if (eu && hab && formulaDe(habilidadeId)) {
        const aliado = valido(eu, escolhido);
        if (aliado && podeTransportar(estado, o.ctx, eu, aliado)) return aliado.id;
        if (escolhido) esquecer();
        const preparo = eu.retorta?.preparo;
        // Ao confirmar a mistura, os dois botões têm a mesma trajetória e alcance.
        const base = preparo ? habilidadeDoAtor(o.ctx,eu,idFormula(preparo.a),estado.tick) ?? hab : hab;
        const alcance = Math.floor(alcanceDe(o.ctx,eu,base,estado.tick));
        const origem = celulaOcupada(eu);
        if (!preparo) terreno = undefined;
        const mirar = (ponto: Celula) => {
          const c = dentroDoAlcance(origem,ponto,alcance);
          return (preparo && portadorEm(estado, o.ctx, eu, preparo, c)?.id) ?? c;
        };
        if (terreno) return mirar(terreno);
        const selecao = eu.alvoSelecionado && estado.entidades.find(x => x.id === eu.alvoSelecionado);
        const alvo = selecao && alvoOfensivoValido(estado,o.ctx,eu,selecao) ? selecao : null;
        if (eu.alvoTravado && alvo) return dentroDoAlcance(origem,celulaOcupada(alvo),alcance);
        const c = !o.toque && o.cursor?.(true);
        if (c) return mirar(c);
        const perto = alvo && chebyshev(origem,alvo) <= alcance && tiroLivre(estado,o.ctx,eu,alvo)
          ? alvo : autoAlvo(estado,o.ctx,eu,alcance,a => tiroLivre(estado,o.ctx,eu,a));
        if (perto) return celulaOcupada(perto);
        const [dx,dy] = vetorDoOlhar(eu);
        return { x:origem.x + dx*alcance, y:origem.y + dy*alcance };
      }
      if (eu && hab && (hab.efeitos.some((e) => e.tipo === 'armadilha') || (hab.fenomeno && hab.politicaAlvo === 'celula') || !!hab.circulo)) {
        const c = o.cursor?.();
        return c ? dentroDoAlcance(celulaOcupada(eu), c, alcanceDe(o.ctx, eu, hab, estado.tick)) : undefined;
      }
      if (!eu || hab?.politicaAlvo !== 'aliado') return undefined;
      if (shift) return aliadoMaisFeridoPerto(estado, o.ctx, eu, alcanceDe(o.ctx, eu, hab, estado.tick))?.id ?? eu.id;
      const aliado = valido(eu, escolhido);
      if (aliado && arvoreNatural(aliado) && !curaArvore(hab)) return eu.id;
      if (!aliado) esquecer();
      return aliado?.id ?? eu.id;
    },
    tocar: (c, id) => {
      const eu = o.jogador();
      const aliado = eu ? o.estado().entidades.find((e) => {
        if (id && id !== e.id) return false;
        const oc = celulaOcupada(e);
        return oc.x === c.x && oc.y === c.y && !!valido(eu, e.id)
          && (!eu.retorta?.preparo || podeTransportar(o.estado(), o.ctx, eu, e));
      }) : undefined;
      if (!aliado) {
        esquecer();
        return false;
      }
      terreno = undefined;
      escolhido = aliado.id;
      o.aoEscolher(arvoreNatural(aliado) ? aliado.nome + ' · Cure ou use Seiva sagrada. Toque novamente para atacar.' : aliado.nome);
      return true;
    },
    destruir: () => {
      removeEventListener('keydown', teclas);
      removeEventListener('keyup', teclas);
      removeEventListener('blur', soltar);
    },
  };
}
