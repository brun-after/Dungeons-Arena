import { expect, it, vi } from 'vitest';
import { conteudoOficial } from '../../src/core/conteudo';
import { gerarRegiaoNoAtlas } from '../../src/mundo/atlas-fase';
import { reinoDoConteudo } from '../../src/mundo/reino';
import type { PedidoDeRegiao, RespostaDeRegiao } from '../../src/plataforma/gerar-regiao-protocolo';
import { mundoContinuoNaTela } from '../../src/ui/mundo-continuo-tela';

it('troca a fila ao viajar, ignora a resposta antiga e carrega o mapa remoto sem expulsar o jogador', async () => {
  const pedidos: string[] = [];
  let responder: (r: RespostaDeRegiao) => void = () => { throw new Error('Sem trabalhador'); };
  class Trabalhador {
    addEventListener(tipo: string, fn: (ev: { data: RespostaDeRegiao }) => void) {
      if (tipo === 'message') responder = data => { fn({ data }); };
    }
    postMessage(p: PedidoDeRegiao) { pedidos.push(p.regiaoId); }
  }
  vi.stubGlobal('Worker', Trabalhador);
  try {
    const conteudo = conteudoOficial();
    const reino = reinoDoConteudo(conteudo);
    const tela = mundoContinuoNaTela(conteudo, reino, conteudo.modos.get('mundo') ?? conteudo.modoCampanha);
    const atlas = tela.atlas;
    const bosque = 'bosque_do_sul';
    const longe = 'serra_das_vigilias';
    const area = (id: string) => {
      const a = atlas.atlas.areas.get(id);
      if (!a) throw new Error(id);
      return a;
    };
    const gerar = (id: string) => {
      const r = reino.regioes.find(x => x.id === id);
      if (!r) throw new Error(id);
      return gerarRegiaoNoAtlas(reino, atlas.atlas, r);
    };
    const a = area(bosque);
    const b = area(longe);
    tela.seguir(a.x, a.y);
    const ex = gerar(bosque);
    tela.seguir(b.x, b.y);
    responder({ pedido: 1, regiaoId: bosque, ex });
    expect(atlas.regioes.size).toBe(0);
    expect(pedidos).toEqual([bosque, longe]);
    responder({ pedido: 2, regiaoId: longe, ex: gerar(longe) });
    const consulta = tela.esperarRegiao(a.x, a.y, 5000, 'mapa');
    const vizinha = pedidos[2];
    if (!vizinha) throw new Error('Sem vizinha');
    responder({ pedido: 3, regiaoId: vizinha, ex: null });
    expect(pedidos[3]).toBe(bosque);
    responder({ pedido: 4, regiaoId: bosque, ex });
    expect(await consulta).toBe(true);
    expect(atlas.regioes.has(longe)).toBe(true);
    expect(atlas.regioes.has(bosque)).toBe(true);
    tela.desenho.acompanharParty([{ id: 'aliado', x: b.x, y: b.y }]);
    tela.seguir(a.x, a.y);
    expect(atlas.regioes.has(longe)).toBe(true);
    tela.desenho.acompanharParty([]);
    expect(atlas.regioes.has(longe)).toBe(false);
    expect(atlas.regioes.has(bosque)).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
}, 30000);
