// Marco 30 (30/10/2026, D-129): o coordenador do Mundo grava a ficha só quando ela mudou (o checkpoint de quem está
// parado não vai ao banco), e a falha de gravação deixa a próxima tentar de novo.

import { describe, expect, it, vi } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { fichaNova, lerFichaDoMundo, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { PersistenciaEmMemoria } from '../../server/persistencia-mundo';
import { CoordenadorDoMundo } from '../../server/coordenador-mundo';
import { lerLugar } from '../../src/mundo/lugares';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import { CONTEUDO } from '../apoio/fases';

class Contadora extends PersistenciaEmMemoria {
  gravacoes = 0;
  falhar = false;
  override gravar(conta: string, slot: number, ficha: FichaDoMundo): Promise<void> {
    this.gravacoes++;
    return this.falhar ? Promise.reject(new Error('rede')) : super.gravar(conta, slot, ficha);
  }
}

function ficha(): FichaDoMundo {
  const reino = CONTEUDO.reinos.get('reino_central');
  const f = reino ? fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, reino, 'mago', 'Ana', 'pers-ana') : null;
  if (!f) throw new Error('ficha');
  return f;
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

it('só atualiza o nome em memória após salvar e mantém a última partida ao reler a ficha', async () => {
  const p = new Contadora(), c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
  const conta = 'local:renomear', id = f.personagem.bolsa.personagemId;
  f.jogadoEm = 1000;
  await p.gravar(conta, 1, f);
  c.acampados.set(id, { identidade: conta + '#1', ficha: f, salas: new Map() });
  p.falhar = true;
  await expect(c.renomear(conta, 1, id, 'Bia')).rejects.toThrow('rede');
  expect(f.personagem.nome).toBe('Ana');
  p.falhar = false;
  expect(await c.renomear(conta, 1, id, 'Bia')).toBeNull();
  expect(f.personagem.nome).toBe('Bia');
  expect(lerFichaDoMundo(await p.carregar(conta, 1), c.reino)).toMatchObject({ jogadoEm: 1000, personagem: { nome: 'Bia' } });
});

describe('exclusão de personagens', () => {
  it('aguarda todas as operações do mercado em trânsito antes de permitir exclusão', async () => {
    const p = new Contadora(), c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
    await p.gravar('local:comprador', 1, f);
    const primeira = c.iniciarMercado('local:comprador#1'), segunda = c.iniciarMercado('local:comprador#1');
    expect(await c.excluir('local:comprador', 1, f.personagem.nome)).toBe('mercado_pendente');
    primeira();
    expect(await c.excluir('local:comprador', 1, f.personagem.nome)).toBe('mercado_pendente');
    segunda();
    expect(await c.excluir('local:comprador', 1, f.personagem.nome)).toBeNull();
  });
  it('aguarda o último save antes de excluir e libera o slot sem ressuscitar a ficha', async () => {
    const p = new Contadora(), c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
    let liberar = () => {};
    const espera = new Promise<void>(r => { liberar = r; });
    const gravar = p.gravar.bind(p);
    vi.spyOn(p, 'gravar').mockImplementation(async (...args) => { await espera; return gravar(...args); });
    c.gravar('local:apagar', 5, f);
    const apagando = c.excluir('local:apagar', 5, f.personagem.nome);
    await esperar();
    liberar();
    expect(await apagando).toBeNull();
    expect(await c.carregar('local:apagar', 5)).toBeNull();
    c.gravar('local:apagar', 5, f);
    await esperar();
    expect(await c.carregar('local:apagar', 5)).not.toBeNull();
  });

  it('recusa transferência com bilhete ainda válido e preserva o personagem', async () => {
    const p = new Contadora(), c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
    await p.gravar('local:bilhete', 1, f);
    c.emitir({ conta: 'local:bilhete', slot: 1, ficha: f, lugar: 'regiao:campos_do_oeste', chegada: null, instancia: null });
    expect(await c.excluir('local:bilhete', 1, f.personagem.nome)).toBe('ja_jogando');
    expect(await p.carregar('local:bilhete', 1)).not.toBeNull();
  });

  it('anúncio pendente impede exclusão e não é herdado por um slot novo', async () => {
    const p = new Contadora(), c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
    await p.gravar('local:vendedor', 1, f);
    await c.mercado.anunciar({ id: 'a', vendedor: 'local:vendedor#1', vendedorNome: 'Ana', item: { invId: 'i', itemId: 'pocao_vida', qtd: 1, ref: null }, preco: 10, liquido: 9, criadoEm: 1, expiraEm: 100000, estado: 'aberto' });
    expect(await c.excluir('local:vendedor', 1, f.personagem.nome)).toBe('mercado_pendente');
    await c.mercado.cancelar('a', 'local:vendedor#1');
    expect(await c.excluir('local:vendedor', 1, f.personagem.nome)).toBeNull();
  });

  it('falha de armazenamento preserva a ficha e permite tentar de novo', async () => {
    const p = new Contadora(), c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
    await p.gravar('local:falha', 1, f);
    vi.spyOn(p, 'excluir').mockRejectedValueOnce(new Error('rede'));
    await expect(c.excluir('local:falha', 1, f.personagem.nome)).rejects.toThrow('rede');
    expect(await p.carregar('local:falha', 1)).not.toBeNull();
    expect(await c.excluir('local:falha', 1, f.personagem.nome)).toBeNull();
  });

  it('entrada concorrente aguarda a exclusão terminar no mesmo slot', async () => {
    const p = new Contadora(), c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
    await p.gravar('local:disputa', 1, f);
    let liberar = () => {};
    const espera = new Promise<void>(r => { liberar = r; });
    const excluir = p.excluir.bind(p);
    vi.spyOn(p, 'excluir').mockImplementation(async (...args) => { await espera; return excluir(...args); });
    const apagando = c.excluir('local:disputa', 1, f.personagem.nome);
    await esperar();
    const entrando = c.noSlot('local:disputa', 1, () => c.carregar('local:disputa', 1));
    liberar();
    expect(await apagando).toBeNull();
    expect(await entrando).toBeNull();
  });
});

describe('coordenador do Mundo: gravação só com mudança', () => {
  it('a mesma ficha não grava de novo; a ficha mudada grava', async () => {
    const p = new Contadora();
    const c = new CoordenadorDoMundo(p, CONTEUDO);
    const f = ficha();
    c.gravar('local:a', 1, f);
    c.gravar('local:a', 1, { ...f });
    await esperar();
    expect(p.gravacoes).toBe(1);
    c.gravar('local:a', 1, { ...f, vilaSalva: 'encosta_do_leste' });
    await esperar();
    expect(p.gravacoes).toBe(2);
    // Outro slot da mesma conta é outra ficha.
    c.gravar('local:a', 2, f);
    await esperar();
    expect(p.gravacoes).toBe(3);
  });

  it('a falha esquece a última gravada (a próxima, mesmo igual, tenta de novo); sair também esquece', async () => {
    const p = new Contadora();
    const c = new CoordenadorDoMundo(p, CONTEUDO);
    const f = ficha();
    p.falhar = true;
    c.gravar('local:b', 1, f);
    await esperar();
    p.falhar = false;
    c.gravar('local:b', 1, f);
    await esperar();
    expect(p.gravacoes).toBe(2);
    c.sair('local:b#1');
    c.gravar('local:b', 1, f);
    await esperar();
    expect(p.gravacoes).toBe(3);
  });
});


describe('reservas de sessão do Mundo', () => {
  it('uma saída atrasada não libera a nova sessão na mesma sala', () => {
    const c = new CoordenadorDoMundo(new Contadora(), CONTEUDO);
    expect(c.entrar('a#1', 'sala', 'antiga')).toBe(true);
    expect(c.sair('a#1', 'sala', 'antiga')).toBe(true);
    expect(c.entrar('a#1', 'sala', 'nova')).toBe(true);
    expect(c.sair('a#1', 'sala', 'antiga')).toBe(false);
    expect(c.entrar('a#1', 'outra', 'intrusa')).toBe(false);
  });
  it('bilhetes expirados não mantêm o personagem em troca', () => {
    const c = new CoordenadorDoMundo(new Contadora(), CONTEUDO);
    const agora = vi.spyOn(Date, 'now').mockReturnValue(1000);
    try {
      c.emitir({ conta: 'a', slot: 1, ficha: ficha(), lugar: 'regiao:vila_do_centro', chegada: null, instancia: null });
      expect(c.emTroca('a#1')).toBe(true);
      agora.mockReturnValue(61001);
      expect(c.emTroca('a#1')).toBe(false);
    } finally { agora.mockRestore(); }
  });
  it('descartar a sala limpa a reserva órfã', () => {
    const c = new CoordenadorDoMundo(new Contadora(), CONTEUDO);
    c.entrar('a#1', 'velha');
    c.registrarSala('velha', null);
    expect(c.entrar('a#1', 'nova')).toBe(true);
  });
});


it('reentrada aguarda gravações em ordem e preserva o save mais recente', async () => {
  const p = new PersistenciaEmMemoria();
  const gravar = p.gravar.bind(p);
  let liberar = () => {};
  const espera = new Promise<void>(r => { liberar = r; });
  let chamadas = 0;
  vi.spyOn(p, 'gravar').mockImplementation(async (conta, slot, f) => {
    if (++chamadas === 1) await espera;
    await gravar(conta, slot, f);
  });
  const c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
  c.gravar('local:ordem', 1, f);
  c.gravar('local:ordem', 1, { ...f, vilaSalva: 'encosta_do_leste' });
  const carregando = c.carregar('local:ordem', 1);
  await esperar(); expect(chamadas).toBe(1);
  liberar();
  expect((await carregando)?.vilaSalva).toBe('encosta_do_leste');
  expect(chamadas).toBe(2);
});

// 09/11/2026 (D-144): a troca de sala não depende do token da conta (vence em 1 h): o bilhete identifica quem viaja.
describe('viagem pelo bilhete', () => {
  it('o bilhete válido dá a conta; usado ou desconhecido, não', () => {
    const c = new CoordenadorDoMundo(new Contadora(), CONTEUDO), f = ficha();
    const id = c.emitir({ conta: 'local:viajante', slot: 2, ficha: f, lugar: 'regiao:campos_do_oeste', chegada: null, instancia: null });
    const conta = (b: string, lugar = 'regiao:campos_do_oeste', instancia: unknown = '') => c.contaDoBilhete(b, lugar, instancia);
    expect(conta(id)).toBe('local:viajante');
    expect(conta('outro')).toBeNull();
    // 23/12/2026 (D-231): só para o lugar e a instância de onde saiu.
    expect(conta(id, 'regiao:vila_central')).toBeNull();
    expect(conta(id, 'regiao:campos_do_oeste', 'outra')).toBeNull();
    expect(c.usar(id, 'local:viajante', 'regiao:campos_do_oeste')).not.toBeNull();
    expect(conta(id)).toBeNull();
  });

  it('a sessão caída já despedida solta o personagem (antes ficava "já jogando")', () => {
    const c = new CoordenadorDoMundo(new Contadora(), CONTEUDO);
    const sala = { liberarCaida: () => ({ ficha: null }), entregar: () => false, definirGrupo: () => false, concluirMercado: () => false };
    c.registrarSala('sala-velha', sala);
    expect(c.entrar('local:caiu#1', 'sala-velha', 's1')).toBe(true);
    expect(c.liberarCaida('local:caiu#1')).toEqual({ ficha: null });
    expect(c.entrar('local:caiu#1', 'sala-nova', 's2')).toBe(true);
  });
});

// 09/11/2026 (D-144): montar o lugar travava o servidor de 0,4 a 0,9 s a cada sala nova; agora vem do molde.
describe('molde do lugar', () => {
  it('monta uma vez; cada sala clona o estado (uma não mexe na outra)', () => {
    const c = new CoordenadorDoMundo(new Contadora(), CONTEUDO);
    const lugar = lerLugar(c.reino, 'regiao:campos_do_oeste');
    if (!lugar) throw new Error('lugar');
    const molde = c.moldeDe(lugar);
    expect(c.moldeDe(lugar)).toBe(molde);
    const nova = () => new SalaMundo(c.reino, lugar, CONTEUDO, { semente: 1, agora: () => 0, molde });
    const a = nova();
    const b = nova();
    const total = b.estado.entidades.length;
    expect(total).toBe(molde.estado.entidades.length);
    a.estado.entidades.pop();
    expect(b.estado.entidades).toHaveLength(total);
    expect(molde.estado.entidades).toHaveLength(total);
  });
});

it('calcula a média da party entre salas e usa o nível atual de cada personagem', () => {
  const c = new CoordenadorDoMundo(new Contadora(), CONTEUDO);
  const sala = { entregar: () => true, definirGrupo: () => true, concluirMercado: () => false, liberarCaida: () => null };
  let nivel = 21;
  c.registrarSala('mata', { ...sala, nivelAtual: () => 10 });
  c.registrarSala('vila', { ...sala, nivelAtual: () => nivel });
  c.entrar('dono', 'mata');
  c.entrar('aliado', 'vila');
  expect(c.nivelDoAcampamento('dono')).toBe(10);
  c.grupos.criarPorCodigo('dono', 'abc');
  c.grupos.entrarPorCodigo('aliado', 'abc');
  expect(c.nivelDoAcampamento('dono')).toBe(15.5);
  nivel++;
  expect(c.nivelDoAcampamento('dono')).toBe(16);
  c.grupos.sair('aliado');
  expect(c.nivelDoAcampamento('dono')).toBe(10);
});

it('protege e depois saqueia o acampamento salvo sem abrir sala, inclusive após reinício', async () => {
  const p = new PersistenciaEmMemoria(), c = new CoordenadorDoMundo(p, CONTEUDO), f = ficha();
  const hora = 3600000;
  f.acampamento = { individual: true, regiao: 'campos_do_oeste', x: 10, y: 5, nivelFogueira: 23.5, ateMs: 12 * hora, acesoAteMs: 12 * hora, simuladoAteMs: 0,
    caixa: { itens: [{ itemId: 'lenha', invId: 'l', qtd: 99, ref: null }], ouro: 0 },
    selos: [{ tipo: 'fortaleza', inicio: 0, ate: hora, vida: 10000 }, { tipo: 'fortaleza', inicio: hora, ate: 2 * hora, vida: 10000 }] };
  await p.gravar('local:vigia', 1, f);
  vi.spyOn(c, 'horaDoMundo').mockReturnValue(hora / 2);
  await c.atualizarAcampamentosAusentes();
  const protegido = (await c.carregar('local:vigia', 1))?.acampamento;
  if (!protegido) throw new Error('acampamento');
  expect(protegido.caixa.itens[0]?.qtd).toBe(99);
  expect(protegido.selos?.[1]?.vida).toBe(10000);
  const reiniciado = new CoordenadorDoMundo(p, CONTEUDO);
  vi.spyOn(reiniciado, 'horaDoMundo').mockReturnValue(6 * hora);
  await reiniciado.atualizarAcampamentosAusentes();
  const salva = await reiniciado.carregar('local:vigia', 1);
  expect(salva?.resgates).toHaveLength(1);
  expect(salva?.resgates?.[0]?.carga[0]?.itens[0]?.qtd).toBe(99);
  const saqueado = salva?.acampamento;
  if (!saqueado) throw new Error('acampamento');
  expect(saqueado.caixa.itens[0]?.qtd ?? 0).toBeLessThan(99);
  expect(saqueado.selos).toHaveLength(0);
  expect(saqueado.nivelFogueira).toBe(23.5);
  await reiniciado.atualizarAcampamentosAusentes();
  expect((await reiniciado.carregar('local:vigia', 1))?.acampamento).toEqual(saqueado);
});
