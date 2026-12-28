import { registrarColetaDoSaque } from '../../src/mundo/saque-compartilhado';
import { aceitarResgate, saquear, soltarResgates, type Resgate } from '../../src/mundo/resgate-saque';
import { atenderMissao, avisoDoQuadro, type Balcao } from '../../src/mundo/balcao';
import { reinoDoConteudo, estruturaDoDestino } from '../../src/mundo/reino';
import { destinarDropDoSelo, largarDropDoSelo } from '../../src/mundo/loot-de-selo';
import { expirarDrops } from '../../src/world/objetos';
import { ID_LIVRO_RARO } from '../../src/progression/itens';
import { acampamentosNoMapa } from '../../src/ui/mundo-continuo-tela';
import { marcosDoEstado } from '../../src/ui/marcos-do-mapa';
import { novoObjeto } from '../../src/world/objeto-novo';
import { moverEntidades } from '../../src/world/movimento';
import { processarIa } from '../../src/entities/ia';
import { alfaNoEscuro } from '../../src/ui/visao-no-escuro';
import { chanceDeAfastar, recuaDaFogueira } from '../../src/mundo/repulsao-fogueira';
import { alvoDeInteracao } from '../../src/world/interacao';
import { quebrarEm, quebravelEm } from '../../src/combat/quebraveis';
import { OBSTACULO } from '../../src/world/geografia';
import { resolverOrbesDeSelo, descarregarNosAtaques } from '../../src/mundo/ataques-de-selo';
import { barreiraBarraTiro, manterDefesa, seloAtual, seloImpedePasso } from '../../src/mundo/selos';
import type { AcampamentoDaFicha } from '../../src/mundo/acampamento-sala';
import { atingirDefesa, defenderAcampamento, simularAusencia } from '../../src/mundo/saques';
import { ondeRenascer } from '../../src/mundo/renascer';
import { lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
// Marco 44 (15/11/2026, D-178): a fogueira de acampamento: montar com lenha, acender, descansar, a caixa e o renascer.
import { describe, expect, it } from 'vitest';
import { modoPorId } from '../../src/core/conteudo';
import type { ContextoSimulacao } from '../../src/core/contexto';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { rodadaDaPedra } from '../../src/mundo/calendario-vilas';
import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { montarAcampamento } from '../../src/mundo/acampamento';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { apagadaDeAcampamento, conferirAcampamentos, processarAcampamentos } from '../../src/mundo/acampamento';
import { acampamentoValido, garantirAcampamento, registrarAcampamentos, renascerNoAcampamento } from '../../src/mundo/acampamento-sala';
import { fichaNova } from '../../src/mundo/ficha-mundo';
import { lerLugar, montarLugar } from '../../src/mundo/lugares';
import { interagirNoMundo } from '../../src/mundo/objetos-mundo';
import { MODO_MUNDO } from '../../src/mundo/sala-mundo';

import { passavel } from '../../src/world/fase';
import { fogoAceso } from '../../src/world/fogo-aceso';
import { emRefugio, podePisarNoRefugio, raioDoMuro } from '../../src/world/refugio';
import { CONTEUDO } from '../apoio/fases';

function cena() {
  const reino = CONTEUDO.reinos.get('reino_central');
  if (!reino) throw new Error('reino');
  const lugar = lerLugar(reino, 'regiao:campos_do_oeste');
  if (!lugar) throw new Error('lugar');
  const m = montarLugar(CONTEUDO, reino, lugar, modoPorId(CONTEUDO, MODO_MUNDO));
  const ctx: ContextoSimulacao = { ...m.ctx, modo: { ...m.ctx.modo, escuro: 1 } };
  const estado = m.estado;
  estado.entidades = [];
  estado.objetos = [];
  const classe = CONTEUDO.classes.get('mago');
  if (!classe) throw new Error('classe');
  // Uma célula livre fora da vila, longe das bordas.
  const livre = (x: number, y: number) => [0, 1, -1].every((dx) => [0, 1, -1].every((dy) => passavel(ctx.fase, x + dx, y + dy) && !emRefugio(ctx.fase, x + dx, y + dy)));
  let x = 40;
  let y = 40;
  for (let k = 0; k < 4000 && !livre(x, y); k++) [x, y] = [30 + (k % 60), 30 + Math.floor(k / 60)];
  const eu = criarJogador(classe, 'p1', x, y, ctx.balance);
  if (eu.bolsa) eu.bolsa.personagemId = 'pers1';
  estado.entidades.push(eu);
  return { reino, ctx, estado, eu };
}

function montar() {
  const c = cena();
  const bolsa = c.eu.bolsa;
  if (!bolsa) throw new Error('bolsa');

  const saida: EventoSimulacao[] = [];
  montarAcampamento(c.estado, c.ctx, c.eu, 'pers1', saida);
  const fogo = c.estado.objetos.find((o) => o.tipo === 'fogueira');
  if (!fogo) throw new Error(`sem fogueira: ${JSON.stringify(saida.filter((e) => e.t === 'itemRecusado'))}`);
  return { ...c, fogo, saida };
}

describe('a fogueira de acampamento (D-178)', () => {
  it('afasta inclusive o monstro de nível alto e reduz seu dano com a madeira murcha', () => {
    const { ctx, estado, fogo, eu } = montar();
    const preset = CONTEUDO.presets.get('goblin');
    if (!preset) throw new Error('goblin');
    const monstro = criarInimigo(preset, 'forte', fogo.x + 1, fogo.y, ctx.balance);
    monstro.nivel = 16;
    estado.entidades.push(monstro);
    const a = { regiao: 'r', x: fogo.x, y: fogo.y, ateMs: 10000, acesoAteMs: 10000, dia: 0, circulo: 12, caixa: { itens: [], ouro: 0 } };
    fogo.valor = 5000;
    expect(recuaDaFogueira(monstro, fogo, estado.tick)).toBe(false);
    fogo.magiaFogueira = 'afastar';
    expect(recuaDaFogueira(monstro, fogo, estado.tick)).toBe(true);
    defenderAcampamento(estado, ctx, fogo, a, 1);
    expect(a.circulo).toBe(12);
    fogo.magiaFogueira = 'enfraquecer';
    defenderAcampamento(estado, ctx, fogo, a, 2);
    expect(monstro.efeitos).toContainEqual(expect.objectContaining({ tipo: 'definhando', pct: 30 }));
    expect(a.circulo).toBeCloseTo(10.6);
    expect(eu.efeitos).toEqual([]);
  });

  it('a luz lunar revela na sombra e remove a invisibilidade só de monstros no alcance', () => {
    const { ctx, estado, fogo, eu } = montar();
    const preset = CONTEUDO.presets.get('goblin');
    if (!preset) throw new Error('goblin');
    const perto = criarInimigo(preset, 'perto', fogo.x + 14, fogo.y, ctx.balance);
    const longe = criarInimigo(preset, 'longe', fogo.x + 16, fogo.y, ctx.balance);
    const aliado = criarInimigo(preset, 'amigo', fogo.x + 8, fogo.y, ctx.balance);
    aliado.equipe = eu.equipe;
    estado.entidades.push(perto, longe, aliado);
    for (const e of estado.entidades) e.invisivelAteTick = 100;
    fogo.valor = 500;
    expect(alfaNoEscuro(ctx, estado, eu, perto, 1)).toBe(0);
    fogo.magiaFogueira = 'revelar';
    processarAcampamentos(estado, ctx, [], 0);
    expect(alfaNoEscuro(ctx, estado, eu, perto, 1)).toBe(1);
    expect(perto.invisivelAteTick).toBe(estado.tick);
    expect([eu, longe, aliado].map(e => e.invisivelAteTick)).toEqual([100, 100, 100]);
    fogo.valor = estado.tick;
    expect(alfaNoEscuro(ctx, estado, eu, perto, 1)).toBe(0);
  });

  it('o chamado dobra o raio de busca e atrai patrulhas fora do raio normal', () => {
    const { ctx, estado, fogo } = montar();
    const preset = CONTEUDO.presets.get('goblin');
    if (!preset) throw new Error('goblin');
    let x = fogo.x + 20;
    while (x < fogo.x + 30 && !passavel(ctx.fase, x, fogo.y)) x++;
    const e = criarInimigo(preset, 'longe', x, fogo.y, ctx.balance);
    estado.entidades = [e];
    e.caminho = [{ x: x + 1, y: fogo.y }];
    const a = { regiao: 'r', x: fogo.x, y: fogo.y, ateMs: 10000, acesoAteMs: 10000, dia: 0, circulo: 12, caixa: { itens: [], ouro: 0 } };
    fogo.valor = 5000;
    defenderAcampamento(estado, ctx, fogo, a, 1);
    expect(e.caminho.at(-1)?.x).toBe(x + 1);
    fogo.magiaFogueira = 'atrair';
    defenderAcampamento(estado, ctx, fogo, a, 2);
    expect(e.caminho.at(-1)).toEqual({ x: fogo.x, y: fogo.y });
    const contar = () => {
      let n = 0, alcance = 0;
      for (estado.tick = 1; estado.tick < 4000; estado.tick++) {
        conferirAcampamentos(estado, ctx, 1, (_p, _de, ate) => { n++; alcance = ate; return true; });
      }
      return { n, alcance };
    };
    const chamado = contar();
    delete fogo.magiaFogueira;
    const normal = contar();
    expect(chamado.alcance).toBe(30);
    expect(chamado.n).toBeGreaterThan(normal.n * 3);
    fogo.magiaFogueira = 'afastar';
    expect(contar().n).toBe(0);
  });

  it('recria a magia salva apenas enquanto durar a mesma chama', () => {
    const { reino, ctx, estado, fogo } = montar();
    const f = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1');
    const acampamento = { regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y, ateMs: 30000, acesoAteMs: 10000, magiaFogueira: 'atrair' };
    const salvo = lerFichaDoMundo({ ...f, acampamento }, reino);
    if (!salvo) throw new Error('sem ficha');
    estado.objetos = [];
    garantirAcampamento(estado, ctx, salvo, acampamento.regiao, 'pers1', 100);
    expect(estado.objetos.find(o => o.tipo === 'fogueira')?.magiaFogueira).toBe('atrair');
    estado.objetos = [];
    garantirAcampamento(estado, ctx, salvo, acampamento.regiao, 'pers1', 11000);
    expect(estado.objetos.find(o => o.tipo === 'fogueira')?.magiaFogueira).toBeUndefined();
    expect(lerFichaDoMundo({ ...f, acampamento: { ...acampamento, magiaFogueira: 'invalida' } }, reino)?.acampamento?.magiaFogueira).toBeUndefined();
  });

  it('o jogador monta o acampamento e o baú sem consumir lenha', () => {
    const { estado, eu, fogo } = montar();
    expect(eu.bolsa?.mochila.some((m) => m.itemId === 'lenha')).toBe(false);
    expect(estado.objetos.some((o) => o.tipo === 'caixa_acampamento')).toBe(true);
    expect(apagadaDeAcampamento(fogo, estado.tick)).toBe(true);
    expect(fogoAceso(fogo, estado.tick)).toBe(false);
  });

  it('mostra uma barraca por acampamento mesmo apagado e mantém a chama nas fogueiras do cenário', () => {
    const { estado, fogo } = montar();
    const pontos = [{ regiao: 'mata', x: 20, y: 10 }];
    expect(acampamentosNoMapa(pontos, null)).toEqual(pontos);
    expect(acampamentosNoMapa(pontos, { areaDe: () => ({ x: 400, y: 200, dx: 5, dy: -7 }) }))
      .toEqual([{ regiao: 'mata', x: 25, y: 3 }]);
    estado.objetos.push(novoObjeto('cenario', 'fogueira', 3, 7));
    expect(marcosDoEstado(estado)).toEqual([
      { tipo: 'acampamento', x: fogo.x, y: fogo.y, rotulo: 'Acampamento' },
      { tipo: 'fogueira', x: 3, y: 7 },
    ]);
  });

  it('guarda o raro com referência e o comum no limite de três níveis, e expira o comum inferior em cinco segundos', () => {
    const { ctx, estado, fogo } = montar();
    const a: AcampamentoDaFicha = { regiao: 'r', x: fogo.x, y: fogo.y, nivelFogueira: 4, ateMs: 90000, acesoAteMs: 0, caixa: { itens: [], ouro: 0 } };
    const lenha = { itemId: 'lenha', ref: null, qtd: 3 };
    expect(destinarDropDoSelo(a, ctx, lenha, 1000)).toBeNull();
    expect(a.caixa.itens).toMatchObject([lenha]);
    a.nivelFogueira = 5;
    const noChao = destinarDropDoSelo(a, ctx, lenha, 1000);
    if (!noChao) throw new Error('sem drop comum');
    expect(noChao.ateMs).toBe(6000);
    expect(largarDropDoSelo(estado, ctx, fogo, noChao, 1000, [])).toBe(true);
    estado.tick = ticksDe(4000);
    expirarDrops(estado, ctx);
    expect(estado.objetos.some(o => o.itemId === lenha.itemId)).toBe(true);
    estado.tick = ticksDe(5000);
    expirarDrops(estado, ctx);
    expect(estado.objetos.some(o => o.itemId === lenha.itemId)).toBe(false);
    a.nivelFogueira = 100;
    const livro = { itemId: ID_LIVRO_RARO, qtd: 1, ref: 'magia-gerada' };
    expect(destinarDropDoSelo(a, ctx, livro, 1000)).toBeNull();
    expect(a.caixa.itens).toMatchObject([lenha, livro]);
  });

  it('só acende após pagar três lenhas, mesmo em pilhas diferentes', () => {
    const { ctx, estado, eu, fogo } = montar();
    expect(interagirNoMundo(estado, ctx, eu, fogo, [])).toBe('fogo_apagado');
    eu.bolsa?.mochila.push({ invId: '1', itemId: 'lenha', qtd: 2, ref: null }, { invId: '2', itemId: 'lenha', qtd: 1, ref: null });
    const saida: EventoSimulacao[] = [];
    expect(interagirNoMundo(estado, ctx, eu, fogo, saida)).toBeNull();
    expect(fogoAceso(fogo, estado.tick)).toBe(true);
    expect(saida.some((e) => e.t === 'acampamentoAceso' && e.dono === 'pers1')).toBe(true);
  });

  it('magia de fogo sem combustível mantém a fogueira apagada', () => {
    const { ctx, estado, eu, fogo } = montar();
    const saida: EventoSimulacao[] = [{ t: 'acaoIniciada', tick: 0, acaoId: 1, atorId: eu.id, habilidadeId: 'bola_de_fogo', chave: 'bola_de_fogo@1', alvoId: null, alvoX: fogo.x, alvoY: fogo.y, inicioTick: 0, lancamentoTick: 0, impactoPrevistoTick: 0 }];
    processarAcampamentos(estado, ctx, saida, 0);
    expect(fogoAceso(fogo, estado.tick)).toBe(false);
  });

  it('afasta pela diferença de nível, inclusive quando a média é fracionária', () => {
    expect([1, 20, 21, 27, 33, 34, 99].map(n => chanceDeAfastar(20, n))).toEqual([70, 70, 65, 35, 5, 0, 0]);
    expect(chanceDeAfastar(20.5, 21)).toBe(67.5);
  });

  it('o monstro repelido recua na sala vazia e só volta a atacar as defesas ao apagar', () => {
    const { ctx, estado, fogo } = montar();
    const preset = CONTEUDO.presets.get('goblin');
    if (!preset) throw new Error('goblin');
    fogo.valor = 5000;
    const monstros = Array.from({ length: 100 }, (_, i) => criarInimigo(preset, String(i), fogo.x, fogo.y + 1, ctx.balance));
    const repelidos = monstros.filter(e => recuaDaFogueira(e, fogo, estado.tick));
    expect(repelidos.length).toBeGreaterThan(50);
    expect(repelidos.length).toBeLessThan(90);
    const e = repelidos[0];
    if (!e) throw new Error('sem monstro');
    estado.entidades = [e];
    e.waypoints = [{ x: fogo.x, y: fogo.y }];
    const a = { regiao: 'r', x: fogo.x, y: fogo.y, ateMs: 10000, acesoAteMs: 10000, dia: 0, circulo: 2, caixa: { itens: [], ouro: 0 } };
    for (let i = 0; i < 12; i++) {
      estado.tick++;
      defenderAcampamento(estado, ctx, fogo, a, i);
      processarIa(estado, ctx, []);
      moverEntidades(estado, ctx, [], 1000 / 60);
    }
    expect(Math.hypot(e.px - fogo.x, e.py - fogo.y)).toBeGreaterThan(1);
    expect(a.circulo).toBe(2);
    expect(fogo.valor).toBe(5000);
    fogo.valor = estado.tick;
    defenderAcampamento(estado, ctx, fogo, a, 100);
    expect(a.circulo).toBeLessThan(2);
  });

  it('a incursão offline usa a média salva antes de atacar o círculo', () => {
    const { reino, ctx } = cena();
    const base = reino.regioes[0];
    if (!base) throw new Error('região');
    const regiao = { ...base, inimigos: ['goblin'], nivel: [20, 20] as const };
    const janela = 300000;
    const ataques = (nivelFogueira: number, acesoAteMs: number) => {
      let total = 0;
      for (let i = 0; i < 300; i++) {
        const a = { nivelFogueira, acesoAteMs, simuladoAteMs: 0, regiao: regiao.id, x: 1, y: 1,
          ateMs: 3 * janela, dia: 0, circulo: 100, caixa: { itens: [], ouro: 0 } };
        simularAusencia(a, janela, String(i), regiao, ctx);
        if (a.circulo < 100) total++;
      }
      return total;
    };
    const todos = ataques(6, 2 * janela);
    const metade = ataques(13, 2 * janela);
    const fracos = ataques(20, 2 * janela);
    expect(todos).toBeGreaterThan(metade);
    expect(metade).toBeGreaterThan(fracos);
    expect(fracos / todos).toBeGreaterThan(0.2);
    expect(fracos / todos).toBeLessThan(0.4);
    expect(ataques(1, 0)).toBe(ataques(20, 0));
  });

  it('à noite, descansar perto do fogo cura e, ao clarear, dá o bônus do amanhecer', () => {
    const { ctx, estado, eu, fogo } = montar();
    fogo.valor = estado.tick + ticksDe(600_000);
    eu.hp = 1;
    const a = ctx.balance.mundo.acampamento;
    for (let s = 0; s < a.descansoMinS; s++) conferirAcampamentos(estado, ctx, 1, () => false);
    expect(eu.hp).toBeGreaterThan(1);
    expect(eu.efeitos.find((f) => f.tipo === 'descansado')?.valor).toBe(a.descansoMinS);
    conferirAcampamentos(estado, ctx, 0, () => false);
    expect(eu.efeitos.some((f) => f.tipo === 'descansado')).toBe(false);
    expect(eu.efeitos.find((f) => f.tipo === 'bonus_dano')?.pct).toBe(a.bonusDanoPct);
  });

  it('o fogo aceso à noite chama monstros', () => {
    const { ctx, estado, fogo } = montar();
    fogo.valor = estado.tick + ticksDe(600_000);
    let chamados = 0;
    for (let s = 0; s < 600; s++) {
      estado.tick += 30;
      fogo.valor = estado.tick + 100;
      conferirAcampamentos(estado, ctx, 1, () => { chamados++; return true; });
    }
    expect(chamados).toBeGreaterThan(0);
  });

  it('a ficha guarda o acampamento aceso: renasce nele, a sala refaz a fogueira e, um baú com conteúdo mantém o acampamento', () => {
    const { reino, ctx, estado, fogo } = montar();
    const ficha = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1');
    if (!ficha) throw new Error('ficha');
    const saida: EventoSimulacao[] = [];
    fogo.valor = 0;
    saida.push({ t: 'acampamentoAceso', tick: estado.tick, objetoId: fogo.objetoId, dono: 'pers1', x: fogo.x, y: fogo.y, ateTick: estado.tick + ticksDe(60_000) });
    registrarAcampamentos(saida, 'campos_do_oeste', (d) => (d === 'pers1' ? ficha : undefined), 1000, estado.tick, ctx);
    expect(renascerNoAcampamento(ficha, 2000)).toEqual({ regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y });
    estado.objetos = [];
    garantirAcampamento(estado, ctx, ficha, 'campos_do_oeste', 'pers1', 2000);
    expect(estado.objetos.filter((o) => o.ref === 'acampamento:pers1').map((o) => o.tipo).sort()).toEqual(['barraca_acampamento', 'caixa_acampamento', 'fogueira', 'totem_acampamento']); // D-218: a barraca do dono
    ficha.acampamento?.caixa.itens.push({ invId: 'b1', itemId: 'tocha', qtd: 2, ref: null });
    expect(acampamentoValido(ficha, 1000 + ctx.balance.mundo.acampamento.duraMin * 60_000 + 1)).not.toBeNull();
    expect(ficha.banco.itens).toHaveLength(0);
  });
});

it('distribui a pedra de retorno a cada onze amanheceres', () => {
  const { ctx } = cena(), regras = ctx.balance.mundo.ciclo, dia = duracaoDoCiclo(regras);
  for (let i = 1; i <= 10; i++) expect(rodadaDaPedra(dia * i, regras).distribuicao).toBe(false);
  expect(rodadaDaPedra(11 * dia, regras).distribuicao).toBe(true);
  expect(rodadaDaPedra(12 * dia, regras).distribuicao).toBe(false);
});

it('só saqueia depois da ruptura e renova o círculo no próximo dia', () => {
  const { ctx, estado, fogo } = montar();
  const preset = CONTEUDO.presets.get('goblin');
  if (!preset) throw new Error('preset');
  const e = criarInimigo(preset, 'invasor', fogo.x + 1, fogo.y, ctx.balance);
  estado.entidades.push(e);
  const a = { x: fogo.x, y: fogo.y, regiao: 'r', ateMs: 0, acesoAteMs: 0, dia: 0, circulo: 1, caixa: { ouro: 0, itens: [{ itemId: 'lenha', invId: 'a', ref: null, qtd: 2 }] } };
  defenderAcampamento(estado, ctx, fogo, a, 1);
  expect(a.circulo).toBe(0);
  expect(a.caixa.itens[0]?.qtd).toBe(2);
  defenderAcampamento(estado, ctx, fogo, a, 2);
  expect(a.caixa.itens).toHaveLength(0);
  defenderAcampamento(estado, ctx, fogo, a, duracaoDoCiclo(ctx.balance.mundo.ciclo));
  expect(a.circulo).toBeGreaterThan(0);
  expect(a.caixa.itens).toHaveLength(0);
});

it('restaura dois acampamentos e escolhe o destino regional sem misturar os baús', () => {
  const { ctx, reino, saida } = montar();
  const f = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1');
  if (!f) throw new Error('f');
  for (const r of ['campos_do_oeste', 'ruinas_do_norte']) registrarAcampamentos(saida, r, () => f, 10, 0, ctx);
  const salvo = lerFichaDoMundo(JSON.parse(JSON.stringify(f)), reino);
  if (!salvo) throw new Error('salvo');
  expect(ondeRenascer(salvo, 'acampamento:campos_do_oeste', 20).regiao).toBe('campos_do_oeste');
  expect(ondeRenascer(salvo, 'acampamento:ruinas_do_norte', 20).regiao).toBe('ruinas_do_norte');
  expect(acampamentoValido(salvo, Number.MAX_SAFE_INTEGER)).toBeNull();
});

it('o selo exige magia e material, pode ser renovado e recebe reforço arcano', () => {
  const { reino, ctx, eu, estado, fogo } = montar();
  const ficha = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1'), bolsa = eu.bolsa;
  if (!ficha || !bolsa) throw new Error('personagem');
  const a: AcampamentoDaFicha = { regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y, ateMs: 1000, acesoAteMs: 0, caixa: { itens: [], ouro: 0 } };
  const b = { reino, ctx, ficha, e: eu, bolsa, agora: 100, vila: null, fonte: null, perto: () => true, avisar: () => {}, dar: () => {}, darXp: () => {} };
  bolsa.conhecidas = [];
  bolsa.mochila = [{ itemId: 'pano_cultista', invId: 'combustivel', qtd: 2, ref: null }];
  expect(manterDefesa(b, a, 'brasa')).toBe(false);
  expect(bolsa.mochila[0]?.qtd).toBe(2);
  bolsa.conhecidas.push({ id: 'bola_de_fogo', rank: 1, caminhos: [] });
  expect(manterDefesa(b, a, 'brasa')).toBe(true);
  expect(manterDefesa(b, a, 'brasa')).toBe(true);
  expect(manterDefesa(b, a, 'brasa')).toBe(false);
  const dia = duracaoDoCiclo(ctx.balance.mundo.ciclo);
  expect(a.selos).toMatchObject([{ tipo: 'brasa', inicio: b.agora, ate: b.agora + dia, vida: 60 }, { tipo: 'brasa', inicio: b.agora + dia, ate: b.agora + 2 * dia, vida: 60 }]);
  bolsa.mochila.push({ itemId: 'cristal_arcano', invId: 'reforco', qtd: 1, ref: null });
  expect(manterDefesa(b, a, 'cristal_arcano')).toBe(true);
  expect(a.selos?.[0]?.vida).toBe(70);
  const preset = CONTEUDO.presets.get('goblin');
  if (!preset) throw new Error('goblin');
  const monstro = criarInimigo(preset, 'invasor', fogo.x + 3, fogo.y, ctx.balance);
  monstro.hp = 1;
  estado.entidades.push(monstro);
  defenderAcampamento(estado, ctx, fogo, a, b.agora);
  expect(monstro.hp).toBe(1);
  estado.tick += 60;
  resolverOrbesDeSelo(estado, ctx, []);
  expect(monstro.abatidoPorSelo).toBe(fogo.objetoId);
  defenderAcampamento(estado, ctx, fogo, a, b.agora + 2 * dia);
  expect(a.selos).toHaveLength(0);
});

it.each([
  ['vigilia', 15, 60], ['guarda', 35, 60], ['bastiao', 60, 60], ['fortaleza', 100, 60],
  ['brasa', 35, 30], ['santuario', 60, 30], ['tempestade', 100, 30],
] as const)('o selo %s resiste até o último golpe no nível %i', (tipo, nivel, golpes) => {
  const a: AcampamentoDaFicha = { regiao: 'r', x: 0, y: 0, ateMs: 200, acesoAteMs: 0, circulo: 0, caixa: { itens: [], ouro: 0 } };
  for (const jogador of [false, true]) {
    const selo = { tipo, vida: 60, inicio: 0, ate: 100 };
    const total = jogador ? golpes * 2 : golpes;
    for (let i = 1; i < total; i++) atingirDefesa(a, selo, nivel, jogador);
    expect(selo.vida).toBeGreaterThan(0);
    expect(atingirDefesa(a, selo, nivel, jogador)).toBe(true);
    expect(selo.vida).toBe(0);
    expect(atingirDefesa(a, selo, nivel, jogador)).toBe(false);
  }
});

it('a ruptura ativa o próximo selo para o segundo invasor do mesmo instante', () => {
  const { ctx, estado, fogo } = montar();
  const a: AcampamentoDaFicha = { regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y, ateMs: 1000, acesoAteMs: 0,
    dia: 0, circulo: 0, caixa: { itens: [], ouro: 0 },
    selos: [{ tipo: 'vigilia', vida: 0.25, inicio: 0, ate: 100 }, { tipo: 'brasa', vida: 60, inicio: 100, ate: 200 }] };
  const preset = CONTEUDO.presets.get('goblin');
  if (!preset) throw new Error('goblin');
  const inimigo = criarInimigo(preset, 'invasor', fogo.x + 2, fogo.y, ctx.balance);
  inimigo.hp = 1;
  estado.entidades.push(inimigo);
  const segundo = criarInimigo(preset, 'segundo', fogo.x + 2, fogo.y, ctx.balance);
  segundo.nivel = 1;
  segundo.hp = 1;
  estado.entidades.push(segundo);
  defenderAcampamento(estado, ctx, fogo, a, 40);
  estado.tick += 60;
  resolverOrbesDeSelo(estado, ctx, []);
  expect(segundo.hp).toBe(0);
  expect(inimigo.hp).toBe(1);
  expect(fogo.protecao?.selos).toEqual(['brasa']);
  expect(seloAtual(a, 139)).toEqual({ tipo: 'brasa', vida: 59.5, inicio: 40, ate: 140 });
  expect(seloAtual(a, 140)).toBeUndefined();
});

it('migra os prazos antigos em ordem e conserva o saldo de cada selo', () => {
  const a: AcampamentoDaFicha = { regiao: 'campos_do_oeste', x: 0, y: 0, ateMs: 1000, acesoAteMs: 0,
    caixa: { itens: [], ouro: 0 }, selos: [{ tipo: 'guarda', ate: 200, vida: 40 }, { tipo: 'brasa', ate: 300, vida: 60 }] };
  expect(seloAtual(a, 100)?.tipo).toBe('guarda');
  expect(seloAtual(a, 200)).toMatchObject({ tipo: 'brasa', inicio: 200, ate: 400, vida: 60 });
  expect(seloAtual(a, 400)).toBeUndefined();
});

it('simula os baús pessoal e da party igualmente em uma ausência longa ou várias curtas', () => {
  const { ctx, reino } = cena();
  const regiao = reino.regioes[0];
  if (!regiao) throw new Error('regiao');
  const fim = 24 * 3600000;
  const item = { invId: 'lenha1', itemId: 'lenha', qtd: 1, ref: null };
  const a: AcampamentoDaFicha = { regiao: regiao.id, x: 0, y: 0, ateMs: fim, acesoAteMs: fim, simuladoAteMs: 0,
    caixa: { itens: [item], ouro: 0 }, compartilhado: { grupo: 'g', usuarios: [], bau: { itens: [{ ...item, qtd: 150 }], ouro: 0 } } };
  const b = structuredClone(a);
  simularAusencia(a, fim, 'p', regiao, ctx);
  for (let t = 60000; t <= fim; t += 60000) simularAusencia(b, t, 'p', regiao, ctx);
  expect(b).toEqual(a);
  expect(a.caixa.itens).toHaveLength(0);
  expect(a.compartilhado?.bau.itens[0]?.qtd ?? 0).toBeLessThan(150);
  simularAusencia(b, fim, 'p', regiao, ctx);
  expect(b).toEqual(a);
});

it('um abate na ausência deixa XP público e a reativação materializa a luz uma só vez', () => {
  const { ctx, reino, estado, fogo } = montar();
  const base = reino.regioes[0];
  if (!base) throw new Error('regiao');
  const regiao = { ...base, inimigos: ['goblin'], nivel: [1, 1] as const };
  const fim = 7200000;
  const a: AcampamentoDaFicha = { regiao: regiao.id, x: fogo.x, y: fogo.y, simuladoAteMs: 0,
    acesoAteMs: fim, ateMs: fim, caixa: { itens: [], ouro: 0 }, dia: 0, circulo: 0, selos: [{ tipo: 'vigilia', inicio: 0, ate: fim, vida: 1 },
      { tipo: 'brasa', inicio: fim, ate: 2 * fim, vida: 2000 }, { tipo: 'geada', inicio: 2 * fim, ate: 3 * fim, vida: 60 }] };
  const ausenciaContinua = structuredClone(a);
  const ctxLoot = { ...ctx, balance: { ...ctx.balance, geracao: { ...ctx.balance.geracao, chanceLivroRaro: 1 } } };
  let quebra = 0;
  for (let t = 300000; t < fim && !a.xpAusente; t += 300000) {
    simularAusencia(a, t, 'p', regiao, ctxLoot);
    if (!quebra && a.selos?.[0]?.tipo === 'brasa') quebra = t;
  }
  expect(quebra).toBeGreaterThan(0);
  const xp = a.xpAusente;
  if (!xp) throw new Error('sem abate');
  simularAusencia(ausenciaContinua, xp.instante + 10000, 'p', regiao, ctxLoot);
  const livro = a.caixa.itens.find(item => item.itemId === ID_LIVRO_RARO);
  expect(livro?.qtd).toBe(1);
  expect(typeof livro?.ref).toBe('string');
  expect(ausenciaContinua.caixa).toEqual(a.caixa);
  expect(ausenciaContinua.selos).toEqual(a.selos);
  const ficha = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1');
  if (!ficha) throw new Error('personagem');
  ficha.acampamento = a;
  const salvo = lerFichaDoMundo(JSON.parse(JSON.stringify(ficha)), reino)?.acampamento;
  if (!salvo) throw new Error('acampamento');
  expect(salvo.caixa).toEqual(a.caixa);
  expect(seloAtual(salvo, xp.instante + 100)).toMatchObject({ tipo: 'brasa', inicio: quebra, ate: quebra + fim });
  expect(salvo.selos?.[1]).toEqual({ tipo: 'geada', inicio: quebra + fim, ate: quebra + 2 * fim, vida: 60 });
  defenderAcampamento(estado, ctx, fogo, a, xp.instante + 100);
  defenderAcampamento(estado, ctx, fogo, a, xp.instante + 1100);
  expect(estado.objetos.filter(o => o.tipo === 'orbe_xp')).toMatchObject([{ valor: xp.valor, ref: null, x: fogo.x, y: fogo.y }]);
  expect(a.xpAusente).toBeUndefined();
});

it('o Santuário cura a party até a décima célula mesmo sem o dono presente', () => {
  const { estado, ctx, fogo, eu } = montar();
  const a: AcampamentoDaFicha = { regiao: 'r', x: fogo.x, y: fogo.y, ateMs: 500, acesoAteMs: 0,
    caixa: { itens: [], ouro: 0 }, selos: [{ tipo: 'santuario', vida: 60, inicio: 0, ate: 100 }] };
  const jogador = (id: string, grupo: string, dx: number, dy: number) => ({
    ...eu, id, bolsa: null, grupo, px: fogo.x + dx, py: fogo.y + dy, hp: 5, hpMax: 15,
  });
  const aliado = jogador('aliado', 'g', 6, 8), longe = jogador('longe', 'g', 8, 8), rival = jogador('rival', 'outra', 0, 0);
  estado.entidades = [aliado, longe, rival];
  const eventos: EventoSimulacao[] = [];
  defenderAcampamento(estado, ctx, fogo, a, 1, eventos, 'g');
  expect([aliado.hp, longe.hp, rival.hp]).toEqual([15, 5, 5]);
  expect(eventos).toMatchObject([{ t: 'pulsoDeSelo', alvoId: 'aliado', efeito: 'cura' }]);
  aliado.hp = 5;
  defenderAcampamento(estado, ctx, fogo, a, 100, eventos, 'g');
  expect(aliado.hp).toBe(5);
});

it('a defesa neutra bloqueia sem dano e a estaca atinge só até o teto de nível', () => {
  const { estado, ctx, fogo } = montar();
  const preset = CONTEUDO.presets.get('goblin');
  if (!preset) throw new Error('preset');
  const inimigo = criarInimigo(preset, 'invasor', fogo.x + 4, fogo.y, ctx.balance);
  inimigo.nivel = 35;
  estado.entidades.push(inimigo);
  const hp = inimigo.hp;
  const a: AcampamentoDaFicha = { regiao: 'r', x: fogo.x, y: fogo.y, ateMs: 500, acesoAteMs: 0, dia: 0, circulo: 0,
    caixa: { itens: [], ouro: 0 }, selos: [{ tipo: 'guarda', vida: 60, inicio: 0, ate: 10 }, { tipo: 'estaca', vida: 60, inicio: 10, ate: 20 }] };
  const eventos: EventoSimulacao[] = [];
  defenderAcampamento(estado, ctx, fogo, a, 1, eventos);
  expect(a.selos?.[0]?.vida).toBeLessThan(60);
  expect(inimigo.hp).toBe(hp);
  expect(eventos.splice(0)).toMatchObject([{ t: 'investidaNoEscudo', fonteId: inimigo.id }]);
  inimigo.nivel = 61;
  defenderAcampamento(estado, ctx, fogo, a, 10, eventos);
  expect(inimigo.hp).toBe(hp);
  expect(eventos).toHaveLength(0);
  inimigo.nivel = 60;
  defenderAcampamento(estado, ctx, fogo, a, 11, eventos);
  expect(inimigo.hp).toBeLessThan(hp);
  expect(eventos.filter(ev => ev.t === 'pulsoDeSelo')).toMatchObject([{ t: 'pulsoDeSelo', efeito: 'terra', x: inimigo.px, y: inimigo.py }]);
});

it('preserva duração, ordem e resistência dos antigos selos de espécie e dimensão', () => {
  const { ctx, reino } = cena();
  const ficha = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1');
  const selos = [{ tipo: 'cacador', vida: 22, inicio: 100, ate: 200 }, { tipo: 'umbral', vida: 55, inicio: 200, ate: 300 }];
  const salvo = lerFichaDoMundo({ ...ficha, acampamento: { regiao: 'campos_do_oeste', selos } }, reino);
  expect(salvo?.acampamento?.selos).toEqual([{ ...selos[0], tipo: 'estaca' }, { ...selos[1], tipo: 'fortaleza' }]);
});

it.each([
  ['incendio', 'queimando'], ['frio', 'resfriado'], ['miasma', 'envenenado'], ['vertigem', 'confuso'],
] as const)('a aura %s aplica %s no alcance sem lançar um ataque', (tipo, efeito) => {
  const { ctx, estado, fogo } = montar();
  const preset = CONTEUDO.presets.get('goblin');
  if (!preset) throw new Error('goblin');
  const alvo = criarInimigo(preset, 'alvo', fogo.x + 6, fogo.y, ctx.balance);
  const fora = criarInimigo(preset, 'fora', fogo.x + 7, fogo.y, ctx.balance);
  estado.entidades.push(alvo, fora);
  const hp = alvo.hp;
  const a: AcampamentoDaFicha = { regiao: 'r', x: fogo.x, y: fogo.y, acesoAteMs: 0, ateMs: 2000,
    caixa: { itens: [], ouro: 0 }, selos: [{ tipo, inicio: 0, ate: 2000, vida: 60 }] };
  const eventos: EventoSimulacao[] = [];
  defenderAcampamento(estado, ctx, fogo, a, 10, eventos);
  expect(alvo.efeitos.some(f => f.tipo === efeito)).toBe(true);
  expect(alvo.hp).toBe(hp);
  expect(fora.efeitos).toHaveLength(0);
  expect(estado.orbesDeSelo).toBeUndefined();
});

it.each(['brasa', 'geada', 'trovao', 'orbe_sombrio', 'radiante', 'orbe_toxico', 'orbe_mental', 'orbe_vento'] as const)('o ataque %s aplica o estado da habilidade no impacto', tipo => {
  const { ctx, estado, fogo } = montar();
  const preset = CONTEUDO.presets.get('goblin');
  if (!preset) throw new Error('goblin');
  const alvo = criarInimigo(preset, 'alvo', fogo.x + 4, fogo.y, ctx.balance);
  alvo.hp = alvo.hpMax = 500;
  estado.entidades.push(alvo);
  const a: AcampamentoDaFicha = { regiao: 'r', x: fogo.x, y: fogo.y, acesoAteMs: 0, ateMs: 2000,
    caixa: { itens: [], ouro: 0 }, selos: [{ tipo, inicio: 0, ate: 2000, vida: 60 }] };
  const eventos: EventoSimulacao[] = [];
  defenderAcampamento(estado, ctx, fogo, a, 1, eventos);
  const voo = estado.orbesDeSelo?.[0];
  if (!voo) throw new Error('sem orbe');
  estado.tick = voo.impacto - 1;
  resolverOrbesDeSelo(estado, ctx, eventos);
  expect(alvo.hp).toBe(500);
  estado.tick++;
  resolverOrbesDeSelo(estado, ctx, eventos);
  expect(alvo.hp).toBeLessThan(500);
  expect(alvo.efeitos.some(f => f.tipo === ctx.conteudo.elementos.get(voo.elemento)?.estado.tipo)).toBe(true);
});

it('trevas reforça o dono e raio só descarrega após acerto aliado, saltando entre invasores', () => {
  const { ctx, estado, fogo, eu } = montar();
  const preset = CONTEUDO.presets.get('goblin');
  if (!preset) throw new Error('goblin');
  const alvos = [3, 6, 9].map((dx, i) => criarInimigo(preset, 'invasor' + String(i), fogo.x + dx, fogo.y, ctx.balance));
  const primeiro = alvos[0];
  if (!primeiro) throw new Error('invasor');
  for (const e of alvos) e.hp = e.hpMax = 500;
  estado.entidades.push(...alvos);
  const a: AcampamentoDaFicha = { regiao: 'r', x: fogo.x, y: fogo.y, acesoAteMs: 0, ateMs: 2000,
    caixa: { itens: [], ouro: 0 }, selos: [{ tipo: 'eclipse', inicio: 0, ate: 5, vida: 60 }, { tipo: 'tempestade', inicio: 5, ate: 2000, vida: 60 }] };
  const eventos: EventoSimulacao[] = [];
  defenderAcampamento(estado, ctx, fogo, a, 1, eventos);
  expect(eu.efeitos).toContainEqual(expect.objectContaining({ tipo: 'bonus_dano', pct: 25 }));
  defenderAcampamento(estado, ctx, fogo, a, 6, eventos);
  expect(alvos.map(e => e.hp)).toEqual([500, 500, 500]);
  const acerto: EventoSimulacao = { t: 'impacto', tick: estado.tick, acaoId: 1, fonteId: eu.id, alvoId: primeiro.id,
    habilidadeId: 'basico', chave: 'basico', dano: 10, cura: 0, d20: 15, mult: 1, falha: false, critico: false, imune: false, indice: 0, sinergias: [] };
  for (let i = 0; i < 100 && primeiro.hp === 500; i++) descarregarNosAtaques(estado, ctx, [acerto], 0);
  expect(alvos.every(e => e.hp < 500)).toBe(true);
});

it('a aura de raio continua protegendo sem inventar ataques de aliados offline', () => {
  const { ctx, reino } = cena();
  const base = reino.regioes[0];
  if (!base) throw new Error('região');
  const regiao = { ...base, inimigos: ['goblin'], nivel: [1, 1] as const };
  const fim = 2 * 3600000;
  const a: AcampamentoDaFicha = { regiao: regiao.id, x: 1, y: 1, simuladoAteMs: 0, ateMs: fim, acesoAteMs: fim,
    caixa: { itens: [{ itemId: 'lenha', invId: '1', ref: null, qtd: 5 }], ouro: 0 },
    selos: [{ tipo: 'tempestade', vida: 5000, inicio: 0, ate: fim }] };
  const ataque = structuredClone(a);
  ataque.selos = [{ tipo: 'trovao', vida: 5000, inicio: 0, ate: fim }];
  let t = 0;
  while (t < fim - 300000 && !ataque.xpAusente) {
    t += 300000;
    simularAusencia(a, t, 'p', regiao, ctx);
    simularAusencia(ataque, t, 'p', regiao, ctx);
  }
  expect(ataque.xpAusente?.valor ?? 0).toBeGreaterThan(0);
  expect(a.xpAusente).toBeUndefined();
  expect(a.caixa.itens[0]?.qtd).toBe(5);
});

it('o clique seleciona o baú ou o totem contíguo e o servidor confere a distância', () => {
  const { estado, ctx, eu } = montar();
  for (const o of estado.objetos.filter(o => o.tipo === 'caixa_acampamento' || o.tipo === 'totem_acampamento')) {
    expect(alvoDeInteracao(estado, ctx, eu, o.objetoId)).toBe(o);
    expect(alvoDeInteracao(estado, ctx, { ...eu, x: eu.x + 20 }, o.objetoId)).toBeNull();
  }
});

it('o monstro rompe o círculo, apaga a fogueira e só depois saqueia', () => {
  const { estado, ctx, fogo } = montar();
  fogo.valor = estado.tick + 500;
  const pilha = { invId: 'i', itemId: 'lenha', qtd: 2, ref: null };
  const a: AcampamentoDaFicha = { regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y, ateMs: 1000, acesoAteMs: 900, dia: 0, circulo: 1, caixa: { itens: [pilha], ouro: 0 } };
  const preset = CONTEUDO.presets.get('goblin');
  if (!preset) throw new Error('goblin');
  const saqueador = criarInimigo(preset, 'saqueador', fogo.x + 1, fogo.y, ctx.balance);
  saqueador.nivel = 15; // Avança mesmo com a fogueira de nível 1 acesa.
  estado.entidades.push(saqueador);
  defenderAcampamento(estado, ctx, fogo, a, 40);
  expect(a.circulo).toBe(0);
  expect(fogoAceso(fogo, estado.tick)).toBe(true);
  defenderAcampamento(estado, ctx, fogo, a, 50);
  expect(fogoAceso(fogo, estado.tick)).toBe(false);
  expect(pilha.qtd).toBe(2);
  defenderAcampamento(estado, ctx, fogo, a, 60);
  expect(a.caixa.itens).toHaveLength(0);
});

it('golpear a mesma árvore em área reserva uma única colheita', () => {
  const { estado, ctx, eu } = cena();
  const grade = new Uint8Array(ctx.fase.largura * ctx.fase.altura);
  const x = eu.x + 1, y = eu.y;
  grade[y * ctx.fase.largura + x] = OBSTACULO.arvore;
  const mundo = { ...ctx, fase: { ...ctx.fase, obstaculos: grade } };
  expect(quebravelEm(estado, x, y, mundo, eu)?.itemId).toBe('lenha');
  quebrarEm(estado, mundo, [{ x,y }, { x,y }], eu, []);
  expect(estado.objetos.filter(o => o.ref === 'fonte_natural')).toHaveLength(1);
  expect(quebravelEm(estado, x, y, mundo, eu)).toBeUndefined();
});

// 13/12/2026: o tiro de quem está fora não entra na barreira; o de quem está dentro (ou é aliado) sai e entra.
it('a barreira para o tiro de quem está fora e deixa o de dentro e o do dono', () => {
  const { estado, fogo, eu } = montar();
  const rival = { ...eu, id: 'outro', bolsa: eu.bolsa && { ...eu.bolsa, personagemId: 'outro' }, px: fogo.x + 6, py: fogo.y };
  expect(barreiraBarraTiro(estado, rival, fogo.x + 1, fogo.y)).toBe(true);
  expect(barreiraBarraTiro(estado, rival, fogo.x + 5, fogo.y)).toBe(false);
  expect(barreiraBarraTiro(estado, { ...rival, px: fogo.x + 1, py: fogo.y }, fogo.x, fogo.y)).toBe(false);
  expect(barreiraBarraTiro(estado, { ...eu, px: fogo.x + 6, py: fogo.y }, fogo.x + 1, fogo.y)).toBe(false);
});

it('o escudo intercepta o invasor na borda e aceita um golpe de área por atacante', () => {
  const { estado, ctx, fogo, eu } = montar();
  const x = fogo.x + 2, y = fogo.y;
  const rival = { ...eu, id: 'outro', bolsa: eu.bolsa && { ...eu.bolsa, personagemId: 'outro' }, px: x + 2, py: y };
  expect(seloImpedePasso(estado, rival, x, y)).toBe(true);
  expect(seloImpedePasso(estado, eu, x, y)).toBe(false);
  const eventos: EventoSimulacao[] = [];
  quebrarEm(estado, ctx, [{ x, y }, { x: x - 1, y }], rival, eventos);
  expect(eventos.filter(ev => ev.t === 'golpeNoEscudo')).toHaveLength(1);
});

it('a sentinela da vila reage ao portão no muro e deixa livre a aproximação externa', () => {
  const { estado, ctx, eu } = cena();
  const vila = { x: 20, y: 20, raio: 20.5, vila: true, regiao: 'v1' };
  const mundo = { ...ctx, modo: { ...ctx.modo, vilasFechadas: ['v1'] }, fase: { ...ctx.fase, refugios: [vila] } };
  eu.px = vila.x;
  eu.py = vila.y + 21;
  expect(podePisarNoRefugio(estado, mundo, eu, eu.px, eu.py - 1)).toBe(true);
  const y = vila.y + raioDoMuro(20, 0, 1);
  eu.py = y + 1;
  expect(podePisarNoRefugio(estado, mundo, eu, eu.px, y)).toBe(false);
  expect(eu.impactoVila?.tick).toBe(estado.tick);
  expect(podePisarNoRefugio(estado, { ...mundo, modo: { ...mundo.modo, vilasFechadas: [] } }, eu, eu.px, y)).toBe(true);
});

it('rastreia o saque de todas as dimensões até uma caverna com chefe compatível', () => {
  const reino = reinoDoConteudo(CONTEUDO);
  for (const invasor of new Set(reino.regioes.flatMap(r => r.inimigos))) {
    const lista: Resgate[] = [];
    const a = { regiao: 'campos_do_oeste', x: 1, y: 1, ateMs: 0, acesoAteMs: 0, caixa: { ouro: 5, itens: [] } };
    expect(saquear(a, 1000, CONTEUDO, invasor, 10, lista), invasor).toBe(true);
    const r = lista[0];
    if (!r) throw new Error(invasor);
    expect(estruturaDoDestino(reino, r.destino)?.estrutura.tipo).toBe('caverna');
    expect(CONTEUDO.presets.get(r.chefe)?.dimensao).toBe(CONTEUDO.presets.get(invasor)?.dimensao);
    expect(aceitarResgate(lista, r.id, 1000 + 86400000)).toBe(false);
  }
});

it('só a taverna aceita o resgate, mantém 12h reais e solta só o baú pessoal uma única vez', () => {
  const { ctx, estado, eu, fogo, saida } = montar();
  const reino = reinoDoConteudo(CONTEUDO);
  const ficha = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1');
  if (!ficha || !eu.bolsa) throw new Error('ficha');
  const a: AcampamentoDaFicha = { regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y, ateMs: 100, acesoAteMs: 0,
    caixa: { ouro: 8, itens: [{ invId: 'a', itemId: 'lenha', qtd: 4, ref: null }] },
    compartilhado: { grupo: 'g', usuarios: [], bau: { ouro: 7, itens: [{ invId: 'b', itemId: ID_LIVRO_RARO, qtd: 1, ref: 'teste' }] } } };
  ficha.resgates = [];
  expect(saquear(a, 0, CONTEUDO, 'goblin', 1, ficha.resgates)).toBe(true);
  expect(a.caixa).toEqual({ ouro: 0, itens: [] });
  expect(a.compartilhado?.bau).toEqual(a.caixa);
  const r = ficha.resgates[0];
  if (!r) throw new Error('saque');
  const b: Balcao = { ctx, reino, e: eu, bolsa: eu.bolsa, ficha, agora: 86400000 - 1,
    fonte: 'npc:x', vila: 'vila_do_centro', perto: () => false, avisar: () => {}, dar: () => {}, darXp: () => {} };
  const pedido = { a: 'missao', op: 'aceitar', id: r.id } as const;
  atenderMissao(b, pedido);
  expect(r.aceita).toBe(false);
  b.fonte = b.vila;
  const aviso = avisoDoQuadro(b);
  expect(aviso.tipo === 'quadro' && aviso.resgates?.[0]?.texto).toContain(CONTEUDO.presets.get(r.chefe)?.nome);
  atenderMissao(b, pedido);
  const prazo = b.agora + 43200000;
  expect(r.ate).toBe(prazo);
  expect(aceitarResgate(ficha.resgates, r.id, b.agora + 1)).toBe(false);
  const salva = lerFichaDoMundo(JSON.parse(JSON.stringify(ficha)), reino);
  if (!salva?.resgates) throw new Error('resgate');
  const soltar = (lista: Resgate[], t: number, destino = r.destino) => { soltarResgates(lista, t, destino, r.chefe, estado, fogo.x, fogo.y, saida); };
  const antes = estado.objetos.length;
  soltar(ficha.resgates, prazo);
  soltar(salva.resgates, prazo - 1, 'outra');
  expect(estado.objetos).toHaveLength(antes);
  soltar(salva.resgates, prazo - 1);
  soltar(salva.resgates, prazo - 1);
  expect(estado.objetos.slice(antes)).toMatchObject([{ itemId: 'lenha', valor: 4 }, { tipo: 'ouro', valor: 8 }]);
  expect(a.espalhados).toMatchObject([{ itemId: ID_LIVRO_RARO, qtd: 1, ref: 'teste' }, { itemId: null, qtd: 7 }]);
});

it('espalha o baú da party sem missão, desconta coleta e preserva o vencimento real ao recarregar', () => {
  const { ctx, estado, fogo, saida, reino } = montar();
  const ficha = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1');
  if (!ficha) throw new Error('ficha');
  const a: AcampamentoDaFicha = { regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y, ateMs: 100, acesoAteMs: 0,
    caixa: { ouro: 0, itens: [] }, compartilhado: { grupo: 'g', usuarios: [], cotas: { p: { lenha: 9 } },
      bau: { ouro: 7, itens: [{ invId: 'b', itemId: 'lenha', qtd: 9, ref: null }] } } };
  ficha.acampamento = a;
  const lista: Resgate[] = [];
  expect(saquear(a, 1000, CONTEUDO, 'goblin', 1, lista)).toBe(true);
  expect(lista).toEqual([]);
  expect(a.compartilhado?.cotas).toBeUndefined();
  defenderAcampamento(estado, ctx, fogo, a, 2000, saida);
  const pilhas = estado.objetos.filter(o => o.objetoId.startsWith('saque-party-'));
  expect(pilhas).toMatchObject([{ valor: 9, prazoMs: 7199000 }, { valor: 7, prazoMs: 7199000 }]);
  expect(new Set(pilhas.map(o => [o.x, o.y].join(','))).size).toBe(2);
  registrarColetaDoSaque(estado, [{ t: 'coletou', tick: 1, id: 'p', objetoId: pilhas[0]?.objetoId ?? '', tipo: 'item', ganho: 9, itemId: 'lenha' }]);
  estado.objetos = estado.objetos.filter(o => o !== pilhas[0]);
  defenderAcampamento(estado, ctx, fogo, a, 3000, saida);
  const salva = lerFichaDoMundo(JSON.parse(JSON.stringify(ficha)), reino)?.acampamento;
  if (!salva) throw new Error('save');
  const outra = montar();
  defenderAcampamento(outra.estado, outra.ctx, outra.fogo, salva, 7200999);
  const drops = () => outra.estado.objetos.filter(o => o.objetoId.startsWith('saque-party-'));
  expect(drops()).toMatchObject([{ tipo: 'ouro', valor: 7, prazoMs: 1 }]);
  defenderAcampamento(outra.estado, outra.ctx, outra.fogo, salva, 7201000);
  expect(drops()).toEqual([]);
});
