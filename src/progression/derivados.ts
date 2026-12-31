import { iniciarViagem, restaurarViagem } from './viagem';
// Equipamento derivado (§2.10, v4.0). Marco 6 (13/10/2026). Para cada atributo:
//   efetivo = clamp(round((base + Σ fixos) × (1 + Σ percentuais / 100)), mínimo, máximo)
// Percentuais somam entre si, sem compor; arredonda uma vez, no final. A ficha é sempre
// recalculada da base: a ordem de equipar não muda o resultado e não há deltas guardados.
// Marco 14 (14/10/2026): as passivas conhecidas somam vida, mana e defesa; as habilidades da entidade derivam da
// barra (habilidades-personagem.ts).

import { fixarSkillDaClasse } from './habilidades-classe';
import type { Catalogo } from '../combat/habilidades';
import { passivasDaBolsa } from '../combat/perfil';
import type { ContextoSimulacao } from '../core/contexto';
import type { Atributos, Bolsa, Entidade } from '../entities/entidade';
import { basicoDoPersonagem, basicoSecundario } from './armas';
import { pontosUteis } from './efeitos-atributo';
import { trilhaDe } from './dominio';
import { radarDe } from './estilos';
import { hpMaximo, manaMaxima } from './ficha';
import { NOMES_ATRIBUTOS, type Item } from './itens';

export interface FichaDerivada {
  atributos: Atributos;
  defesa: number;
  hpMax: number;
  manaMax: number;
  /** Marco 28 (D-127): a soma do % de dano dos itens equipados. */
  danoPct: number;
  /** A soma do % de defesa (armaduras), aplicada sobre a defesa total. */
  defesaPct: number;
}

/**
 * Marco 28 (30/10/2026, D-127): todo equipamento tem o valor base (atributos e defesa, que param de crescer no
 * `nivelPontosMax`) e um multiplicador que cresce com o nível do item e a raridade (ou a forma):
 * `porNivelPct × nível × poder × peso do slot`. Derivado na hora, então itens e saves antigos ganham sozinhos.
 */
export function multiplicadoresDoItem(item: Pick<Item, 'tipo' | 'slotPadrao' | 'nivelMinimo' | 'raridade'>, balance: ContextoSimulacao['balance']): { danoPct: number; defesaPct: number } {
  const r = balance.itensGerados;
  if (item.tipo !== 'equipamento' || !item.slotPadrao) return { danoPct: 0, defesaPct: 0 };
  const base = Math.max(1, item.nivelMinimo) * r.multiplicador[item.raridade];
  const arred = (v: number) => Math.round(v * 10) / 10;
  return {
    danoPct: arred((base * r.danoPorNivelPct * (r.pesoPorSlot[item.slotPadrao] ?? 0)) / 100),
    defesaPct: arred((base * r.defesaPorNivelPct * (r.defesaPorSlot[item.slotPadrao] ?? 0)) / 100),
  };
}

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function itensEquipados(bolsa: Bolsa, itens: Catalogo<Item>): Item[] {
  const lista: Item[] = [];
  for (const entrada of Object.values(bolsa.equipamento)) {
    const item = entrada ? itens.get(entrada.itemId) : undefined;
    if (item) lista.push(item);
  }
  return lista;
}

/** Mesmas contas para a ficha e para simular trocas sem alterar a bolsa. */
export function efeitoDoEquipamento(bolsa: Bolsa, equipados: readonly Item[], defesaPassiva: number, balance: ContextoSimulacao['balance']) {
  const atributos = { ...bolsa.atributosBase };
  for (const nome of NOMES_ATRIBUTOS) {
    let fixos = 0;
    let pct = 0;
    for (const item of equipados) {
      const b = item.bonusAtributos[nome];
      if (!b) continue;
      if (b.modo === 'abs') fixos += b.valor;
      else pct += b.valor;
    }
    atributos[nome] = limitar(
      Math.round((bolsa.atributosBase[nome] + fixos) * (1 + pct / 100)),
      balance.atributos.minimo,
      balance.atributos.maximo,
    );
  }
  const mults = equipados.map((i) => multiplicadoresDoItem(i, balance));
  const danoPct = mults.reduce((s, m) => s + m.danoPct, 0);
  const defesaPct = mults.reduce((s, m) => s + m.defesaPct, 0);
  const defesaBruta = bolsa.defesaBase + equipados.reduce((s, i) => s + i.bonusDefesa, 0) + defesaPassiva;
  const defesa = Math.max(0, Math.round(defesaBruta * (1 + defesaPct / 100)));
  return { atributos, defesa, danoPct, defesaPct };
}

