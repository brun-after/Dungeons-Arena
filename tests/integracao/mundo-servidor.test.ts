// Marco 29 (30/10/2026, D-128): o Mundo pelo servidor real, com a persistência em memória (a conta `local:` dos
// testes): criar o personagem na vila de início, a lista da conta, a troca de sala pelo bilhete ao passar pela
// borda, a recusa de quem entra fora da vila salva e a ficha gravada ao sair.

import { matchMaker } from '@colyseus/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { MensagemServidor } from '../../src/arena/protocolo';
import { versaoDoConteudo } from '../../src/arena/protocolo';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { conectarMundo, personagensDoMundo, excluirPersonagemDoMundo, renomearPersonagemDoMundo } from '../../src/plataforma/transporte-colyseus';
import { SalaMundoColyseus } from '../../server/salas/sala-mundo';
import { iniciarServidor } from '../../server/servidor';

let porta = 0;
let encerrar: () => Promise<void> = () => Promise.resolve();
const url = () => `ws://localhost:${String(porta)}`;

beforeAll(async () => {
  const s = await iniciarServidor({ porta: 0, regiao: 'teste' });
  porta = s.porta;
  encerrar = s.encerrar;
});

afterAll(async () => {
  await encerrar();
});

async function esperar<T>(achar: () => T | undefined, ms = 5000): Promise<T> {
  const inicio = Date.now();
  for (;;) {
    const v = achar();
    if (v !== undefined) return v;
    if (Date.now() - inicio > ms) throw new Error('condição não atingida a tempo');
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function entrarNoLugar(token: string, pedido: Parameters<typeof conectarMundo>[2]) {
  const conexao = await conectarMundo(url(), token, pedido);
  const recebidas: MensagemServidor[] = [];
  conexao.transporte.aoReceber((t) => recebidas.push(JSON.parse(t) as MensagemServidor));
  conexao.transporte.enviar(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
  const bem = await esperar(() => recebidas.find((m) => m.t === 'bemVindo' || m.t === 'erro'));
  if (bem.t !== 'bemVindo') throw new Error(JSON.stringify(bem));
  const aviso = <T extends AvisoDoMundo['tipo']>(tipo: T) =>
    recebidas.flatMap((m) => (m.t === 'mundo' && m.aviso.tipo === tipo ? [m.aviso as Extract<AvisoDoMundo, { tipo: T }>] : []))[0];
  return { conexao, recebidas, bem, aviso };
}

describe('Mundo (servidor real)', () => {
  it('renomeia só o personagem da conta fora do jogo e preserva o último acesso e a ficha', async () => {
    const token = 'local:renomear';
    const lugar = 'regiao:vila_do_centro';
    const banco = SalaMundoColyseus.coordenador?.persistencia;
    if (!banco) throw new Error('sem persistência');
    const criar = async (slot: number, nome: string) => entrarNoLugar(token, { lugar, slot, criar: { classeId: 'mago', nome } });
    const a = await criar(4, 'Primeira');
    await a.conexao.encerrar();
    const b = await criar(2, 'Segunda');
    const id = (await banco.carregar(token, 2))?.personagem.bolsa.personagemId;
    if (!id) throw new Error('sem personagem');
    const trocar = (nome: string) => renomearPersonagemDoMundo(url(), token, 2, id, nome);
    try {
      await expect(trocar('Nova')).rejects.toThrow('ja_jogando');
    } finally { await b.conexao.encerrar(); }
    const volta = await entrarNoLugar(token, { lugar, slot: 4 });
    await volta.conexao.encerrar();
    const antes = await banco.carregar(token, 2);
    await expect(renomearPersonagemDoMundo(url(), 'local:outra', 2, id, 'Nova')).rejects.toThrow('sem_personagem');
    await expect(renomearPersonagemDoMundo(url(), token, 2, 'id-antigo', 'Nova')).rejects.toThrow('sem_personagem');
    await expect(trocar('  ')).rejects.toThrow('nome_invalido');
    await expect(trocar('a'.repeat(25))).rejects.toThrow('nome_invalido');
    await trocar('Lua Nova');
    expect(await banco.carregar(token, 2)).toEqual({ ...antes, personagem: { ...antes?.personagem, nome: 'Lua Nova' } });
    const { personagens } = await personagensDoMundo(url(), token);
    expect(personagens.find(p => p.slot === 2)).toMatchObject({ nome: 'Lua Nova', personagemId: id });
    expect(personagens.find(p => p.slot === 4)?.jogadoEm).toBeGreaterThan(antes?.jogadoEm ?? 0);
  });

  it('durante o aquecimento, recusa a entrada sem abrir a sala (D-231); a criada pela metade é descartada sem erro', async () => {
    const criar = vi.spyOn(SalaMundoColyseus.prototype, 'onCreate'), descartar = vi.spyOn(SalaMundoColyseus.prototype, 'onDispose');
    try {
      await expect(conectarMundo(url(), 'local:aquecimento', { lugar: 'mundo', slot: 1 })).rejects.toThrow('mundo_aquecendo');
      expect(criar).not.toHaveBeenCalled();
      await expect(matchMaker.createRoom('mundo', { lugar: 'mundo', instancia: '' })).rejects.toThrow('mundo_aquecendo');
      await esperar(() => descartar.mock.results[0]);
      expect(descartar.mock.results.map(r => r.type)).toEqual(['return']);
    } finally {
      criar.mockRestore();
      descartar.mockRestore();
    }
  });

  it('aceita o quinto personagem e só exclui o slot da conta, com nome correto e fora do jogo', async () => {
    const token = 'local:cinco-slots';
    const a = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 5, criar: { classeId: 'mago', nome: 'Quinto' } });
    try {
      await expect(excluirPersonagemDoMundo(url(), token, 5, 'Quinto')).rejects.toThrow('ja_jogando');
      await expect(excluirPersonagemDoMundo(url(), 'local:outra-conta', 5, 'Quinto')).rejects.toThrow('sem_personagem');
      await expect(excluirPersonagemDoMundo(url(), 'invalido', 5, 'Quinto')).rejects.toThrow('sem_conta');
    } finally { await a.conexao.encerrar(); }
    await expect(excluirPersonagemDoMundo(url(), token, 5, 'Outro')).rejects.toThrow('nome_diferente');
    expect(await personagensDoMundo(url(), token)).toMatchObject({ limiteSlots: 5, personagens: [{ slot: 5, nome: 'Quinto' }] });
    await excluirPersonagemDoMundo(url(), token, 5, 'Quinto');
    expect(await personagensDoMundo(url(), token)).toEqual({ limiteSlots: 5, personagens: [] });
    const b = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 5, criar: { classeId: 'guerreiro', nome: 'Novo' } });
    await b.conexao.encerrar();
    await expect(conectarMundo(url(), token, { lugar: 'regiao:vila_do_centro', slot: 6, criar: { classeId: 'mago', nome: 'Sexto' } })).rejects.toThrow('slot_invalido');
  });
  it('a ampliação pertence à conta, vale sem personagens e permanece após excluir o décimo', async () => {
    const token = 'local:dez-slots';
    const coord = SalaMundoColyseus.coordenador;
    if (!coord) throw new Error('sem coordenador');
    const limite = vi.spyOn(coord.persistencia, 'limiteDeSlots').mockImplementation(conta => Promise.resolve(conta === token ? 10 : 5));
    const lugar = 'regiao:vila_do_centro';
    const criar = { classeId: 'mago', nome: 'Decimo' };
    try {
      expect(await personagensDoMundo(url(), token)).toEqual({ limiteSlots: 10, personagens: [] });
      const a = await entrarNoLugar(token, { lugar, slot: 10, criar });
      await a.conexao.encerrar();
      expect(await personagensDoMundo(url(), token)).toMatchObject({ limiteSlots: 10, personagens: [{ slot: 10, nome: 'Decimo' }] });
      const b = await entrarNoLugar(token, { lugar, slot: 10 });
      await b.conexao.encerrar();
      await expect(conectarMundo(url(), token, { lugar, slot: 11, criar })).rejects.toThrow('slot_invalido');
      await expect(conectarMundo(url(), 'local:nova', { lugar, slot: 10, criar })).rejects.toThrow('slot_invalido');
      await expect(excluirPersonagemDoMundo(url(), 'local:nova', 10, 'Decimo')).rejects.toThrow('slot_invalido');
      await excluirPersonagemDoMundo(url(), token, 10, 'Decimo');
      expect(await personagensDoMundo(url(), token)).toEqual({ limiteSlots: 10, personagens: [] });
    } finally { limite.mockRestore(); }
  });
  it('cria o personagem na vila, lista na conta e não deixa entrar duas vezes', async () => {
    const token = 'local:conta-a';
    const a = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 1, criar: { classeId: 'mago', nome: 'Merlin' } });
    expect(a.aviso('lugar')).toMatchObject({ lugar: 'regiao:vila_do_centro', canal: 1 });
    const { personagens: lista } = await personagensDoMundo(url(), token);
    expect(lista).toEqual([expect.objectContaining({ slot: 1, nome: 'Merlin', classeId: 'mago', vilaSalva: 'vila_do_centro' })]);
    await expect(conectarMundo(url(), token, { lugar: 'regiao:vila_do_centro', slot: 1 })).rejects.toThrow();
    await a.conexao.encerrar();
  });

  it('lista os acampamentos atuais da sessão mesmo quando o save anterior ainda está sem eles', async () => {
    const token = 'local:nascimento-camp';
    const a = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 1, criar: { classeId: 'mago', nome: 'Acampado' } });
    await a.conexao.encerrar();
    const coord = SalaMundoColyseus.coordenador;
    const ficha = await coord?.carregar(token, 1);
    if (!coord || !ficha) throw new Error('sem ficha');
    ficha.acampamento = { regiao: 'campos_do_oeste', x: 40, y: 40, ateMs: coord.horaDoMundo() + 60000, acesoAteMs: 0, caixa: { itens: [], ouro: 0 } };
    const id = ficha.personagem.bolsa.personagemId;
    coord.acampados.set(id, { identidade: token + '#1', ficha, salas: new Map() });
    try {
      const { personagens: [p] } = await personagensDoMundo(url(), token);
      expect(p?.acampamentos).toMatchObject([{ estado: 'ativo', regiao: 'campos_do_oeste' }]);
    } finally { coord.acampados.delete(id); }
  });

  it('dois personagens na mesma região caem na mesma sala (o canal 1)', async () => {
    const x = await entrarNoLugar('local:conta-x', { lugar: 'regiao:vila_do_centro', slot: 1, criar: { classeId: 'mago', nome: 'X' } });
    const y = await entrarNoLugar('local:conta-y', { lugar: 'regiao:vila_do_centro', slot: 1, criar: { classeId: 'guerreiro', nome: 'Y' } });
    expect(y.conexao.codigo).toBe(x.conexao.codigo);
    await x.conexao.encerrar();
    await y.conexao.encerrar();
  });

  it('sem conta, o servidor recusa; fora da vila salva também', async () => {
    await expect(conectarMundo(url(), 'token-qualquer', { lugar: 'regiao:vila_do_centro', slot: 1 })).rejects.toThrow();
    const token = 'local:conta-b';
    const b = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 2, criar: { classeId: 'guerreiro', nome: 'B' } });
    await b.conexao.encerrar();
    await new Promise((r) => setTimeout(r, 300));
    await expect(conectarMundo(url(), token, { lugar: 'regiao:campos_do_oeste', slot: 2 })).rejects.toThrow(/fora_da_vila_salva/);
  });

  it('a página recarregada assume o personagem da sessão caída, sem esperar a reserva de reconexão', async () => {
    const token = 'local:conta-d';
    const a = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 1, criar: { classeId: 'mago', nome: 'Volta' } });
    a.conexao.derrubar(true);
    await new Promise((r) => setTimeout(r, 300));
    const b = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 1 });
    expect(b.aviso('lugar')).toMatchObject({ lugar: 'regiao:vila_do_centro' });
    // Com a sessão nova ativa, uma terceira entrada continua recusada.
    await expect(conectarMundo(url(), token, { lugar: 'regiao:vila_do_centro', slot: 1 })).rejects.toThrow(/ja_jogando/);
    await b.conexao.encerrar();
  });

  it('o portal recusa um destino inexistente; o bilhete leva a ficha para outra sala, uma vez só', async () => {
    const token = 'local:conta-c';
    const c = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 1, criar: { classeId: 'arqueiro', nome: 'Robin' } });
    c.conexao.transporte.enviar(JSON.stringify({ t: 'viajar', destino: 'regiao_inexistente', pagamento: 'pergaminho' }));
    expect(await esperar(() => c.aviso('recusa'))).toEqual({ tipo: 'recusa', motivo: 'destino_invalido' });
    await c.conexao.encerrar();
    await new Promise((r) => setTimeout(r, 300));
    // A troca de sala: o coordenador emite o bilhete (como a passagem pela borda faria) e o cliente entra com ele.
    const coord = SalaMundoColyseus.coordenador;
    if (!coord) throw new Error('sem coordenador');
    const ficha = await coord.persistencia.carregar(token, 1);
    if (!ficha) throw new Error('sem ficha');
    const bilhete = coord.emitir({ conta: token, slot: 1, ficha, lugar: 'regiao:campos_do_oeste', chegada: { x: 125, y: 64 }, instancia: null });
    const d = await entrarNoLugar(token, { lugar: 'regiao:campos_do_oeste', bilhete });
    expect(d.aviso('lugar')).toMatchObject({ lugar: 'regiao:campos_do_oeste' });
    expect(d.aviso('descoberta')).toMatchObject({ lugar: 'regiao:campos_do_oeste' });
    await d.conexao.encerrar();
    await new Promise((r) => setTimeout(r, 300));
    await expect(conectarMundo(url(), token, { lugar: 'regiao:campos_do_oeste', bilhete })).rejects.toThrow(/bilhete_invalido/);
    // Ao sair, a descoberta foi gravada.
    expect((await coord.persistencia.carregar(token, 1))?.descobertas).toContain('regiao:campos_do_oeste');
  });
});


it('sair com bilhete pendente não deixa online fantasma e permite reentrar', async () => {
  const token = 'local:reentrada-com-bilhete';
  const a = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 1, criar: { classeId: 'mago', nome: 'Voltei' } });
  const coord = SalaMundoColyseus.coordenador;
  if (!coord) throw new Error('sem coordenador');
  const f = await coord.persistencia.carregar(token, 1);
  if (!f) throw new Error('sem ficha');
  const abandonado = coord.emitir({ conta: token, slot: 1, ficha: f, lugar: 'regiao:campos_do_oeste', chegada: null, instancia: null });
  await a.conexao.encerrar();
  const b = await entrarNoLugar(token, { lugar: 'regiao:vila_do_centro', slot: 1 });
  expect(b.aviso('lugar')?.lugar).toBe('regiao:vila_do_centro');
  await expect(conectarMundo(url(), token, { lugar: 'regiao:campos_do_oeste', bilhete: abandonado })).rejects.toThrow(/bilhete_invalido/);
  await expect(conectarMundo(url(), token, { lugar: 'regiao:vila_do_centro', slot: 1 })).rejects.toThrow(/ja_jogando/);
  await b.conexao.encerrar();
});
