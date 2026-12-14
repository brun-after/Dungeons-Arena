import { Container, Graphics, MeshPlane } from 'pixi.js';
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

// 13/12/2026 (D-226): sem a textura quadrada; a mancha do elemento tem contorno próprio e a vida dele por cima.
it('o campo é uma mancha com contorno próprio, os detalhes ficam nela e tudo some no fim', () => {
  const pai = new Container();
  const pisos = new PisosDosCampos(pai);
  const campo: CampoTatico = { id: 289, tipo: 'veneno', habilidadeId: 'campo_veneno', donoId: 'j', equipe: 'herois',
    x: 22, y: 18, raio: 1, ateTick: 810, proximoPulso: 460, intervaloTicks: 60, efeito: null };
  try {
    for (const visao of ['iso','cima'] as const) for (const reduzido of [false,true]) {
      const proj = criarProjecao(visao, 50, 50);
      pisos.desenhar([campo], 450, 2147, proj, reduzido, reduzido);
      const camada = pai.children[0];
      expect(camada?.children.some(c => c instanceof MeshPlane)).toBe(false);
      const [base, detalhes] = (camada?.children ?? []).filter((c): c is Graphics => c instanceof Graphics);
      if (!base || !detalhes) throw Error('Mancha ou bolhas ausentes');
      const cantos = [[-1, -1], [2, -1], [2, 2], [-1, 2]].map(([dx = 0, dy = 0]) => proj.projetar((campo.x + dx)*CELULA_PX, (campo.y + dy)*CELULA_PX));
      const xs = cantos.map(p => p.x), ys = cantos.map(p => p.y);
      const mancha = base.getLocalBounds(), bolhas = detalhes.getLocalBounds();
      // A mancha fica dentro do quadrado da área e ocupa mais da metade dele.
      expect(mancha.minX).toBeGreaterThanOrEqual(Math.min(...xs) - 2);
      expect(mancha.maxX).toBeLessThanOrEqual(Math.max(...xs) + 2);
      expect(mancha.minY).toBeGreaterThanOrEqual(Math.min(...ys) - 2);
      expect(mancha.maxY).toBeLessThanOrEqual(Math.max(...ys) + 2);
      expect(mancha.width).toBeGreaterThan((Math.max(...xs) - Math.min(...xs)) / 2);
      expect(bolhas.minX).toBeGreaterThanOrEqual(mancha.minX - 5);
      expect(bolhas.maxX).toBeLessThanOrEqual(mancha.maxX + 5);
      expect(bolhas.maxY).toBeLessThanOrEqual(mancha.maxY + 5);
    }
    pisos.desenhar([campo], campo.ateTick, 5300, criarProjecao('cima',50,50), false, false);
    expect(pai.getLocalBounds().width).toBe(0);
  } finally {
    pisos.destruir();
  }
});

it('três grãos da Semeadura no mesmo alvo deixam um chão em chamas, e grãos de outra célula deixam outro', () => {
  const chao = new Graphics(), ar = new Graphics();
  const particulas = { noChao: (x: number, y: number) => ({ x: x*CELULA_PX, y: y*CELULA_PX }) } as unknown as SistemaParticulas;
  const relevo = criarProjecao('iso', 24, 24, () => 19);
  const entrega = new ChaoDaEntrega({ chao, ar, particulas, projecao: () => relevo });
  const solo: Solo = { id: 1, acaoId: 4, donoId: 'j', equipeDono: 'herois', habilidadeId: 'fragmentos_fogo', chave: 'fragmentos_fogo',
    x: 8, y: 4, raio: 1, dirX: 1, dirY: 0, pulsosRestantes: 3, pulsados: 1, proximoTick: 140,
    saltos: 0, persegueAteTick: 0, bonusAtributo: 1, carisma: 1, multRolagem: 1, potencia: 1, multDano: 1, multCura: 1, entrega: 'marca' };
  const retangulo = vi.spyOn(chao, 'rect');
  try {
    const desenhar = (s: Solo) => { entrega.desenhar(s, 'fogo', 0xfb7b39, 1900); };
    desenhar(solo);
    const base = chao.context.instructions.length, detalhes = ar.context.instructions.length;
    expect(retangulo).not.toHaveBeenCalled();
    const plano = centroNoChao(relevo, solo.x, solo.y), limite = chao.getLocalBounds();
    expect(Math.abs((limite.minX+limite.maxX)/2 - plano.x)).toBeLessThan(CELULA_PX * 0.25);
    expect(Math.abs((limite.minY+limite.maxY)/2 - plano.y)).toBeLessThan(CELULA_PX * 0.25);
    expect(base).toBeGreaterThan(0);
    expect(detalhes).toBeGreaterThan(0);
    desenhar({ ...solo, id: 2 }); desenhar({ ...solo, id: 3 });
    expect(chao.context.instructions).toHaveLength(base);
    expect(ar.context.instructions).toHaveLength(detalhes);
    desenhar({ ...solo, id: 4, x: 10 });
    expect(chao.context.instructions.length).toBeGreaterThan(base);
    entrega.limpar(new Set([2,3,4])); chao.clear(); ar.clear();
    desenhar({ ...solo, id: 2 });
    expect(chao.context.instructions).toHaveLength(base);
  } finally {
    entrega.destruir(); chao.destroy(); ar.destroy(); retangulo.mockRestore();
  }
});
