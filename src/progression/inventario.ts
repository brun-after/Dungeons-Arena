import { lerPublicacao } from './escrita';
// Mochila, equipamento e pontos de atributo (§2.10, §2.12). Marco 6 (13/10/2026).
// Tudo chega por comando (§3.3); cada recusa sai como evento com motivo, para a interface explicar.

import { usarElixir } from './usar-elixir';
import { alvosPocao, ativarForma } from './pocoes';
import { aprenderReceita, receitasPocoes } from './receitas-pocao';
import { aplicarEfeito } from '../combat/efeitos';
import { excedeLimite } from '../combat/efeitos-fluxo';
import { REGISTRO_EFEITOS, type EfeitoCanonico } from '../combat/registro-efeitos';
import type { Balance, ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao, MotivoItem } from '../core/eventos-simulacao';
import { SISTEMA_DO_PERSONAGEM, type Bolsa, type Entidade, type ItemNaMochila } from '../entities/entidade';
import { barraInicial } from './habilidades-classe';
import type { ClasseJogador } from '../entities/presets';
import { SLOTS_DE_EQUIPAMENTO, type Slot } from '../modos/modo';
import { recalcularFicha } from './derivados';
import { aplicarItemDeProgressao } from './itens-progressao';
import { aprenderPorLivro, leituraDoLivro, motivoParaNaoEstudarLivro, subirRank } from './habilidades-personagem';
import { cabeNoSlot, NOMES_ATRIBUTOS, type Item, type NomeAtributo } from './itens';
import { ehPergaminho, marcarPergaminhos } from './passiva-aventureiro';
import { tetoDoAtributo } from './nivel';

export function criarBolsa(classe: ClasseJogador, ouroInicial = 0): Bolsa {
  const bolsa: Bolsa = {
    atributosBase: { ...classe.atributos },
    defesaBase: classe.defesa,
    hpBase: classe.hpBase,
    equipamento: Object.fromEntries(SLOTS_DE_EQUIPAMENTO.map((s) => [s, null])) as Record<Slot, ItemNaMochila | null>,
    mochila: [],
    pontosAtributo: 0,
    proximoInv: 1,
    ouro: ouroInicial,
    // Marco 24 (D-094): começa com as 2 skills de classe iniciais (teclas 1–2) e a geral inicial (tecla 3), no rank 1.
    classeId: classe.id,
    ...(classe.id === 'aventureiro' && { formasDefinidas: true as const }),
    ...(classe.id === 'mago' && { kitCiclone: true as const }),
    conhecidas: [...classe.iniciais, ...(classe.geralInicial ? [classe.geralInicial] : [])].map((id) => ({ id, rank: 1, caminhos: [] })),
    barra: barraInicial(classe.iniciais, classe.geralInicial),
    pontosHabilidade: 0,
    personagemId: '',
    // Marco 39 (D-146): o personagem novo já nasce no sistema atual (sem a tela de atualização).
    sistema: SISTEMA_DO_PERSONAGEM,
    estudo: null,
    missoes: {},
    missoesConcluidas: [],
    diario: [],
  };
  for (const { id, qtd } of classe.itensIniciais) bolsa.mochila.push({ invId: `i${bolsa.proximoInv++}`, itemId: id, qtd, ref: null });
  // Marco 27 (29/10/2026, D-126): a arma de partida já vem na mão principal (sem bônus: a ficha segue a da classe).
  if (classe.armaInicial) bolsa.equipamento.arma_principal = { invId: `i${bolsa.proximoInv++}`, itemId: classe.armaInicial, qtd: 1, ref: null };
  return bolsa;
}

/**
 * Guarda `qtd` unidades: consumíveis empilham até `pilhaMax`; o resto ocupa novas entradas. Marco 14: `ref` é o
 * conteúdo do livro raro; só empilha com o mesmo `ref`.
 */
export function guardarItem(bolsa: Bolsa, item: Item, qtd: number, regras: Balance['inventario'], ref: string | null = null): boolean {
  if (!cabeNaMochila(bolsa, item, qtd, regras, ref)) return false;
  let restante = qtd;
  if (empilha(item)) {
    for (const entrada of bolsa.mochila) {
      if (entrada.itemId !== item.id || entrada.ref !== ref || restante === 0) continue;
      const cabe = Math.min(restante, regras.pilhaMax - entrada.qtd);
      entrada.qtd += cabe;
      restante -= cabe;
    }
  }
  const porEntrada = empilha(item) ? regras.pilhaMax : 1;
  while (restante > 0) {
    const n = Math.min(restante, porEntrada);
    bolsa.mochila.push({ invId: `i${bolsa.proximoInv++}`, itemId: item.id, qtd: n, ref });
    restante -= n;
  }
  return true;
}

