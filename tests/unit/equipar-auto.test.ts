// 14/12/2026 (D-228): o equipar automático da coleta de loot (lugar vazio, peça melhor, pior e de nível acima).
import { describe, expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { compararEquipamento, lugarDoEquiparAuto } from '../../src/progression/equipar-auto';
import type { Item } from '../../src/progression/itens';
import { entraNoFiltro, filtroPadrao, lerFiltroDeLoot, pegarLoot, type FiltroDeLoot } from '../../src/progression/filtro-loot';
import { idItemGerado } from '../../src/progression/gerar-item';
import { coletarObjetos, largarItem } from '../../src/world/objetos';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const SALA = ['############', ...Array.from({ length: 8 }, () => '#..........#'), '############'];

function cena(modo = 'mundo') {
  const ctx = contexto(faseDeTexto(SALA), undefined, modo);
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const classe = CONTEUDO.classes.get('mago');
  if (!classe) throw new Error('classe');
  const eu = criarJogador(classe, 'p1', 2, 2, ctx.balance);
  eu.nivel = 20;
  estado.entidades.push(eu);
  const bolsa = eu.bolsa;
  if (!bolsa) throw new Error('bolsa');
  return { ctx, estado, eu, bolsa };
}

const item = (id: string) => {
  const i = CONTEUDO.itens.get(id);
  if (!i) throw new Error(id);
  return i;
};

const peitoral = (nivel: number, raridade: 'comum' | 'raro' | 'lendario') => idItemGerado('peitoral', nivel, raridade, 7);

/** Solta a peça debaixo do personagem e roda a coleta ao pisar. */
function pisarEm(c: ReturnType<typeof cena>, itemId: string): EventoSimulacao[] {
  const saida: EventoSimulacao[] = [];
  largarItem(c.estado, itemId, c.eu.x, c.eu.y, saida);
  coletarObjetos(c.estado, c.ctx, saida);
  return saida;
}

describe('comparação na ficha do jogador', () => {
  function compararCom(bonusAtributos: Item['bonusAtributos']) {
    const { ctx, bolsa, eu } = cena();
    const tomo = item('tomo_aprendiz');
    const itens = new Map(ctx.conteudo.itens);
    itens.set(tomo.id, { ...tomo, bonusAtributos });
    const contexto = { ...ctx, conteudo: { ...ctx.conteudo, itens } };
    const candidata = (bonus: Item['bonusAtributos']) => ({ ...tomo, id: 'outro', bonusAtributos: bonus });
    return { eu, bolsa, contexto, candidata };
  }

  it('inverte a recomendação e a troca automática quando muda o investimento, sem alterar a bolsa', () => {
    const { eu, bolsa, contexto, candidata } = compararCom({ destreza: { modo: 'abs', valor: 3 } });
    const nova = candidata({ inteligencia: { modo: 'abs', valor: 2 } });
    const base = { ...bolsa.atributosBase };
    bolsa.atributosBase.inteligencia += 8;
    const antes = structuredClone(bolsa);
    expect(compararEquipamento(contexto, eu, nova)).toBe(1);
    expect(lugarDoEquiparAuto(contexto, eu, nova)).toBe('arma_principal');
    expect(bolsa).toEqual(antes);
    bolsa.atributosBase = { ...base, destreza: base.destreza + 8 };
    expect(compararEquipamento(contexto, eu, nova)).toBe(-1);
    expect(lugarDoEquiparAuto(contexto, eu, nova)).toBeNull();
  });

  it('calcula o percentual sobre a ficha atual e respeita o teto e os empates', () => {
    const { eu, bolsa, contexto, candidata } = compararCom({ inteligencia: { modo: 'abs', valor: 3 } });
    const nova = candidata({ inteligencia: { modo: 'pct', valor: 10 } });
    for (const [pontos, sinal] of [[20, -1], [30, 0], [40, 1], [100, 0]] as const) {
      bolsa.atributosBase.inteligencia = pontos;
      expect(compararEquipamento(contexto, eu, nova)).toBe(sinal);
      if (!sinal) expect(lugarDoEquiparAuto(contexto, eu, nova)).toBeNull();
    }
    expect(compararEquipamento(contexto, eu, item('erva_lunar'))).toBeNull();
    expect(compararEquipamento(contexto, eu, item('elmo_ferro'))).toBe(1);
  });

  it('inclui os bônus dos outros espaços e não soma o item substituído duas vezes', () => {
    const { eu, bolsa, contexto, candidata } = compararCom({ inteligencia: { modo: 'abs', valor: 3 } });
    bolsa.atributosBase.inteligencia = 30;
    const nova = candidata({ inteligencia: { modo: 'pct', valor: 10 } });
    expect(compararEquipamento(contexto, eu, nova)).toBe(0);
    contexto.conteudo.itens.set('anel', { ...item('anel_sabio'), bonusAtributos: { inteligencia: { modo: 'abs', valor: 5 } } });
    bolsa.equipamento.anel = { invId: 'auxiliar', itemId: 'anel', ref: null, qtd: 1 };
    expect(compararEquipamento(contexto, eu, nova)).toBe(1);
  });
});

describe('o equipar automático (D-228)', () => {
  it('considera os ganhos do nível e da raridade da peça', () => {
    const c = cena();
    pisarEm(c, peitoral(20, 'comum'));
    expect(compararEquipamento(c.ctx, c.eu, item(peitoral(20, 'raro')))).toBe(1);
    expect(compararEquipamento(c.ctx, c.eu, item(peitoral(5, 'comum')))).toBe(-1);
  });

  it('veste no lugar vazio, mesmo fora da faixa de níveis do filtro', () => {
    const c = cena();
    const baixo = peitoral(2, 'comum'); // 18 níveis abaixo: fora da faixa padrão (5)
    expect(c.bolsa.equipamento.corpo).toBeNull();
    expect(entraNoFiltro(c.ctx, c.eu, item(baixo), null)).toBe(true);
    const saida = pisarEm(c, baixo);
    expect(c.bolsa.equipamento.corpo?.itemId).toBe(baixo);
    expect(c.bolsa.mochila.some((m) => m.itemId === baixo)).toBe(false);
    expect(saida.some((ev) => ev.t === 'equipou')).toBe(true);
  });

  it('troca pela peça melhor e devolve a antiga à mochila', () => {
    const c = cena();
    const velho = peitoral(18, 'comum');
    const novo = peitoral(20, 'raro');
    pisarEm(c, velho);
    pisarEm(c, novo);
    expect(c.bolsa.equipamento.corpo?.itemId).toBe(novo);
    expect(c.bolsa.mochila.some((m) => m.itemId === velho)).toBe(true);
  });

  it('a peça pior fica na mochila (e, fora da faixa, nem é pega ao pisar)', () => {
    const c = cena();
    const bom = peitoral(20, 'lendario');
    pisarEm(c, bom);
    const pior = peitoral(19, 'comum');
    expect(lugarDoEquiparAuto(c.ctx, c.eu, item(pior))).toBeNull();
    pisarEm(c, pior);
    expect(c.bolsa.equipamento.corpo?.itemId).toBe(bom);
    expect(c.bolsa.mochila.some((m) => m.itemId === pior)).toBe(true);
    const muitoBaixo = peitoral(3, 'comum');
    pisarEm(c, muitoBaixo);
    expect(c.estado.objetos.some((o) => o.itemId === muitoBaixo)).toBe(true);
  });

  it('a peça de nível acima do personagem não é vestida, nem no lugar vazio', () => {
    const c = cena();
    const alto = peitoral(23, 'lendario'); // dentro da faixa (até 5 acima): pega, mas não veste
    expect(lugarDoEquiparAuto(c.ctx, c.eu, item(alto))).toBeNull();
    pisarEm(c, alto);
    expect(c.bolsa.equipamento.corpo).toBeNull();
    expect(c.bolsa.mochila.some((m) => m.itemId === alto)).toBe(true);
  });

  it('nas mãos só troca por outra do mesmo tipo', () => {
    const c = cena();
    // O mago começa com o tomo na mão principal: uma espada melhor não troca o básico dele.
    expect(c.bolsa.equipamento.arma_principal?.itemId).toBe('tomo_aprendiz');
    expect(lugarDoEquiparAuto(c.ctx, c.eu, item(idItemGerado('espada', 20, 'lendario', 7)))).toBeNull();
  });

  it('desligado no filtro, só guarda; pela lista de loots próximos também veste', () => {
    const c = cena();
    c.eu.filtroLoot = { ...filtroPadrao(c.ctx.balance.coletaLoot), equiparAuto: false };
    const p = peitoral(20, 'comum');
    pisarEm(c, p);
    expect(c.bolsa.equipamento.corpo).toBeNull();
    c.eu.filtroLoot = filtroPadrao(c.ctx.balance.coletaLoot);
    const melhor = peitoral(20, 'raro');
    const saida: EventoSimulacao[] = [];
    largarItem(c.estado, melhor, 6, 6, saida);
    const objetoId = c.estado.objetos.find((o) => o.itemId === melhor)?.objetoId ?? '';
    pegarLoot(c.estado, c.ctx, c.eu, objetoId, saida);
    expect(c.bolsa.equipamento.corpo?.itemId).toBe(melhor);
  });

  it('fora do Mundo não veste sozinho; o filtro antigo (sem a opção) lê como ligado', () => {
    const c = cena('campanha');
    pisarEm(c, peitoral(20, 'comum'));
    expect(c.bolsa.equipamento.corpo).toBeNull();
    const antigo: Partial<FiltroDeLoot> = filtroPadrao(c.ctx.balance.coletaLoot);
    delete antigo.equiparAuto;
    expect(lerFiltroDeLoot(antigo)?.equiparAuto).toBe(true);
    expect(lerFiltroDeLoot({ ...antigo, equiparAuto: 'sim' })).toBeNull();
  });
});

describe('o resumo do menu de loot (D-228)', () => {
  it('diz a faixa em níveis, o que junta e se veste', async () => {
    const { resumoDoFiltro } = await import('../../src/ui/configurar-loot');
    const f = filtroPadrao(cena().ctx.balance.coletaLoot);
    const texto = resumoDoFiltro(f, 20);
    expect(texto).toContain('do nível 15 ao 25');
    expect(texto).toContain('uma pilha de cada item');
    expect(texto).toContain('Veste sozinho');
    const nada = resumoDoFiltro({ ...f, receitasNovas: false, magiasNovas: false, equipamentos: false, consumiveis: false, materiais: false, outros: false, equiparAuto: false }, 3);
    expect(nada).toContain('Não pega nada');
    expect(nada).toContain('Não veste');
    expect(resumoDoFiltro({ ...f, abaixo: 10 }, 3)).toContain('do nível 1 ao 8');
  });
});
