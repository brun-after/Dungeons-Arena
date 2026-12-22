import { expect, test } from '@playwright/test';
import { build } from 'esbuild';

test('drops usam os desenhos dos itens nas duas projeções e limpam sprites coletados', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Galeria do renderizador nas duas projeções');
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  const script = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { Application, Container, Matrix, Text } from 'pixi.js';
    import { conteudoOficial } from './src/core/conteudo';
    import { criarEstado } from './src/core/estado';
    import { CamadaObjetos } from './src/render/objetos';
    import { carregarTexturasDeIcones } from './src/render/icones-textura';
    import { carregarAtlasLoot } from './src/ui/atlas-loot';
    import { miniaturaDoLoot } from './src/ui/miniatura-loot';
    import { criarProjecao } from './src/render/projecao';
    import { criarTerreno } from './src/render/terreno';
    import { carregarFase } from './src/world/fase';
    import { novoObjeto } from './src/world/objetos';
    (async () => {
      document.body.replaceChildren(); document.body.style.cssText = 'margin:0;background:#14121a';
      const itens = conteudoOficial().itens;
      const ids = ['espada_curta', 'pocao_vida', 'pocao_mana', 'livro_projetil_fogo', 'livro_projetil_gelo', 'chave_ferro', 'minerio_ferro', 'minerio_cobre', 'receita_pocao_lobo', 'pocao_lobo'];
      await carregarTexturasDeIcones([...ids.map(id => itens.get(id).icone), 'pergaminho'], 'item');
      const atlas = await carregarAtlasLoot();
      if (!atlas || atlas('desconhecido')) throw Error('Atlas indisponível ou sem reserva');
      const quadros = ids.map(atlas);
      if (quadros.some((q,i) => !q || q !== atlas(ids[i]) || q.source !== quadros[0].source)) throw Error('Texturas não compartilhadas');
      const posicoes = ids.map(id => miniaturaDoLoot(id)?.style.backgroundPosition);
      if (new Set(posicoes).size !== ids.length || posicoes.includes(undefined)) throw Error('Miniaturas repetidas na lista');
      if (new Set(quadros.map(q => q.frame.x + ',' + q.frame.y)).size !== ids.length) throw Error('Recortes repetidos no chão');
      const app = new Application(); await app.init({ width: 1000, height: 850, background: '#14121a', antialias: true, autoStart: false });
      document.body.append(app.canvas);
      const fase = carregarFase({ id: 'visual', nome: 'Drops', ordem: 1, tipo: 'campanha',
        mapa: Array.from({ length: 7 }, () => '.'.repeat(16)), spawns: [] });
      const estado = criarEstado({ semente: 1, faseId: 'visual' });
      estado.objetos = ids.map((id, i) => novoObjeto('item-' + i, 'item', 1 + i * 1.5, 3, { itemId: id, valor: id === 'pocao_vida' ? 4 : 1 }));
      estado.objetos.push(novoObjeto('reserva', 'item', 9, 5, { itemId: 'desconhecido', valor: 1 }));
      // Marco 26 (D-109): ouro e orbe ficam de pé no isométrico (camada alta); de cima, no chão.
      estado.objetos.push(novoObjeto('ouro', 'ouro', 3, 5, { valor: 10 }), novoObjeto('orbe', 'orbe_hp', 6, 5, { valor: 10 }));
      for (const [visao, y] of [['cima', 45], ['iso', 430]]) {
        const grupo = new Container(); grupo.position.set(70, y); app.stage.addChild(grupo);
        const plano = new Container(), altos = new Container({ sortableChildren: true }); grupo.addChild(plano, altos);
        const proj = criarProjecao(visao, 16, 7), m = proj.matriz;
        plano.setFromMatrix(new Matrix(m.a, m.b, m.c, m.d, m.tx, m.ty));
        criarTerreno(plano, fase);
        const chao = new Container(); plano.addChild(chao);
        const camada = new CamadaObjetos(chao, id => itens.get(id)?.raridade, 1, { camada: altos, projecao: () => proj }, id => itens.get(id)?.icone,
          null, null, null, [], null, undefined, null, undefined, atlas);
        camada.desenhar(estado, 0, true);
        const alvo = visao === 'iso' ? altos : chao;
        const pilha = alvo.children.find(c => c.children.some(s => s.texture === atlas('pocao_vida')));
        const quantidade = pilha?.children.find(s => s instanceof Text);
        if (quantidade?.text !== '×4') throw Error('Pilha sem contador');
        camada.desenhar(estado, 100, false, [2000, 2000, 2100, 2100]);
        if (pilha.visible) throw Error('Pilha fora da vista');
        estado.objetos[1].valor = 1;
        camada.desenhar(estado, 200, false);
        if (!pilha.visible || quantidade.visible) throw Error('Pilha não reutilizada');
        estado.objetos[1].valor = 4;
        const antes = visao === 'iso' ? altos.children.length : chao.children.length;
        camada.desenhar({ ...estado, objetos: [] }, 0, true);
        const depois = visao === 'iso' ? altos.children.length : chao.children.length;
        if (antes - depois !== ids.length + 1 + (visao === 'iso' ? 2 : 0)) throw Error('Sprites não foram removidos: ' + visao);
        camada.desenhar(estado, 0, true);
        const titulo = new Text({ text: visao === 'cima' ? 'Vista de cima' : 'Vista isométrica', style: { fontSize: 22, fill: '#f4e6cf' } });
        titulo.position.set(0, -30); grupo.addChild(titulo);
      }
      app.render(); document.body.dataset.galeria = 'sim';
    })();
  ` }, bundle: true, platform: 'browser', format: 'iife', loader: { '.webp': 'dataurl' }, write: false });
  await page.setViewportSize({ width: 1000, height: 850 });
  await page.goto('about:blank');
  await page.addScriptTag({ content: script.outputFiles[0]?.text ?? '' });
  await expect(page.locator('body')).toHaveAttribute('data-galeria', 'sim');
  await page.screenshot({ path: info.outputPath('drops.png') });
  expect(erros).toEqual([]);
});
