import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fundirPecas } from '../../src/render/vivos/fundir-pecas';
import { Liquidos, montarRetorta, VIDRO_ALQUIMICO } from '../../src/render/vivos/retorta-viva';
import { montarOmbreira, chaveDaOmbreira } from '../../src/render/vivos/ombreira-no-braco';
import { TINTA } from '../../src/render/vfx/ultimates/retorta-visual';

function esqueleto() {
  const ossos = new Map<string, THREE.Bone>();
  for (const [nome, x, y] of [
    ['pelvis',0,0.89], ['spine_03',0,1.34], ['neck_01',0,1.46], ['upperarm_r',-0.2,1.3],
    ['lowerarm_r',-0.23,1.04], ['hand_r',-0.24,0.78], ['middle_01_r',-0.24,0.69],
  ] as const) {
    const osso = new THREE.Bone();
    osso.name = nome;
    osso.position.set(x,y,0);
    osso.updateMatrixWorld(true);
    ossos.set(nome,osso);
  }
  return ossos;
}

describe('Manopla e Retorta no personagem vivo', () => {
  it.each([['ombreira',0],['ombreiraoricalco',5]] as const)('veste a %s e funde o vidro preservando os ossos e os canais', (modelo, grau) => {
    const ossos = esqueleto();
    const arma = montarOmbreira(ossos,chaveDaOmbreira(modelo,grau));
    expect(arma?.extras.map(x => x.parent?.name)).toContain('hand_r');
    const extras = [...(arma?.extras ?? []), ...montarRetorta(ossos).extras];
    const nomes = Array.from(ossos.keys());
    const malhas = fundirPecas(extras, nomes, new THREE.Matrix4());
    const liquidos = malhas.filter(m => m.material === VIDRO_ALQUIMICO);
    expect(liquidos).toHaveLength(1);
    const g = liquidos[0]?.geometria;
    if (!g) throw new Error('Vidro sem geometria');
    const uv = g.getAttribute('uv');
    const si = g.getAttribute('skinIndex');
    expect(new Set(Array.from({length: uv.count},(_,i) => uv.getX(i)))).toEqual(new Set([0.125,0.375,0.625,0.875]));
    expect(new Set(Array.from({length: si.count},(_,i) => nomes[si.getX(i)]))).toEqual(new Set(['lowerarm_r','spine_03']));
  });

  it('separa os jogadores e só reenvia o mapa se a cor ou o nível visível mudar', () => {
    const ator = new Liquidos(), outro = new Liquidos();
    const mapa = ator.material.map;
    if (!(mapa instanceof THREE.DataTexture)) throw new Error('Mapa de reagentes ausente');
    expect(outro.material.map).not.toBe(mapa);
    const dados = mapa.image.data;
    if (!dados) throw new Error('Textura de reagentes vazia');
    const cor = (canal: number,y: number) => {
      const i = (4*y+canal)*4;
      return ((dados[i] ?? 0) << 16) + ((dados[i+1] ?? 0) << 8) + (dados[i+2] ?? 0);
    };
    const preparo = { a:'resina', b:'eter' } as const;
    ator.atualizar({preparo,pressao:50});
    expect(cor(0,8)).toBe(TINTA.resina);
    expect(cor(1,8)).toBe(TINTA.eter);
    expect(cor(2,8)).toBe(TINTA.resina);
    expect(cor(2,26)).toBe(TINTA.eter);
    expect(cor(2,50)).not.toBe(TINTA.eter);
    const versao = mapa.version;
    ator.atualizar({preparo,pressao:50});
    expect(mapa.version).toBe(versao);
    ator.atualizar({preparo,pressao:90});
    expect(cor(2,50)).toBe(TINTA.eter);
    const alerta = cor(3,0);
    ator.atualizar({pressao:0,rupturaAte:135});
    expect(cor(3,0)).not.toBe(alerta);
    expect(cor(2,50)).toBe(cor(2,0));
    const soltar = vi.spyOn(mapa,'dispose');
    ator.material.dispose();
    expect(soltar).toHaveBeenCalledOnce();
    outro.material.dispose();
  });
});
