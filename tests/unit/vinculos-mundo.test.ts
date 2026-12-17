// 17/12/2026. O coordenador identifica personagens antes de passar as ações à rede.
import { describe, expect, it, vi } from 'vitest';
import { PersistenciaEmMemoria } from '../../server/persistencia-mundo';
import { VinculosMundo } from '../../server/vinculos-mundo';
import { lerAcaoDoMundo } from '../../src/mundo/acoes';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { RedeSocial } from '../../src/mundo/rede-social';
import type { AcaoVinculos, Pessoa, VinculosVistos } from '../../src/mundo/vinculos';

const ana = { id: 'personagem-1', nome: 'Ana' };
const bia = { id: 'personagem-2', nome: 'Bia' };
const caio = { id: 'personagem-3', nome: 'Caio' };

function mundo(banco = new PersistenciaEmMemoria()) {
  const listas = new Map<string, VinculosVistos>();
  const avisos = new Map<string, AvisoDoMundo>();
  const conta = (p: Pessoa) => 'local:privado-' + p.id + '#1';
  const servidor = new VinculosMundo(banco, (s, aviso) => {
    avisos.set(s, aviso);
    if (aviso.tipo === 'vinculos') listas.set(s, aviso);
    return true;
  });
  const acao = (p: Pessoa, a: AcaoVinculos | { a: 'chat'; texto: string }) => servidor.atender(conta(p), a);
  const entrar = (p: Pessoa) => {
    servidor.entrou(conta(p), p);
    return acao(p, { a: 'vinculos', op: 'consultar' });
  };
  const lista = (p: Pessoa) => {
    const d = listas.get(conta(p));
    if (!d) throw new Error('Sem lista');
    return d;
  };
  const sair = (p: Pessoa) => { servidor.saiu(conta(p)); };
  const ultimo = (p: Pessoa) => avisos.get(conta(p));
  return { entrar, sair, lista, ultimo, acao, banco, servidor };
}

