// 23/12/2026 (D-231): a saída e a segurança do Mundo pelo servidor real: a página que fecha avisa por HTTP, a recarregada
// não duplica itens, sem conta não se abre sala, o grupo privado só pelo código, o corpo do pedido tem teto e o servidor
// não termina com gravação pendente.

import { request } from 'node:http';
import { matchMaker } from '@colyseus/core';
import { Client } from '@colyseus/sdk';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import type { FichaDoMundo } from '../../src/mundo/ficha-mundo';
import type { SalaMundo } from '../../src/mundo/sala-mundo';
import { conectarMundo } from '../../src/plataforma/transporte-colyseus';
import type { CoordenadorDoMundo } from '../../server/coordenador-mundo';
import { SalaMundoColyseus } from '../../server/salas/sala-mundo';
import { iniciarServidor } from '../../server/servidor';

const VILA = 'regiao:vila_do_centro';
let porta = 0;
let encerrar: () => Promise<void> = () => Promise.resolve();
let coord: CoordenadorDoMundo;
const url = () => `ws://localhost:${String(porta)}`;
const http = (rota: string) => `http://localhost:${String(porta)}${rota}`;

beforeAll(async () => {
  const s = await iniciarServidor({ porta: 0, regiao: 'teste' });
  porta = s.porta;
  encerrar = s.encerrar;
  if (!SalaMundoColyseus.coordenador) throw new Error('sem coordenador');
  coord = SalaMundoColyseus.coordenador;
});

let encerrado = false;
afterAll(async () => { if (!encerrado) await encerrar(); });

