import { comandoAceitoEmRede } from '../../src/modos/regras';
import { describe, expect, it } from 'vitest';
import { idDaFusao } from '../../src/combat/fusao/receita';
import { lerComando } from '../../src/arena/protocolo';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { orcamento, publicar } from '../../src/progression/escrita';
import { concluirEstudo } from '../../src/progression/habilidades-personagem';
import { guardarItem, usarItem } from '../../src/progression/inventario';
import { xpDoNivel } from '../../src/progression/profissoes';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const partes = ['projetil_fogo', 'explosao_raio'];
const formula = idDaFusao({ partes, runas: [], material: null });
const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'mundo');
function cena() {
  const estado = criarEstado({ semente: 42, faseId: 'campo' });
  const classe = CONTEUDO.classes.get('guerreiro');
  if (!classe) throw Error();
  const j = criarJogador(classe, 'p1', 3, 5, ctx.balance);
  estado.entidades.push(j);
  const b = j.bolsa;
  if (!b) throw Error();
  b.mochila = [];
  j.nivel = 100;
  b.pontosHabilidade = 2;
  const saida: EventoSimulacao[] = [];
  const dar = (id: string, ref: string | null = null) => {
    const item = CONTEUDO.itens.get(id);
    if (!item || !guardarItem(b, item, 1, ctx.balance.inventario, ref)) throw Error(id);
    return b.mochila.find(i => i.itemId === id)?.invId ?? '';
  };
  return { estado, j, b, saida, dar };
}
describe('Escrita e leitura no Mundo', () => {
  it('recalcula preço e grau no servidor e só publica a raridade própria', () => {
    const { estado, j, b, saida, dar } = cena();
    const id = idDaFusao({ partes, runas: [], material: null, raridade: 1 });
    b.conhecidas = [...partes, id].map(k => ({ id: k, rank: 1, caminhos: [] }));
    b.compreensao = { [id]: 100 };
    b.ouro = 200;
    b.profissoes = { transmutacao: { pontos: xpDoNivel(20) * 100, trabalhos: { ['obra:' + formula]: 1 } } };
    b.caderno = { [formula]: { propria: 3, lida: true } };
    dar('cristal_arcano'); dar('pedra_runica'); dar('cristal_arcano');
    expect(orcamento(b, id, 'livro')?.impedimento).toContain('III');
    publicar(estado, j, ctx, id, 'livro', saida);
    expect(b.ouro).toBe(200);
    publicar(estado, j, ctx, id, 'receita', saida);
    expect(b.ouro).toBe(150);
    b.profissoes.transmutacao = { pontos: xpDoNivel(40) * 100, trabalhos: { ['obra:' + formula]: 1 } };
    publicar(estado, j, ctx, id, 'livro', saida);
    expect(b.ouro).toBe(0);
    expect(b.mochila.map(i => [i.itemId, i.ref])).toEqual([['formula_transmutada', formula], ['livro_transmutado', formula]]);
    expect(b.conhecidas.map(h => h.id)).toEqual([...partes, id]);
    expect(b.tentativasFusao).toBeUndefined();
    expect(comandoAceitoEmRede(ctx.modo, { t: 'publicar', id, edicao: 'livro' })).toBe(true);
    expect(lerComando({ t: 'publicar', id, edicao: 'livro', ouro: 0 })).toEqual({ t: 'publicar', id, edicao: 'livro' });
  });

  it('permite registrar sem as partes, preserva cópias e cobra um ponto por primeiro estudo', () => {
    const { estado, j, b, saida, dar } = cena();
    const ler = (inv: string) => { usarItem(estado, j, ctx, inv, saida); };
    b.conhecidas = [];
    ler(dar('formula_transmutada', formula));
    ler(dar('formula_transmutada', formula));
    expect(b.caderno?.[formula]?.registrada).toBe(true);
    expect(b.conhecidas).toHaveLength(0);
    expect(b.mochila).toHaveLength(1);
    ler(dar('livro_transmutado', formula));
    expect(b.pontosHabilidade).toBe(1);
    expect(b.estudo?.id).toBe(formula);
    concluirEstudo(j, ctx, 1, saida);
    expect(b.conhecidas).toContainEqual(expect.objectContaining({ id: formula, rank: 1 }));
    expect(b.conhecidas.some(h => partes.includes(h.id))).toBe(false);
    ler(dar('livro_transmutado', formula));
    expect(b.pontosHabilidade).toBe(1);
    expect(b.mochila).toHaveLength(2);
    expect(b.profissoes).toBeUndefined();
    expect(orcamento(b, formula, 'livro')).toBeNull();
  });
});
