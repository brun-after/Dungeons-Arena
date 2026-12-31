// As lojas do Mundo renovam a cada três dias de jogo.

import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { fimDaRodada, sortearEstoqueDaDungeon, rodadaDaLoja } from '../../src/mundo/lojas-mundo';
import { lerLugar } from '../../src/mundo/lugares';
import { territorioDoLugar, type Reino } from '../../src/mundo/reino';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import { CONTEUDO } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

const REGRAS = BALANCE_PADRAO.mundo.lojaDungeon;
const REINO: Reino = obter(CONTEUDO.reinos.get('reino_central'), 'reino');
const MASMORRAS = REINO.regioes.flatMap((r) => r.estruturas.filter((e) => e.destino.tipo === 'masmorra').map((e) => e.destino.id));
const masmorra = (id: string) => {
  const l = obter(lerLugar(REINO, `masmorra:${id}`), id);
  if (l.tipo !== 'masmorra') throw new Error(id);
  return l.masmorra;
};
const estoque = (id: string, rodada: number) => sortearEstoqueDaDungeon(CONTEUDO, territorioDoLugar(REINO, id), masmorra(id), rodada, REGRAS);
const MUNDO = BALANCE_PADRAO.mundo;
const DIA = duracaoDoCiclo(MUNDO.ciclo);
const VIRADA = 30 * DIA;

describe('loja das dungeons (D-144)', () => {
  it('a rodada muda ao amanhecer a cada três dias do jogo', () => {
    expect(fimDaRodada(rodadaDaLoja(VIRADA, MUNDO), MUNDO)).toBe(VIRADA + 3 * DIA);
    expect(rodadaDaLoja(VIRADA, MUNDO)).toBe(rodadaDaLoja(VIRADA - 1, MUNDO) + 1);
    expect(rodadaDaLoja(VIRADA + 3 * DIA - 1, MUNDO)).toBe(rodadaDaLoja(VIRADA, MUNDO));
    expect(rodadaDaLoja(VIRADA + 3 * DIA, MUNDO)).toBe(rodadaDaLoja(VIRADA, MUNDO) + 1);
  });

  it('cada dungeon tem o próprio estoque, igual na rodada e diferente na seguinte', () => {
    expect(MASMORRAS.length).toBeGreaterThan(1);
    const [a, b] = MASMORRAS as [string, string];
    const s = rodadaDaLoja(VIRADA, MUNDO);
    expect(estoque(a, s)).toEqual(estoque(a, s));
    expect(estoque(a, s)).not.toEqual(estoque(b, s));
    expect(estoque(a, s)).not.toEqual(estoque(a, s + 1));
  });

  it('só sorteia peças da faixa da dungeon e no máximo um equipamento lendário', () => {
    const raridades = new Map<string, number>();
    for (const id of MASMORRAS) {
      for (let s = 0; s < 40; s++) {
        const lista = estoque(id, s);
        expect(lista).toContain('pergaminho_retorno');
        const itens = lista.map((x) => obter(CONTEUDO.itens.get(x), x));
        const n = masmorra(id).nivel;
        const equipamento = itens.filter(i=>i.tipo==='equipamento');
        expect(equipamento).toHaveLength(4);
        expect(equipamento.filter(i=>i.slotPadrao==='arma_principal')).toHaveLength(2);
        expect(equipamento.every(i=>i.nivelMinimo>=n-1 && i.nivelMinimo<=n+3)).toBe(true);
        expect(equipamento.filter(i=>i.raridade==='lendario').length).toBeLessThanOrEqual(n<=10?0:1);
        for (const i of itens) {
          expect(i.valorBase).toBeGreaterThan(0);
          if (i.id !== 'pergaminho_retorno') expect(i.tipo).not.toBe('chave');
          raridades.set(i.raridade, (raridades.get(i.raridade) ?? 0) + 1);
        }
      }
    }
    expect(raridades.get('epico') ?? 0).toBeGreaterThan(0);
    expect(raridades.get('lendario') ?? 0).toBeGreaterThan(0);
  });

  it('a sala da dungeon aplica o estoque da rodada à loja', () => {
    const id = obter(MASMORRAS[0], 'masmorra');
    const lugar = obter(lerLugar(REINO, `masmorra:${id}`), 'lugar');
    const sala = new SalaMundo(REINO, lugar, CONTEUDO, { semente: 1, agora: () => VIRADA });
    const lojas = sala.estado.objetos.filter((o) => o.tipo === 'loja');
    for (const o of lojas) expect(o.itens).toEqual(estoque(id, rodadaDaLoja(VIRADA, MUNDO)));
  });
});
