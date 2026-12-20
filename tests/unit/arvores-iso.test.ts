import { Assets, Container, Sprite, Texture } from 'pixi.js';
import { afterEach, expect, it, vi } from 'vitest';
import CATALOGO from '../../src/assets/cenario/catalogo.json';
import { criarEstado } from '../../src/core/estado';
import type { ArvoreViva } from '../../src/entities/arvore';
import { criarEntidade, posicaoNoPasso } from '../../src/entities/entidade';
import { ArvoresNaCena } from '../../src/render/arvores-iso';
import { criarCenarioIso, itensDoCenario } from '../../src/render/cenario-iso';
import { criarProjecao } from '../../src/render/projecao';
import { CamadaEntidades } from '../../src/render/sprites';
import { marcadorDaEntidade } from '../../src/ui/minimapa';
import { OBSTACULO } from '../../src/world/geografia';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function preparar(cena3d = false) {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  const imagens: { load: (url: string) => Promise<Texture> } = Assets;
  const carregar = vi.spyOn(imagens, 'load').mockResolvedValue(Texture.WHITE);
  const f = faseDeTexto(SALA_ABERTA);
  const obstaculos = new Uint8Array(f.largura * f.altura);
  obstaculos[4 * f.largura + 4] = OBSTACULO.arvore;
  const ctx = contexto({ ...f, obstaculos });
  const visual = itensDoCenario(ctx.fase)[0];
  if (!visual) throw new Error('Faltou a árvore do talhão');
  const estado = criarEstado({ semente: 5, faseId: f.id });
  const e = criarEntidade({ tipo: 'inimigo', id: 'figueira', x: 4, y: 4 });
  const arvore: ArvoreViva = { tipo: 'raivosa', modo: 'dormindo', visual, proximoTick: 75, expiraTick: 1000 };
  e.arvore = arvore;
  estado.entidades.push(e);
  const palco = { entidades: new Container(), terreno: new Container(), rotulos: new Container() };
  const proj = criarProjecao('iso', f.largura, f.altura, () => 13);
  const camada = new CamadaEntidades(palco.entidades, {
    idLocal: 'eu', rotulos: palco.rotulos, projecao: () => proj, reduzido: () => false, arvores: new ArvoresNaCena(palco, cena3d),
  });
  const quadro = (tick: number) => {
    estado.tick = tick;
    camada.desenhar(estado, ctx, posicaoNoPasso, 0, tick * 1000 / 60);
  };
  return { palco, estado, e, arvore, visual, camada, proj, quadro, ctx, carregar };
}

it('adormecida usa o WebP, âncora, porte, elevação e sombra da árvore da mesma célula, sem placa ou marca', async () => {
  const { palco, ctx, proj, quadro, carregar, visual, e, estado, camada } = preparar();
  const base = new Container(), chao = new Container();
  const cenario = criarCenarioIso(base, chao, ctx.fase, proj);
  cenario?.atualizar([0, 0, 800, 800]);
  quadro(0);
  await Promise.resolve();
  const comum = base.children[0], viva = palco.entidades.children[0];
  const imagem = viva?.getChildByLabel(visual.nome, true);
  if (!viva || !(imagem instanceof Sprite) || !(comum instanceof Sprite)) throw new Error('Faltou o sprite');
  expect(carregar).toHaveBeenCalledTimes(2);
  expect(carregar.mock.calls[0]?.[0]).toBe(carregar.mock.calls[1]?.[0]);
  expect(imagem.visible).toBe(true);
  expect(imagem.texture).toBe(comum.texture);
  expect(imagem.anchor.x).toEqual(CATALOGO[visual.nome].ancoraX / CATALOGO[visual.nome].largura);
  expect(imagem.anchor.y).toEqual(comum.anchor.y);
  expect([viva.x, viva.y, viva.zIndex, viva.scale.x]).toEqual([comum.x, comum.y, comum.zIndex, comum.scale.x]);
  expect(palco.terreno.children[0]?.width).toEqual(chao.children[0]?.children[0]?.width);
  expect(palco.rotulos.children).toHaveLength(0);
  expect(marcadorDaEntidade(ctx, 'eu', e, undefined, estado)).toBeNull();
  expect(viva.getChildByLabel('rosto-raivosa', true)).toBeNull();
  cenario?.destruir();
  camada.destruir();
});

it.each(['raivosa', 'pacifica', 'cacadora', 'fujona'] as const)('%s mantém o exemplar ao andar e se disfarça de novo', async tipo => {
  const { palco, quadro, estado, arvore, visual, e } = preparar();
  arvore.tipo = tipo;
  quadro(0);
  await Promise.resolve();
  const viva = palco.entidades.children[0];
  if (!viva) throw new Error('Faltou a árvore');
  const imagem = viva.getChildByLabel(visual.nome, true);
  const antes = viva.x;
  e.x = e.px = 5;
  arvore.modo = tipo === 'fujona' ? 'fugindo' : 'andando';
  quadro(15);
  expect(viva.x).toBeGreaterThan(antes);
  const rosto = viva.getChildByLabel('rosto-' + tipo, true);
  expect(rosto?.visible).toBe(true);
  expect(!!viva.getChildByLabel('raízes', true)).toBe(tipo !== 'fujona');
  expect(!!viva.getChildByLabel('braço', true)).toBe(tipo === 'fujona');
  expect(!!viva.getChildByLabel('perna', true)).toBe(tipo === 'fujona');
  arvore.modo = 'dormindo';
  quadro(30);
  expect(rosto?.visible).toBe(false);
  expect(viva.getChildByLabel(visual.nome, true)).toBe(imagem);
  expect(imagem?.parent?.rotation).toBeCloseTo(0);
  expect(imagem?.parent?.y).toBeCloseTo(0);
  estado.entidades.length = 0;
  quadro(31);
  expect(viva.destroyed).toBe(true);
  expect(palco.terreno.children).toHaveLength(0);
});

it('no 3D não pede sprite nem deixa silhueta ou indicador no Pixi', () => {
  const { palco, carregar, quadro, arvore, camada } = preparar(true);
  quadro(0);
  expect(palco.rotulos.children).toHaveLength(0);
  arvore.modo = 'perseguindo';
  quadro(15);
  expect(palco.rotulos.children).toHaveLength(1);
  expect(palco.entidades.children).toHaveLength(0);
  expect(carregar).not.toHaveBeenCalled();
  camada.destruir();
  expect(palco.rotulos.children).toHaveLength(0);
});
