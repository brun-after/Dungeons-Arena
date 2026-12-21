import { describe, expect, it } from 'vitest';
import { chaveRecarga, custoDaHabilidade, iniciarAcao } from '../../src/combat/acao';
import { atualizarVariedade, pagarPulso, preverMana, registrarMana } from '../../src/combat/mana';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { criarEstado, clonarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import { criarJogador } from '../../src/entities/fabrica';
import { recalcularFicha } from '../../src/progression/derivados';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const obter = <T,>(v: T | undefined | null): T => {
  if (v === undefined || v === null) throw new Error('ausente');
  return v;
};
const alvo = 'chuva_fogo';
const outras = ['flecha_perfurante', 'chuva_de_flechas', 'projetil_fogo', 'cadeia_raio', 'cura_sagrado'];

function montar() {
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get('arqueiro')), 'j', 3, 3, ctx.balance);
  const bolsa = obter(j.bolsa);
  bolsa.barra = [...outras, alvo];
  for (const id of [...outras.slice(2), alvo]) bolsa.conhecidas.push({ id, rank: 1, caminhos: [] });
  bolsa.compreensao = { [alvo]: 100 };
  recalcularFicha(j, ctx);
  estado.entidades.push(j);
  const custo = (id = alvo) => custoDaHabilidade(ctx, j, obter(resolverHabilidade(ctx, id)));
  const usar = (id: string) => { registrarMana(estado, j, [custo(id)]); };
  const ir = (ms: number) => { estado.tick = ticksDe(ms); atualizarVariedade(estado); };
  return { estado, j, bolsa, custo, usar, ir };
}

describe('mana por compreensão e variedade', () => {
  it('consome os pontos do crédito antigo sem transformar uma habilidade paga em gratuita', () => {
    const { bolsa, custo, usar } = montar();
    bolsa.creditoMana = { [alvo]: 250_000_000 };
    expect(custo().custoMana).toBe(45);
    usar(alvo);
    expect(custo().custoMana).toBe(50);
  });

  it('os pulsos usam a compreensão e o crédito sem dar novas escolhas', () => {
    const { j, bolsa } = montar();
    const h = obter(resolverHabilidade(ctx, 'feixe_fogo'));
    bolsa.conhecidas.push({ id: h.id, rank: 1, caminhos: [] });
    j.mana = 1;
    expect(pagarPulso(ctx, j, h, 1)).toBe(false);
    expect(j.mana).toBe(1);
    j.mana = 6;
    for (let i = 0; i < 5; i++) expect(pagarPulso(ctx, j, h, 1)).toBe(true);
    expect(j.mana).toBe(0);
    expect(j.variedade).toBeUndefined();
  });
  it('cobra +20% até o domínio, sem sobretaxa de classe nem cobrança nas consultas', () => {
    const { j, bolsa, custo, estado } = montar();
    bolsa.compreensao = {};
    expect(custo().custoMana).toBe(60);
    expect(custo('flecha_perfurante').custoMana).toBe(30);
    expect(bolsa.creditoMana).toBeUndefined();
    bolsa.compreensao[alvo] = 50;
    let pago = 0;
    for (let i = 0; i < 10; i++) {
      const p = preverMana(j, alvo, 3, true);
      pago += p.custoMana;
      registrarMana(estado, j, [{ ...p, id: alvo }]);
    }
    expect(pago).toBe(33);
    bolsa.compreensao[alvo] = 100;
    expect(custo().custoMana).toBe(50);
    expect(preverMana(j, alvo, 0, true).custoMana).toBe(0);
  });

  it('arredonda uma única vez, só consome no lançamento e separa as duas recargas', () => {
    const { estado, j, custo, usar, ir } = montar();
    expect(outras.map(id => { usar(id); return custo().custoMana; })).toEqual([45, 41, 37, 33, 30]);
    expect(custo().maximo).toBe(true);
    j.mana = 29;
    expect(iniciarAcao(estado, ctx, j, alvo, { x: 4, y: 3 }, [])).toBe(false);
    expect(custo().custoMana).toBe(30);
    j.mana = 30;
    expect(iniciarAcao(estado, ctx, j, alvo, { x: 4, y: 3 }, [])).toBe(true);
    expect(j.mana).toBe(0);
    ir(12_000);
    outras.forEach(usar);
    expect(custo().custoMana).toBe(50);
    ir(30_000);
    expect(custo().custoMana).toBe(50);
    outras.forEach(usar);
    expect(custo().custoMana).toBe(30);
  });

  it('não acumula durante a recarga da magia nem por ações automáticas', () => {
    const { estado, j, custo, usar, ir } = montar();
    estado.recargas[chaveRecarga(j.id, alvo)] = ticksDe(9000);
    outras.forEach(usar);
    ir(9000);
    for (const id of outras) registrarMana(estado, j, [custo(id)], false);
    expect(custo().custoMana).toBe(50);
    expect(j.variedade?.[alvo]).toBeUndefined();
  });

  it('repetir só renova a janela, duas distintas dão o mínimo aos 8s e expiram após 12s', () => {
    const { estado, custo, usar, ir } = montar();
    usar('flecha_perfurante');
    ir(6000);
    usar('flecha_perfurante');
    ir(8000);
    expect(custo().custoMana).toBe(45);
    usar('projetil_fogo');
    expect(custo().custoMana).toBe(40);
    const copia = clonarEstado(estado);
    ir(18_000);
    expect(custo().custoMana).toBe(40);
    ir(18_100);
    expect(custo().custoMana).toBe(45);
    expect(copia.entidades[0]?.variedade?.[alvo]?.outras.flecha_perfurante).toBe(ticksDe(6000));
  });
});