/** Ficha efetiva de quem tem `bolsa`, só a partir da base, do nível e do equipamento. */
export function derivarFicha(bolsa: Bolsa, nivel: number, ctx: Pick<ContextoSimulacao, 'balance' | 'conteudo'>): FichaDerivada {
  const { balance } = ctx;
  const passivas = passivasDaBolsa(ctx, bolsa);
  const soma = (f: (p: (typeof passivas)[number]) => number) => passivas.reduce((s, p) => s + f(p), 0);
  const equipados = itensEquipados(bolsa, ctx.conteudo.itens);
  const { atributos, defesa, danoPct, defesaPct } = efeitoDoEquipamento(bolsa, equipados, soma(p => p.defesa), balance);
  // 07/11/2026 (D-136): a vida base segue o catálogo da classe (um ajuste dela vale também para quem já existe, no
  // save e no Mundo); a da bolsa fica só para quem não tem classe no catálogo.
  const hpBase = (ctx.conteudo.classes.get(bolsa.classeId)?.hpBase ?? bolsa.hpBase) + (nivel - 1) * balance.xp.hpPorNivel;
  // Marco 28 (D-127): acima de 30, a Constituição e a Sabedoria rendem menos na vida e na mana.
  const hp = hpMaximo(hpBase, pontosUteis(atributos.constituicao, balance), balance.hp.hpAtributoMult, balance.hp.dificuldadeMult);
  const mana = manaMaxima(pontosUteis(atributos.sabedoria, balance));
  // Marco 39 (D-148): a vida dos estilos (pelos pontos e pela camada dos itens).
  const ehp = radarDe(ctx, bolsa, atributos, nivel)?.efeitos.ehp ?? 0;
  return {
    atributos,
    defesa,
    hpMax: Math.max(1, Math.round(hp * (1 + soma((p) => p.hpMaxPct) / 100) * (1 + ehp))),
    manaMax: Math.max(1, Math.round(mana * (1 + soma((p) => p.manaMaxPct) / 100))),
    danoPct,
    defesaPct,
  };
}

/** Somente para a criação. O radar já entra no máximo de vida antes do primeiro tick. */
export function equiparNaCriacao(e:Entidade,ctx:Pick<ContextoSimulacao,'balance'|'conteudo'>) {
  if (!e.bolsa) return;
  iniciarViagem(e.bolsa);
  recalcularFicha(e,ctx);
  e.hp=e.hpMax;
  e.mana=e.manaMax;
}

/** Reaplica a ficha derivada na entidade. HP e mana atuais só são cortados no novo máximo. */
export function recalcularFicha(e: Entidade, ctx: Pick<ContextoSimulacao, 'balance' | 'conteudo'>): void {
  if (!e.bolsa) return;
  restaurarViagem(e.bolsa);
  // Marco 40 (D-165): a skill fixa da classe na tecla 1.
  fixarSkillDaClasse(ctx, e.bolsa);
  const f = derivarFicha(e.bolsa, e.nivel, ctx);
  e.atributos = f.atributos;
  e.defesa = f.defesa;
  e.hpMax = f.hpMax;
  e.manaMax = f.manaMax;
  const dano = f.danoPct + (e.temperaSino && e.bolsa.equipamento.arma_principal?.invId===e.temperaSino ? ctx.balance.mundo.sino.bonus : 0);
  if (dano > 0) e.danoItensPct = dano;
  else delete e.danoItensPct;
  e.hp = Math.min(e.hp, e.hpMax);
  e.mana = Math.min(e.mana, e.manaMax);
  // Marco 39 (12/11/2026, D-155): a trilha de classe vai publicada, para quem vê sem a bolsa.
  const trilha = trilhaDe(ctx, e);
  e.trilhaClasse = { chaves: { ...trilha.chaves }, degraus: trilha.degraus };
  // Marco 14: as teclas 1–4 são as habilidades da entidade.
  e.habilidades = e.bolsa.barra.filter((id): id is string => id !== null && !e.bolsa?.feridas?.[id] && e.bolsa?.conhecidas.some((c) => c.id === id) === true);
  // Marco 27 (D-126): o básico vem da arma principal; o da mão secundária sai a cada 3º (progression/armas.ts).
  e.ataqueBasico = basicoDoPersonagem(ctx, e);
  const secundario = basicoSecundario(ctx, e);
  if (secundario || e.armas) {
    const a = (e.armas ??= { contador: 0, golpes: 0 });
    if (a.secundario !== (secundario ?? undefined)) a.contador = 0;
    if (secundario) a.secundario = secundario;
    else delete a.secundario;
  }
}
