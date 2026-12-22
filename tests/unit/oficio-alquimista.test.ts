import { describe, expect, it, vi } from 'vitest';
import { comCombosDoLancamento } from '../../src/combat/combos-assinados';
import { aoAcertarComManopla, processarCargasEmprestadas } from '../../src/combat/emprestimos';
import { criarBomba, processarBombas } from '../../src/combat/alquimista/bombas';
import { comandoDaFormula, comandoDeMovimento } from '../../src/combat/alquimista/controles';
import { movimentoRetorta, pedirFormula } from '../../src/combat/alquimista/comandos';
import { criarAlvoDeSuporte } from '../../src/ui/alvo-suporte';
import { criarPainelRetorta } from '../../src/ui/painel-retorta';
import { atingirCampo, deixarResiduo, processarCampos } from '../../src/combat/alquimista/campos';
import { aderir, capturar, compactar, seguirCalor, toparComPedra } from '../../src/combat/alquimista/marcos';
import { aplicarOficioNaBomba, caminhoFormula, comboFormula, resolverOficio, retortaDe } from '../../src/combat/alquimista/oficio';
import { FORMULAS, idFormula, type Formula } from '../../src/combat/alquimista/tipos';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { criarEstado, type ObjetoNoMundo } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarEntidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { emprestimosDe } from '../../src/progression/armas';
import { recalcularFicha } from '../../src/progression/derivados';
import { fixarSkillDaClasse, rankDeClassePeloNivel, teclaRecusa } from '../../src/progression/habilidades-classe';
import { aprenderPorLivro } from '../../src/progression/habilidades-personagem';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function pegar<T>(x: T | null | undefined): T {
  if (x == null) throw new Error('Elemento ausente no catálogo');
  return x;
}
const hab = (id: string) => pegar(resolverHabilidade(ctx, id));
const item = (itemId: string) => ({ itemId, invId: 'eq_' + itemId, qtd: 1, ref: null });
function cena(classe = 'alquimista') {
  const s = criarEstado({ semente: 5, faseId: ctx.fase.id });
  const j = criarJogador(pegar(CONTEUDO.classes.get(classe)), 'j', 2, 2, ctx.balance);
  const bolsa = pegar(j.bolsa);
  const out: EventoSimulacao[] = [];
  const alvos = Array.from({ length: 5 }, (_, i) => criarEntidade({ id: 'm' + String(i), tipo: 'inimigo', x: 4 + i, y: 3, hpMax: 1000, nivel: 1, xpBase: 1 }));
  s.entidades.push(j, ...alvos);
  return { s, j, bolsa, out, alvos, alvo: pegar(alvos[0]) };
}

