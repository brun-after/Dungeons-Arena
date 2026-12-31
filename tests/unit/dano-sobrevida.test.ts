import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { fonteDe } from '../../src/combat/acao';
import { acertoDoEquipamento } from '../../src/combat/acerto-equipamento';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { perfilDoPoder, poderDoEquipamento, poderesEquipamento, textoDoPoder } from '../../src/progression/poderes-equipamento';
import { aoUsarHabilidadeDasPecas, aoSerAtingidoDasPecas, danoDosItensPct, pecasNosEventos } from '../../src/combat/efeitos-de-peca';
import { aplicarImpacto } from '../../src/combat/golpe';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarRng } from '../../src/core/rng';
import { criarJogador, criarInimigo } from '../../src/entities/fabrica';
import { RARIDADES, SLOTS_DE_EQUIPAMENTO } from '../../src/modos/modo';
import { aplicarBagagem, recolherBagagem } from '../../src/mundo/bagagem';
import { clonarEntidade } from '../../src/entities/entidade';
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

  it('o terceiro básico congela até três inimigos distintos sem disparar a cura e o escudo', () => {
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
    expect(amigo.hp).toBe(1);
    expect(alvo.efeitos.some(f => f.tipo === 'atolado')).toBe(true);
    expect(amigo.efeitos.some(f => f.tipo === 'escudo')).toBe(false);
    expect(out.filter(ev => ev.t === 'poderItem' && ev.familia === 501)).toHaveLength(1);
  });

  it('o arco conta acertos na placa, não conta golpes durante a imunidade e mantém a prisão da arma', () => {
    const { j, b, s, out, alvo } = cena();
    b.equipamento.arma_principal = entrada(arco);
    recalcularFicha(j, ctx);
    alvo.nivel = 100;
    alvo.hp = alvo.hpMax = 50000;
    const hab = pegar(resolverHabilidade(ctx, j.ataqueBasico));
    const fonte = { ...fonteDe(j, ctx, 0, hab), d20Minimo: 20 };
    const bater = (acaoId: number) => aplicarImpacto(s, ctx, alvo, { hab, fonte, indice: 0, acaoId }, out);
    alvo.criatura = { placasQuebradas: 1, imunePlacaAte: 60 };
    bater(1);
    expect(alvo.criatura.danoNaPlaca ?? 0).toBe(0);
    s.tick = 60;
    bater(2);
    bater(3);
    expect(out.some(ev => ev.t === 'poderItem' && ev.familia === 501)).toBe(false);
    bater(4);
    expect(alvo.hp).toBe(alvo.hpMax);
    expect(alvo.criatura.danoNaPlaca).toBeGreaterThan(0);
    expect(out.filter(ev => ev.t === 'poderItem' && ev.familia === 501)).toHaveLength(1);
    expect(alvo.efeitos.some(f => f.tipo === 'congelado')).toBe(true);
    expect(alvo.efeitos.some(f => f.tipo === 'atolado')).toBe(true);
  });

  it('a onda da espada atinge a placa do vizinho e não atravessa a proteção', () => {
    const { j, b, s, out, alvos, alvo } = cena();
    b.equipamento.arma_principal = entrada(idItemGerado('espada', 30, 'lendario', 7));
    const vizinho = pegar(alvos[1]);
    vizinho.nivel = 100;
    for (const i of [1, 2, 3]) acertoDoEquipamento(s, ctx, j, alvo, j.ataqueBasico, i, out);
    expect(vizinho.criatura?.danoNaPlaca).toBeGreaterThan(0);
    expect(vizinho.hp).toBe(vizinho.hpMax);
  });

  it('a onda acerta o vizinho sem atingir o aliado nem duplicar o impacto no alvo', () => {
    const { j, b, s, out, alvos, alvo, amigo } = cena();
    b.equipamento.arma_principal = entrada(idItemGerado('espada', 30, 'lendario', 7));
    const hp = amigo.hp;
    for (const i of [1,2,3]) acertoDoEquipamento(s, ctx, j, alvo, j.ataqueBasico, i, out);
    const vizinho = pegar(alvos[1]);
    expect(vizinho.hp).toBeLessThan(5000);
    expect(alvos.filter(e => e.hp < 5000)).toEqual([vizinho]);
    const controle = pegar(alvos[3]);
    aplicarEfeito(s, ctx, controle, construirEfeito('dano_direto', { valor: 13 }), j, null, []);
    expect(vizinho.hp).toBe(controle.hp);
    expect(amigo.hp).toBe(hp);
  });
});