/** Consumíveis e livros empilham (marco 14: livros também; marco 18: chaves e materiais da forja também). */
export function empilha(item: Item): boolean {
  return item.tipo === 'consumivel' || item.tipo === 'receita' || item.tipo === 'livro' || item.tipo === 'chave' || item.tipo === 'material';
}

export function cabeNaMochila(bolsa: Bolsa, item: Item, qtd: number, regras: Balance['inventario'], ref: string | null = null): boolean {
  const porEntrada = empilha(item) ? regras.pilhaMax : 1;
  const sobraEmPilhas =
    empilha(item)
      ? bolsa.mochila.filter((i) => i.itemId === item.id && i.ref === ref).reduce((s, i) => s + (regras.pilhaMax - i.qtd), 0)
      : 0;
  const novasEntradas = Math.ceil(Math.max(0, qtd - sobraEmPilhas) / porEntrada);
  return bolsa.mochila.length + novasEntradas <= regras.capacidade;
}

type Resultado = { ok: true } | { ok: false; motivo: MotivoItem };
const recusa = (motivo: MotivoItem): Resultado => ({ ok: false, motivo });
const OK: Resultado = { ok: true };

function relatar(e: Entidade, r: Resultado, tick: number, saida: EventoSimulacao[]): void {
  if (!r.ok) recusarItem(e, r.motivo, tick, saida);
}

/** Recusa com motivo, para a interface explicar (mochila, loja, baú). */
export function recusarItem(e: Entidade, motivo: MotivoItem, tick: number, saida: EventoSimulacao[]): void {
  saida.push({ t: 'itemRecusado', tick, id: e.id, motivo });
}

/** Atalhos de consumível (§2.10, D-050): as teclas 5–9 e 0, na ordem da mochila. */
export const ATALHOS_DE_CONSUMIVEL = 6;

/** As entradas que os atalhos usam: os primeiros consumíveis da mochila, na ordem dela. */
export function consumiveisComAtalho(bolsa: Bolsa, itens: ReadonlyMap<string, Item>): ItemNaMochila[] {
  return bolsa.mochila.filter((i) => itens.get(i.itemId)?.tipo === 'consumivel' && !itens.get(i.itemId)?.progressao).slice(0, ATALHOS_DE_CONSUMIVEL);
}

/** Ordenação manual da mochila (§2.10, marco 9A): leva a entrada para `posicao` (limitada à lista). */
export function moverItem(e: Entidade, invId: string, posicao: number, tick: number, saida: EventoSimulacao[]): void {
  const r = ((): Resultado => {
    const bolsa = e.bolsa;
    if (!bolsa) return recusa('sem_mochila');
    const indice = bolsa.mochila.findIndex((i) => i.invId === invId);
    const entrada = bolsa.mochila[indice];
    if (!entrada) return recusa('nao_encontrado');
    const destino = Math.max(0, Math.min(bolsa.mochila.length - 1, Math.trunc(posicao)));
    bolsa.mochila.splice(indice, 1);
    bolsa.mochila.splice(destino, 0, entrada);
    return OK;
  })();
  relatar(e, r, tick, saida);
}

export function equipar(e: Entidade, ctx: ContextoSimulacao, invId: string, slot: Slot, tick: number, saida: EventoSimulacao[]): void {
  const r = ((): Resultado => {
    const bolsa = e.bolsa;
    if (!bolsa) return recusa('sem_mochila');
    const indice = bolsa.mochila.findIndex((i) => i.invId === invId);
    const entrada = bolsa.mochila[indice];
    const item = entrada ? ctx.conteudo.itens.get(entrada.itemId) : undefined;
    if (!entrada || !item) return recusa('nao_encontrado');
    if (entrada.itemId.startsWith('viagem_') && slot!=='arma_principal') return recusa('slot_invalido');
    if (!cabeNoSlot(item, slot)) return recusa('slot_invalido');
    if (e.nivel < item.nivelMinimo) return recusa('nivel_insuficiente');
    // Tira da mochila e troca com o que estava no slot: a troca sempre cabe.
    bolsa.mochila.splice(indice, 1);
    const anterior = bolsa.equipamento[slot];
    if (anterior && !anterior.itemId.startsWith('viagem_')) bolsa.mochila.push(anterior);
    bolsa.equipamento[slot] = entrada;
    recalcularFicha(e, ctx);
    saida.push({ t: 'equipou', tick, id: e.id, itemId: item.id, slot });
    return OK;
  })();
  relatar(e, r, tick, saida);
}

