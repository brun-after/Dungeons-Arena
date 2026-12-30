import { escolherRuna, runaDoAtor, runasDisponiveis } from '../../../src/combat/runas';
import { ultimateDe } from '../../../src/combat/ultimate-do-par';
import type { ContextoSimulacao } from '../../../src/core/contexto';
import type { Atributos, Entidade } from '../../../src/entities/entidade';
import { recalcularFicha } from '../../../src/progression/derivados';
import { rankDeClassePeloNivel } from '../../../src/progression/habilidades-classe';
import { aprenderPorLivro, caminhosDoRank, concluirEstudo, equiparHabilidade, subirRank } from '../../../src/progression/habilidades-personagem';
import { pontosAteONivel, tetoDoAtributo } from '../../../src/progression/nivel';
import { ehPassivaGeral } from '../../../src/progression/passivas-gerais';
import { subclasseDe } from '../../../src/progression/subclasses';
import { comunsDaBarra } from '../barras';
import { CONTEUDO, jogadorTipico } from '../cenarios';
import { dirigirPara, equipar } from '../simulador';

export interface Plano {
  classe: string;
  nivel: number;
  par: string[];
  comuns: string[];
  passivas: string[];
  via?: string;
  secundaria?: string;
  // Quatro combinações de escolhas nos ranks 3 e 5, alternadas por posição.
  variante: number;
}

const afinidades: Record<string, string[]> = {
  guerreiro: ['disciplina_marcial', 'tenacidade', 'sangue_quente'],
  mago: ['foco_arcano', 'brasa_interior', 'manto_runico'],
  arqueiro: ['silhueta_esquiva', 'golpe_traicoeiro', 'disciplina_marcial'],
  necromante: ['foco_arcano', 'fluxo_restaurador', 'manto_runico'],
  alquimista: ['toxinas_potentes', 'imunidade_adquirida', 'brasa_interior'],
  aventureiro: ['graca', 'pele_de_pedra', 'peso_da_rocha'],
  tecnoartifice: ['pressao_mental', 'mente_blindada', 'couraca_treinada'],
};

function em<T>(itens: readonly T[], i: number): T {
  const item = itens[i % itens.length];
  if (item === undefined) throw Error('Lista de opções vazia');
  return item;
}

export function planos(classe: string, nivel: number) {
  const c = CONTEUDO.classes.get(classe);
  const vias = CONTEUDO.estilos.get(classe);
  const passivas = afinidades[classe];
  if (!c || !vias || !passivas) throw Error(classe);
  const comuns = [...comunsDaBarra(classe)];
  const inicial: Plano = { classe, nivel, par: [...c.iniciais], comuns, passivas: [], variante: 0 };
  const focados: Plano[] = vias.map((v, i) => ({
    ...inicial, via: v.id, passivas, variante: i % 4,
  }));
  const pares: Plano[] = [];
  const reserva = [...new Set([...Object.values(afinidades).flat(), 'zelo'])].filter(x => !passivas.includes(x));
  const extras = [...new Set(['cura_sagrado', 'campo_trevas', 'explosao_gelo', 'cadeia_raio', 'nova_fisico',
    'grito_fisico', 'projetil_fogo', 'detonar_fogo', 'chuva_raio', 'nova_terra', 'fragmentos_veneno'])].filter(id => !comuns.includes(id));
  let par = 0;
  for (const [i, a] of c.exclusivas.entries()) for (const b of c.exclusivas.slice(i + 1)) {
    for (let variante = 0; variante < 4; variante++) {
      const barra = [...comuns];
      const talentos = [...passivas];
      const k = par + variante;
      if (variante > 0) {
        barra[1 + k % 3] = em(extras, k);
        talentos[k % 3] = em(reserva, par * 3 + variante);
      }
      const via = em(vias, k).id;
      const secundaria = em(vias, k + 1 + par % (vias.length - 1)).id;
      pares.push({ classe, nivel, par: variante % 2 ? [b, a] : [a, b], comuns: barra, passivas: talentos, via,
        ...(variante >= 2 && { secundaria }), variante });
    }
    par++;
  }
  return { inicial, focados, pares };
}

function distribuir(ctx: ContextoSimulacao, j: Entidade, p: Plano) {
  const b = j.bolsa;
  if (!b || !p.via) return;
  if (!p.secundaria) {
    dirigirPara(p.via)(j, ctx);
    return;
  }
  const c = ctx.conteudo.classes.get(p.classe);
  if (!c) throw Error(p.classe);
  const pesos = (id: string) => {
    const v = ctx.conteudo.estilos.get(p.classe)?.find(x => x.id === id);
    if (!v) throw Error(id);
    return Object.entries(v.pesos).sort((a,z) => z[1] - a[1]).map(([k]) => k as keyof Atributos);
  };
  const a = pesos(p.via), z = pesos(p.secundaria);
  const ordem = [em(a, 0), em(a, 0), em(z, 0), em(z, 0), em(a, 0)];
  const chaves = Object.keys(c.atributos) as (keyof Atributos)[];
  b.atributosBase = { ...c.atributos };
  let saldo = pontosAteONivel(p.nivel, ctx.balance.xp);
  const investir = (k: keyof Atributos) => {
    if (saldo > 0 && b.atributosBase[k] < tetoDoAtributo(p.nivel, ctx.balance, c.atributos[k])) {
      b.atributosBase[k]++;
      saldo--;
    }
  };
  while (saldo) {
    const antes = saldo;
    ordem.forEach(investir);
    if (antes === saldo) [...a, ...z, ...chaves].forEach(investir);
    if (antes === saldo) throw Error('Orçamento de atributos excede os tetos');
  }
  recalcularFicha(j, ctx);
}