describe('Poderes próprios dos equipamentos', () => {
  const forma = (base: string) => idItemBase(base, 'lendaria', null, 33, 7);
  const gerado = (base: string) => idItemGerado(base, 33, 'lendario', 8);
  const habilidade = pegar(resolverHabilidade(ctx, 'curar'));
  it.each(RARIDADES)('cobre os dez slots e exibe valores da raridade %s', r => {
    const bases = ['espada', 'escudo', 'elmo', 'peitoral', 'luvas', 'calcas', 'botas', 'anel', 'amuleto', 'capa'];
    const equipamentos = bases.map(base => item(idItemGerado(base, 33, r, 1)));
    expect(new Set(equipamentos.map(e => e.slotPadrao))).toEqual(new Set(SLOTS_DE_EQUIPAMENTO));
    for (const e of equipamentos) {
      const p = pegar(poderDoEquipamento(e));
      expect(textoDoPoder(e)).toContain(poderesEquipamento[p][1]);
      expect(textoDoPoder(e).includes('Também')).toBe(r === 'lendario' || r === 'ultima');
      const perfil = perfilDoPoder(e, p);
      expect(perfil.espera).toBe(poderesEquipamento[p][2] * 1000 - RARIDADES.indexOf(r) * 400);
    }
  });

  it.each([
    ['estelar','brasa','queimando','modificar_dano'],
    ['nucleo','trovoada','eletrizado','atordoar'],
    ['praga','toxina','envenenado','enraizado'],
    ['mangual','raiz','enraizado','modificar_dano'],
    ['elfico','voto','consagrado','escudo'],
    ['vazio','silencio','silenciar','modificar_dano'],
    ['arco','cerco','atolado','atravessar'],
    ['serrilha','garra','sangrando','acelerado'],
    ['rapieira','impulso','ab_alcance','acelerado'],
    ['sabre','retorno','atolado','atolado'],
  ] as const)('%s ativa %s com seu complemento lendário', (base, poder, efeito, extra) => {
    const { j, b, s, out, alvos } = cena();
    const alvo = pegar(alvos[1]);
    alvo.hp = alvo.hpMax / 2;
    const id = forma(base);
    expect(poderDoEquipamento(item(id))).toBe(poder);
    b.equipamento.arma_principal = entrada(id);
    const basico = !['brasa','toxina','silencio','voto','trovoada'].includes(poder);
    const bater = (critico: boolean) => { acertoDoEquipamento(s, ctx, j, alvo, basico ? j.ataqueBasico : 'explosao', 1, out, basico, critico); };
    if (poder === 'trovoada') {
      bater(false);
      expect(out).toHaveLength(0);
    }
    bater(true);
    bater(true);
    const efeitos = [j, alvo, pegar(alvos[0])].flatMap(e => e.efeitos.map(f => f.tipo));
    expect(efeitos).toContain(efeito);
    expect(efeitos).toContain(extra);
    if (poder === 'cerco') expect(efeitos).not.toContain('enraizado');
    if (poder === 'retorno' || poder === 'trovoada') expect(pegar(alvos[0]).hp).toBeLessThan(5000);
    expect(out.filter(e => e.t === 'poderItem' && e.familia === poderesEquipamento[poder][0])).toHaveLength(1);
  });

  it('preserva a recarga restante entre salas sem compartilhar o estado da cópia', () => {
    const { j, b, s, out } = cena();
    s.tick = 800;
    b.equipamento.maos = entrada(gerado('luvas'));
    aoUsarHabilidadeDasPecas(s, ctx, j, habilidade, out);
    const antes = pegar(j.armas?.poderes?.maos).ate;
    const copia = clonarEntidade(j);
    pegar(copia.armas?.poderes?.maos).ate = 1;
    expect(j.armas?.poderes?.maos?.ate).toBe(antes);
    const bagagem = recolherBagagem(s, j);
    s.tick = 50;
    aplicarBagagem(s, ctx, copia, bagagem, 5);
    expect(copia.armas?.poderes?.maos?.ate).toBe(antes - 800 + 50 - 5);
  });

  it('respeita paredes em cada salto do gelo', () => {
    const { j, b, s, out, alvo, alvos } = cena();
    const sala = SALA_ABERTA.map(l => l.slice(0, 5) + '#' + l.slice(6));
    const salaCtx = contexto(faseDeTexto(sala));
    b.equipamento.arma_principal = entrada(arco);
    for (const id of [1, 2, 3]) acertoDoEquipamento(s, salaCtx, j, alvo, j.ataqueBasico, id, out);
    expect(alvos.filter(e => e.efeitos.some(f => f.tipo === 'congelado'))).toEqual([alvo]);
  });

  it('separa as mãos, exige vida baixa para a ceifa e só perfura após projétil', () => {
    const { j, b, s, out, alvo, amigo } = cena();
    j.hp = amigo.hp = 1;
    b.equipamento.arma_principal = entrada(forma('cajado'));
    b.equipamento.arma_secundaria = entrada(forma('sabre'));
    acertoDoEquipamento(s, ctx, j, alvo, j.ataqueBasico, 1, out);
    expect(j.hp).toBe(1);
    alvo.hp = 1;
    acertoDoEquipamento(s, ctx, j, alvo, j.ataqueBasico, 2, out, true, false, false, true);
    expect(j.hp).toBe(1);
    acertoDoEquipamento(s, ctx, j, alvo, j.ataqueBasico, 3, out);
    expect(j.hp).toBeGreaterThan(1);
    expect(amigo.hp).toBeGreaterThan(1);
    s.tick += 500;
    b.equipamento.arma_secundaria = entrada(forma('aljava'));
    acertoDoEquipamento(s, ctx, j, alvo, j.ataqueBasico, 4, out);
    expect(j.efeitos.some(f => f.tipo === 'atravessar')).toBe(false);
    acertoDoEquipamento(s, ctx, j, alvo, j.ataqueBasico, 5, out, true, false, true);
    expect(j.efeitos.some(f => f.tipo === 'atravessar')).toBe(true);
  });

  it('cura, amplia o alcance e protege ao conjurar, sem precisar causar dano', () => {
    const { j, b, s, out, amigo } = cena();
    j.hp = amigo.hp = 1;
    b.equipamento.arma_principal = entrada(forma('ombreira'));
    b.equipamento.arma_secundaria = entrada(gerado('tomo'));
    b.equipamento.maos = entrada(gerado('luvas'));
    b.equipamento.amuleto = entrada(gerado('amuleto'));
    aoUsarHabilidadeDasPecas(s, ctx, j, habilidade, out);
    expect(amigo.hp).toBeGreaterThan(1);
    expect(amigo.efeitos.some(f => f.tipo === 'firme')).toBe(true);
    expect(j.efeitos.map(f => f.tipo)).toEqual(expect.arrayContaining(['escudo','ab_alcance','ab_recarga']));
    const hp = j.hp;
    b.equipamento.amuleto = entrada(gerado('amuleto'), 'trocado');
    aoUsarHabilidadeDasPecas(s, ctx, j, habilidade, out);
    expect(j.hp).toBe(hp);
    expect(out.flatMap(e => e.t === 'poderItem' ? [e.familia] : [])).toEqual([515,526,519,504]);
  });

  it('o tomo acelera a maior recarga e o anel acelera duas no crítico, sem tocar na ultimate', () => {
    const { j, b, s, out, alvo } = cena();
    b.equipamento.arma_principal = entrada(forma('tomo'));
    b.equipamento.anel = entrada(gerado('anel'));
    b.barra = ['explosao','curar','ult_teste',j.ataqueBasico];
    s.recargas = { j_explosao: 200, j_curar: 100, j_ult_teste: 400 };
    aoUsarHabilidadeDasPecas(s, ctx, j, habilidade, out);
    const primeira = pegar(s.recargas.j_explosao);
    expect(primeira).toBeLessThan(200);
    expect(s.recargas.j_curar).toBe(100);
    acertoDoEquipamento(s, ctx, j, alvo, 'explosao', 1, out, false, true);
    expect(s.recargas.j_explosao).toBeLessThan(primeira);
    expect(s.recargas.j_curar).toBeLessThan(100);
    expect(s.recargas.j_ult_teste).toBe(400);
  });

  it('ativa defesa pelo golpe recebido, com limiares independentes e escudo compartilhado', () => {
    const { j, b, s, out, alvo, amigo } = cena();
    b.equipamento.corpo = entrada(gerado('peitoral'));
    b.equipamento.capa = entrada(gerado('capa'));
    b.equipamento.arma_secundaria = entrada(gerado('escudo'));
    const sofrer = () => { aoSerAtingidoDasPecas(s, ctx, j, alvo, habilidade, 5, out); };
    sofrer();
    expect(alvo.efeitos.some(f => f.tipo === 'modificar_dano')).toBe(true);
    expect(amigo.efeitos.some(f => f.tipo === 'escudo')).toBe(false);
    j.hp = Math.floor(j.hpMax / 2);
    sofrer();
    expect(amigo.efeitos.some(f => f.tipo === 'escudo')).toBe(true);
    expect(alvo.efeitos.some(f => f.tipo === 'sem_ataque')).toBe(false);
    j.hp = 1;
    sofrer();
    expect(alvo.efeitos.some(f => f.tipo === 'sem_ataque')).toBe(true);
    expect(out.flatMap(e => e.t === 'poderItem' ? [e.familia] : [])).toEqual([524,503,523]);
  });

  it('encurta o controle hostil no elmo e distingue os poderes das botas e grevas', () => {
    const { j, b, s, out, alvo } = cena();
    b.equipamento.cabeca = entrada(gerado('elmo'));
    b.equipamento.pes = entrada(gerado('botas'));
    b.equipamento.pernas = entrada(gerado('calcas'));
    aplicarEfeito(s, ctx, j, construirEfeito('atordoar', { duracaoMs: 2000 }), alvo, null, out);
    const controle = pegar(j.efeitos.find(f => f.tipo === 'atordoar'));
    const antes = controle.ateTick;
    pecasNosEventos(s, ctx, out.slice(), out);
    expect(controle.ateTick).toBeLessThan(antes);
    expect(j.efeitos.some(f => f.tipo === 'firme')).toBe(true);
    pecasNosEventos(s, ctx, [{ t: 'movimentoClasse', tick: 0, fase: 'inicio', mov: 'salto', id: j.id }], out);
    expect(j.efeitos.map(f => f.tipo)).toEqual(expect.arrayContaining(['acelerado','fantasma']));
    expect(alvo.efeitos.map(f => f.tipo)).toEqual(expect.arrayContaining(['enraizado','atolado']));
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
