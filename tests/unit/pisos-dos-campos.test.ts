import { Container, Graphics, MeshPlane, Texture } from 'pixi.js';
import { expect, it, vi } from 'vitest';
import type { CampoTatico } from '../../src/combat/estado-tatico';
import { construirEfeito, REGISTRO_EFEITOS } from '../../src/combat/registro-efeitos';
import type { Solo } from '../../src/combat/solos';
import { criarEstado } from '../../src/core/estado';
import { CELULA_PX } from '../../src/render/camera-calculo';
import { ChaoDaEntrega } from '../../src/render/chao-da-entrega';
import { CamadaFluxo } from '../../src/render/fluxo';
import type { SistemaParticulas } from '../../src/render/particulas';
import { PisosDosCampos } from '../../src/render/pisos-dos-campos';
import { centroNoChao, criarProjecao } from '../../src/render/projecao';
import * as pintura from '../../src/render/superficie-magica';

it('o rastro sem partículas deixa carvão ou gotas dentro da célula e some na expiração', () => {
  const estado = criarEstado({ semente: 4, faseId: 'ensaio' });
  estado.rastros.push({ x: 9, y: 7, donoId: 'm', equipeDono: 'a', tipo: 'rastro_dano', valor: 3, interno: null, ateTick: 42, atingidos: [] });
  const pai = new Container();
  let particulas = false;
  const fluxo = new CamadaFluxo(pai, () => particulas);
  const g = pai.children[0];
  if (!(g instanceof Graphics)) throw Error('Camada de fluxo ausente');
  try {
    const retangulo = vi.spyOn(g, 'rect'), carvao = vi.spyOn(g, 'poly'), pigmento = vi.spyOn(g, 'fill');
    fluxo.desenhar(estado, 'm');
    expect(carvao).toHaveBeenCalledTimes(3);
    expect(retangulo).not.toHaveBeenCalled();
    const {x,y} = centroNoChao(undefined,9,7), limites = g.getLocalBounds();
    expect(limites.minX).toBeGreaterThan(x-CELULA_PX/2);
    expect(limites.maxX).toBeLessThan(x+CELULA_PX/2);
    expect(limites.minY).toBeGreaterThan(y-CELULA_PX/2);
    expect(limites.maxY).toBeLessThan(y+CELULA_PX/2);
    const rastro = estado.rastros[0];
    if (!rastro) throw Error('Rastro do ensaio ausente');
    rastro.tipo = 'rastro_efeito'; rastro.interno = construirEfeito('envenenado');
    fluxo.desenhar(estado, 'm');
    const veneno = Number.parseInt(REGISTRO_EFEITOS.envenenado.cor.slice(1),16);
    expect(pigmento).toHaveBeenCalledWith(expect.objectContaining({ color: veneno }));
    particulas = true; fluxo.desenhar(estado, 'm');
    expect(g.context.instructions).toHaveLength(0);
    particulas = false; estado.tick = rastro.ateTick; fluxo.desenhar(estado, 'm');
    expect(g.context.instructions).toHaveLength(0);
  } finally { fluxo.destruir(); pai.destroy(); }
});