export function desequipar(e: Entidade, ctx: ContextoSimulacao, slot: Slot, tick: number, saida: EventoSimulacao[]): void {
  const r = ((): Resultado => {
    const bolsa = e.bolsa;
    if (!bolsa) return recusa('sem_mochila');
    const entrada = bolsa.equipamento[slot];
    if (!entrada) return recusa('nao_encontrado');
    if (bolsa.mochila.length >= ctx.balance.inventario.capacidade) return recusa('mochila_cheia');
    bolsa.equipamento[slot] = null;
    bolsa.mochila.push(entrada);
    recalcularFicha(e, ctx);
    return OK;
  })();
  relatar(e, r, tick, saida);
}

/** O efeito faria algo agora? Cura e recurso instantâneos não servem com a barra cheia. */
function serviria(e: Entidade, ef: EfeitoCanonico): boolean {
  const d = REGISTRO_EFEITOS[ef.tipo];
  const restaura = d.instantaneo ?? (ef.duracaoMs <= 0 ? d.periodico : null);
  if (restaura === 'cura') return e.hp < e.hpMax;
  if (restaura === 'recurso') return e.mana < e.manaMax;
  return true;
}

/**
 * Consumível: aplica os efeitos pelo dispatcher único (§2.8, marco 8A) e gasta uma unidade. Se
 * nenhum efeito serviria agora, recusa sem gastar.
 */
export function usarItem(estado: EstadoJogo, e: Entidade, ctx: ContextoSimulacao, invId: string, saida: EventoSimulacao[], alvoId?: string | import('../core/comandos').Celula, estudar = false): void {
  const tick = estado.tick;
  const r = ((): Resultado => {
    const bolsa = e.bolsa;
    if (!bolsa) return recusa('sem_mochila');
    const indice = bolsa.mochila.findIndex((i) => i.invId === invId);
    const entrada = bolsa.mochila[indice];
    const item = entrada ? ctx.conteudo.itens.get(entrada.itemId) : undefined;
    if (!entrada || !item) return recusa('nao_encontrado');
    if (ctx.modo.dia && item.id === 'tocha') return recusa('tocha_dia');
    if (estudar && item.tipo !== 'livro') return recusa('nao_consumivel');
    if (item.id === 'livro_transmutado' || item.id === 'formula_transmutada') {
      if (!entrada.ref) return recusa('nao_consumivel');
      const motivo = lerPublicacao(estado, e, ctx, entrada.ref, item.id === 'livro_transmutado', saida);
      if (motivo) return recusa(motivo);
      if (--entrada.qtd <= 0) bolsa.mochila.splice(indice, 1);
      saida.push({ t: 'usouItem', tick, id: e.id, itemId: item.id, hp: 0, mana: 0 });
      return OK;
    }
    if (item.tipo === 'receita' && item.pocaoEnsinada) {
      if (!aprenderReceita(bolsa, item.pocaoEnsinada)) return recusa('receita_conhecida');
      if (--entrada.qtd === 0) bolsa.mochila.splice(indice, 1);
      saida.push({ t: 'receitaAprendida', tick, id: e.id, itemId: item.pocaoEnsinada });
      return OK;
    }
    // Marco 14: o livro ensina a habilidade (a do catálogo, ou a gerada guardada no `ref`) e some.
    if (item.tipo === 'livro') {
      const ensina = item.ensina ?? entrada.ref;
      if (!ensina) return recusa('ja_conhece');
      // Marco 24 (D-094): o livro de classe ensina na hora (só a dona lê); o de geral libera a skill.
      if (estudar) {
        const leitura = leituraDoLivro(e, ctx, ensina);
        if (leitura !== 'geral') return recusa(leitura === 'outra_classe' ? leitura : 'ja_conhece');
        const motivo = motivoParaNaoEstudarLivro(ctx, e, ensina);
        if (motivo) {
          saida.push({ t: 'habilidadeRecusada', tick, id: e.id, habilidadeId: ensina, motivo });
          return OK;
        }
      }
      const r = aprenderPorLivro(e, ctx, ensina, tick, saida);
      if (r !== 'ok') return recusa(r);
      if (estudar) subirRank(e, ctx, ensina, undefined, tick, saida, undefined, 1);
      entrada.qtd--;
      if (entrada.qtd <= 0) bolsa.mochila.splice(indice, 1);
      saida.push({ t: 'usouItem', tick, id: e.id, itemId: item.id, hp: 0, mana: 0 });
      return OK;
    }
    if (item.tipo !== 'consumivel') return recusa('nao_consumivel');
    if (item.id.startsWith('elixir_')) {
      if (!usarElixir(estado,ctx,e,item,alvoId,saida)) return recusa('alvo_pocao');
      if (--entrada.qtd === 0) bolsa.mochila.splice(indice,1);
      saida.push({ t:'usouItem',tick,id:e.id,itemId:item.id,hp:0,mana:0 });
      return OK;
    }
    if (item.progressao) {
      if (!aplicarItemDeProgressao(e, ctx, item, tick, saida)) return recusa('sem_efeito');
      entrada.qtd--;
      if (entrada.qtd <= 0) bolsa.mochila.splice(indice, 1);
      saida.push({ t: 'usouItem', tick, id: e.id, itemId: item.id, hp: 0, mana: 0 });
      return OK;
    }
    // Marco 10A-3: pergaminho de invocação acima do limite do modo é recusado sem gastar (§5.6).
    // Marco 27 (D-126): os pergaminhos acumulam no teto próprio deles, à parte das invocações de classe.
    const pergaminho = ehPergaminho(item);
    if (excedeLimite(estado, ctx, e, item.efeitos, pergaminho)) return recusa('limite');
    const receita = receitasPocoes.get(item.id);
    const alvos = alvosPocao(estado, ctx, e, receita, typeof alvoId === 'string' ? alvoId : undefined);
    if (!alvos.length) return recusa('alvo_pocao');
    const uteis = alvos.filter((a) => item.efeitos.some((ef) => serviria(a, ef))).slice(0, receita?.maxAlvos ?? 1);
    if (!uteis.length || (receita && !ativarForma(e, receita, tick))) return recusa('sem_efeito');
    const [hpAntes, manaAntes] = [e.hp, e.mana];
    const antes = estado.entidades.length;
    const eventosAntes = saida.length;
    for (const a of uteis) {
      for (const ef of item.efeitos) aplicarEfeito(estado, ctx, a, ef, { id: e.id, x: e.x, y: e.y }, null, saida);
    }
    if (receita?.alvo === 'hostil' && saida.length === eventosAntes) return recusa('sem_efeito');
    // Marco 28 (D-127): sem lugar em volta, nada nasce e o pergaminho não é gasto.
    if (pergaminho && estado.entidades.length === antes) return recusa('sem_espaco');
    if (pergaminho) marcarPergaminhos(estado, ctx, e, antes);
    const [hp, mana] = [e.hp - hpAntes, e.mana - manaAntes];
    entrada.qtd--;
    if (entrada.qtd <= 0) bolsa.mochila.splice(indice, 1);
    saida.push({ t: 'usouItem', tick, id: e.id, itemId: item.id, hp, mana });
    return OK;
  })();
  relatar(e, r, tick, saida);
}