/** Livros já obtidos e tempo de estudo decorrido fora da luta. O jogo cobra os pontos,
 * decide caminhos e ranks, valida as teclas, ativa passivas e valida vínculos das runas. */
export function montarFicha(ctx: ContextoSimulacao, p: Plano, x = 5, y = 9) {
  const j = jogadorTipico(ctx, p.classe, p.nivel, 'j1', x, y);
  const b = j.bolsa;
  const c = ctx.conteudo.classes.get(p.classe);
  if (!b || !c) throw Error(p.classe);
  const barra = [...p.par, ...p.comuns];
  const ids = [...barra, ...p.passivas];
  if (p.par.length !== 2 || p.comuns.length !== 4 || new Set(ids).size !== ids.length
    || p.passivas.length > ctx.balance.passivasGerais.maxAtivas || p.passivas.some(id => !ehPassivaGeral(ctx, id))) throw Error('Plano inválido');
  distribuir(ctx, j, p);
  // Desfaz somente as escolhas automáticas da ficha típica.
  b.pontosHabilidade = (p.nivel - 1) * ctx.balance.habilidades.pontosPorNivel;
  for (const h of b.conhecidas) {
    h.caminhos = [];
    h.rank = c.exclusivas.includes(h.id) ? rankDeClassePeloNivel(ctx, h.id, p.nivel, []) : 1;
  }
  for (const id of ids) {
    if (b.conhecidas.some(h => h.id === id)) continue;
    if (!b.liberadas?.includes(id) && aprenderPorLivro(j, ctx, id, 0, []) !== 'ok') throw Error('Livro incompatível ' + id);
    if (!b.conhecidas.some(h => h.id === id)) {
      if (!subirRank(j, ctx, id, undefined, 0, [])) throw Error('Estudo inválido ' + id);
      concluirEstudo(j, ctx, 0, []);
    }
  }
  for (let volta = 0; volta < ctx.balance.habilidades.rankMax; volta++) {
    for (const [i, id] of ids.entries()) {
      const h = b.conhecidas.find(o => o.id === id);
      if (!h || h.rank >= ctx.balance.habilidades.rankMax || (!c.exclusivas.includes(id) && !b.pontosHabilidade)) continue;
      const opcoes = caminhosDoRank(ctx, id, h.rank + 1);
      const indice = i < 2 ? [...p.par].sort().indexOf(id) : i;
      const alternativa = p.via ? (p.variante + indice) % 4 : 0;
      const caminho = opcoes.length ? em(opcoes, h.rank + 1 === 3 ? alternativa % 2 : Math.floor(alternativa / 2)) : undefined;
      if (!subirRank(j, ctx, id, caminho, 0, [])) throw Error('Rank inválido ' + id + ' ' + String(h.rank));
    }
  }
  for (const [slot, id] of barra.entries()) {
    if (!equiparHabilidade(j, ctx, id, slot, 0, [])) throw Error('Tecla inválida ' + id);
  }
  equipar('raro')(j, ctx);
  const u = ultimateDe(ctx, j);
  if (!u) throw Error('Par sem ultimate ' + p.par.join('/'));
  const runas: Record<string, string> = {};
  for (const [i, id] of [...p.par, u.id].entries()) {
    if (!runaDoAtor(ctx, j, id, 0)) continue;
    if (p.via) {
      const disponiveis = runasDisponiveis(ctx, j, id, 0);
      const runa = em(disponiveis, p.variante + (p.variante % 2 ? i : 0));
      if (!escolherRuna(ctx, j, id, runa, 0)) throw Error('Runa inválida ' + id);
    }
    runas[id] = runaDoAtor(ctx, j, id, 0)?.runa ?? '';
  }
  recalcularFicha(j, ctx);
  j.hp = j.hpMax;
  j.mana = j.manaMax;
  const s = subclasseDe(ctx, j);
  const ficha = { ...p, atributos: b.atributosBase, pontosLivres: b.pontosHabilidade,
    habilidades: b.conhecidas.filter(o => ids.includes(o.id)), runas, ultimate: u.id,
    estilo: s?.estilo.id, grau: s?.grau, parceiro: s?.parceiro?.id };
  return { j, ficha };
}
