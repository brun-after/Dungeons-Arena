// Marco 56 (27/11/2026, D-209): o que a tela mostra na troca pela escada: entrar desce (a torre sobe), trocar de andar
// segue o sentido do andar, sair volta, e o resto (regiões, o Mundo contínuo) não mostra nada.

import { describe, expect, it } from 'vitest';
import { atrasoDoPasso, descidaDaTroca, passosDoSorteio } from '../../src/ui/escada-tela';
import { CONTEUDO } from '../apoio/fases';

const reino = CONTEUDO.reinos.get('reino_central');

describe('a escada na tela', () => {
  it('desce ao entrar, segue o andar e sobe ao sair; a torre ao contrário', () => {
    if (!reino) throw new Error('reino ausente');
    const dim = CONTEUDO.dimensoes;
    // Marco 57 (D-211): a runa da dimensão que domina a dungeon; só ao entrar de fora ela é sorteada.
    const ignarea = dim.get('ignarea') ?? null;
    expect(descidaDaTroca(reino, 'mundo', 'masmorra:toca_dos_goblins', dim)).toEqual({ sentido: 'descer', texto: 'Descendo para Toca dos Goblins', dimensao: ignarea, sorteio: true });
    expect(descidaDaTroca(reino, 'masmorra:toca_dos_goblins', 'masmorra:toca_dos_goblins:2', dim)).toEqual({ sentido: 'descer', texto: 'Descendo ao andar 2 de Toca dos Goblins', dimensao: ignarea, sorteio: false });
    expect(descidaDaTroca(reino, 'masmorra:toca_dos_goblins:3', 'masmorra:toca_dos_goblins:2', dim)).toEqual({ sentido: 'subir', texto: 'Subindo ao andar 2 de Toca dos Goblins', dimensao: ignarea, sorteio: false });
    expect(descidaDaTroca(reino, 'masmorra:toca_dos_goblins:3', 'mundo', dim)).toEqual({ sentido: 'subir', texto: 'Saindo de Toca dos Goblins', dimensao: ignarea, sorteio: false });
    // Sem as dimensões (ou sem a da dungeon) não há runa nem sorteio.
    expect(descidaDaTroca(reino, 'mundo', 'masmorra:toca_dos_goblins')).toEqual({ sentido: 'descer', texto: 'Descendo para Toca dos Goblins', dimensao: null, sorteio: false });
    expect(descidaDaTroca(reino, 'regiao:vila_do_centro', 'masmorra:santuario_das_escamas')?.sentido).toBe('subir');
    expect(descidaDaTroca(reino, 'masmorra:santuario_das_escamas', 'masmorra:santuario_das_escamas:2')?.sentido).toBe('subir');
    expect(descidaDaTroca(reino, 'regiao:vila_do_centro', 'regiao:campos_do_oeste')).toBeNull();
    expect(descidaDaTroca(reino, 'mundo', 'mundo')).toBeNull();
  });

  it('o sorteio passa por todas as dimensões e para na certa, cada vez mais devagar', () => {
    for (let alvo = 0; alvo < 9; alvo++) {
      for (let inicio = 0; inicio < 9; inicio++) {
        const passos = passosDoSorteio(9, alvo, inicio);
        expect(passos.at(-1)).toBe(alvo);
        expect(new Set(passos).size).toBe(9);
        expect(passos.length).toBeGreaterThanOrEqual(15);
      }
    }
    const n = 19;
    const atrasos = Array.from({ length: n }, (_, i) => atrasoDoPasso(i, n));
    expect(atrasos[0]).toBeLessThan(60);
    expect(atrasos.at(-1)).toBeGreaterThan(200);
    for (let i = 1; i < n; i++) expect(atrasos[i]).toBeGreaterThan(atrasos[i - 1] ?? 0);
    // Do começo ao fim, nem curto nem longo demais para esperar.
    const total = atrasos.reduce((s2, v) => s2 + v, 0);
    expect(total).toBeGreaterThan(1200);
    expect(total).toBeLessThan(2800);
  });
});