export function distribuirPonto(e: Entidade, ctx: ContextoSimulacao, atributo: NomeAtributo, tick: number, saida: EventoSimulacao[]): void {
  distribuirPontos(e, ctx, { [atributo]: 1 }, tick, saida);
}

/** Uma confirmação equivale a um comando. Só aplica depois de validar todo o lote. */
export function distribuirPontos(e: Entidade, ctx: ContextoSimulacao, pontos: Partial<Record<NomeAtributo, number>>, tick: number, saida: EventoSimulacao[]): void {
  const r = ((): Resultado => {
    const bolsa = e.bolsa;
    if (!bolsa) return recusa('sem_mochila');
    const nomes = Object.keys(pontos) as NomeAtributo[];
    let total = 0;
    for (const nome of nomes) {
      const n = pontos[nome];
      if (!NOMES_ATRIBUTOS.includes(nome) || !n || !Number.isSafeInteger(n) || n < 1) return recusa('nao_encontrado');
      total += n;
      if (total > bolsa.pontosAtributo) return recusa('sem_pontos');
      const valor = bolsa.atributosBase[nome] + n;
      if (valor > ctx.balance.atributos.maximo) return recusa('atributo_no_maximo');
      const inicial = ctx.conteudo.classes.get(bolsa.classeId)?.atributos[nome];
      if (valor > tetoDoAtributo(e.nivel, ctx.balance, inicial)) return recusa('atributo_acima_do_nivel');
    }
    if (!total) return recusa('sem_pontos');
    bolsa.pontosAtributo -= total;
    for (const nome of nomes) bolsa.atributosBase[nome] += pontos[nome] ?? 0;
    recalcularFicha(e, ctx);
    return OK;
  })();
  relatar(e, r, tick, saida);
}
