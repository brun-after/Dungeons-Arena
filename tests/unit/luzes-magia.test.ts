import { describe, expect, it } from 'vitest';
import { criarEstado, type Projetil } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import { alcancaVista } from '../../src/render/fontes-visiveis';
import { criarLuzesDeMagia, RASTROS } from '../../src/ui/luzes-magia';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function cena(n: number) {
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  for (let id = 0; id < n; id++) estado.projeteis.push({ id, x: 0, y: 0, chave: 'tiro' } as Projetil);
  const luzes = criarLuzesDeMagia(ctx, new Barramento(), () => estado, () => 0xff8822, 2.5);
  return { estado, luzes };
}

describe('luz refletida das skills', () => {
  it.each(['minimo', 'baixo', 'medio', 'alto'] as const)('%s conserva as pontas e limita apenas os rastros', nivel => {
    const { estado, luzes } = cena(180);
    for (const p of estado.projeteis) p.x = p.id * 2;
    expect(luzes.pontos(estado, 0, nivel)).toHaveLength(180);
    for (const p of estado.projeteis) p.y = 2;
    expect(luzes.pontos(estado, 16, nivel)).toHaveLength(180 + RASTROS[nivel].limite);
    estado.projeteis.length = 0;
    expect(luzes.pontos(estado, 320, nivel)).toHaveLength(0);
  });

  it('evita saturação com tiros sobrepostos e separa os que se afastam sem mover o projétil', () => {
    const { estado, luzes } = cena(36);
    const juntos = luzes.pontos(estado, 0);
    expect(juntos).toHaveLength(1);
    expect(juntos[0]).toMatchObject({ cor: 0xff8822, raio: 2.5 });
    expect(juntos[0]?.intensidade).toBeLessThanOrEqual(0.85);
    for (const p of estado.projeteis) if (p.id % 2) p.x = 2.3;
    expect(luzes.pontos(estado, 16).map(p => p.x)).toEqual([0, 2.3]);
    expect(estado.projeteis).toHaveLength(36);
  });

  it('uma rajada na mesma célula deixa espaço para outros rastros', () => {
    const { estado, luzes } = cena(180);
    const primeiro = estado.projeteis[0];
    if (primeiro) primeiro.x = 4;
    luzes.pontos(estado, 0, 'minimo');
    estado.projeteis.length = 0;
    expect(luzes.pontos(estado, 16, 'minimo').map(p => p.x)).toEqual([4, 0]);
  });

  it('sem iluminação não sobra rastro para reaparecer na troca da qualidade ou da hora', () => {
    const { estado, luzes } = cena(1);
    luzes.pontos(estado, 0);
    luzes.ativar(false);
    expect(luzes.pontos(estado, 10)).toEqual([]);
    luzes.ativar(true);
    estado.projeteis.length = 0;
    expect(luzes.pontos(estado, 20)).toEqual([]);
  });

  it('descarta por alcance e por vista, inclusive nos painéis da party', () => {
    expect(alcancaVista(-3, 3, 3, [0, 0, 10, 10])).toBe(true);
    expect(alcancaVista(15, 3, 3, [0, 0, 10, 10])).toBe(false);
    expect(alcancaVista(15, 3, 3, [10, 0, 20, 10])).toBe(true);
  });
});
