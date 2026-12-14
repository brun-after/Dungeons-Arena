// 14/12/2026 (D-229): o calendário de cada cidade (mundo/calendario-vilas.ts) e os portões por vila (world/refugio.ts).

import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO, type ContextoSimulacao } from '../../src/core/contexto';
import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { calendarioDasVilas, defasagensDasVilas, diasParaAbrir, proximasAberturas } from '../../src/mundo/calendario-vilas';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { portoesFechados, vilaFechada } from '../../src/world/refugio';
import { CONTEUDO } from '../apoio/fases';

const REINO = reinoDoConteudo(CONTEUDO);
const CICLO = BALANCE_PADRAO.mundo.ciclo;
const CAL = BALANCE_PADRAO.mundo.calendarioVilas;
const DIA = duracaoDoCiclo(CICLO);
const vilas = REINO.regioes.filter((r) => r.vila).map((r) => r.id);

describe('calendário das cidades', () => {
  it('dá a cada vila um dia, sem repetir dentro do mesmo território', () => {
    const def = defasagensDasVilas(REINO, CAL);
    expect([...def.keys()].sort()).toEqual([...vilas].sort());
    for (const territorio of REINO.territorios ?? [REINO]) {
      const dias = territorio.regioes.filter((r) => r.vila).map((r) => def.get(r.id));
      expect(new Set(dias).size).toBe(dias.length);
    }
    expect(def.get('vila_do_centro')).toBe(0);
    expect(def.get('encosta_do_leste')).toBe(5);
  });

  it('abre cada vila um dia por período, e em dias diferentes uma da outra', () => {
    const abertasPorDia = Array.from({ length: CAL.periodoDias }, (_, d) => calendarioDasVilas(d * DIA + 1, REINO, CICLO, CAL).abertas);
    for (const id of vilas) expect(abertasPorDia.filter((a) => a.includes(id))).toHaveLength(CAL.diasAbertos);
    expect(abertasPorDia[0]).toContain('vila_do_centro');
    expect(abertasPorDia[0]).not.toContain('encosta_do_leste');
    expect(abertasPorDia[5]).toContain('encosta_do_leste');
    // Mais dias com alguma cidade aberta do que o calendário único (1 em 11).
    expect(abertasPorDia.filter((a) => a.length > 0).length).toBeGreaterThan(1);
    const c = calendarioDasVilas(2 * DIA + 1, REINO, CICLO, CAL);
    expect([...c.abertas, ...c.fechadas].sort()).toEqual([...vilas].sort());
    expect(c.amanhecer).toBe(3 * DIA);
  });

  it('conta os dias até abrir e ordena as próximas aberturas', () => {
    expect(diasParaAbrir(5, 0, CAL)).toBe(5);
    expect(diasParaAbrir(5, 5, CAL)).toBe(0);
    expect(diasParaAbrir(5, 6, CAL)).toBe(CAL.periodoDias - 1);
    const lista = proximasAberturas(1, REINO, CICLO, CAL);
    expect(lista[0]).toEqual({ regiao: 'vila_do_centro', emDias: 0 });
    expect(lista.map((a) => a.emDias)).toEqual([...lista.map((a) => a.emDias)].sort((a, b) => a - b));
  });

  it('fecha os portões só da vila do dia; fora do Mundo vale a noite', () => {
    const modo = { vilasFechadas: ['encosta_do_leste'] };
    const ctx = { balance: BALANCE_PADRAO, modo } as unknown as Pick<ContextoSimulacao, 'balance' | 'modo'>;
    expect(portoesFechados(ctx, { x: 0, y: 0, raio: 5, vila: true, regiao: 'encosta_do_leste' })).toBe(true);
    expect(portoesFechados(ctx, { x: 0, y: 0, raio: 5, vila: true, regiao: 'vila_do_centro' })).toBe(false);
    expect(vilaFechada(ctx, 'encosta_do_leste')).toBe(true);
    expect(vilaFechada(ctx, 'vila_do_centro')).toBe(false);
    const fora = { balance: BALANCE_PADRAO, modo: { noite: 1 } } as unknown as Pick<ContextoSimulacao, 'balance' | 'modo'>;
    expect(portoesFechados(fora, { x: 0, y: 0, raio: 5, vila: true })).toBe(true);
    expect(vilaFechada(fora, 'vila_do_centro')).toBe(false);
  });
});
