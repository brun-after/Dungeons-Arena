// 14/12/2026 (D-229): onde nasce quem entra no Mundo contínuo: a escolha da tela (a cidade do centro, a vila salva ou
// um acampamento) e o padrão quando a vila salva está de portões fechados.

import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { modoPorId } from '../../src/core/conteudo';
import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { fichaNova, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { montarMundoContinuo } from '../../src/mundo/mundo-continuo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { SalaMundoContinuo } from '../../src/mundo/sala-continua';
import { MODO_MUNDO } from '../../src/mundo/sala-mundo';
import { zonaEm } from '../../src/mundo/zonas';
import { CONTEUDO } from '../apoio/fases';

const REINO = reinoDoConteudo(CONTEUDO);
const MUNDO = montarMundoContinuo(CONTEUDO, REINO, modoPorId(CONTEUDO, MODO_MUNDO));
const DIA = duracaoDoCiclo(BALANCE_PADRAO.mundo.ciclo);

function ficha(agora: number): FichaDoMundo {
  const f = fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'guerreiro', 'Tester', 'pers-1');
  if (!f) throw new Error('sem ficha');
  f.acampamento = { regiao: 'encosta_do_leste', x: 30, y: 30, ateMs: agora + 3_600_000, acesoAteMs: 0, caixa: { itens: [], ouro: 0 } };
  return f;
}

describe('nascer no Mundo', () => {
  it('nasce onde a tela escolheu, e no padrão quando a escolha não vale', () => {
    const agora = DIA + 1; // dia 1: a Vila do Centro (dia 0) está fechada
    const s = new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { semente: 3, agora: () => agora });
    const f = ficha(agora);
    const noAcampamento = s.chegadaNoAtlas('encosta_do_leste', { x: 30, y: 30 });
    expect(s.chegadaInicial(f, 'acampamento:encosta_do_leste')).toEqual(noAcampamento);
    const centro = s.chegadaInicial(f, 'centro');
    expect(centro && zonaEm(MUNDO.zonas, centro.x, centro.y)).toBe(REINO.inicio);
    // A vila salva fechada hoje: sem escolha, o acampamento (como antes); escolhida, o portão sul dela.
    expect(s.chegadaInicial(f)).toEqual(noAcampamento);
    expect(s.chegadaInicial(f, 'vila')).toEqual(centro);
    expect(s.chegadaInicial(f, 'acampamento:nao_existe')).toEqual(noAcampamento);
  });

  it('com a vila salva aberta, o padrão é a vila', () => {
    const agora = 1; // dia 0: a Vila do Centro abre
    const s = new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { semente: 3, agora: () => agora });
    const f = ficha(agora);
    const vila = s.chegadaInicial(f);
    expect(vila && zonaEm(MUNDO.zonas, vila.x, vila.y)).toBe(REINO.inicio);
    expect(s.ctx.modo.vilasAbertas).toContain('vila_do_centro');
  });
});
