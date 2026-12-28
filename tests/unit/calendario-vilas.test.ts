import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO, type ContextoSimulacao } from '../../src/core/contexto';
import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { concederPasse, entradaVila, vilaResponsavel } from '../../src/mundo/reputacao';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { portoesFechados, vilaFechada } from '../../src/world/refugio';
import { CONTEUDO } from '../apoio/fases';

const REINO = reinoDoConteudo(CONTEUDO);
const CICLO = BALANCE_PADRAO.mundo.ciclo;
const DIA = duracaoDoCiclo(CICLO);
const leste = 'encosta_do_leste';
function nova() {
  const f = fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'guerreiro', 'Ada', 'teste');
  if (!f) throw Error('ficha ausente');
  return f;
}

describe('acesso às cidades', () => {
  it('abre só a central em qualquer fase e desconta apenas as entregas locais', () => {
    const f = nova();
    const preco = (r: string, agora = 0) => entradaVila(REINO, r, f, agora, BALANCE_PADRAO.mundo).ouro;
    for (let i = 0; i < 48; i++) expect(preco(REINO.inicio, DIA * i / 4)).toBe(0);
    for (const [n, ouro] of [50, 40, 30, 20, 10, 0, 0].entries()) {
      f.reputacao = { [leste]: n };
      expect(preco(leste)).toBe(ouro);
      expect(preco('eclipse_baluarte')).toBe(50);
    }
  });

  it('preserva o passe ao recarregar e vence após 365 ciclos completos, no reino certo', () => {
    const f = nova(), inicio = 123456;
    f.reputacao = { eclipse_baluarte: 3 };
    concederPasse(f, 'reino_eclipse', inicio, CICLO);
    const salva = lerFichaDoMundo(JSON.parse(JSON.stringify(f)), REINO);
    if (!salva) throw Error('não recarregou');
    const fim = inicio + 365 * DIA;
    const preco = (r: string, agora: number) => entradaVila(REINO, r, salva, agora, BALANCE_PADRAO.mundo).ouro;
    for (const r of REINO.regioes.filter(r => r.vila && r.id.startsWith('eclipse_'))) expect(preco(r.id, fim - 1)).toBe(0);
    expect(preco(leste, inicio)).toBe(50);
    expect(preco('eclipse_baluarte', fim)).toBe(20);
    expect(preco('eclipse_geleiras', fim)).toBe(50);
  });

  it('cada região de PvP livre afeta só uma vila do próprio território e respeita o passe', () => {
    for (const r of REINO.regioes.filter(r => REINO.perigos[r.perigo].pvp)) {
      const vila = vilaResponsavel(REINO, r.id);
      expect(vila, r.id).toBeDefined();
      if (!vila) throw Error(r.nome);
      expect(vila.startsWith('eclipse_')).toBe(r.id.startsWith('eclipse_'));
      const f = nova();
      f.reputacao = { [vila]: 5 };
      f.penalidadesNpc = { [r.id]: 1 };
      const preco = (agora: number) => entradaVila(REINO, vila, f, agora, BALANCE_PADRAO.mundo).ouro;
      expect(preco(0)).toBe(10);
      concederPasse(f, r.id.startsWith('eclipse_') ? 'reino_eclipse' : 'reino_central', 0, CICLO);
      expect(preco(1)).toBe(0);
      expect(preco(365 * DIA)).toBe(10);
    }
  });

  it('fecha os portões só da vila com taxa; fora do Mundo vale a noite', () => {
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
