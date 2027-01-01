// Marco 54 (26/11/2026, D-207): a sala do Mundo contínuo. O atlas inteiro numa sala: cruzar a costura muda a zona
// sem troca de sala, o portal só reposiciona, o PvP é o da zona dos dois e o que está longe hiberna.

import { describe, expect, it } from 'vitest';
import { aplicarPatch } from '../../src/arena/patches';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { buscarEntidade } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { modoPorId } from '../../src/core/conteudo';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { podeFerir } from '../../src/modos/relacao';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { fichaNova, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { eventoDaRegiao } from '../../src/mundo/eventos-mundo';
import { montarMundoContinuo } from '../../src/mundo/mundo-continuo';
import { limitesDasCriaturas, reinoDoConteudo } from '../../src/mundo/reino';
import { SalaMundoContinuo } from '../../src/mundo/sala-continua';
import { MODO_MUNDO, SalaMundo } from '../../src/mundo/sala-mundo';
import { PedrasParty } from '../../src/mundo/pedras-party';
import { lerLugar } from '../../src/mundo/lugares';
import { zonaEm } from '../../src/mundo/zonas';
import { celulaDoPortal } from '../../src/mundo/portais-temporarios';
import { pontoDoPortao } from '../../src/world/refugio';
import { ClienteArena } from '../../src/net/cliente';
import { CONTEUDO } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

const REINO = reinoDoConteudo(CONTEUDO);
const MUNDO = montarMundoContinuo(CONTEUDO, REINO, modoPorId(CONTEUDO, MODO_MUNDO));
const relogio = 1_000_000;

function sala(): SalaMundoContinuo {
  return new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { semente: 9, agora: () => relogio });
}

function ficha(id: string): FichaDoMundo {
  return obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'guerreiro', 'Tester', id), 'ficha');
}

