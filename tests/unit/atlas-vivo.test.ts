import { Sprite, Texture, TextureSource } from 'pixi.js';
import { Group, OrthographicCamera, Scene } from 'three';
import { expect, it, vi } from 'vitest';
import { PalcoVivo, type PedidoVivo } from '../../src/render/vivos/palco-vivo';

it('o nono ator amplia a mesma fonte e corrige os recortes já entregues aos sprites', () => {
  // Isola a alocação do atlas sem exigir contexto WebGL. O Pixi e os recortes são reais.
  const tela = { width: 0, height: 0 };
  const renderer = { setSize(width: number, height: number) { Object.assign(tela, { width, height }); } };
  const palco = Object.assign(Object.create(PalcoVivo.prototype) as object, {
    tela, renderer, resolucao: 1, linhas: 0, livres: [], camera: new OrthographicCamera(),
  }) as unknown as {
    dimensionar(linhas: number): void;
    recorte(vaga: number): Texture;
    fonte: Texture;
    ultimoDesenhoMs: number;
  };
  palco.dimensionar(1);
  const source = new TextureSource(tela);
  palco.fonte = new Texture({ source });
  const sprite = new Sprite(palco.recorte(0));
  const textura = sprite.texture;
  expect(textura.uvs.y2).toBe(1);
  palco.ultimoDesenhoMs = 42;
  palco.dimensionar(2);
  const nono = palco.recorte(8);
  expect(source.destroyed).toBe(false);
  expect(sprite.texture).toBe(textura);
  expect(textura.source).toBe(nono.source);
  expect(textura.uvs.y2).toBe(0.5);
  expect(nono.uvs.y0).toBe(0.5);
  expect(nono.uvs.y2).toBe(1);
  expect(palco.ultimoDesenhoMs).toBe(-Infinity);
  sprite.destroy({ texture: true });
  nono.destroy(false);
  palco.fonte.destroy(true);
});

const pedido: PedidoVivo = {
  id: 'local', modelo: 'necromante', pecas: {}, arma: { modelo: 'cajado', grau: 1 }, secundaria: null,
  estado: 'parado', tempoMs: 0, fracao: 0, angulo: 0,
};

function palcoComEquipamento(compilar: () => Promise<void>) {
  const camera = new OrthographicCamera();
  const cena = new Scene();
  const compileAsync = vi.fn(compilar);
  const ator = {
    base: {}, raiz: new Group(), extras: [] as Group[], textura: Texture.EMPTY,
  };
  const arma = new Group();
  const vestir = vi.fn(() => {
    ator.raiz.add(arma);
    ator.extras.push(arma);
  });
  const vaga = { ator, textura: ator.textura, pedido: null, semPedido: 0 };
  const palco = Object.assign(Object.create(PalcoVivo.prototype) as object, {
    camera, cena, renderer: { compileAsync }, atores: new Map(), pedidos: 0, ultimoDesenhoMs: 42,
    resolucao: 1, elenco: { base: () => ator.base, vestir }, novoNoAtlas: () => vaga,
  }) as unknown as Pick<PalcoVivo, 'pedir'> & { pedidos: number; ultimoDesenhoMs: number };
  return { palco, vaga, ator, arma, camera, cena, compileAsync, vestir };
}

it('prepara o ator vestido uma vez e só entrega o recorte com a pose atual quando pronto', async () => {
  let concluir!: () => void;
  const pendente = new Promise<void>(resolve => { concluir = resolve; });
  const { palco, vaga, ator, arma, camera, cena, compileAsync, vestir } = palcoComEquipamento(() => pendente);
  expect(palco.pedir(pedido)).toBeNull();
  expect(ator.raiz.children).toContain(arma);
  expect(ator.raiz.visible).toBe(false);
  expect(compileAsync).toHaveBeenCalledWith(ator.raiz, camera, cena);
  vaga.semPedido = 12;
  expect(palco.pedir(pedido)).toBeNull();
  expect(vaga.semPedido).toBe(0);
  expect(palco.pedidos).toBe(0);
  expect(vaga.pedido).toBeNull();
  concluir();
  await pendente;
  const atual = { ...pedido, tempoMs: 300, estado: 'andar' as const };
  expect(palco.pedir(atual)?.textura).toBe(ator.textura);
  expect(vaga.pedido).toBe(atual);
  expect(palco.ultimoDesenhoMs).toBe(-Infinity);
  palco.ultimoDesenhoMs = 100;
  palco.pedir(atual);
  expect(palco.ultimoDesenhoMs).toBe(100);
  expect(vestir).toHaveBeenCalledTimes(1);
  expect(compileAsync).toHaveBeenCalledTimes(1);
});

it('libera o desenho normal se a pré-compilação do equipamento falhar', async () => {
  const { palco } = palcoComEquipamento(() => Promise.reject(new Error('falha WebGL')));
  expect(palco.pedir(pedido)).toBeNull();
  await Promise.resolve();
  expect(palco.pedir(pedido)).not.toBeNull();
});

it('mantém a entrega imediata para modelos sem peças adicionais', () => {
  const { palco, vestir, compileAsync } = palcoComEquipamento(() => Promise.resolve());
  vestir.mockImplementation(() => undefined);
  expect(palco.pedir({ ...pedido, arma: null })).not.toBeNull();
  expect(compileAsync).not.toHaveBeenCalled();
});