async function esperar<T>(achar: () => T | undefined | false, ms = 5000): Promise<T> {
  const inicio = Date.now();
  for (;;) {
    const v = achar();
    if (v !== undefined && v !== false) return v;
    if (Date.now() - inicio > ms) throw new Error('condição não atingida a tempo');
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function entrar(token: string, criar = true) {
  const conexao = await conectarMundo(url(), token, { lugar: VILA, slot: 1, ...(criar && { criar: { classeId: 'mago', nome: 'Nome' } }) });
  const recebidas: MensagemServidor[] = [];
  conexao.transporte.aoReceber((t) => recebidas.push(JSON.parse(t) as MensagemServidor));
  conexao.transporte.enviar(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
  const bem = await esperar(() => recebidas.find((m) => m.t === 'bemVindo'));
  let seq = 0;
  const cmd = (c: unknown) => { conexao.transporte.enviar(JSON.stringify({ t: 'cmd', pacote: { sessaoId: bem.sessaoId, epocaSala: bem.epocaSala, seq: ++seq, tickCliente: 0, cmd: c } })); };
  const mochila = () => { const m = recebidas.filter((x) => x.t === 'privado').at(-1); return m?.t === 'privado' ? m.bolsa?.mochila : undefined; };
  return { conexao, bem, cmd, mochila, recebidas };
}

/** A sala do servidor onde a conexão está. */
const salaDe = (codigo: string) => matchMaker.getLocalRoomById(codigo) as SalaMundoColyseus;
const estadoDe = (codigo: string) => (salaDe(codigo) as unknown as { mundo: SalaMundo }).mundo.estado;
const corpos = (codigo: string) => estadoDe(codigo).entidades.filter((e) => e.arquetipo === 'jogador');

describe('a saída do Mundo', () => {
  it('a chave da sessão, por HTTP, tira o personagem do mundo mesmo com a conexão caída; outra chave não faz nada', async () => {
    const a = await entrar('local:fechou'), b = await entrar('local:olha');
    const codigo = a.conexao.codigo, sala = salaDe(codigo);
    const chave = [...sala.clients].find((c) => (c.auth as { conta?: string }).conta === 'local:fechou')?.reconnectionToken ?? '';
    const sair = (corpo: string) => fetch(http('/mundo/sair'), { method: 'POST', body: corpo });
    expect((await sair(`${codigo}:chave-errada`)).status).toBe(200);
    expect((await sair('lixo')).status).toBe(200);
    a.conexao.derrubar(true);
    await esperar(() => corpos(codigo).some((e) => e.desconectada));
    expect(corpos(codigo)).toHaveLength(2);
    expect((await sair(`${codigo}:${chave}`)).status).toBe(200);
    expect(corpos(codigo).map((e) => e.id)).toEqual([b.bem.entidadeId]);
    expect(coord.estaOnline('local:fechou#1')).toBe(false);
    await esperar(() => b.recebidas.some((m) => m.t === 'eventos' && m.eventos.some((ev) => ev.t === 'desconectou' && ev.id === a.bem.entidadeId)));
    await b.conexao.encerrar();
  });

  it('com a conexão ainda aberta, a chave também encerra, e o cliente recebe o fim', async () => {
    const a = await entrar('local:aberta');
    const codigo = a.conexao.codigo;
    const fim = new Promise<string>((r) => { a.conexao.aoMudar((e) => { if (e === 'encerrada') r(e); }); });
    const chave = [...salaDe(codigo).clients].find((c) => (c.auth as { conta?: string }).conta === 'local:aberta')?.reconnectionToken ?? '';
    await fetch(http('/mundo/sair'), { method: 'POST', body: `${codigo}:${chave}` });
    expect(corpos(codigo)).toHaveLength(0);
    expect(coord.estaOnline('local:aberta#1')).toBe(false);
    expect(await fim).toBe('encerrada');
  });

  it('Sair com a conexão caída avisa por HTTP em vez de deixar o corpo esperando a reserva', async () => {
    const a = await entrar('local:sem-rede');
    const codigo = a.conexao.codigo;
    a.conexao.derrubar();
    await a.conexao.encerrar();
    expect(corpos(codigo)).toHaveLength(0);
    await esperar(() => !coord.estaOnline('local:sem-rede#1'));
  });

  it('recarregar a página não devolve o que foi largado nem perde o que foi ganho', async () => {
    const a = await entrar('local:recarrega');
    const primeiro = (await esperar(() => a.mochila()))[0];
    if (!primeiro) throw new Error('mochila vazia');
    // Quem entra nasce em cima do que largou e pode pegar de volta: conta o que há na mochila e no chão.
    const noChao = () => JSON.stringify(estadoDe(a.conexao.codigo).objetos.filter((x) => x.tipo === 'item')).split(primeiro.itemId).length - 1;
    const naMochila = (m: readonly { itemId: string; qtd: number }[]) => m.filter((x) => x.itemId === primeiro.itemId).reduce((n, x) => n + x.qtd, 0);
    a.cmd({ t: 'soltarItem', invId: primeiro.invId, qtd: primeiro.qtd });
    await esperar(() => a.mochila()?.every((m) => m.invId !== primeiro.invId));
    expect(noChao()).toBe(1);
    // A nuvem recusa justamente a gravação da queda: vale a ficha que ficou no servidor.
    const gravar = vi.spyOn(coord.persistencia, 'gravar').mockRejectedValueOnce(new Error('nuvem fora'));
    a.conexao.derrubar(true);
    await esperar(() => corpos(a.conexao.codigo).some((e) => e.desconectada));
    const b = await entrar('local:recarrega', false);
    gravar.mockRestore();
    const mochila = await esperar(() => b.mochila());
    expect(naMochila(mochila)).toBe(noChao() ? 0 : primeiro.qtd);
    const restou = noChao();
    await b.conexao.encerrar();
    const f = await coord.carregar('local:recarrega', 1);
    expect(naMochila(f?.personagem.bolsa.mochila ?? [])).toBe(restou ? 0 : primeiro.qtd);
  });
});

describe('o que o servidor recusa', () => {
  it('sem conta, ou para um interior sem bilhete, nenhuma sala do Mundo é aberta', async () => {
    const antes = (await matchMaker.query({ name: 'mundo' })).length;
    const pedir = (metodo: string, sala: string, corpo: object, token = '') => fetch(http(`/matchmake/${metodo}/${sala}`), {
      method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(corpo),
    });
    expect((await pedir('joinOrCreate', 'mundo', { lugar: VILA, instancia: 'x1' })).ok).toBe(false);
    expect((await pedir('joinOrCreate', 'mundo', { lugar: 'regiao:campos_do_oeste', instancia: '' })).ok).toBe(false);
    expect((await pedir('joinOrCreate', 'mundo', { lugar: 'masmorra:toca_dos_goblins', instancia: '', slot: 1 }, 'local:alguem')).ok).toBe(false);
    expect((await pedir('joinOrCreate', 'mundo', { lugar: VILA, bilhete: 'inventado' }, 'local:alguem')).ok).toBe(false);
    expect((await pedir('create', 'mundo', { lugar: VILA, slot: 1 }, 'local:alguem')).ok).toBe(false);
    expect((await matchMaker.query({ name: 'mundo' })).length).toBe(antes);
  });

  it('o grupo da campanha só se acha pelo código, que o /metricas não mostra', async () => {
    const cliente = new Client(url());
    const grupo = await cliente.create('campanha', { faseRef: { tipo: 'campanha', id: 'fase-01' }, dificuldade: 'normal' });
    try {
      await expect(new Client(url()).join('campanha', {})).rejects.toThrow('entrada_invalida');
      await expect(new Client(url()).joinOrCreate('campanha', {})).rejects.toThrow('entrada_invalida');
      expect(await (await fetch(http('/metricas'))).text()).not.toContain(grupo.roomId);
      const amigo = await new Client(url()).joinById(grupo.roomId);
      await amigo.leave(true);
    } finally { await grupo.leave(true); }
  });

  it('o corpo grande sem tamanho declarado é cortado no teto', async () => {
    // O 413 pode se perder: o servidor fecha a conexão com dados ainda chegando, e o sistema a derruba (ECONNRESET).
    let enviados = 0, parar = false;
    const status = await new Promise<number | string>((resolve) => {
      const r = request(http('/certificar'), { method: 'POST', headers: { 'content-type': 'text/plain', 'transfer-encoding': 'chunked' } }, (res) => { res.resume(); parar = true; resolve(res.statusCode ?? 0); });
      r.on('error', (e) => { parar = true; resolve((e as { code?: string }).code ?? 'erro'); });
      const pedaco = Buffer.alloc(16 * 1024, 97);
      const mandar = () => {
        if (parar || enviados > 20 * 1024 * 1024) { r.end(); return; }
        enviados += pedaco.length;
        r.write(pedaco, () => setImmediate(mandar));
      };
      mandar();
    });
    expect([413, 'ECONNRESET', 'EPIPE']).toContain(status);
    expect(enviados).toBeLessThan(5 * 1024 * 1024);
    // E, com o tamanho declarado, a resposta chega; o servidor continua de pé.
    expect((await fetch(http('/certificar'), { method: 'POST', body: 'a'.repeat(100_000) })).status).toBe(413);
  });
});

describe('o encerramento', () => {
  // O último: depois dele o processo não aceita mais salas.
  it('espera a nuvem lenta e tenta de novo a que falhou antes de terminar', async () => {
    const a = await entrar('local:deploy');
    const gravadas: FichaDoMundo[] = [];
    const original = coord.persistencia.gravar.bind(coord.persistencia);
    let falhas = 0;
    vi.spyOn(coord.persistencia, 'gravar').mockImplementation(async (conta, slot, ficha) => {
      await new Promise((r) => setTimeout(r, 300));
      if (conta === 'local:deploy' && falhas++ === 0) throw new Error('nuvem fora');
      await original(conta, slot, ficha);
      if (conta === 'local:deploy') gravadas.push(ficha);
    });
    expect(a.mochila).toBeDefined();
    encerrado = true;
    await encerrar();
    expect(falhas).toBeGreaterThanOrEqual(2);
    expect(gravadas.at(-1)?.personagem.nome).toBe('Nome');
    vi.restoreAllMocks();
  }, 30_000);
});