function entrar(s: SalaMundo, identidade: string, regiao = REINO.inicio) {
  s.reservar(identidade, ficha(`pers-${identidade}`), s instanceof SalaMundoContinuo ? s.chegadaNoAtlas(regiao, null) : null);
  const recebidas: MensagemServidor[] = [];
  const conexao = s.conectar((t) => recebidas.push(JSON.parse(t) as MensagemServidor), identidade);
  conexao.receber(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
  const bem = recebidas.find((m) => m.t === 'bemVindo');
  if (bem?.t !== 'bemVindo') throw new Error(`não entrou: ${JSON.stringify(recebidas.slice(0, 2))}`);
  const avisos = () => recebidas.flatMap((m): AvisoDoMundo[] => (m.t === 'mundo' ? [m.aviso] : []));
  const e = (): Entidade => obter(buscarEntidade(s.estado, bem.entidadeId), 'entidade');
  return { conexao, recebidas, bem, avisos, e, enviar: (msg: unknown) => { conexao.receber(JSON.stringify(msg)); } };
}

const rodar = (s: SalaMundoContinuo, n = 1) => {
  for (let i = 0; i < n; i++) s.tick(DT_MS);
};

describe('sala do Mundo contínuo', () => {
  it('a pedra de retorno acompanha o aliado e volta para a mochila se ele deixa a party', () => {
    const s = sala(), eu = entrar(s, 'autor'), aliada = entrar(s, 'lia', 'eclipse_baluarte');
    rodar(s, 60); // A abertura dos portões também pode conceder uma pedra.
    const bolsa = obter(eu.e().bolsa, 'bolsa');
    bolsa.mochila.push({ invId: 'volta', itemId: 'pergaminho_retorno', qtd: 2, ref: null });
    const saldo = () => bolsa.mochila.reduce((n, m) => n + (m.itemId === 'pergaminho_retorno' ? m.qtd : 0), 0);
    const inicial = saldo();
    const ir = () => { eu.enviar({ t: 'viajar', destino: 'aliado:pers-lia', pagamento: 'pergaminho' }); };
    ir();
    expect(saldo()).toBe(inicial);
    s.definirGrupo('autor', 'g');
    s.definirGrupo('lia', 'g');
    eu.enviar({ t: 'acaoMundo', acao: { a: 'destinosRetorno' } });
    expect(eu.avisos().at(-1)).toMatchObject({ tipo: 'destinosRetorno', aliados: [{ id: 'pers-lia' }] });
    ir();
    expect(saldo()).toBe(inicial - 1);
    s.definirGrupo('lia', null);
    const tempo = Math.ceil(s.ctx.balance.mundo.retorno.conjuracaoMs / DT_MS) + 2;
    rodar(s, tempo);
    expect(eu.avisos()).toContainEqual({ tipo: 'retorno', fim: 'cancelado' });
    expect(saldo()).toBe(inicial);
    s.definirGrupo('lia', 'g');
    ir();
    const chegada = obter(s.chegadaNoAtlas('eclipse_baluarte', { x: 120, y: 120 }), 'chegada');
    posicionar(aliada.e(), chegada.x, chegada.y);
    rodar(s, tempo);
    expect(eu.avisos()).toContainEqual({ tipo: 'retorno', fim: 'concluido' });
    expect(Math.hypot(eu.e().x - aliada.e().x, eu.e().y - aliada.e().y)).toBeLessThan(9);
    expect(saldo()).toBe(inicial - 1);
  });

  it('entre salas usa o personagem certo e a instância da party, mesmo com ids locais iguais', () => {
    const pedrasParty = new PedrasParty();
    const atlas = new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { pedrasParty, semente: 9, agora: () => relogio });
    const id = obter(REINO.masmorras[0], 'masmorra').id;
    const lugar = 'masmorra:' + id, instancia = 'grupo:g:' + id;
    const salaInterna = new SalaMundo(REINO, obter(lerLugar(REINO, lugar), lugar), CONTEUDO,
      { pedrasParty, instancia, semente: 7, agora: () => relogio });
    const eu = entrar(atlas, 'autor'), lia = entrar(salaInterna, 'lia');
    atlas.definirGrupo('autor', 'g');
    salaInterna.definirGrupo('lia', 'g');
    obter(eu.e().bolsa, 'bolsa').mochila.push({ invId: 'volta', itemId: 'pergaminho_retorno', qtd: 1, ref: null });
    eu.enviar({ t: 'viajar', destino: 'aliado:pers-lia', pagamento: 'pergaminho' });
    rodar(atlas, Math.ceil(atlas.ctx.balance.mundo.retorno.conjuracaoMs / DT_MS) + 2);
    expect(atlas.retirarPendencias().find(p => p.tipo === 'trocar')).toMatchObject({
      destino: lugar, instancia, chegada: { x: lia.e().x, y: lia.e().y },
    });
  });

  it('só o convidado aceita o chamado, que cobra do autor uma vez e respeita a recusa, o prazo e a party', () => {
    let agora = relogio;
    const s = new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { semente: 9, agora: () => agora });
    const eu = entrar(s, 'autor'), lia = entrar(s, 'lia', 'eclipse_baluarte'), outro = entrar(s, 'outro');
    const pedra = { invId: 'chamado', itemId: 'pedra_chamado', qtd: 2, ref: null };
    obter(eu.e().bolsa, 'bolsa').mochila.push(pedra);
    for (const id of ['autor', 'lia', 'outro']) s.definirGrupo(id, 'g');
    const chamar = () => {
      eu.enviar({ t: 'acaoMundo', acao: { a: 'chamadoParty', op: 'chamar', alvo: 'pers-lia' } });
      const a = lia.avisos().at(-1);
      if (a?.tipo !== 'chamadoParty') throw Error('Convite ausente');
      return a.numero;
    };
    const responder = (numero: number, aceitar = true, quem = lia) => {
      quem.enviar({ t: 'acaoMundo', acao: { a: 'chamadoParty', op: 'responder', numero, aceitar } });
    };
    responder(chamar(), false);
    const vencido = chamar();
    agora += 1000 * s.ctx.balance.mundo.grupo.conviteS;
    responder(vencido);
    const antigo = chamar();
    s.definirGrupo('lia', null);
    s.definirGrupo('lia', 'g');
    responder(antigo);
    const semPedra = chamar();
    pedra.qtd = 0;
    responder(semPedra);
    expect(lia.avisos().at(-1)).toMatchObject({ tipo: 'resultadoChamado', resultado: 'cancelado' });
    pedra.qtd = 2;
    const convite = chamar();
    responder(convite, true, outro);
    expect(pedra.qtd).toBe(2);
    expect(zonaEm(MUNDO.zonas, lia.e().x, lia.e().y)).toBe('eclipse_baluarte');
    responder(convite);
    responder(convite);
    expect(pedra.qtd).toBe(1);
    expect(Math.hypot(eu.e().x - lia.e().x, eu.e().y - lia.e().y)).toBeLessThan(4);
  });
  it('manda o aliado e o mercador móvel distantes nas coordenadas do atlas e retira o aliado ao sair da party', () => {
    const s = sala();
    const eu = entrar(s, 'eu');
    const aliado = entrar(s, 'aliado', 'eclipse_baluarte');
    const recebido = () => {
      let estado = eu.bem.estado;
      for (const m of eu.recebidas) {
        if (m.t === 'estado') estado = m.estado;
        if (m.t === 'patch') estado = aplicarPatch(estado, m.patch);
      }
      return estado;
    };
    const mercador = obter(s.estado.objetos.find(o => o.tipo === 'loja' && o.ref === 'errante' &&
      Math.hypot(o.x - eu.e().x, o.y - eu.e().y) > 100), 'mercador em outra região');
    const partida = { x: mercador.x, y: mercador.y };
    rodar(s, 3);
    expect(buscarEntidade(recebido(), aliado.e().id)).toBeUndefined();
    s.definirGrupo('eu', 'g');
    s.definirGrupo('aliado', 'g');
    rodar(s, 6);
    const mapa = recebido();
    expect(buscarEntidade(mapa, aliado.e().id)).toBeUndefined();
    expect(mapa.aliadosMapa).toEqual([{ id: aliado.e().id, nome: aliado.e().nome, x: aliado.e().x, y: aliado.e().y, morto: false }]);
    expect({ x: mercador.x, y: mercador.y }).not.toEqual(partida);
    expect(mapa.objetos.find(o => o.objetoId === mercador.objetoId)).toMatchObject({ x: mercador.x, y: mercador.y });
    const cameras = (ativas: boolean) => {
      eu.enviar({ t: 'acaoMundo', acao: { a: 'camerasParty', ativas } });
      rodar(s, 6);
      return recebido();
    };
    const cena = cameras(true);
    expect(buscarEntidade(cena, aliado.e().id)).toMatchObject({ x: aliado.e().x, y: aliado.e().y, grupo: 'g' });
    expect(cena.aliadosMapa).toBeUndefined();
    const semCameras = cameras(false);
    expect(buscarEntidade(semCameras, aliado.e().id)).toBeUndefined();
    expect(semCameras.aliadosMapa?.[0]?.id).toBe(aliado.e().id);
    s.definirGrupo('aliado', null);
    rodar(s, 6);
    expect(buscarEntidade(recebido(), aliado.e().id)).toBeUndefined();
    expect(recebido().aliadosMapa).toBeUndefined();
  });

  it('só anuncia a loja real, inclusive ao entrar em uma zona sem vila, e a retira mesmo longe de todos', () => {
    const regiao = 'campos_do_oeste';
    const area = obter(MUNDO.atlas.areas.get(regiao), 'área');
    let agora = 0;
    const evento = () => eventoDaRegiao(regiao, 'normal', agora, BALANCE_PADRAO.mundo.eventos);
    for (; agora < 100 * 3_600_000 && evento()?.evento !== 'mercador_errante'; agora += 60_000) { /* primeira visita */ }
    const fim = obter(evento(), 'mercador').fim;
    const s = new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { semente: 9, agora: () => agora });
    entrar(s, 'distante');
    rodar(s, 60);
    const lojas = () => s.estado.objetos.filter(o => o.objetoId === `evento-mercador:${regiao}`);
    expect(lojas()).toHaveLength(1);
    const loja = obter(lojas()[0], 'loja');
    const c = entrar(s, 'visitante', regiao);
    expect(c.avisos().filter(a => a.tipo === 'evento')).toEqual([{
      tipo: 'evento', evento: 'mercador_errante', fim, mercador: { x: loja.x - area.x, y: loja.y - area.y },
    }]);
    const inicio = obter(s.chegadaNoAtlas(REINO.inicio, null), 'vila');
    posicionar(c.e(), inicio.x, inicio.y);
    rodar(s, 60);
    agora = fim;
    rodar(s, 60);
    expect(lojas()).toHaveLength(0);
    entrar(s, 'outro', regiao);
    expect(lojas()).toHaveLength(0);
  });

  it('na caça aos baús os monstros distantes acordam perto da party sem acordar o mapa público', () => {
    class SalaTeste extends SalaMundoContinuo {
      partida(id: string) { return this.sessaoDaEntidade(id)?.partida; }
    }
    const s = new SalaTeste(REINO, CONTEUDO, MUNDO, { semente: 9, agora: () => relogio });
    const regiao = 'campos_do_oeste';
    const a = entrar(s, 'u1', regiao), b = entrar(s, 'u2', regiao);
    s.definirGrupo('u1', 'party');
    s.definirGrupo('u2', 'party');
    const distante = obter(MUNDO.estado.entidades.find(e => e.equipe === 'inimigos' &&
      zonaEm(MUNDO.zonas, e.x, e.y) === regiao && !buscarEntidade(s.estado, e.id)), 'monstro adormecido');
    a.enviar({ t: 'acaoMundo', acao: { a: 'desafio', op: 'convidar', convidados: [b.e().id], regras: { modo: 'baus', meta: 1, total: 4 } } });
    const aviso = obter(b.avisos().find(v => v.tipo === 'desafio'), 'convite');
    b.enviar({ t: 'acaoMundo', acao: { a: 'desafio', op: 'aceitar', id: aviso.placar.id } });
    const campo = obter(s.partida(a.e().id), 'partida');
    expect(buscarEntidade(campo, distante.id)).toBeUndefined();
    posicionar(obter(buscarEntidade(campo, a.e().id), 'participante'), distante.x, distante.y);
    rodar(s, BALANCE_PADRAO.mundo.hibernacao.aCadaTicks);
    expect(buscarEntidade(campo, distante.id)?.preset).toBe(distante.preset);
    expect(buscarEntidade(s.estado, distante.id)).toBeUndefined();
    expect(campo.objetos.filter(o => o.tipo === 'bau')).toHaveLength(4);
  });

  it('entra ao lado da pedra da vila e avisa a zona como lugar', () => {
    const s = sala();
    const c = entrar(s, 'u1');
    expect(zonaEm(MUNDO.zonas, c.e().x, c.e().y)).toBe(REINO.inicio);
    const lugar = c.avisos().find((a) => a.tipo === 'lugar');
    expect(lugar?.tipo === 'lugar' && lugar.lugar).toBe(`regiao:${REINO.inicio}`);
  });

  it('cruzar a costura muda a zona sem trocar de sala', () => {
    const s = sala();
    const c = entrar(s, 'u1');
    rodar(s, 2);
    const campos = obter(MUNDO.atlas.areas.get('campos_do_oeste'), 'área');
    posicionar(c.e(), campos.x + (campos.largura >> 1), campos.y + (campos.altura >> 1));
    rodar(s, 2);
    expect(s.retirarPendencias().some((p) => p.tipo === 'trocar')).toBe(false);
    const lugares = c.avisos().filter((a) => a.tipo === 'lugar');
    expect(lugares.at(-1)?.tipo === 'lugar' && lugares.at(-1)).toMatchObject({ lugar: 'regiao:campos_do_oeste' });
    expect(c.avisos().some((a) => a.tipo === 'descoberta' && a.lugar === 'regiao:campos_do_oeste')).toBe(true);
  });

  it('o portal leva à outra vila sem sair da sala', () => {
    const s = sala();
    const c = entrar(s, 'u1');
    obter(c.e().bolsa, 'bolsa').ouro = 10_000;
    const pedra = obter(s.estado.objetos.find((o) => o.tipo === 'pedra_portal' && zonaEm(MUNDO.zonas, o.x, o.y) === REINO.inicio), 'pedra');
    posicionar(c.e(), pedra.x, pedra.y + 1);
    c.enviar({ t: 'viajar', destino: 'eclipse_baluarte', pagamento: 'ouro' });
    expect(s.retirarPendencias().some((p) => p.tipo === 'trocar')).toBe(false);
    expect(zonaEm(MUNDO.zonas, c.e().x, c.e().y)).toBe('eclipse_baluarte');
  });

  it.each([
    { caso: 'na mesma região', regiao: 'vila_do_centro', x: 90, y: 90, portao: false },
    { caso: 'em outro reino', regiao: 'eclipse_baluarte', x: 120, y: 120, portao: false },
    { caso: 'em uma vila fechada', regiao: 'eclipse_baluarte', x: 77, y: 77, portao: true },
  ])('abre o Portal temporário $caso e atravessa nos dois sentidos', ({ regiao, x, y, portao }) => {
    const s = sala();
    const c = entrar(s, 'u1');
    const mochila = obter(c.e().bolsa, 'bolsa').mochila;
    mochila.push({ invId: 'pt1', itemId: 'portal_temporario', qtd: 2, ref: null });
    const origem = { x: c.e().x, y: c.e().y };
    const destino = { lugar: `regiao:${regiao}`, x, y };
    const alvo = obter(s.chegadaNoAtlas(regiao, destino), 'destino no atlas');
    const pontas = () => s.estado.objetos.filter(o => o.tipo === 'portal_temporario');
    const atravessar = (seq: number) => {
      c.enviar({ t: 'cmd', pacote: { sessaoId: c.bem.sessaoId, seq, epocaSala: s.epoca, tickCliente: s.estado.tick, cmd: { t: 'interagir' } } });
      rodar(s, 4);
    };

    c.enviar({ t: 'acaoMundo', acao: { a: 'portal', ...destino } });
    expect(c.avisos().at(-1)).toMatchObject({ tipo: 'portalAberto', destino: destino.lugar });
    expect(mochila.find(m => m.itemId === 'portal_temporario')?.qtd).toBe(1);
    // A sincronização periódica e a hibernação não devem duplicar nem esconder a ponta distante.
    rodar(s, 30 + BALANCE_PADRAO.mundo.hibernacao.aCadaTicks);
    expect(pontas()).toHaveLength(2);
    expect(pontas()[0]).toMatchObject(origem);
    const volta = obter(pontas()[1], 'ponta de volta');
    expect(zonaEm(MUNDO.zonas, volta.x, volta.y)).toBe(regiao);
    if (portao) {
      const vila = obter(s.ctx.fase.refugios?.find(r => r.vila && r.regiao === regiao), 'vila');
      expect(s.ctx.modo.vilasFechadas).toContain(regiao);
      expect(volta).toMatchObject(pontoDoPortao(vila));
    } else {
      expect(volta).toMatchObject(celulaDoPortal(s.ctx, alvo));
    }
    atravessar(1);
    expect(c.e()).toMatchObject({ x: volta.x, y: volta.y });
    expect(pontas()).toHaveLength(2);
    atravessar(2);
    expect(c.e()).toMatchObject(origem);
    expect(s.retirarPendencias().some(p => p.tipo === 'trocar')).toBe(false);
  });

  it('o cliente vê a ponta de ida e a de volta, e só a party recebe o portal compartilhado', () => {
    let agora = relogio;
    const s = new SalaMundoContinuo(REINO, CONTEUDO, MUNDO, { semente: 9, agora: () => agora });
    function conectar(id: string) {
      s.reservar(id, ficha(`pers-${id}`), s.chegadaNoAtlas(REINO.inicio, null));
      let receber: (texto: string) => void = () => {};
      const conexao = s.conectar(texto => { receber(texto); }, id);
      const cliente = new ClienteArena({
        ctx: s.ctx, nome: id, pedidoFicha: null, agoraMs: () => s.estado.tick * DT_MS,
        transporte: { enviar: conexao.receber, aoReceber: fn => { receber = fn; }, fechar: conexao.fechar },
      });
      cliente.entrar();
      const pontas = () => obter(cliente.previsto, 'estado do cliente').objetos.filter(o => o.tipo === 'portal_temporario');
      return { cliente, conexao, pontas };
    }
    const dono = conectar('dono'), aliado = conectar('aliado'), outro = conectar('outro');
    const eu = obter(buscarEntidade(s.estado, obter(dono.cliente.entidadeId, 'id')), 'dono');
    obter(eu.bolsa, 'bolsa').mochila.push({ invId: 'pt1', itemId: 'portal_temporario', qtd: 2, ref: null });
    const abrir = () => { dono.cliente.acaoDoMundo({ a: 'portal', lugar: 'regiao:eclipse_baluarte', x: 120, y: 120 }); };
    rodar(s, 6); // O portal novo chega pelo patch, depois do primeiro estado completo.
    abrir();
    rodar(s, 6);
    const ida = obter(s.estado.objetos.find(o => o.tipo === 'portal_temporario' && o.x === eu.x && o.y === eu.y), 'ida');
    const niveis = (id: string) => limitesDasCriaturas(REINO, obter(REINO.regioes.find(r => r.id === id), id));
    expect(ida.niveisDestino).toEqual(niveis('eclipse_baluarte'));
    expect(dono.pontas()).toEqual([ida]);
    expect(outro.pontas()).toHaveLength(0);
    expect(dono.cliente.base?.entidades.every(e => e.bolsa === null)).toBe(true);

    dono.cliente.enviarComando({ t: 'interagir' });
    rodar(s, 9);
    expect(zonaEm(MUNDO.zonas, eu.x, eu.y)).toBe('eclipse_baluarte');
    const volta = obter(s.estado.objetos.find(o => o.tipo === 'portal_temporario' && o.ref !== ida.ref), 'volta');
    expect(volta.niveisDestino).toEqual(niveis(REINO.inicio));
    expect(dono.pontas()).toEqual([volta]);
    dono.conexao.fechar();
    dono.conexao.retomar();
    rodar(s, 6);
    expect(dono.pontas()).toEqual([volta]);

    dono.cliente.enviarComando({ t: 'interagir' });
    rodar(s, 9);
    expect(dono.pontas()).toEqual([ida]);
    s.definirGrupo('dono', 'g');
    s.definirGrupo('aliado', 'g');
    abrir();
    rodar(s, 6);
    expect(dono.pontas()).toHaveLength(1);
    expect(aliado.pontas()).toEqual(dono.pontas());
    expect(outro.pontas()).toHaveLength(0);
    s.definirGrupo('aliado', null);
    rodar(s, 6);
    expect(aliado.pontas()).toHaveLength(0);
    expect(dono.pontas()).toHaveLength(1);
    agora += s.ctx.balance.mundo.portalTemporario.duracaoS * 1000;
    rodar(s, 33);
    expect(dono.pontas()).toHaveLength(0);
  });

  it('o PvP é da zona dos dois', () => {
    const s = sala();
    const a = entrar(s, 'u1');
    const b = entrar(s, 'u2');
    const perigosa = obter(REINO.regioes.find((r) => REINO.perigos[r.perigo].pvp), 'região perigosa');
    const area = obter(MUNDO.atlas.areas.get(perigosa.id), 'área');
    const meio = { x: area.x + (area.largura >> 1), y: area.y + (area.altura >> 1) };
    a.e().equipe = 'x';
    b.e().equipe = 'x';
    expect(podeFerir(a.e(), b.e(), s.ctx.modo)).toBe(false);
    posicionar(a.e(), meio.x, meio.y);
    posicionar(b.e(), meio.x + 1, meio.y);
    expect(podeFerir(a.e(), b.e(), s.ctx.modo)).toBe(true);
  });

  it('o que está longe dorme e o estado da sala fica pequeno', () => {
    const s = sala();
    entrar(s, 'u1');
    rodar(s, BALANCE_PADRAO.mundo.hibernacao.aCadaTicks + 1);
    expect(s.estado.entidades.length).toBeLessThan(MUNDO.estado.entidades.length / 10);
    expect(s.dormindo().entidades).toBeGreaterThan(MUNDO.estado.entidades.length / 2);
  });
});
