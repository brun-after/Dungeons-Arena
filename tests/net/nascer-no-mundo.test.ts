// 14/12/2026 (D-229): onde nasce quem entra no Mundo contínuo: a escolha da tela (a cidade do centro, a vila salva ou
// um acampamento) e o padrão quando a vila salva está de portões fechados.

import { ondeRenascer } from '../../src/mundo/renascer';
import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { modoPorId } from '../../src/core/conteudo';
import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { fichaNova, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { montarMundoContinuo } from '../../src/mundo/mundo-continuo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { resumoDosAcampamentos } from '../../src/mundo/resumo-acampamentos';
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
    const agora = DIA + 1;
    const s = new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { semente: 3, agora: () => agora });
    const f = ficha(agora);
    const noAcampamento = s.chegadaNoAtlas('encosta_do_leste', { x: 30, y: 30 });
    expect(s.chegadaInicial(f, 'acampamento:encosta_do_leste')).toEqual(noAcampamento);
    const centro = s.chegadaInicial(f, 'centro');
    expect(centro && zonaEm(MUNDO.zonas, centro.x, centro.y)).toBe(REINO.inicio);
    expect(s.chegadaInicial(f)).toEqual(centro);
    expect(s.chegadaInicial(f, 'vila')).toEqual(centro);
    f.vilaSalva = 'encosta_do_leste';
    expect(s.chegadaInicial(f)).toEqual(noAcampamento);
    const portao = s.chegadaInicial(f, 'vila');
    f.reputacao = { encosta_do_leste: 5 };
    expect(s.chegadaInicial(f, 'vila')).not.toEqual(portao);
    expect(s.chegadaInicial(f)).toEqual(s.chegadaInicial(f, 'vila'));
    f.reputacao = {};
    expect(s.chegadaInicial(f, 'acampamento:nao_existe')).toEqual(noAcampamento);
  });

  it('oferece e aceita os acampamentos mantidos depois do prazo, inclusive o da party na mesma região', () => {
    const agora = 1;
    const s = new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { semente: 3, agora: () => agora });
    const f = ficha(agora), dono = ficha(agora);
    const a = f.acampamento, b = dono.acampamento;
    if (!a || !b) throw new Error('sem acampamentos');
    a.ateMs = b.ateMs = agora;
    a.caixa.itens.push({ invId: 'i1', itemId: 'lenha', qtd: 1, ref: null });
    f.acampamentos = [{ ...a, regiao: 'campos_do_oeste', caixa: { itens: [], ouro: 0 } }];
    dono.personagem.bolsa.personagemId = 'pers-2';
    b.x = 40;
    b.compartilhado = { grupo: 'g', usuarios: [], bau: { itens: [], ouro: 0 },
      barracas: [{ dono: 'pers-1', nome: 'Tester', dx: 1, dy: 0 }] };
    f.barraca = { dono: 'pers-2', grupo: 'g', regiao: b.regiao, x: b.x, y: b.y };
    const host = { ficha: dono, jogador: 'AB12' };
    const destinos = () => resumoDosAcampamentos(f, agora, BALANCE_PADRAO, host);
    expect(destinos()).toMatchObject([
      { regiao: a.regiao, estado: 'ativo', itensNoBau: 1 },
      { regiao: b.regiao, estado: 'ativo', dono: { jogador: 'AB12' } },
    ]);
    expect(s.chegadaInicial(f, 'acampamento:' + a.regiao, host)).toEqual(s.chegadaNoAtlas(a.regiao, a));
    expect(s.chegadaInicial(f, 'party', host)).toEqual(s.chegadaNoAtlas(b.regiao, b));
    a.caixa.itens = [];
    expect(ondeRenascer(f, 'acampamento', agora, host).chegada).toEqual({ x: b.x, y: b.y });
    b.compartilhado.acessos = {};
    expect(destinos()).toEqual([]);
    expect(ondeRenascer(f, undefined, agora, host).chegada).toBeNull();
    expect(ondeRenascer(f, 'acampamento', agora, host).chegada).toBeNull();
    expect(ondeRenascer(f, `barraca:pers-2:${b.regiao}`, agora, host).chegada).toBeNull();
    b.compartilhado.barracas = [];
    expect(destinos()).toEqual([]);
    const centro = s.chegadaInicial(f, 'centro');
    expect(s.chegadaInicial(f, 'acampamento:' + a.regiao, host)).toEqual(centro);
    expect(s.chegadaInicial(f, 'party', host)).toEqual(centro);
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
