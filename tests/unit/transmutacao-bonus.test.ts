import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { idDaFusao } from '../../src/combat/fusao/receita';
import { conferirPersonagem, pedidoDoPersonagem } from '../../src/coop/personagem';
import { criarJogador } from '../../src/entities/fabrica';
import { bonusDaHabilidade } from '../../src/ui/bonus-habilidade';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const materiais = ['filacterio_rachado', 'filacterio_rachado', 'filacterio_rachado'];
const id = idDaFusao({ partes: ['projetil_fogo'], material: 'filacterio_rachado', materiais, runas: [] });

describe('transmutação no cliente e na ficha de grupo', () => {
  it('lê o comando com três materiais e runa independente sem disputar os dois encaixes elementais', () => {
    const cmd = { t: 'fundir', partes: ['a','b','c'], runas: ['r1','r2'], material: 'm1', materiais: ['m1','m1','m2'], runaTransmutacao: 'rt' };
    expect(lerComando(cmd)).toEqual(cmd);
    expect(lerComando({ ...cmd, materiais: ['m1','m1','m2','m3'] })).toBeNull();
    expect(lerComando({ ...cmd, materiais: ['m1',false] })).toBeNull();
    expect(lerComando({ ...cmd, runaTransmutacao: ['rt'] })).toBeNull();
    expect(lerComando({ ...cmd, material: 'outro' })).toBeNull();
  });

  it('destaca as três contribuições, a recarga final e a compreensão realmente concedida', () => {
    const classe = CONTEUDO.classes.get('mago');
    const h = resolverHabilidade(ctx, id + '@3');
    if (!classe || !h) throw new Error('Receita ausente');
    const j = criarJogador(classe, 'j', 3, 3, ctx.balance);
    if (!j.bolsa) throw new Error('Sem bolsa');
    j.bolsa.conhecidas.push({ id, rank: 3, caminhos: [], essencias: [{ itemId: 'essencia_fogo', rank: 3, compreensao: 8 }] });
    const bonus = bonusDaHabilidade(ctx,h,j.bolsa);
    expect(bonus.filter(b => b.itemId === 'filacterio_rachado')).toHaveLength(3);
    expect(bonus.find(b => b.titulo === 'Recarga final')?.detalhe).toContain('1,688 s');
    const ganho = bonus.find(b => b.itemId === 'essencia_fogo');
    expect(ganho?.detalhe).toContain('8 p.p.');
    expect(ganho?.detalhe).toContain('Rank 2 para 3');
  });

  it('preserva o histórico e não cobra os ranks herdados de novo ao reconectar', () => {
    const classe = CONTEUDO.classes.get('mago');
    if (!classe) throw new Error('Classe ausente');
    const j = criarJogador(classe,'j',3,3,ctx.balance);
    if (!j.bolsa) throw new Error('Sem bolsa');
    j.nivel = 10;
    const uso = { itemId: 'essencia_fogo', rank: 4, compreensao: 10 };
    j.bolsa.conhecidas.push({ id, rank: 4, caminhos: [], rankHerdado: 3, essencias: [uso] });
    j.bolsa.ranksPorItens = 1;
    j.bolsa.pontosHabilidade = 9 * ctx.balance.habilidades.pontosPorNivel;
    const pedido = pedidoDoPersonagem(j);
    const bolsa = conferirPersonagem(pedido,ctx,'outro','j')?.entidade.bolsa;
    expect(bolsa?.conhecidas.find(c => c.id === id)).toMatchObject({ rank: 4, rankHerdado: 3, essencias: [uso] });
    expect(bolsa?.pontosHabilidade).toBe(j.bolsa.pontosHabilidade);
    const copia = pedido?.bolsa.conhecidas.find(c => c.id === id)?.essencias?.[0];
    expect(copia).not.toBe(uso);
  });
});