describe('as fórmulas do Alquimista', () => {
  it('começa com Resina, Éter e Chuva ácida, com o mesmo limite de classe das outras barras', () => {
    const { bolsa } = cena();
    expect(bolsa.barra.slice(0, 3)).toEqual([idFormula('resina'), idFormula('eter'), 'chuva_veneno']);
    expect(teclaRecusa(ctx, bolsa, 2, idFormula('cristal'))).toBe('tecla_errada');
    expect(teclaRecusa(ctx, bolsa, 1, 'chuva_veneno')).toBe('tecla_errada');
    expect(teclaRecusa(ctx, bolsa, 2, 'chuva_veneno')).toBeNull();
  });

  it.each(FORMULAS)('%s acompanha o nível até a escolha e mantém quatro combinações de caminhos', f => {
    const { j, bolsa, out } = cena();
    const id = idFormula(f);
    const def = pegar(CONTEUDO.definicoes.get(id));
    expect(def.base.circulo).toBeUndefined();
    expect(def.base.politicaAlvo).toBe('celula');
    j.nivel = 15;
    if (!bolsa.conhecidas.some(k => k.id === id)) {
      expect(CONTEUDO.itens.get('livro_' + id)?.ensina).toBe(id);
      expect(aprenderPorLivro(j, ctx, id, 0, out)).toBe('ok');
      expect(bolsa.conhecidas.find(k => k.id === id)?.rank).toBe(2);
    }
    const skill = pegar(bolsa.conhecidas.find(k => k.id === id));
    const finais = new Set<string>();
    expect(rankDeClassePeloNivel(ctx, id, 1, [])).toBe(1);
    expect(rankDeClassePeloNivel(ctx, id, 6, [])).toBe(2);
    for (const a of pegar(def.evolucoes[3])) for (const b of pegar(def.evolucoes[5])) {
      expect(rankDeClassePeloNivel(ctx, id, 15, [a])).toBe(4);
      skill.caminhos = [a, b];
      skill.rank = rankDeClassePeloNivel(ctx, id, 15, skill.caminhos);
      expect(skill.rank).toBe(5);
      fixarSkillDaClasse(ctx, bolsa);
      finais.add([caminhoFormula(j, id, 3), caminhoFormula(j, id, 5)].join(''));
      expect(caminhoFormula(j, id, 4)).toBe('a');
    }
    expect(finais).toEqual(new Set(['aa', 'ab', 'ba', 'bb']));
  });

  it('mantém as teclas antigas e devolve apenas as escolhas obsoletas uma vez', () => {
    const { bolsa } = cena();
    const c = pegar(bolsa.conhecidas.find(k => k.id === idFormula('eter')));
    bolsa.barra[0] = c.id;
    bolsa.barra[1] = idFormula('resina');
    c.rank = 5;
    c.caminhos = ['amplo', 'eco'];
    const antes = bolsa.barra.slice();
    fixarSkillDaClasse(ctx, bolsa);
    fixarSkillDaClasse(ctx, bolsa);
    expect(bolsa.barra).toEqual(antes);
    expect(c.caminhos).toEqual([]);
    expect(c.rank).toBe(2);
  });

  it('a Retorta de Multiplicação libera até seis bombas do dono', () => {
    const { j, bolsa, s, alvo } = cena();
    bolsa.equipamento.arma_secundaria = item('retorta_multiplicacao');
    expect(retortaDe(ctx, j)).toBe('multiplicacao');
    for (let i = 0; i < 5; i++) expect(criarBomba(s, ctx, j, 'eter', undefined, alvo)).toBeDefined();
    expect(comandoDaFormula(s,ctx,j,'resina')).toBe('preparar');
    bolsa.equipamento.arma_secundaria = null;
    expect(comandoDaFormula(s,ctx,j,'resina')).toBe('atrair');
    bolsa.equipamento.arma_secundaria = item('retorta_multiplicacao');
    expect(comandoDaFormula(s,ctx,j,'eter')).toBe('preparar');
    expect(criarBomba(s, ctx, j, 'eter', undefined, alvo)).toBeDefined();
    expect(comandoDaFormula(s,ctx,j,'resina')).toBe('atrair');
    expect(comandoDaFormula(s,ctx,j,'eter')).toBe('repelir');
    expect(criarBomba(s, ctx, j, 'resina', 'eter', alvo)).toBeUndefined();
  });

  it('ao retirar Multiplicação no limite, guarda a receita e libera o clique no chão até detonar', () => {
    const { j, bolsa, s, alvo, out } = cena();
    bolsa.equipamento.arma_secundaria = item('retorta_multiplicacao');
    for (let i = 0; i < 4; i++) criarBomba(s,ctx,j,'eter',undefined,alvo);
    s.tick = 20;
    pedirFormula(s,ctx,j,idFormula('resina'),alvo,out);
    const elementos: { textContent: string }[] = [];
    const criar = () => {
      const el = { textContent:'', setAttribute:vi.fn(), append:vi.fn(), replaceChildren:vi.fn(), cloneNode:vi.fn(),
        style:{setProperty:vi.fn()}, classList:{add:vi.fn(),toggle:vi.fn()} };
      elementos.push(el);
      return el;
    };
    vi.stubGlobal('document',{createElement:criar,createElementNS:criar});
    vi.stubGlobal('addEventListener',vi.fn());
    vi.stubGlobal('removeEventListener',vi.fn());
    try {
      const suporte = criarAlvoDeSuporte({ctx,estado:()=>s,jogador:()=>j,toque:true,aoEscolher:()=>{}});
      const painel = criarPainelRetorta(document.createElement('div'),ctx,suporte);
      expect(suporte.mirarChao({x:3,y:4})).toBe(true);
      painel.atualizar(s,j);
      expect(painel.mira).toMatchObject({x:3,y:4});
      bolsa.equipamento.arma_secundaria = null;
      painel.atualizar(s,j);
      expect(painel.mira).toBeUndefined();
      expect(suporte.mirarChao({x:2,y:4})).toBe(false);
      const texto = elementos.map(el=>el.textContent).join(' ');
      expect(texto).toContain('Resina Viva em mãos');
      expect(texto).toContain('Beber ou libere espaço com Detonar');
      expect(comandoDeMovimento(s,j,1)).toBe('Beber');
      movimentoRetorta(s,ctx,j,2,out);
      processarBombas(s,ctx,out);
      expect(comandoDaFormula(s,ctx,j,'resina')).toBe('lancar');
      expect(suporte.mirarChao({x:4,y:4})).toBe(true);
      painel.atualizar(s,j);
      expect(painel.mira).toMatchObject({x:4,y:4});
      suporte.destruir();
    } finally { vi.unstubAllGlobals(); }
  });
});

