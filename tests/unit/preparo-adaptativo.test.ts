import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarEntidade } from '../../src/entities/entidade';
import { anteciparCorpo } from '../../src/render/antecipar-corpo';
import { PERFIS_PREPARO, PreparoAdaptativo } from '../../src/render/cena3d/preparo-adaptativo';

describe('antecipação 3D fora da tela', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('respeita os quatro níveis e os degraus de economia sem confundir o limite de 30 fps com lentidão', () => {
    const p = new PreparoAdaptativo();
    for (let i = 0; i < 60; i++) p.atualizar('alto', 0, 30, 34);
    const niveis = ['minimo','baixo','medio','alto'] as const;
    expect(niveis.map(n => p.atualizar(n, 0, 30, 34).raio)).toEqual([12,16,21,26]);
    expect(p.atualizar('baixo', 1, 60, 16)).toEqual(PERFIS_PREPARO.minimo);
    expect(p.atualizar('baixo', 2, 30, 34).raio).toBe(0);
    expect(p.atualizar('alto', 0, 60, 3000)).toEqual(PERFIS_PREPARO.alto);
  });

  it('reduz a carga após lentidão sustentada ou pico e só retoma com estabilidade', () => {
    const p = new PreparoAdaptativo();
    const passo = (dt: number) => p.atualizar('alto', 0, 60, dt);
    expect(passo(26).raio).toBe(26);
    passo(26);
    expect(passo(26)).toMatchObject({ raio:0, simultaneos:1 });
    for (let i = 0; i < 124; i++) expect(passo(16).raio).toBe(0);
    expect(passo(16).raio).toBe(26);
    expect(passo(100).raio).toBe(0);
  });

  it('evita consultar modelos comuns distantes e ainda prepara o corpo do chefe próximo sob carga', () => {
    vi.stubGlobal('location', { search: '' });
    const perfilPreparo = new PreparoAdaptativo().atualizar('baixo', 0, 60, 100);
    const vivos = { perfilPreparo, conhecer: vi.fn(() => true), pedir: vi.fn(() => null),
      desenhar: vi.fn(), suporta: () => true };
    const e = criarEntidade({id:'a', tipo:'inimigo', x:16, y:0});
    const modelo = vi.fn(() => 'goblin');
    const antecipar = () => { anteciparCorpo(vivos, e, modelo, {px:0, py:0}, 1); };
    antecipar();
    expect(modelo).not.toHaveBeenCalled();
    e.arquetipo = 'boss';
    antecipar();
    expect(vivos.pedir).toHaveBeenCalledWith(expect.objectContaining({id:'a'}), expect.objectContaining({foraDaVista:true}));
    e.morto = true;
    antecipar();
    expect(modelo).toHaveBeenCalledTimes(1);
  });
});