describe('amigos e guildas', () => {
  it('só o destinatário aceita, a amizade é recíproca, a presença muda e o vínculo sobrevive ao reinício', async () => {
    const m = mundo();
    await m.entrar(ana);
    await m.entrar(bia);
    await m.acao(ana, { a: 'vinculos', op: 'pedir', nome: 'bia' });
    expect(m.lista(bia).recebidos).toEqual([ana]);
    expect(m.lista(ana).enviados).toEqual([bia]);
    await m.acao(ana, { a: 'vinculos', op: 'aceitar', id: bia.id });
    expect(m.ultimo(ana)).toMatchObject({ motivo: 'convite_expirado' });
    await m.acao(bia, { a: 'vinculos', op: 'aceitar', id: ana.id });
    expect(m.lista(ana).amigos).toEqual([{ ...bia, online: true }]);
    expect(m.lista(bia).amigos).toEqual([{ ...ana, online: true }]);
    expect(JSON.stringify(m.lista(ana))).not.toContain('privado-');
    m.sair(bia);
    expect(m.lista(ana).amigos[0]?.online).toBe(false);
    await m.acao(ana, { a: 'vinculos', op: 'criar', nome: 'Sentinelas' });
    await m.acao(ana, { a: 'vinculos', op: 'convidar', ...bia });
    const volta = mundo(m.banco);
    await volta.entrar(bia);
    expect(volta.lista(bia).convites[0]?.nome).toBe('Sentinelas');
    expect(volta.lista(bia).amigos[0]?.online).toBe(false);
    await volta.entrar(ana);
    expect(volta.lista(bia).amigos[0]?.online).toBe(true);
    await volta.acao(ana, { a: 'vinculos', op: 'remover', id: bia.id });
    expect(volta.lista(bia).amigos).toEqual([]);
  });

  it('evita pedidos falsos, duplicados e ambíguos, permite recusar e cancelar', async () => {
    const m = mundo();
    await m.entrar(ana);
    await m.entrar(bia);
    await m.entrar({ ...caio, nome: 'Bia' });
    await m.acao(ana, { a: 'vinculos', op: 'pedir', nome: 'Bia' });
    expect(m.ultimo(ana)).toMatchObject({ motivo: 'homonimos' });
    await m.acao(ana, { a: 'vinculos', op: 'pedir', ...ana });
    expect(m.ultimo(ana)).toMatchObject({ motivo: 'proprio_personagem' });
    await m.acao(ana, { a: 'vinculos', op: 'pedir', ...bia });
    await m.acao(ana, { a: 'vinculos', op: 'pedir', ...bia });
    expect(m.ultimo(ana)).toMatchObject({ motivo: 'convite_pendente' });
    expect(m.lista(caio).recebidos).toEqual([]);
    await m.acao(bia, { a: 'vinculos', op: 'recusar', id: ana.id });
    expect(m.lista(ana).enviados).toEqual([]);
    await m.acao(ana, { a: 'vinculos', op: 'pedir', ...bia });
    await m.acao(ana, { a: 'vinculos', op: 'cancelar', id: bia.id });
    expect(m.lista(bia).recebidos).toEqual([]);
    m.sair(bia);
    expect(m.servidor.buscar(bia.nome, bia.id)).toBe('nao_encontrado');
  });

  it('valida a liderança, retira convites concorrentes e entrega o chat só aos membros atuais', async () => {
    const m = mundo();
    for (const p of [ana, bia, caio]) await m.entrar(p);
    await m.acao(ana, { a: 'vinculos', op: 'criar', nome: 'Ordem do Sol' });
    await m.acao(caio, { a: 'vinculos', op: 'criar', nome: 'ordem DO  sol' });
    expect(m.ultimo(caio)).toMatchObject({ motivo: 'nome_ocupado' });
    await m.acao(caio, { a: 'vinculos', op: 'criar', nome: 'Ordem da Lua' });
    const id = m.lista(ana).guilda?.id ?? '';
    await m.acao(bia, { a: 'vinculos', op: 'entrar', id });
    expect(m.ultimo(bia)).toMatchObject({ motivo: 'convite_expirado' });
    for (const p of [ana, caio]) await m.acao(p, { a: 'vinculos', op: 'convidar', ...bia });
    await m.acao(bia, { a: 'vinculos', op: 'entrar', id });
    expect(m.lista(bia).convites).toEqual([]);
    expect(m.lista(caio).guilda?.convidados).toEqual([]);
    await m.acao(bia, { a: 'vinculos', op: 'expulsar', id: ana.id });
    expect(m.ultimo(bia)).toMatchObject({ motivo: 'nao_lider_guilda' });
    await m.acao(bia, { a: 'chat', texto: 'oi' });
    expect(m.ultimo(ana)).toMatchObject({ tipo: 'chat', canal: 'guilda', texto: 'oi', de: bia.nome });
    expect(m.ultimo(caio)?.tipo).not.toBe('chat');
    await m.acao(ana, { a: 'vinculos', op: 'transferir', id: bia.id });
    await m.acao(bia, { a: 'vinculos', op: 'expulsar', id: ana.id });
    expect(m.lista(ana).guilda).toBeNull();
    await m.acao(ana, { a: 'chat', texto: 'fora' });
    expect(m.ultimo(ana)).toMatchObject({ motivo: 'sem_guilda' });
    await m.acao(bia, { a: 'vinculos', op: 'sair' });
    expect(m.lista(bia).guilda).toBeNull();
  });

  it('a exclusão transfere a liderança e limpa amizades e pedidos', async () => {
    const m = mundo();
    for (const p of [ana, bia, caio]) await m.entrar(p);
    await m.acao(ana, { a: 'vinculos', op: 'criar', nome: 'Estrelas' });
    await m.acao(ana, { a: 'vinculos', op: 'convidar', ...bia });
    await m.acao(bia, { a: 'vinculos', op: 'entrar', id: m.lista(ana).guilda?.id ?? '' });
    await m.acao(ana, { a: 'vinculos', op: 'pedir', ...caio });
    await m.acao(ana, { a: 'vinculos', op: 'pedir', ...bia });
    await m.acao(bia, { a: 'vinculos', op: 'aceitar', id: ana.id });
    m.sair(ana);
    vi.spyOn(m.banco, 'excluir').mockRejectedValueOnce(new Error('falha'));
    await expect(m.servidor.excluir(ana.id, 'ana', 1)).rejects.toThrow('falha');
    expect(m.lista(bia).guilda?.lider).toBe(ana.id);
    await m.servidor.excluir(ana.id, 'ana', 1);
    expect(m.lista(bia).guilda?.lider).toBe(bia.id);
    expect(m.lista(bia).amigos).toEqual([]);
    expect(m.lista(caio).recebidos).toEqual([]);
    expect(JSON.stringify(await m.banco.lerVinculos())).not.toContain(ana.id);
  });

  it('não publica sucesso antes de gravar e serializa aceites concorrentes', async () => {
    const m = mundo();
    for (const p of [ana, bia, caio]) await m.entrar(p);
    vi.spyOn(m.banco, 'gravarVinculos').mockRejectedValueOnce(new Error('indisponível'));
    await m.acao(ana, { a: 'vinculos', op: 'pedir', ...bia });
    expect(m.ultimo(ana)).toMatchObject({ motivo: 'social_indisponivel' });
    expect(m.lista(bia).recebidos).toEqual([]);
    for (const p of [ana, caio]) {
      await m.acao(p, { a: 'vinculos', op: 'criar', nome: p.nome });
      await m.acao(p, { a: 'vinculos', op: 'convidar', ...bia });
    }
    await Promise.all(m.lista(bia).convites.map(c => m.acao(bia, { a: 'vinculos', op: 'entrar', id: c.id })));
    expect([ana, caio].filter(p => m.lista(p).guilda?.membros.length === 2)).toHaveLength(1);
  });

  it('rejeita mensagens inválidas e aplica o limite da guilda', () => {
    const rede = new RedeSocial({ ...BALANCE_PADRAO.mundo.social, membros: 1 });
    const criar = (nome: string) => rede.decidir(ana, { a: 'vinculos', op: 'criar', nome }, () => 'id');
    expect(criar('<script>')).toBe('nome_guilda');
    const ok = criar('Falcões');
    if (typeof ok === 'string') throw new Error(ok);
    rede.aplicar(ok);
    expect(rede.decidir(ana, { a: 'vinculos', op: 'convidar', ...bia }, () => 'novo', bia)).toBe('guilda_cheia');
    expect(lerAcaoDoMundo({ a: 'vinculos', op: 'entrar' })).toBeNull();
    expect(lerAcaoDoMundo({ a: 'vinculos', op: 'aceitar', id: {} })).toBeNull();
    expect(lerAcaoDoMundo({ a: 'vinculos', op: 'lider', id: ana.id })).toBeNull();
    expect(lerAcaoDoMundo({ a: 'chat', canal: 'guilda', texto: 'oi' })).toMatchObject({ canal: 'guilda' });
  });
});
