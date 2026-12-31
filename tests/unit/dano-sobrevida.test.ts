import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { fonteDe } from '../../src/combat/acao';
import { acertoDoEquipamento } from '../../src/combat/acerto-equipamento';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { danoDosItensPct } from '../../src/combat/efeitos-de-peca';
import { aplicarImpacto } from '../../src/combat/golpe';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarRng } from '../../src/core/rng';
import { criarJogador, criarInimigo } from '../../src/entities/fabrica';
import { RARIDADES } from '../../src/modos/modo';
import { criarTumulo } from '../../src/mundo/objetos-mundo';
import { plano, trabalharMetal } from '../../src/progression/bigorna';
import { derivarFicha, multiplicadoresDoItem, recalcularFicha } from '../../src/progression/derivados';
import { idItemGerado } from '../../src/progression/gerar-item';
import { idItemBase } from '../../src/progression/gerar-item-base';
import { sortearItensDoAbate } from '../../src/progression/morte';
import { referenciaDano } from '../../src/progression/multiplicadores';
import { chanceSeloPct, comSobrevida, seloDeSobrevida, sortearSelo } from '../../src/progression/sobrevida';
import { nomeDaEntrada } from '../../src/ui/nome-do-item';
import { novoObjeto } from '../../src/world/objeto-novo';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const pegar = <T>(v: T | undefined | null) => {
  if (!v) throw Error('Faltou o dado de teste');
  return v;
};
const entrada = (itemId: string, invId = itemId, ref: string | null = null) => ({ invId, itemId, qtd: 1, ref });
const item = (id: string) => pegar(CONTEUDO.itens.get(id));
const arco = idItemBase('arco', 'lendaria', 'gelo', 30, 7);

function cena() {
  const s = criarEstado({ semente: 5, faseId: 'teste' });
  const classe = pegar(CONTEUDO.classes.get('guerreiro'));
  const j = criarJogador(classe, 'j', 3, 3, ctx.balance);
  const b = pegar(j.bolsa);
  b.mochila = [];
  b.equipamento.arma_principal = null;
  const amigo = criarJogador(classe, 'aliado', 3, 4, ctx.balance);
  const alvos = [4, 6, 8, 10].map(x => criarInimigo(pegar(CONTEUDO.presets.get('goblin')), 'g' + String(x), x, 3, ctx.balance));
  for (const e of alvos) e.hp = e.hpMax = 5000;
  s.entidades.push(j, amigo, ...alvos);
  s.objetos.push(novoObjeto('l1', 'loja', 2, 2));
  j.interacao = { tipo: 'loja', objetoId: 'l1', ateTick: 1000 };
  const out: EventoSimulacao[] = [];
  return { s, j, b, out, alvos, alvo: pegar(alvos[0]), amigo };
}

