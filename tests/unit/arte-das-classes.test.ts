import { describe, expect, it, vi } from 'vitest';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { criarEstado } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import type { EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import type { DiretorVfx } from '../../src/render/vfx/diretor';
import { CLASSES_VFX } from '../../src/render/vfx/familias/classes';
import type { AreaVfx, CenaVfx } from '../../src/render/vfx/cena';
import { ligarResultadosDeClasse } from '../../src/render/vfx/resultados-classes';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

describe('animações das habilidades de classe', () => {
  // Marco 61 (12/12/2026, D-223): cada forma do Druida tem o gesto dela, e cada golpe do animal o seu.
  it.each(['falcao', 'lobo', 'urso', 'sapo', 'tatu', 'revoada', 'cervo'])('a forma %s compila o gesto da entrada e o dos três golpes', (animal) => {
    expect(resolverHabilidade(ctx, `forma_${animal}`)?.visual?.assinatura).toBe(`forma_${animal}`);
    for (const n of [1, 2, 3]) expect(resolverHabilidade(ctx, `fera_${animal}_${n}`)?.visual?.assinatura).toBe(`fera_${animal}_${n}`);
  });

  it('a chegada do Cataclismo marca exatamente as células resolvidas, inclusive sem vítimas', () => {
    const estado = criarEstado({ semente: 1, faseId: ctx.fase.id });
    const bus = new Barramento<EventosDaSimulacao>();
    const marca = vi.fn<CenaVfx['marca']>();
    const tocar = vi.fn();
    const cena = { marca, tocar } as unknown as CenaVfx;
    const diretor = { area: (nome: string, a: AreaVfx) => {
      expect(nome).toBe('cataclismo');
      CLASSES_VFX.cataclismo.naArea(cena, a);
    } } as unknown as DiretorVfx;
    ligarResultadosDeClasse(bus, () => estado, diretor, chave => CONTEUDO.habilidades.get(chave), () => null);
    const mira = { x: 4, y: 3 };
    const celulas = [mira, { x: 4, y: 2 }];
    bus.emitir('faseLancada', { t: 'faseLancada', tick: 60, acaoId: 2, fonteId: 'j', habilidadeId: 'sobrecarga_arcana',
      chave: 'sobrecarga_arcana', origem: mira, mira, celulas });
    expect(marca.mock.calls.map(([, x, y]) => ({ x, y }))).toEqual(celulas);
    expect(tocar).toHaveBeenCalled();
  });

  it('a lâmina de execução aparece só no golpe fatal confirmado pelo efeito', () => {
    const estado = criarEstado({ semente: 1, faseId: ctx.fase.id });
    const bus = new Barramento<EventosDaSimulacao>();
    const tocar = vi.fn();
    const diretor = { cena: () => ({ tocar, tela: (p: object) => p }) } as unknown as DiretorVfx;
    ligarResultadosDeClasse(bus, () => estado, diretor, chave => CONTEUDO.habilidades.get(chave), id => ({ x: id === 'j' ? 2 : 3, y: 2 }));
    const ev = { t: 'efeitoResultado', tick: 1, origemId: 'j', alvoId: 'a', tipo: 'executar', dano: 1, cura: 0, mana: 0 } as const;
    bus.emitir('efeitoResultado', ev);
    expect(tocar).not.toHaveBeenCalled();
    bus.emitir('efeitoResultado', { ...ev, executou: true });
    expect(tocar).toHaveBeenCalled();
  });
});
