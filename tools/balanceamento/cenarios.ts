// Cenários do simulador de balanceamento (marco 15, 15/10/2026, D-061). Roda o `simular()` de verdade, sem rede e
// determinístico pela semente: uma sala aberta, a ficha típica de cada classe no nível pedido, inimigos com o
// crescimento por nível e um bot de duelo que joga como uma pessoa razoável (mira o mais próximo, usa a barra quando
// pronta, deixa o ataque básico automático e anda até o alcance).

import type { Comando, ComandoDoTick } from '../../src/core/comandos';
import { conteudoOficial, modoPorId, type Conteudo } from '../../src/core/conteudo';
import { BALANCE_PADRAO, type Balance, type ContextoSimulacao } from '../../src/core/contexto';
import { criarEstado, type EstadoJogo } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import type { Atributos, Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import type { Dificuldade } from '../../src/modos/dificuldade';
import type { ModoDeJogo } from '../../src/modos/modo';
import { recalcularFicha } from '../../src/progression/derivados';
import { caminhosDoRank, nivelParaRank } from '../../src/progression/habilidades-personagem';
import { ehDaClasse, rankDeClassePeloNivel } from '../../src/progression/habilidades-classe';
import { carregarFase } from '../../src/world/fase';
import { BotDeDuelo } from '../../src/bench/bot-duelo';
import type { Robo } from '../../src/bench/bot-estilo';
import { pontosAteONivel, tetoDoAtributo } from '../../src/progression/nivel';

export { BotDeDuelo };

export const CONTEUDO: Conteudo = conteudoOficial();
// DT_MS é 1000/60: arredonda a frequência inteira para 600 ticks não virarem 10,000000000000002 s.
export const TICKS_POR_S = Math.round(1000 / DT_MS);

/** Sala aberta (largura × altura), cercada de paredes. */
function salaAberta(largura: number, altura: number) {
  const mapa = [
    '#'.repeat(largura),
    ...Array.from({ length: altura - 2 }, () => `#${'.'.repeat(largura - 2)}#`),
    '#'.repeat(largura),
  ];
  return carregarFase({ id: 'balanceamento', nome: 'Balanceamento', ordem: 1, tipo: 'campanha', mapa, spawns: [{ x: 2, y: 2 }] });
}

/** O modo do cenário sem spawner nem objetos de fase: só quem foi posto na sala luta. */
function modoDoCenario(id: string): ModoDeJogo {
  return { ...modoPorId(CONTEUDO, id), spawnerDinamico: false, objetosDeFase: false };
}

export function contextoDoCenario(modoId = 'campanha', balance: Balance = BALANCE_PADRAO): ContextoSimulacao {
  return { fase: salaAberta(24, 18), balance, conteudo: CONTEUDO, modo: modoDoCenario(modoId) };
}

/**
 * Onde o jogador típico põe os pontos de cada classe (marco 18, D-068: a rolagem escala com Força e Inteligência; a
 * Destreza do arqueiro é cadência, não dano). Os pontos do "principal" se dividem por igual entre os da lista.
 */
export const ATRIBUTOS_TIPICOS: Readonly<Record<string, readonly (keyof Atributos)[]>> = {
  aventureiro: ['vontade', 'destreza'],
  guerreiro: ['vontade', 'destreza'],
  mago: ['inteligencia'],
  necromante: ['inteligencia'],
  arqueiro: ['vontade', 'destreza'],
  alquimista: ['inteligencia'],
  tecnoartifice: ['inteligencia'],
};

/**
 * A ficha típica do nível: os pontos de atributo vão 2 no principal e 1 na constituição por nível; os de habilidade
 * sobem, em ordem, as habilidades da barra (o primeiro caminho nas evoluções); o equipamento inicial vai no corpo.
 * Com `comuns`, entra com a barra cheia: as skills de classe iniciais e essas (25/12/2026, D-237).
 */
export function jogadorTipico(ctx: ContextoSimulacao, classeId: string, nivel: number, id = 'j1', x = 4, y = 9, comuns?: readonly string[]): Entidade {
  const classe = CONTEUDO.classes.get(classeId);
  if (!classe) throw new Error(`classe ${classeId}`);
  const e = criarJogador(classe, id, x, y, ctx.balance);
  const bolsa = e.bolsa;
  if (!bolsa) throw new Error('sem bolsa');
  e.nivel = nivel;
  const pontos = pontosAteONivel(nivel, ctx.balance.xp);
  const principais = ATRIBUTOS_TIPICOS[classe.id] ?? ['vontade'];
  const noPrincipal = Math.round((pontos * 2) / 3);
  principais.forEach((a, i) => {
    bolsa.atributosBase[a] += Math.floor(noPrincipal / principais.length) + (i < noPrincipal % principais.length ? 1 : 0);
  });
  bolsa.atributosBase.constituicao += pontos - noPrincipal;
  // D-075: redistribui excedentes do teto como o jogador pode fazer na ficha, sem desperdiçar pontos.
  // Marco 28 (D-127): o teto é nível + 20 (até 100), não mais o 30 fixo.
  // Marco 39 (D-153): o teto de cada atributo também conta do valor inicial da classe nele.
  const teto = (nome: keyof Atributos) => tetoDoAtributo(nivel, ctx.balance, classe.atributos[nome]);
  let excedentes = 0;
  for (const nome of Object.keys(bolsa.atributosBase) as (keyof Atributos)[]) {
    excedentes += Math.max(0, bolsa.atributosBase[nome] - teto(nome));
    bolsa.atributosBase[nome] = Math.min(teto(nome), bolsa.atributosBase[nome]);
  }
  for (const nome of ['constituicao', 'sabedoria', 'destreza', 'inteligencia', 'vontade', 'carisma'] as const) {
    const dar = Math.min(excedentes, teto(nome) - bolsa.atributosBase[nome]);
    bolsa.atributosBase[nome] += dar;
    excedentes -= dar;
  }

  if (comuns) {
    const barra = [...classe.iniciais, ...comuns];
    for (const s of barra) if (!ctx.conteudo.habilidades.has(s)) throw new Error(`skill ${s}`);
    // A comum inicial já vem aprendida; as outras custam o primeiro ponto.
    bolsa.conhecidas = barra.map((s) => ({ id: s, rank: classe.iniciais.includes(s) || s === classe.geralInicial ? 1 : 0, caminhos: [] }));
    bolsa.barra = Array.from({ length: bolsa.barra.length }, (_, i) => barra[i] ?? null);
  }
  // Marco 24 (D-094): as skills de classe sobem com o nível (o típico escolhe o primeiro caminho); os pontos vão às gerais.
  for (const c of bolsa.conhecidas) {
    if (!ehDaClasse(ctx, bolsa, c.id)) continue;
    for (const r of ctx.balance.habilidades.ranksEvolucao) {
      const opcao = caminhosDoRank(ctx, c.id, r)[0];
      if (opcao && nivel >= nivelParaRank(ctx, c.id, r) && c.caminhos.length < ctx.balance.habilidades.ranksEvolucao.filter((x) => x <= r && caminhosDoRank(ctx, c.id, x).length > 0).length) c.caminhos.push(opcao);
    }
    c.rank = Math.max(1, rankDeClassePeloNivel(ctx, c.id, nivel, c.caminhos));
  }
  let pontosHab = (nivel - 1) * ctx.balance.habilidades.pontosPorNivel;
  for (let volta = 0; pontosHab > 0 && volta < 10; volta++) {
    for (const c of bolsa.conhecidas) {
      if (pontosHab <= 0) break;
      if (ehDaClasse(ctx, bolsa, c.id)) continue;
      const novo = c.rank + 1;
      if (novo > ctx.balance.habilidades.rankMax || nivel < nivelParaRank(ctx, c.id, novo)) continue;
      const caminhos = caminhosDoRank(ctx, c.id, novo);
      c.rank = novo;
      if (caminhos[0]) c.caminhos.push(caminhos[0]);
      pontosHab--;
    }
  }
  for (const entrada of [...bolsa.mochila]) {
    const item = CONTEUDO.itens.get(entrada.itemId);
    if (item?.tipo !== 'equipamento' || !item.slotPadrao || bolsa.equipamento[item.slotPadrao]) continue;
    bolsa.equipamento[item.slotPadrao] = entrada;
    bolsa.mochila = bolsa.mochila.filter((i) => i !== entrada);
  }
  recalcularFicha(e, ctx);
  e.hp = e.hpMax;
  e.mana = e.manaMax;
  return e;
}

export function inimigo(ctx: ContextoSimulacao, presetId: string, nivel: number, id = 'i1', x = 6, y = 9): Entidade {
  const preset = CONTEUDO.presets.get(presetId);
  if (!preset) throw new Error(`preset ${presetId}`);
  return criarInimigo(preset, id, x, y, ctx.balance, { nivel });
}

export interface Mundo {
  estado: EstadoJogo;
  ctx: ContextoSimulacao;
  eventos: EventoSimulacao[];
  rodar: (ticks: number, parar?: () => boolean) => void;
  /** Um comando avulso para o próximo tick (além dos bots). */
  comandar: (entidadeId: string, cmd: Comando) => void;
  bots: Robo[];
}

export function mundo(ctx: ContextoSimulacao, semente: number, entidades: Entidade[], dificuldade: Dificuldade = 'normal'): Mundo {
  const estado = criarEstado({ semente, faseId: ctx.fase.id });
  estado.dificuldade = dificuldade;
  estado.entidades.push(...entidades);
  const eventos: EventoSimulacao[] = [];
  const bots: Robo[] = [];
  let avulsos: ComandoDoTick[] = [];
  const rodar = (ticks: number, parar?: () => boolean) => {
    for (let i = 0; i < ticks; i++) {
      if (parar?.()) return;
      const comandos: ComandoDoTick[] = avulsos.map((c) => ({ ...c, tick: estado.tick }));
      avulsos = [];
      for (const b of bots) for (const cmd of b.agir(estado, ctx)) comandos.push({ tick: estado.tick, entidadeId: b.id, cmd });
      simular(estado, ctx, comandos, eventos, DT_MS);
    }
  };
  const comandar = (entidadeId: string, cmd: Comando) => {
    avulsos.push({ tick: estado.tick, entidadeId, cmd });
  };
  return { estado, ctx, eventos, rodar, comandar, bots };
}