function estudar(f: Formula, escolha: 'a' | 'b' = 'a', fim: 'a' | 'b' = 'a') {
  const c = cena(), id = idFormula(f);
  c.s.tick = 10;
  c.j.nivel = 15;
  c.bolsa.conhecidas = c.bolsa.conhecidas.filter(h => h.id !== id);
  const prefixo = id.replace('circulo_', 'formula_');
  c.bolsa.conhecidas.push({ id, rank: 5, caminhos: [prefixo + '_3' + escolha, prefixo + '_5' + fim] });
  const b = pegar(criarBomba(c.s, ctx, c.j, f, undefined, c.alvo));
  return { ...c, b };
}

function pedras(x: number, y: number, destrocos: number): ObjetoNoMundo {
  return { x, y, destrocos, objetoId: 'pedra_' + String(x), tipo: 'quebravel', abertoTick: 1,
    valor: 0, modo: 'abs', geracao: 0, itemId: null, efeito: null, itens: [], ouro: 0, chave: null, abridorId: null, ref: null };
}

describe('marcos da fórmula em combate', () => {
  it('Lastro escolhe primeiro a pilha pesada da borda e Prensa ergue cobertura ao fim', () => {
    const { b, s, j } = estudar('eter');
    const perto = pedras(3, 2, 2), longe = pedras(7, 2, 6);
    s.objetos.push(perto, longe);
    const r = deixarResiduo(s, j, { x: 2, y: 2 }, 'eter');
    capturar(s, ctx, j, r, b);
    expect([r.detritos, perto.destrocos, longe.destrocos]).toEqual([6, 2, 0]);
    r.x = 4; r.y = 6;
    compactar(s, ctx, j, r);
    expect(s.camposTaticos).toContainEqual(expect.objectContaining({ tipo: 'muralha', x: 4, y: 6 }));
  });

  it('a gota de Resina adere ao primeiro alvo e arrasta uma carga sem impedir o Núcleo', () => {
    const { b, s, j, alvo } = estudar('resina');
    b.fixada = true; b.x = alvo.x; b.y = alvo.y;
    const carga = pegar(criarBomba(s, ctx, j, 'fulminato', undefined, alvo));
    const eter = pegar(criarBomba(s, ctx, j, 'eter', undefined, alvo));
    eter.combo = 'nucleo_gravitacional';
    for (const o of [carga, eter]) { o.x = b.x; o.y = b.y; }
    aderir(s, ctx, j, b);
    expect([b.presa, carga.presa, eter.presa]).toEqual([alvo.id, alvo.id, undefined]);
  });

  it('o Mercúrio identifica uma pedra só uma vez por passagem', () => {
    const { b, s, j } = estudar('mercurio');
    s.objetos.push(pedras(b.x, b.y, 1));
    expect(toparComPedra(s, j, b)).toBe(true);
    expect(toparComPedra(s, j, b)).toBe(false);
    b.x++;
    expect(toparComPedra(s, j, b)).toBe(false);
    b.x--;
    expect(toparComPedra(s, j, b)).toBe(true);
  });

  it('Alcateia divide presas e Caçador respeita a seleção', () => {
    const { b, s, j, alvo, alvos } = estudar('enxofre', 'b');
    j.alvoSelecionado = pegar(alvos[1]).id;
    const outro = pegar(criarBomba(s, ctx, j, 'enxofre', undefined, alvo));
    seguirCalor(s, ctx, j, b);
    seguirCalor(s, ctx, j, outro);
    expect([b.alvo, outro.alvo]).toEqual([j.alvoSelecionado, alvo.id]);
  });

  it('Canal cria uma trilha estreita e alinha uma carga que entrou pela lateral', () => {
    const { b, s, j, out } = estudar('oleo');
    b.x = 4; b.y = 6; b.vx = 0.2; b.vy = 0;
    atingirCampo(s, ctx, j, b, out);
    expect(s.residuos?.map(r => [r.x, r.y])).toEqual([[4, 6], [6, 6], [8, 6]]);
    const carga = pegar(criarBomba(s, ctx, j, 'eter', undefined, b));
    carga.x = 6; carga.y = 6; carga.vx = 0; carga.vy = 0.15;
    processarCampos(s, ctx, out);
    expect(carga.vx).toBeGreaterThan(0);
    expect(carga.vy).toBe(0);
  });

  it('a sintonia arcana prolonga a aderência e a de suporte cura ao detonar', () => {
    const { s, j, bolsa, alvo, out } = cena();
    const simples = pegar(criarBomba(s, ctx, j, 'eter', undefined, alvo));
    bolsa.barra[2] = 'seta_arcana';
    bolsa.barra[3] = 'curar';
    const longa = pegar(criarBomba(s, ctx, j, 'eter', undefined, alvo));
    expect(longa.ateTick).toBeGreaterThan(simples.ateTick);
    j.hp = 1;
    longa.detonar = true;
    processarBombas(s, ctx, out);
    expect(j.hp).toBeGreaterThan(1);
  });
});

