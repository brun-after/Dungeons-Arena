import { describe, expect, it, vi } from 'vitest';
import { modoPorId } from '../../src/core/conteudo';
import { criarEstado } from '../../src/core/estado';
import { criarEntidade } from '../../src/entities/entidade';
import { gerarRegiaoNoAtlas } from '../../src/mundo/atlas-fase';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { janelaDoMapa } from '../../src/ui/terreno-mapa';
import { indicadores } from '../../src/ui/indicadores-mapa';
import { pontosDoMapa } from '../../src/ui/pontos-mapa';
import { entradasDoMapa, type HistoricoMapa } from '../../src/ui/entradas-mapa';
import { cidadesDoMapa, maisProximo, referenciasVivas, type Referencia, type ReferenciasMapa } from '../../src/ui/referencias-mapa';
import { criarAtlasDoCliente } from '../../src/mundo/atlas-cliente';
import { CONTEUDO } from '../apoio/fases';

const memoria = vi.hoisted(() => new Map<string, string>());
vi.mock('../../src/plataforma/perfil-da-conta', () => ({
  lerOpcao: (chave: string) => memoria.get(chave) ?? null,
  salvarOpcao: (chave: string, valor: string) => memoria.set(chave, valor),
}));

const reino = reinoDoConteudo(CONTEUDO);
const cliente = criarAtlasDoCliente(CONTEUDO, reino, modoPorId(CONTEUDO, 'mundo'));
const atlas = cliente.atlas;
const refs: ReferenciasMapa = {
  historico: { descobertas: [], masmorras: {} },
  atlas: cliente,
  acampamentos: () => [{ regiao: 'encosta_do_leste', x: 21, y: 52, barraca: true, cor: '#bbffaa' }],
  lugar: () => 'regiao:vila_do_centro', membros: () => [],
  setas: { meu: true, party: true, aliado: true, mercador: false, cidade: false },
};