it('a película cobre o alcance real e cada reflexo começa dentro da poça mesmo longe da origem do mapa', () => {
  const pintar = vi.spyOn(pintura, 'texturaDoCampo').mockImplementation(() => new Texture());
  const pai = new Container();
  const pisos = new PisosDosCampos(pai);
  const campo: CampoTatico = { id: 289, tipo: 'veneno', habilidadeId: 'campo_veneno', donoId: 'j', equipe: 'herois',
    x: 22, y: 18, raio: 1, ateTick: 810, proximoPulso: 460, intervaloTicks: 60, efeito: null };
  try {
    for (const visao of ['iso','cima'] as const) for (const reduzido of [false,true]) {
      const proj = criarProjecao(visao, 50, 50);
      pisos.desenhar([campo], 450, 2147, proj, reduzido, reduzido);
      const camada = pai.children[0];
      const malha = camada?.children.find(c => c instanceof MeshPlane);
      const bolhas = camada?.children.find(c => c instanceof Graphics);
      if (!malha || !bolhas) throw Error('Superfície ou bolhas ausentes');
      const diagonal = proj.projetar((campo.x + 2)*CELULA_PX, (campo.y + 2)*CELULA_PX);
      const buffer = malha.geometry.getAttribute('aPosition').buffer.data;
      expect(buffer[buffer.length-2]).toBeCloseTo(diagonal.x, 2);
      expect(buffer[buffer.length-1]).toBeCloseTo(diagonal.y, 2);
      const piso = malha.getLocalBounds(), detalhe = bolhas.getLocalBounds();
      expect(detalhe.minX).toBeGreaterThanOrEqual(piso.minX - 5);
      expect(detalhe.minY).toBeGreaterThanOrEqual(piso.minY - 5);
      expect(detalhe.maxX).toBeLessThanOrEqual(piso.maxX + 5);
      expect(detalhe.maxY).toBeLessThanOrEqual(piso.maxY + 5);
    }
    expect(pintar).toHaveBeenCalledTimes(1);
    pisos.desenhar([campo], campo.ateTick, 5300, criarProjecao('cima',50,50), false, false);
    expect(pai.children[0]?.children).toHaveLength(1);
    expect(pai.getLocalBounds().width).toBe(0);
  } finally {
    pisos.destruir();
    pintar.mockRestore();
  }
});

it('três grãos da Semeadura no mesmo alvo deixam um leito de carvão, e grãos de outra célula deixam outro', () => {
  const textura = new Texture();
  const pintar = vi.spyOn(pintura, 'texturaDoCampo').mockReturnValue(textura);
  const chao = new Graphics(), ar = new Graphics();
  const particulas = { noChao: (x: number, y: number) => ({ x: x*CELULA_PX, y: y*CELULA_PX }) } as unknown as SistemaParticulas;
  const relevo = criarProjecao('iso', 24, 24, () => 19);
  const entrega = new ChaoDaEntrega({ chao, ar, particulas, projecao: () => relevo });
  const solo: Solo = { id: 1, acaoId: 4, donoId: 'j', equipeDono: 'herois', habilidadeId: 'fragmentos_fogo', chave: 'fragmentos_fogo',
    x: 8, y: 4, raio: 1, dirX: 1, dirY: 0, pulsosRestantes: 3, pulsados: 1, proximoTick: 140,
    saltos: 0, persegueAteTick: 0, bonusAtributo: 1, carisma: 1, multRolagem: 1, potencia: 1, multDano: 1, multCura: 1, entrega: 'marca' };
  try {
    const desenhar = (s: Solo) => { entrega.desenhar(s, 'fogo', 0xfb7b39, 1900); };
    desenhar(solo);
    const detalhes = ar.context.instructions.length;
    expect(chao.context.instructions).toHaveLength(1);
    const plano = centroNoChao(relevo, solo.x, solo.y), limite = chao.getLocalBounds();
    expect((limite.minX+limite.maxX)/2).toBeCloseTo(plano.x);
    expect((limite.minY+limite.maxY)/2).toBeCloseTo(plano.y);
    expect(detalhes).toBeGreaterThan(0);
    desenhar({ ...solo, id: 2 }); desenhar({ ...solo, id: 3 });
    expect(chao.context.instructions).toHaveLength(1);
    expect(ar.context.instructions).toHaveLength(detalhes);
    desenhar({ ...solo, id: 4, x: 10 });
    expect(chao.context.instructions).toHaveLength(2);
    entrega.limpar(new Set([2,3,4])); chao.clear(); ar.clear();
    desenhar({ ...solo, id: 2 });
    expect(chao.context.instructions).toHaveLength(1);
    expect(pintar).toHaveBeenCalledExactlyOnceWith('brasas');
  } finally {
    entrega.destruir(); chao.destroy(); ar.destroy(); pintar.mockRestore();
  }
});