describe('Dano dos equipamentos', () => {
  it('atenua os níveis baixos e altos sem mudar o cálculo da defesa', () => {
    const bonus = (nv: number, r: typeof RARIDADES[number]) =>
      multiplicadoresDoItem(item(idItemGerado('espada', nv, r, 1)), ctx.balance).danoPct;
    expect(bonus(1, 'comum')).toBe(0.1);
    expect(bonus(30, 'lendario')).toBe(5.6);
    expect(bonus(100, 'lendario')).toBe(11.4);
    expect(bonus(100, 'ultima')).toBe(15);
    expect(multiplicadoresDoItem(item(idItemGerado('peitoral', 30, 'lendario', 1)), ctx.balance).defesaPct).toBe(29.7);
    for (const r of RARIDADES) for (let n = 1; n <= 100; n++) {
      expect(bonus(n, r)).toBeLessThanOrEqual(15);
      expect(bonus(n, r)).toBeLessThan(0.4 * n * ctx.balance.itensGerados.multiplicador[r]);
    }
  });

  it('soma arma, luvas e manto na mesma base, sem multiplicar os efeitos de cada peça', () => {
    const { j, b, s, out } = cena();
    const hab = pegar(resolverHabilidade(ctx, j.ataqueBasico));
    const buscar = (base: string, receita: string) => {
      const ids = Array.from({length: 150}, (_, k) => idItemGerado(base, 30, 'comum', k));
      return pegar(ids.find(id => item(id).peca?.efeitos.some(x => x.receita === receita)));
    };
    const capa = buscar('capa', 'manto_elemental');
    const golpe = { ...hab, elemento: pegar(item(capa).peca).elemento, tipoAtaque: 'magico' as const };
    b.equipamento.arma_principal = entrada(arco, 'a');
    b.equipamento.maos = entrada(buscar('luvas','foco_arcano'), 'm');
    b.equipamento.capa = entrada(capa, 'c');
    recalcularFicha(j, ctx);
    const fixo = derivarFicha(b, 30, ctx).danoPct;
    expect(danoDosItensPct(ctx, j, golpe, 0)).toBeCloseTo(fixo + 2 + 2);
    const antes = fonteDe(j, ctx, 0, golpe).multDano;
    for (const id of ['a','a','c']) aplicarEfeito(s, ctx, j, construirEfeito('bonus_dano',
      { ref: referenciaDano(id), pct: 15, duracaoMs: 1000 }), j, null, out);
    const total = 15 + 15 + 2 + multiplicadoresDoItem(item(pegar(b.equipamento.maos).itemId), ctx.balance).danoPct;
    expect(danoDosItensPct(ctx, j, golpe, 0)).toBeCloseTo(total);
    expect(fonteDe(j, ctx, 0, golpe).multDano / antes).toBeCloseTo((100 + total) / (100 + fixo + 4), 8);
    expect(danoDosItensPct(ctx, j, golpe, 1000)).toBeCloseTo(fixo + 4);
  });

  it('o terceiro básico congela até três inimigos distintos e dispara cura, escudo e sinais', () => {
    const { j, b, s, out, alvos, alvo, amigo } = cena();
    b.equipamento.arma_principal = entrada(arco);
    b.equipamento.corpo = entrada(idItemGerado('peitoral', 30, 'raro', 2));
    b.equipamento.amuleto = entrada(idItemGerado('amuleto', 30, 'raro', 3));
    recalcularFicha(j, ctx);
    amigo.hp = 1;
    const hab = pegar(resolverHabilidade(ctx, j.ataqueBasico));
    const fonte = { ...fonteDe(j, ctx, 0, hab), d20Minimo: 20 };
    const bater = (acaoId: number) => aplicarImpacto(s, ctx, alvo, { hab, fonte, indice: 0, acaoId }, out);
    bater(1);
    bater(1);
    bater(2);
    expect(out.some(ev => ev.t === 'poderItem' && ev.familia === 501)).toBe(false);
    bater(3);
    expect(alvos.filter(e => e.efeitos.some(f => f.tipo === 'congelado'))).toEqual(alvos.slice(0, 3));
    expect(amigo.hp).toBeGreaterThan(1);
    expect(amigo.efeitos.some(f => f.tipo === 'escudo')).toBe(true);
    expect(out.filter(ev => ev.t === 'poderItem' && ev.familia === 501)).toHaveLength(1);
  });

  it('a onda acerta o vizinho sem atingir o aliado nem duplicar o impacto no alvo', () => {
    const { j, b, s, out, alvos, alvo, amigo } = cena();
    b.equipamento.arma_principal = entrada(idItemBase('arco', 'lendaria', 'veneno', 30, 7));
    const hp = amigo.hp;
    for (const i of [1,2,3]) acertoDoEquipamento(s, ctx, j, alvo, j.ataqueBasico, i, out);
    const vizinho = pegar(alvos[1]);
    expect(vizinho.hp).toBeLessThan(5000);
    expect(alvos.filter(e => e.hp < 5000)).toEqual([vizinho]);
    const controle = pegar(alvos[3]);
    aplicarEfeito(s, ctx, controle, construirEfeito('dano_direto', { valor: 11 }), j, null, []);
    expect(vizinho.hp).toBe(controle.hp);
    expect(amigo.hp).toBe(hp);
  });
});

