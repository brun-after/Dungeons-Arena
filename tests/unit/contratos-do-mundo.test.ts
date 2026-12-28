import { describe, expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { posicionar } from '../../src/entities/entidade';
import { simular } from '../../src/core/simulacao';
import { DT_MS } from '../../src/core/loop';
import { atenderMissao, avisoDoQuadro, interlocutorDoBalcao } from '../../src/mundo/balcao';
import { hashTexto } from '../../src/core/rng';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { gerarContratos } from '../../src/mundo/gerar-missoes';
import { EscoltasDaRegiao } from '../../src/mundo/escoltas';
import { EncontrosDeMissao } from '../../src/mundo/encontros-de-missao';
import { aceitarMissao, destinoDaMissao, entregarMissao, progredirMissoes } from '../../src/mundo/missoes-mundo';
import { fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { idDoInimigo } from '../../src/world/populacao';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

function obter<T>(valor: T | undefined | null): T {
  if (valor == null) throw Error('Dado de teste ausente');
  return valor;
}

const reino = reinoDoConteudo(CONTEUDO);
const regiao = obter(reino.regioes.find(r => r.id === reino.inicio));
const ctx = contexto(faseDeTexto(Array.from({ length: 48 }, () => '.'.repeat(48))), undefined, 'mundo');
const jogador = () => criarJogador(obter(CONTEUDO.classes.get('mago')), 'p', 24, 24, ctx.balance);
const base = { reino, regiao, conteudo: CONTEUDO, fonte: regiao.id, nivel: 10, janela: 1 };

it('oferece patrulhas de todas as vilas no Centro e credita só a região da missão entregue', () => {
  const e = jogador(), bolsa = obter(e.bolsa);
  const ficha = obter(fichaNova(ctx, reino, 'mago', 'Iara', 'teste'));
  const b = { ctx, reino, e, bolsa, ficha, agora: 1, vila: regiao.id, fonte: regiao.id, regiao,
    perto: () => true, avisar: () => {}, dar: () => {}, darXp: () => {} };
  const quadro = avisoDoQuadro(b);
  if (quadro.tipo !== 'quadro') throw Error('sem quadro');
  const patrulhas = quadro.contratos?.filter(m => m.nome.startsWith('Patrulha de ')) ?? [];
  expect(patrulhas.map(m => m.alvo.tipo === 'cacar' && m.alvo.regiao)).toEqual(
    reino.regioes.filter(r => r.vila && r.id !== reino.inicio).map(r => r.id));
  const m = obter(patrulhas[0]);
  const id = m.id, alvo = m.alvo;
  if (alvo.tipo !== 'cacar' || !alvo.regiao) throw Error('caça sem região');
  expect(atenderMissao(b, { a: 'missao', op: 'aceitar', id })).toBe(true);
  const salva = obter(lerFichaDoMundo(JSON.parse(JSON.stringify(ficha)), reino));
  const entregar = () => atenderMissao({ ...b, ficha: salva }, { a: 'missao', op: 'entregar', id });
  expect(salva.missoes.ativas[0]?.regiao).toBe(alvo.regiao);
  expect(progredirMissoes(salva, new Map(), { tipo: 'abate', preset: alvo.preset, regiao: reino.inicio })).toEqual([]);
  entregar();
  expect(salva.reputacao).toEqual({});
  for (let i = 0; i < alvo.qtd; i++) progredirMissoes(salva, new Map(), { tipo: 'abate', preset: alvo.preset, regiao: alvo.regiao });
  if (m.amostra) bolsa.mochila.push({ ...m.amostra, invId: 'amostra', ref: null });
  entregar();
  entregar();
  expect(salva.reputacao).toEqual({ [alvo.regiao]: 1 });
  expect(lerFichaDoMundo(salva, reino)?.reputacao).toEqual(salva.reputacao);
});

it('uma entrega no território hostil repara apenas uma morte local, sem crédito duplicado', () => {
  const e = jogador(), ficha = obter(fichaNova(ctx, reino, 'mago', 'Iara', 'teste'));
  const id = 'reparacao', origem = 'ruinas_do_norte';
  ficha.penalidadesNpc = { [origem]: 1, bosque_de_vidro: 2 };
  ficha.missoes.ativas.push({ id, regiao: origem, dia: 0, progresso: 1, contrato: {
    id, vilas: [regiao.id], nome: 'Patrulha', texto: 'Patrulha', alvo: { tipo: 'cacar', preset: 'slime', regiao: origem, qtd: 1 },
    recompensa: { ouro: 0, xp: 0, itens: [] },
  } });
  const b = { ctx, reino, e, bolsa: obter(e.bolsa), ficha, agora: 1, vila: regiao.id, fonte: regiao.id, regiao,
    perto: () => true, avisar: () => {}, dar: () => {}, darXp: () => {} };
  for (let i = 0; i < 2; i++) atenderMissao(b, { a: 'missao', op: 'entregar', id });
  expect(lerFichaDoMundo(ficha, reino)?.penalidadesNpc).toEqual({ bosque_de_vidro: 2 });
  expect(ficha.reputacao).toEqual({ [origem]: 1 });
});

describe('contratos procedurais', () => {
  it('mantém a parcela de 10% sobre os 13.311 XP base da região de nível 28', () => {
    const ofertas = gerarContratos({ ...base, regiao: { ...regiao, nivel: [28, 28] } }, 12);
    expect(ofertas.length).toBeGreaterThan(0);
    for (const m of ofertas) {
      const extra = m.experiencia === 'nivel' ? base.nivel * 16 : 0;
      expect(m.recompensa.xp).toBe(40 + 28 * 12 + extra + 1331);
    }
  });

  it('mantém os destinos após reabrir a ficha e omite a marcação sem local definido', () => {
    const ficha = obter(fichaNova(ctx, reino, 'mago', 'Iara', 'teste'));
    const contratos = gerarContratos(base, 12);
    ficha.missoes.ativas = contratos.map(contrato => ({ id: contrato.id, contrato, dia: 1, progresso: 0 }));
    const salva = obter(lerFichaDoMundo(JSON.parse(JSON.stringify(ficha)), reino));
    expect(salva.missoes.ativas).toHaveLength(contratos.length);
    for (const ativa of salva.missoes.ativas) {
      const m = obter(ativa.contrato);
      const lugar = destinoDaMissao(reino, m);
      if (m.alvo.tipo === 'entregar' && !m.alvo.comprador) expect(lugar).toBeNull();
      else expect(lugar, m.nome).toMatch(/^(regiao|masmorra|covil):.+/);
      if (m.alvo.tipo === 'cacar' && m.alvo.regiao) expect(lugar).toBe('regiao:' + regiao.id);
      if (m.destinoSugerido) {
        const antigo = { ...m };
        delete antigo.destinoSugerido;
        expect(destinoDaMissao(reino, antigo)).toBe(lugar);
      }
      expect(lugar).toBe(destinoDaMissao(reino, obter(contratos.find(x => x.id === ativa.id))));
    }
  });

  it('compõe objetivos reais em uma região nova e mantém a oferta para todos na janela', () => {
    const c = { ...base, regiao: { ...regiao, id: 'uma_regiao_futura', nome: 'Ilha Nova' } };
    const ofertas = gerarContratos(c, 12);
    expect(gerarContratos(c, 12)).toEqual(ofertas);
    expect(gerarContratos({ ...c, janela: 2 }, 12)[0]?.id).not.toBe(ofertas[0]?.id);
    expect(ofertas.some(m => m.alvo.tipo === 'cacar' && m.alvo.regiao === c.regiao.id && m.texto.includes('Ilha Nova'))).toBe(true);
    expect(ofertas.some(m => m.alvo.tipo === 'dimensao')).toBe(true);
    expect(ofertas.some(m => m.alvo.tipo === 'escoltar')).toBe(true);
    expect(ofertas.some(m => m.alvo.tipo === 'entregar' && m.alvo.comprador)).toBe(true);
    for (const m of ofertas) expect(m.recompensa.itens.every(id => CONTEUDO.itens.has(id))).toBe(true);
  });

  it('guarda os termos, verifica o comprador e paga só uma vez', () => {
    const venda = obter(gerarContratos(base, 12).find(m => m.alvo.tipo === 'entregar' && m.alvo.comprador));
    const a = venda.alvo;
    if (a.tipo !== 'entregar') throw Error('venda');
    const ficha = obter(fichaNova(ctx, reino, 'mago', 'Iara', 'teste'));
    aceitarMissao(ficha, [venda.id], venda.id, 1, 5);
    Object.assign(obter(ficha.missoes.ativas[0]), { contrato: venda, inicio: 1000 });
    const salva = obter(lerFichaDoMundo(JSON.parse(JSON.stringify(ficha)), reino));
    expect(salva.missoes.ativas[0]?.contrato).toEqual(venda);
    const bolsa = [{ invId: 'm', itemId: a.itemId, qtd: a.qtd, ref: null }];
    const mapa = new Map();
    expect(entregarMissao(salva, mapa, bolsa, venda.id, 2, 'outro')).toBe('longe');
    expect(bolsa[0]?.qtd).toBe(a.qtd);
    expect(entregarMissao(salva, mapa, bolsa, venda.id, 2, a.comprador)).toHaveProperty('id', venda.id);
    expect(bolsa).toEqual([]);
    expect(entregarMissao(salva, mapa, bolsa, venda.id, 2, a.comprador)).toBe('missao_invalida');
  });

  it('só criaturas da dimensão certa contam e a prova material é exigida junto', () => {
    const m = obter(gerarContratos(base, 12).find(m => m.alvo.tipo === 'dimensao'));
    if (m.alvo.tipo !== 'dimensao') throw Error('dimensão');
    const ficha = obter(fichaNova(ctx, reino, 'mago', 'Iara', 'teste'));
    const contrato = { ...m, amostra: { itemId: 'lenha', qtd: 1 }, experiencia: 'desempenho' as const };
    ficha.missoes.ativas.push({ id: m.id, progresso: 0, dia: 1, contrato, inicio: 10_000 });
    const mapa = new Map();
    const fato = { tipo: 'abate' as const, preset: 'teste', regiao: null };
    expect(progredirMissoes(ficha, mapa, fato)).toHaveLength(0);
    for (let i = 0; i < m.alvo.qtd; i++) progredirMissoes(ficha, mapa, { ...fato, dimensao: m.alvo.dimensao });
    expect(entregarMissao(ficha, mapa, [], m.id, 1)).toBe('missao_incompleta');
    const premio = entregarMissao(ficha, mapa, [{ invId: 'm', itemId: 'lenha', qtd: 1, ref: null }], m.id, 1, null, 10_000);
    expect(premio).toHaveProperty('recompensa.xp', m.recompensa.xp * 2);
  });

  it('distingue um chefe de uma criatura comum do mesmo tipo', () => {
    const m = obter(gerarContratos(base, 12).find(m => m.alvo.tipo === 'cacar' && m.alvo.somenteChefe));
    if (m.alvo.tipo !== 'cacar') throw Error('chefe');
    const ficha = obter(fichaNova(ctx, reino, 'mago', 'Iara', 'teste'));
    ficha.missoes.ativas.push({ id: m.id, contrato: m, dia: 1, progresso: 0 });
    const fato = { tipo: 'abate' as const, regiao: null, preset: m.alvo.preset };
    expect(progredirMissoes(ficha, new Map(), fato)).toHaveLength(0);
    expect(progredirMissoes(ficha, new Map(), { ...fato, chefe: true })).toHaveLength(1);
  });

  it('um encontro público compartilha as vagas e expira pelo relógio da sala', () => {
    const eu = jogador();
    for (let janela = 0; janela < 30; janela++) {
      const estado = criarEstado({ semente: 1, faseId: 'campo' });
      const eventos = new EncontrosDeMissao();
      const r = { ...regiao, vila: null };
      const agora = janela * 900_000;
      eventos.atualizar(estado, ctx, { tipo: 'regiao', regiao: r }, 'campo', agora, [eu], () => r);
      const o = estado.objetos.find(o => o.objetoId.startsWith('encontro_emissario'));
      if (!o) continue;
      const ofertaDe = (p: string, t = agora) => eventos.oferta(estado, o.objetoId, p, t);
      const oferta = obter(ofertaDe('a'));
      expect(ofertaDe('b', oferta.encontro.ate)).toBeNull();
      oferta.encontro.aceitar();
      expect(ofertaDe('a')?.encontro.vagas).toBe(0);
      for (let i = 1; i < oferta.encontro.vagas; i++) obter(ofertaDe(String(i))).encontro.aceitar();
      expect(ofertaDe('b')).toBeNull();
      return;
    }
    throw Error('nenhum emissário');
  });

  it.each(['viajante','refugiado'])('%s interrompe a rota, mantém o quadro ao alcance e permite aceitar após a leitura', papel => {
    const eu = jogador(), r = { ...regiao, vila: null };
    for (let janela = 0; janela < 40; janela++) {
      const estado = criarEstado({ semente: 1, faseId: 'campo' });
      const perigo = criarInimigo(obter(CONTEUDO.presets.get(obter(r.inimigos[0]))), 'perigo', eu.x + 7, eu.y, ctx.balance);
      estado.entidades.push(eu, perigo);
      const eventos = new EncontrosDeMissao();
      const agora = () => janela * 900_000 + estado.tick * DT_MS;
      const atualizar = () => { eventos.atualizar(estado, ctx, { tipo: 'regiao', regiao: r }, 'campo', agora(), [eu], () => r); };
      atualizar();
      const o = estado.objetos.find(o => o.objetoId.startsWith('encontro_' + papel));
      if (!o) continue;
      const ator = obter(estado.entidades.find(e => e.id.startsWith('encontro-')));
      const ficha = obter(fichaNova(ctx, reino, 'mago', 'Iara', 'teste'));
      const balcao = () => ({
        ctx, reino, e: eu, bolsa: obter(eu.bolsa), ficha, agora: agora(),
        ...interlocutorDoBalcao(estado, eu, ctx.balance.economia.alcanceInteracao, r, r, eventos, 'eu', agora(), obter(o.ref)),
        perto: () => false, avisar: () => {}, dar: () => {}, darXp: () => {},
      });
      posicionar(eu, o.x - 1, o.y);
      ator.caminho = [{ x: o.x + 1, y: o.y }];
      atualizar();
      expect(ator.caminho).toEqual([]);
      const quadro = avisoDoQuadro(balcao());
      if (quadro.tipo !== 'quadro') throw Error('sem quadro');
      const id = obter(quadro.ofertas[0]);
      estado.entidades = estado.entidades.filter(e => e !== perigo);
      for (let i = 0; i < 360; i++) {
        simular(estado,ctx,[],[],DT_MS);
        if (estado.tick % 15 === 0) atualizar();
      }
      expect(balcao().fonte).toBe(quadro.fonte);
      expect(atenderMissao(balcao(), { a:'missao', op:'aceitar', id })).toBe(true);
      expect(ficha.missoes.ativas[0]?.id).toBe(id);
      posicionar(eu, 5, 5);
      atualizar();
      expect(balcao().fonte).toBeNull();
      if (papel === 'viajante') expect(ator.emDialogo).toBe(false);
      return;
    }
    throw Error('encontro ausente');
  });

  it('o resgate transfere o sobrevivente ferido para a escolta do jogador', () => {
    const eu = jogador();
    const r = { ...regiao, vila: null };
    const monstro = criarInimigo(obter(CONTEUDO.presets.get(obter(r.inimigos[0]))), 'perseguidor', eu.x + 7, eu.y, ctx.balance);
    for (let janela = 0; janela < 40; janela++) {
      const estado = criarEstado({ semente: 1, faseId: 'campo' });
      estado.entidades.push(eu, monstro);
      const eventos = new EncontrosDeMissao(), agora = janela * 900_000;
      eventos.atualizar(estado, ctx, { tipo: 'regiao', regiao: r }, 'campo', agora, [eu], () => r);
      const o = estado.objetos.find(o => o.objetoId.startsWith('encontro_refugiado'));
      if (!o) continue;
      const oferta = obter(eventos.oferta(estado, o.objetoId, 'eu', agora));
      const ator = obter(oferta.encontro.protegido);
      ator.hp = 3;
      const m = obter(gerarContratos({ ...base, regiao: r, janela, protegido: ator.preset, papel: 'refugiado' }, 1)[0]);
      expect(m.alvo.tipo).toBe('escoltar');
      const ficha = obter(fichaNova(ctx, reino, 'mago', 'Iara', 'teste'));
      ficha.missoes.ativas.push({ id: m.id, contrato: m, progresso: 0, dia: 1 });
      oferta.encontro.aceitar();
      new EscoltasDaRegiao(r).garantir(estado, ctx, eu, ficha, new Map(), { missao: m.id, ator });
      expect(estado.entidades.filter(e => e.id === ator.id)).toEqual([ator]);
      expect(ator.hp).toBe(3);
      expect(ator.invocacao?.donoId).toBe(eu.id);
      return;
    }
    throw Error('nenhum resgate');
  });

  it('um chefe ferido oferece a trégua e sai sem gerar abate', () => {
    const masmorra = obter(reino.masmorras[0]), eu = jogador();
    const chefe = criarInimigo(obter(CONTEUDO.presets.get(masmorra.boss)), idDoInimigo(0), eu.x, eu.y, ctx.balance);
    chefe.hp = Math.floor(chefe.hpMax / 2);
    const estado = criarEstado({ semente: 1, faseId: 'pacto' });
    estado.entidades.push(eu, chefe);
    const local = { ...ctx, fase: { ...ctx.fase, portaSaida: { x: 2, y: 2, tranca: 'boss' as const, bossIndice: 0 } } };
    const semente = obter(['a', 'b', 'c', 'd'].find(s => hashTexto(s + masmorra.id + '0') % 4 === 0));
    const eventos = new EncontrosDeMissao();
    eventos.atualizar(estado, local, { tipo: 'masmorra', masmorra }, semente, 0, [eu], () => regiao);
    expect(chefe.emDialogo).toBe(true);
    const o = obter(estado.objetos[0]);
    const pedido = obter(eventos.oferta(estado, o.objetoId, 'p', 1));
    pedido.encontro.aceitar();
    expect(estado.saidaAberta).toBe(true);
    expect(estado.entidades).not.toContain(chefe);
    expect(chefe.morto).toBe(false);
  });
});