describe('combos de ofício', () => {
  it('a mesma chuva funciona com elementos distintos e Gotas de Âmbar só prende quem ela acertou', () => {
    const { j, s, alvo, out, alvos } = cena();
    const resina = idFormula('resina');
    for (const id of ['chuva_fogo', 'chuva_veneno']) {
      j.ultimaDePapel = { id, tick: 0, papel: 'dano', alvoId: null, miraX: 4, miraY: 3,
        atingidos: 2, alvos: ['m0', 'm1'], abateu: false };
      expect(comboFormula(s, ctx, j, resina)).toBe('gotas_de_ambar');
      comCombosDoLancamento(s, ctx, j, hab(resina), alvo, alvo, out);
    }
    const b = pegar(criarBomba(s, ctx, j, 'resina', undefined, alvo));
    aplicarOficioNaBomba(s, ctx, j, b, 'gotas_de_ambar');
    b.x = alvo.x;
    b.y = alvo.y;
    resolverOficio(s, ctx, b, out);
    expect(alvo.efeitos.some(f => f.tipo === 'sem_movimento')).toBe(true);
    expect(pegar(alvos[2]).efeitos).toHaveLength(0);
    s.tick += 1000;
    expect(comboFormula(s, ctx, j, resina)).toBeNull();
  });

  it('Armadura de Cacos retira apenas cacos próprios e intercepta um disparo', () => {
    const { j, s, alvo, out } = cena();
    const b = pegar(criarBomba(s, ctx, j, 'resina', undefined, alvo));
    b.fragmento = true;
    pegar(s.bombas).push({ ...b, id: b.id + 1, donoId: 'outra_pessoa' });
    j.ultimaDePapel = { id: idFormula('cristal'), papel: 'dano', alvoId: null, tick: 0, atingidos: 0, abateu: false, alvos: [], miraX: 4, miraY: 3 };
    comCombosDoLancamento(s, ctx, j, hab('escudo_terra'), j, j, out);
    expect(s.bombas?.map(o => o.donoId)).toEqual(['outra_pessoa']);
    expect(j.efeitos.find(o => o.tipo === 'intercepta')?.valor).toBe(1);
  });
});

describe('manopla emprestada', () => {
  it('o básico explode no vizinho e só outra classe ganha a passiva', () => {
    const { s, j, alvo, out, alvos } = cena();
    recalcularFicha(j, ctx);
    expect(emprestimosDe(ctx, j)).toEqual([]);
    aoAcertarComManopla(s, ctx, j, alvo, hab(j.ataqueBasico), out);
    expect(pegar(alvos[1]).hp).toBeLessThan(pegar(alvos[1]).hpMax);
    expect(s.cargasEmprestadas).toBeUndefined();
  });

  it('limita a quatro, uma por alvo, e o disparo elemental não gera outras cargas ao explodir', () => {
    const { s, j, bolsa, alvos, alvo, out } = cena('mago');
    bolsa.equipamento.arma_secundaria = item('ombreira_couro');
    recalcularFicha(j, ctx);
    expect(emprestimosDe(ctx, j)).toEqual(['reacaoEmCadeia']);
    for (const o of alvos) for (let i = 0; i < 100; i++) aoAcertarComManopla(s, ctx, j, o, hab(j.ataqueBasico), out);
    expect(s.cargasEmprestadas).toHaveLength(4);
    expect(new Set(s.cargasEmprestadas?.map(c => c.alvoId)).size).toBe(4);
    aoAcertarComManopla(s, ctx, j, alvo, hab('projetil_gelo'), out);
    processarCargasEmprestadas(s, ctx, out);
    expect(s.cargasEmprestadas).toHaveLength(0);
    expect(alvo.efeitos.some(o => o.tipo === 'congelado')).toBe(true);
  });

  it.each(['morte', 'prazo'])('a carga explode por %s', causa => {
    const { s, j, bolsa, alvo, out, alvos } = cena('guerreiro');
    bolsa.equipamento.arma_secundaria = item('ombreira_couro');
    recalcularFicha(j, ctx);
    for (let i = 0; i < 100; i++) aoAcertarComManopla(s, ctx, j, alvo, hab(j.ataqueBasico), out);
    const carga = pegar(s.cargasEmprestadas?.[0]);
    if (causa === 'prazo') s.tick = carga.ateTick;
    else alvo.hp = 0;
    processarCargasEmprestadas(s, ctx, out);
    expect(s.cargasEmprestadas).toHaveLength(0);
    expect(pegar(alvos[1]).hp).toBeLessThan(pegar(alvos[1]).hpMax);
  });
});