describe('Sobrevida', () => {
  it.each(RARIDADES)('exige um selo compatível, sem duplicar nem consumir de novo · %s', r => {
    const { s, j, b, out } = cena();
    const alvo = entrada(idItemGerado('espada', 30, r, 42), 'base');
    const obra = seloDeSobrevida(r);
    const pedido = { obra, base: alvo.invId };
    expect(lerComando({ t: 'trabalharMetal', ...pedido })).toEqual({ t: 'trabalharMetal', ...pedido });
    expect(item(obra).raridade).toBe(r);
    b.mochila = [alvo, { ...entrada(obra), qtd: 2 }];
    expect(plano(b, ctx, { ...pedido, obra: seloDeSobrevida(r === 'raro' ? 'comum' : 'raro') })).toBeNull();
    expect(trabalharMetal(s, ctx, j, pedido, out)).toBe(true);
    expect(trabalharMetal(s, ctx, j, pedido, out)).toBe(false);
    expect(b.mochila[1]?.qtd).toBe(1);
    const salva = pegar(b.mochila[0]);
    expect(nomeDaEntrada(ctx, salva)).toContain('Sobrevida');
    criarTumulo(s, ctx, j, out);
    expect(b.mochila).toEqual([alvo]);
    expect(s.objetos.find(o => o.tipo === 'tumulo')?.itens).toEqual([obra]);
    b.mochila.push(entrada(obra));
    expect(trabalharMetal(s, ctx, j, pedido, out)).toBe(true);
  });

  it.each([false,true])('protege equipado e mochila por uma morte, sem salvar a cópia igual · noite %s', noite => {
    const { s, j, b, out } = cena();
    const ref = seloDeSobrevida('lendario');
    b.equipamento.arma_principal = entrada(arco, 'arma', ref);
    b.mochila = [entrada(arco, 'outra'), entrada(idItemGerado('peitoral', 30, 'lendario', 1), 'corpo', ref)];
    criarTumulo(s, ctx, j, out, noite);
    expect(b.equipamento.arma_principal).toEqual(entrada(arco, 'arma'));
    expect(b.mochila.map(i => [i.invId, i.ref])).toEqual([['corpo',null]]);
    const drops = () => s.objetos.flatMap(o => o.tipo === 'tumulo' ? o.itens : o.itemId ? [o.itemId] : []);
    expect(drops()).toEqual([arco]);
    s.tick++;
    criarTumulo(s, ctx, j, out, noite);
    expect(drops()).toHaveLength(3);
    expect(b.mochila).toHaveLength(0);
    expect(b.equipamento.arma_principal).toBeNull();
  });

  it('sorteia selos e peças protegidas no fluxo de loot e mantém o lendário muito mais escasso', () => {
    const { s, j, alvo } = cena();
    let naturais = 0, selos = 0;
    for (s.tick = 1; s.tick <= 1500; s.tick++) {
      sortearItensDoAbate(s, ctx, alvo, (id, _, ref) => {
        if (id.startsWith('sobrevida_')) selos++;
        if (ref && comSobrevida(item(id), ref)) naturais++;
      }, 1, 1, j);
    }
    expect(naturais).toBeGreaterThan(0);
    expect(selos).toBeGreaterThan(0);
    const rng = criarRng(65);
    const contagem = new Map<string, number>();
    for (let i = 0; i < 1_000_000; i++) {
      const id = sortearSelo(rng, 1);
      if (id) contagem.set(id, (contagem.get(id) ?? 0) + 1);
    }
    const resultados = RARIDADES.map(r => contagem.get(seloDeSobrevida(r)) ?? 0);
    expect(resultados.every((q, i) => q > 0 && (!i || q < (resultados[i-1] ?? 0)))).toBe(true);
    expect(chanceSeloPct.raro / chanceSeloPct.lendario).toBe(50);
    expect(resultados[2]).toBeGreaterThan(25 * (resultados[4] ?? 0));
  });
});
