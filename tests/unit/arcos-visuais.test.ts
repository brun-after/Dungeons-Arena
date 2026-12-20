import { buildContextBatches, Container, GpuGraphicsContext, Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { tracarArco } from '../../src/render/arco';
import { circuloDeConjuracao } from '../../src/render/armadilhas-visual';
import { desenharArmadilhaEspecial } from '../../src/render/bestiario-chao';
import { portalEmPe } from '../../src/render/molduras-portal';
import { circuloAcelerar } from '../../src/render/movimento/chao-movimento';
import { centroDaCelula, criarProjecao } from '../../src/render/projecao';
import { CamadaTelegrafia } from '../../src/render/telegrafia';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

// Testa os triângulos que o Pixi envia à GPU. Um navegador pode descartar os
// vértices NaN silenciosamente enquanto outro mostra linhas até o canto da tela.
function conferirTraco(g: Graphics, x: number, y: number, alcance: number): void {
  const gpu = new GpuGraphicsContext();
  try {
    buildContextBatches(g.context, gpu);
    const { vertices, indices } = gpu.geometryData;
    expect(indices.length).toBeGreaterThan(0);
    expect(vertices.every(Number.isFinite)).toBe(true);
    expect(vertices.every((v, i) => Math.abs(v - (i % 2 === 0 ? x : y)) <= alcance)).toBe(true);
  } finally {
    gpu.destroy();
  }
}

it('mantém os dois arcos do aviso de ataque ao redor do alvo durante a conjuração', () => {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 42, faseId: 'teste' });
  const classe = CONTEUDO.classes.get('aventureiro');
  const inimigo = CONTEUDO.presets.get('goblin');
  if (!classe || !inimigo) throw new Error('Faltam as fichas do cenário');
  const alvo = criarJogador(classe, 'j', 7, 6, ctx.balance);
  const ator = criarInimigo(inimigo, 'i', 4, 3, ctx.balance);
  estado.entidades.push(ator, alvo);
  ator.acao = {
    acaoId: 1, habilidadeId: 'basico_arco', chave: 'basico_arco', alvoId: alvo.id, alvoX: alvo.x, alvoY: alvo.y,
    inicioTick: 0, lancamentoTick: 30, impactoPrevistoTick: 30,
  };
  const chao = new Container();
  const proj = criarProjecao('iso', 12, 12);
  const camada = new CamadaTelegrafia(chao, new Container(), () => proj);
  const centro = centroDaCelula(alvo.x, alvo.y);
  for (const tick of [0, 8, 20, 30]) {
    estado.tick = tick;
    camada.desenhar(estado, ctx, alvo.id, 0);
    const g = chao.children[0];
    if (!(g instanceof Graphics)) throw new Error('Faltou o aviso de ataque');
    expect(g.context.instructions).toHaveLength(2);
    conferirTraco(g, centro.x, centro.y, 26);
  }
  camada.destruir();
});

it('isola o sinal e o brilho da armadilha de trevas, a runa aberta e o portal', () => {
  const g = new Graphics();
  const brilho = new Graphics();
  const a = { id: 2, x: 17, y: 8, elemento: 'trevas' } as const;
  const c = centroDaCelula(a.x, a.y);
  circuloDeConjuracao(g, brilho, a, 360, false, false);
  conferirTraco(g, c.x, c.y, 26);
  conferirTraco(brilho, c.x, c.y, 26);
  desenharArmadilhaEspecial(g.clear(), c, 'runa_do_medroso', false);
  conferirTraco(g, c.x, c.y, 18);
  portalEmPe(g.clear(), c.x, c.y, { estilo: 'fogo', cor: 0xff8000, aceso: true, tMs: 300 });
  conferirTraco(g, c.x, c.y, 65);
  g.destroy();
  brilho.destroy();
});

it('ignora arcos vazios e não liga a curva ao cursor anterior', () => {
  const g = new Graphics();
  const c = { x: 820, y: 410 };
  tracarArco(g, c.x, c.y, 14, 0, 0, 0xff0000);
  tracarArco(g, c.x, c.y, 0, 0, 1, 0xff0000);
  expect(g.context.instructions).toHaveLength(0);
  g.moveTo(0, 0);
  tracarArco(g, c.x, c.y, 14, 0, Math.PI, { width: 2, color: 0xff0000 });
  conferirTraco(g, c.x, c.y, 16);
  g.destroy();
});

it('mantém os anéis de Acelerar nos dois sentidos até a volta completa', () => {
  const g = new Graphics();
  const c = { x: 820, y: 410 };
  for (const fracao of [0.01, 0.5, 1]) {
    circuloAcelerar(g.clear(), c, 1, 0x77ccff, fracao, 1, 120);
    conferirTraco(g, c.x, c.y, 90);
  }
  g.destroy();
});