describe('cartografia contínua', () => {
  it('usa a posição remota do aliado sem precisar de uma entidade para desenhá-lo', () => {
    const estado = criarEstado({ semente: 1, faseId: 'atlas' });
    const eu = criarEntidade({id:'eu', tipo:'jogador', x:5, y:5});
    estado.entidades.push(eu);
    estado.aliadosMapa = [{id:'a', nome:'Ana', x:830, y:622, morto:false}];
    expect(referenciasVivas(refs, estado, eu, []).filter(p => p.tipo === 'aliado'))
      .toEqual([{tipo:'aliado', x:830, y:622, nome:'Ana', cor:'#6edbff'}]);
    const abrirAliado = vi.fn();
    const ana = { nome: 'Ana', personagemId: 'pers-ana', lugar: refs.lugar(), lider: false, classeId: 'mago', nivel: 5,
      atual: { id: 'a', x: 3, y: 4, lugar: refs.lugar(), hp: 12, hpMax: 18, nivel: 5 } };
    const sinais = referenciasVivas({ ...refs, abrirAliado, membros: () => [ana] }, estado, eu, []);
    sinais.find(p => p.tipo === 'aliado')?.abrir?.();
    expect(abrirAliado).toHaveBeenCalledWith(ana);
  });
  it('mostra o progresso só nas masmorras e preserva o segredo das entradas ocultas', () => {
    const historico: HistoricoMapa = { descobertas: [], masmorras: { gruta_do_orvalho: 'vencida', gruta_das_nascentes: 'visitada' } };
    const local = criarAtlasDoCliente(CONTEUDO, reino, modoPorId(CONTEUDO, 'mundo'));
    for (const r of reino.regioes.filter(r => r.id === 'vila_do_centro' || r.estruturas.some(e => e.escondida))) {
      local.receber(r.id, gerarRegiaoNoAtlas(reino, local.atlas, r));
    }
    const entradas = () => entradasDoMapa(local.ctx, reino, local, 'regiao:vila_do_centro', historico);
    expect(entradas().find(e => e.rotulo?.startsWith('Gruta do Orvalho'))?.progresso).toBe('vencida');
    expect(entradas().some(e => e.progresso === 'visitada')).toBe(true);
    expect(entradas().some(e => e.rotulo?.startsWith('Caverna de Gelo'))).toBe(false);
    historico.descobertas.push('masmorra:caverna_de_gelo');
    expect(entradas().find(e => e.rotulo?.startsWith('Caverna de Gelo'))?.progresso).toBe('inexplorada');
  });

  it('mantém um único referencial para as duas margens e para os cliques com zoom', () => {
    for (const c of atlas.costuras) {
      const t = Math.floor((c.inicio + c.fim) / 2);
      const x = c.vertical ? c.linha : t, y = c.vertical ? t : c.linha;
      for (const escala of [1.45, 2.55, 10.2]) {
        const m = janelaDoMapa({ x: x - .4, y: y + .25 }, 1000, 520, escala);
        for (const p of [{ x, y }, { x: x - 1, y: y - 1 }]) {
          const q = m.ponto(p.x, p.y);
          expect(m.celula(q.x, q.y)).toEqual(p);
        }
      }
    }
  });

  it('grava no espaço local da vizinha e recupera a mesma estrela ao atravessar a divisa', () => {
    const c = atlas.costuras.find(costura => costura.vertical);
    if (!c) throw new Error('Divisa vertical ausente');
    for (const r of reino.regioes.filter(r => r.id === c.a || r.id === c.b)) {
      cliente.receber(r.id, gerarRegiaoNoAtlas(reino, atlas, r));
    }
    const fase = cliente.ctx.fase;
    const p = { x: c.linha + 6, y: c.inicio + 8 };
    const antes = pontosDoMapa(cliente, fase, 'regiao:' + c.a);
    expect(antes.alterar(p, false)).toBe(true);
    expect(memoria.has('mapa:pontos:regiao:' + c.b)).toBe(true);
    const depois = pontosDoMapa(cliente, fase, 'regiao:' + c.b);
    expect(depois.visiveis()).toEqual([p]);
    expect(depois.alterar(p, true)).toBe(true);
    expect(depois.visiveis()).toEqual([]);
  });

  it('aplica uma vez o deslocamento do conteúdo, também para vilas e barracas distantes', () => {
    const a = atlas.areas.get('encosta_do_leste');
    const cidade = cidadesDoMapa(reino, refs).find(c => c.nome === 'Pedravale');
    const vila = reino.regioes.find(r => r.id === 'encosta_do_leste')?.vila;
    if (!vila || !cidade || !a) throw new Error('Pedravale ausente');
    expect(cidade.x).toBe(a.x + a.dx + vila.x);
    expect(maisProximo(cidade, cidadesDoMapa(reino, refs))?.nome).toBe('Pedravale');
    expect(referenciasVivas(refs, null, undefined, [cidade])[0]).toMatchObject({
      x: a.x + a.dx + 21, y: a.y + a.dy + 52, cor: '#bbffaa', tipo: 'party',
    });
  });

  it('separa os rumos coincidentes, preserva a direção e só filtra setas fora do círculo', () => {
    const eu = { x: 50, y: 50 };
    const m = janelaDoMapa(eu, 152, 152, 1.45);
    const base = { x: 450, y: 50, nome: 'Norte', cor: '#ff98ad' };
    const pontos: Referencia[] = [{ ...base, tipo: 'party' }, { ...base, tipo: 'meu' }, { ...base, tipo: 'aliado' }];
    const op = { ...refs.setas, aliado: false };
    const sinais = indicadores(pontos, m.ponto, eu, 152, 152, op);
    expect(sinais).toHaveLength(2);
    const [grupo, meu] = sinais;
    if (!meu || !grupo) throw new Error('Faltou um dos acampamentos');
    expect(meu.lado).toBeGreaterThan(grupo.lado);
    expect(meu.angulo).toBeCloseTo(Math.atan2(.5, 1));
    expect(grupo.angulo).toBeCloseTo(meu.angulo);
    expect(Math.hypot(grupo.x - meu.x, grupo.y - meu.y)).toBeGreaterThan(14);
    expect(indicadores(pontos, m.ponto, eu, 152, 152)).toHaveLength(3);
    expect(indicadores([{ ...base, x: 63, tipo: 'aliado' }], m.ponto, eu, 152, 152, op)).toHaveLength(1);
  });
});
