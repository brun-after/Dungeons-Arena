// Criação de jogadores e inimigos a partir do conteúdo. HP e mana são sempre derivados das
// bases validadas (§2.5, §3.7). Marco 6: o jogador da campanha nasce com a bolsa (base + mochila).

import type { Afinidade } from '../combat/afinidade';
import type { Balance } from '../core/contexto';
import type { EntidadeId } from '../core/comandos';
import { crescimentoDoXp } from '../progression/curva-xp';
import { hpMaximo, manaMaxima } from '../progression/ficha';
import { criarBolsa } from '../progression/inventario';
import { ATRIBUTOS_NEUTROS, criarEntidade, type Atributos, type Entidade } from './entidade';
import type { ClasseJogador, PresetInimigo } from './presets';

export function criarJogador(
  classe: ClasseJogador,
  id: EntidadeId,
  x: number,
  y: number,
  balance: Balance,
  jogadorId = 'local',
): Entidade {
  const e = criarEntidade({
    id,
    tipo: 'jogador',
    x,
    y,
    nome: classe.nome,
    jogadorId,
    atributos: classe.atributos,
    classe: classe.classe,
    defesa: classe.defesa,
    hpMax: hpMaximo(classe.hpBase, classe.atributos.constituicao, balance.hp.hpAtributoMult, balance.hp.dificuldadeMult),
    manaMax: manaMaxima(classe.atributos.sabedoria),
    ataqueBasico: classe.ataqueBasico,
    habilidades: classe.habilidades,
    autoAtaque: true,
  });
  // Sem nada equipado, a ficha derivada coincide com a da classe.
  e.bolsa = criarBolsa(classe, balance.economia.ouroInicial);
  e.classeId = classe.id;
  return e;
}

export interface OpcoesInimigo {
  elite?: boolean;
  nivel?: number;
  /** Override de HP base da instância (§2.5: precede o da fase e o do preset). */
  hpBase?: number;
  /** Habilidades explícitas de uma instância criada pelo editor. */
  habilidadesExtras?: readonly string[];
  /** A afinidade altera a resistência e o nome, preservando as técnicas da espécie. */
  afinidade?: Afinidade & { nome: string };
}

/** Marco 15 (§2.5, D-061): os atributos do inimigo no nível, a partir do neutro, pelo crescimento do balance. */
export function atributosDoInimigo(nivel: number, balance: Balance): Atributos {
  const a: Atributos = { ...ATRIBUTOS_NEUTROS };
  // Marco 28 (30/10/2026, D-127): acima do nível 30, o inimigo cresce pelo mesmo rendimento decrescente dos atributos
  // (até o 30, igual a antes), para o nível 100 não ter atributos de centenas.
  const r = balance.atributos.rendimentoAcima;
  const util = nivel <= r.aPartirDe ? nivel : r.aPartirDe + ((nivel - r.aPartirDe) * r.pct) / 100;
  for (const c of balance.inimigos.crescimento) {
    // 25/12/2026 (D-246): a faixa `reto` (a vida) segue nível a nível até o 100, junto do bônus de dano das classes.
    const conta = c.reto ? nivel : util;
    // Uma faixa encerrada conserva os pontos já ganhos quando a próxima começa.
    const ultimo = Math.min(conta, c.ateNivel ?? conta);
    a[c.atributo] += Math.round(c.porNivel * Math.max(0, ultimo - c.aPartirDoNivel + 1));
  }
  return a;
}

/** 08/11/2026 (D-139): as skills do preset liberadas até este nível. */
export function habilidadesDoNivel(preset: PresetInimigo, nivel: number): string[] {
  return preset.habilidadesPorNivel.filter((h) => nivel >= h.aPartirDoNivel).map((h) => h.id);
}

/** Também atende às árvores, que usam a vida do nível sem ganhar os atributos de ataque. */
export function hpDoInimigo(hpBase: number, nivel: number, balance: Balance, atributos = atributosDoInimigo(nivel, balance), extrema = false): number {
  const vidaPct = balance.inimigos.vidaPct * (extrema ? balance.afinidade.vidaExtremaPct / 100 : 1);
  const hp = hpMaximo(hpBase, atributos.constituicao, balance.hp.hpAtributoMult, balance.hp.dificuldadeMult);
  return Math.max(1, Math.round((hp * vidaPct) / 100));
}

export function criarInimigo(
  preset: PresetInimigo,
  id: EntidadeId,
  x: number,
  y: number,
  balance: Balance,
  opcoes: OpcoesInimigo = {},
): Entidade {
  const nivel = opcoes.nivel ?? 1;
  const atributos = atributosDoInimigo(nivel, balance);
  const af = opcoes.afinidade;
  const e = criarEntidade({
    id,
    tipo: 'inimigo',
    x,
    y,
    nome: af?.nome ?? preset.nome,
    classe: preset.classe,
    defesa: preset.defesa,
    atributos,
    hpMax: hpDoInimigo(opcoes.hpBase ?? preset.hpBase, nivel, balance, atributos, af?.extrema),
    manaMax: manaMaxima(atributos.sabedoria),
    ataqueBasico: preset.ataqueBasico,
    // 08/11/2026 (D-139): as skills que o preset ganha com o nível entram junto das fixas.
    habilidades: [...new Set([...preset.habilidades, ...habilidadesDoNivel(preset, nivel), ...(opcoes.habilidadesExtras ?? [])])],
    autoAtaque: false,
    preset: preset.id,
    arquetipo: preset.arquetipo,
    nivel,
    // XP cresce com o nível (o mesmo goblin no nível 5 vale mais).
    xpBase: Math.round(preset.xp * crescimentoDoXp(nivel, balance.xp.curva) * (1 + (af ? (af.extrema ? balance.afinidade.xpExtremaPct : balance.afinidade.xpPct) : 0) / 100)),
  });
  if (af) e.afinidade = { elemento: af.elemento, extrema: af.extrema };
  if (opcoes.elite) e.elite = true;
  return e;
}
