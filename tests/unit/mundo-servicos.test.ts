import { criarEstado } from '../../src/core/estado';
// Marco 30 (30/10/2026, D-129): os serviços do Mundo entre salas, no coordenador: o grupo (convite pelo nome,
// aceite, chat do grupo, saída) com os membros em salas diferentes, e o mercado do reino (anunciar, comprar com o
// preço certo, devolver a reserva quando falha, receber no banco, entregar na ficha guardada de quem saiu).

import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import type { ItemNaMochila } from '../../src/entities/entidade';
import type { AcaoDoMundo } from '../../src/mundo/acoes';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { fichaNova, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { liquidoDaVenda } from '../../src/mundo/mercado';
import type { AcaoSocial, ResultadoDoMercado } from '../../src/mundo/pendencias';
import { PersistenciaEmMemoria } from '../../server/persistencia-mundo';
import { atenderMercado, atenderSocial } from '../../server/mundo-servicos';
import { CoordenadorDoMundo } from '../../server/coordenador-mundo';
import { CONTEUDO } from '../apoio/fases';

function ficha(nome: string): FichaDoMundo {
  const reino = CONTEUDO.reinos.get('reino_central');
  const f = reino ? fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, reino, 'mago', nome, `pers-${nome}`) : null;
  if (!f) throw new Error('ficha');
  return f;
}

/** Uma sala de mentira: guarda o que o coordenador entrega a cada um. */
class SalaFalsa {
  readonly avisos = new Map<string, AvisoDoMundo[]>();
  readonly grupos = new Map<string, string | null>();
  readonly mercado = new Map<string, ResultadoDoMercado[]>();
  constructor(readonly presentes: Set<string>) {}
  visaoParty(id: string) { return this.presentes.has(id) ? { lugar: 'regiao:campos_do_oeste', idLocal: 'entidade-opaca', estado: criarEstado({semente:0,faseId:'teste'}) } : null; }
  liberarCaida(): { ficha: FichaDoMundo | null } | null {
    return null;
  }
  entregar(id: string, aviso: AvisoDoMundo): boolean {
    if (!this.presentes.has(id)) return false;
    this.avisos.set(id, [...(this.avisos.get(id) ?? []), aviso]);
    return true;
  }
  definirGrupo(id: string, grupo: string | null): boolean {
    if (!this.presentes.has(id)) return false;
    this.grupos.set(id, grupo);
    return true;
  }
  concluirMercado(id: string, r: ResultadoDoMercado): boolean {
    if (!this.presentes.has(id)) return false;
    this.mercado.set(id, [...(this.mercado.get(id) ?? []), r]);
    return true;
  }
  ultimo<T extends AvisoDoMundo['tipo']>(id: string, tipo: T): Extract<AvisoDoMundo, { tipo: T }> | undefined {
    return (this.avisos.get(id) ?? []).filter((a): a is Extract<AvisoDoMundo, { tipo: T }> => a.tipo === tipo).at(-1);
  }
}

const ANA = 'local:ana#1';
const BIA = 'local:bia#1';

/** O coordenador com a Ana na vila e a Bia nos campos. */
function montar() {
  const persistencia = new PersistenciaEmMemoria();
  const c = new CoordenadorDoMundo(persistencia, CONTEUDO);
  const vila = new SalaFalsa(new Set([ANA]));
  const campos = new SalaFalsa(new Set([BIA]));
  c.registrarSala('vila', vila);
  c.registrarSala('campos', campos);
  c.entrar(ANA, 'vila');
  c.entrar(BIA, 'campos');
  c.registrarPerfil(ANA, ficha('Ana'), 'regiao:vila_do_centro');
  c.registrarPerfil(BIA, ficha('Bia'), 'regiao:campos_do_oeste');
  const social = (identidade: string, nome: string, acao: AcaoSocial) => {
    atenderSocial(c, { tipo: 'social', identidade, nome, lugar: 'x', acao });
  };
  const mercado = (identidade: string, nome: string, acao: Extract<AcaoDoMundo, { a: 'mercado' }>, reserva: { item: ItemNaMochila | null; ouro: number }) =>
    atenderMercado(c, { tipo: 'mercado', identidade, nome, acao, reserva });
  return { persistencia, c, vila, campos, social, mercado };
}

describe('o grupo entre salas', () => {
  it('usa o personagem escolhido na lista mesmo com homônimos e invalida o convite ao desconectar', () => {
    const { c, vila, campos, social } = montar();
    c.entrar('outra#1', 'vila');
    const outra = ficha('Bia');
    outra.personagem.bolsa.personagemId = 'outra-bia';
    c.registrarPerfil('outra#1', outra, 'regiao:vila_do_centro');
    social(ANA, 'Ana', { a: 'grupo', op: 'convidar', nome: 'Bia' });
    expect(vila.ultimo(ANA, 'recusa')?.motivo).toBe('homonimos');
    social(ANA, 'Ana', { a: 'grupo', op: 'convidar', nome: 'Bia', id: 'pers-Bia' });
    expect(vila.ultimo(ANA, 'conviteEnviado')?.nome).toBe('Bia');
    const convite = campos.ultimo(BIA, 'convite');
    expect(convite?.de).toBe('Ana');
    c.sair(ANA);
    c.saiuDoJogo(ANA);
    social(BIA, 'Bia', { a: 'grupo', op: 'aceitar', grupo: convite?.grupo ?? '' });
    expect(campos.ultimo(BIA, 'recusa')?.motivo).toBe('convite_expirado');
  });

  it('convite pelo nome, aceite, chat do grupo e saída, com cada um na sua sala', () => {
    const { c, vila, campos, social } = montar();
    social(ANA, 'Ana', { a: 'grupo', op: 'convidar', nome: 'ninguém' });
    expect(vila.ultimo(ANA, 'recusa')).toEqual({ tipo: 'recusa', motivo: 'nao_encontrado' });
    social(ANA, 'Ana', { a: 'grupo', op: 'convidar', nome: 'bia' });
    const convite = campos.ultimo(BIA, 'convite');
    expect(convite).toMatchObject({ de: 'Ana' });
    social(BIA, 'Bia', { a: 'grupo', op: 'aceitar', grupo: convite?.grupo ?? '' });
    const g = c.grupos.grupoDe(ANA);
    expect(g?.membros).toEqual([ANA, BIA]);
    expect(vila.grupos.get(ANA)).toBe(g?.id);
    expect(campos.grupos.get(BIA)).toBe(g?.id);
    expect(campos.ultimo(BIA, 'grupo')?.membros).toEqual([
      expect.objectContaining({ nome: 'Ana', lider: true, lugar: 'regiao:vila_do_centro' }),
      expect.objectContaining({ nome: 'Bia', lider: false, lugar: 'regiao:campos_do_oeste' }),
    ]);
    social(BIA, 'Bia', { a: 'chat', canal: 'grupo', texto: 'vem pro oeste' });
    expect(vila.ultimo(ANA, 'chat')).toEqual({ tipo: 'chat', canal: 'grupo', de: 'Bia', personagemId: 'pers-Bia', texto: 'vem pro oeste' });
    // O grupo de dois se desfaz quando um sai: os dois ficam sem grupo.
    social(BIA, 'Bia', { a: 'grupo', op: 'sair' });
    expect(c.grupos.grupoDe(ANA)).toBeUndefined();
    expect(vila.grupos.get(ANA)).toBeNull();
    expect(campos.grupos.get(BIA)).toBeNull();
    social(ANA, 'Ana', { a: 'chat', canal: 'grupo', texto: 'oi' });
    expect(vila.ultimo(ANA, 'recusa')).toEqual({ tipo: 'recusa', motivo: 'sem_grupo' });
  });

  it('mantém a party nomeada e a liderança quando a conta troca de personagem', () => {
    const { c, vila, campos, social } = montar();
    const alt = 'local:ana#2';
    social(ANA, 'Ana', { a: 'grupo', op: 'convidar', nome: 'Bia' });
    social(BIA, 'Bia', { a: 'grupo', op: 'aceitar', grupo: campos.ultimo(BIA, 'convite')?.grupo ?? '' });
    social(ANA, 'Ana', { a: 'grupo', op: 'nomear', nome: 'Guardiões' });
    c.sair(ANA);
    c.saiuDoJogo(ANA);
    vila.presentes.add(alt);
    c.entrar(alt, 'vila');
    c.registrarPerfil(alt, ficha('Luz'), 'regiao:vila_do_centro');
    expect(c.grupos.grupoDe(BIA)).toMatchObject({ nome: 'Guardiões', membros: [alt, BIA], lider: alt });
    expect(campos.ultimo(BIA, 'grupo')?.membros[0]).toMatchObject({ nome: 'Luz', lider: true });
    expect(vila.grupos.get(alt)).toBe(c.grupos.grupoDe(BIA)?.id);
  });
});

describe('o mercado do reino', () => {
  const prata: ItemNaMochila = { invId: 'i1', itemId: 'minerio_prata', qtd: 2, ref: null };
  const regras = BALANCE_PADRAO.mundo.mercado;

  it('anunciar, comprar com o preço certo e receber a venda no banco', async () => {
    const { c, vila, campos, mercado } = montar();
    await mercado(ANA, 'Ana', { a: 'mercado', op: 'anunciar', invId: 'i1', qtd: 2, preco: 200 }, { item: prata, ouro: 4 });
    const quadro = campos.ultimo(BIA, 'mercado') ?? vila.ultimo(ANA, 'mercado');
    expect(quadro?.meus).toHaveLength(1);
    const anuncio = (await c.mercado.ativos(Date.now()))[0];
    if (!anuncio) throw new Error('anúncio');
    // A própria vendedora não compra; o preço errado (o anúncio mudou) é recusado e devolve a reserva.
    await mercado(BIA, 'Bia', { a: 'mercado', op: 'comprar', id: anuncio.id, preco: 150 }, { item: null, ouro: 150 });
    expect(campos.ultimo(BIA, 'recusa')).toEqual({ tipo: 'recusa', motivo: 'anuncio_indisponivel' });
    expect(campos.mercado.get(BIA)?.at(-1)).toEqual({ itens: [], ouro: 150, ouroNoBanco: 0 });
    await mercado(BIA, 'Bia', { a: 'mercado', op: 'comprar', id: anuncio.id, preco: 200 }, { item: null, ouro: 200 });
    expect(campos.mercado.get(BIA)?.at(-1)).toEqual({ itens: [expect.objectContaining({ itemId: 'minerio_prata', qtd: 2 })], ouro: 0, ouroNoBanco: 0 });
    // A segunda compra do mesmo anúncio não leva.
    await mercado(BIA, 'Bia', { a: 'mercado', op: 'comprar', id: anuncio.id, preco: 200 }, { item: null, ouro: 200 });
    expect(campos.mercado.get(BIA)?.at(-1)).toEqual({ itens: [], ouro: 200, ouroNoBanco: 0 });
    expect(vila.ultimo(ANA, 'mercado')?.aReceber ?? 0).toBe(0);
    await mercado(ANA, 'Ana', { a: 'mercado', op: 'listar', pagina: 0, busca: '' }, { item: null, ouro: 0 });
    expect(vila.ultimo(ANA, 'mercado')?.aReceber).toBe(liquidoDaVenda(200, regras));
    await mercado(ANA, 'Ana', { a: 'mercado', op: 'receber' }, { item: null, ouro: 0 });
    expect(vila.mercado.get(ANA)?.at(-1)).toEqual({ itens: [], ouro: 0, ouroNoBanco: liquidoDaVenda(200, regras) });
  });

  it('o anúncio cancelado devolve o item; o limite de anúncios devolve a reserva', async () => {
    const { c, vila, mercado } = montar();
    for (let i = 0; i < regras.anunciosPorPersonagem; i++) {
      await mercado(ANA, 'Ana', { a: 'mercado', op: 'anunciar', invId: 'i1', qtd: 1, preco: 10 + i }, { item: { ...prata, qtd: 1 }, ouro: 1 });
    }
    await mercado(ANA, 'Ana', { a: 'mercado', op: 'anunciar', invId: 'i1', qtd: 1, preco: 99 }, { item: { ...prata, qtd: 1 }, ouro: 2 });
    expect(vila.ultimo(ANA, 'recusa')).toEqual({ tipo: 'recusa', motivo: 'mercado_cheio' });
    expect(vila.mercado.get(ANA)?.at(-1)).toEqual({ itens: [expect.objectContaining({ qtd: 1 })], ouro: 2, ouroNoBanco: 0 });
    const um = (await c.mercado.doVendedor(ANA))[0];
    await mercado(ANA, 'Ana', { a: 'mercado', op: 'cancelar', id: um?.id ?? '' }, { item: null, ouro: 0 });
    expect(vila.mercado.get(ANA)?.at(-1)).toEqual({ itens: [expect.objectContaining({ itemId: 'minerio_prata' })], ouro: 0, ouroNoBanco: 0 });
    expect(await c.mercado.doVendedor(ANA)).toHaveLength(regras.anunciosPorPersonagem - 1);
  });

  it('quem saiu do jogo recebe no banco da ficha guardada', async () => {
    const { c, persistencia, vila, mercado } = montar();
    await persistencia.gravar('local:ana', 1, ficha('Ana'));
    vila.presentes.delete(ANA);
    c.sair(ANA);
    await mercado(ANA, 'Ana', { a: 'mercado', op: 'comprar', id: 'nenhum', preco: 70 }, { item: null, ouro: 70 });
    const f = await persistencia.carregar('local:ana', 1);
    expect(f?.banco.ouro).toBe(70);
  });
});


it('as câmeras entre regiões só são entregues aos membros da party', () => {
  const {c,vila,social}=montar();
  social(ANA,'Ana',{a:'grupo',op:'criar_codigo'});
  const codigo=c.grupos.grupoDe(ANA)?.codigo;
  if(!codigo)throw new Error('sem código');
  social(BIA,'Bia',{a:'grupo',op:'entrar_codigo',codigo});
  c.visoesParty(ANA);
  expect(vila.ultimo(ANA,'visoesParty')?.visoes).toHaveLength(1);
  expect(vila.ultimo(ANA,'visoesParty')?.visoes[0]?.idLocal).toBe('entidade-opaca');
});

it('não entrega câmeras externas a quem não pertence a uma party', () => {
  const {c,vila}=montar();
  c.visoesParty(ANA);
  expect(vila.ultimo(ANA,'visoesParty')?.visoes).toEqual([]);
});


it('a consulta recupera código e membros ao trocar de região', () => {
  const {c,vila,campos,social}=montar();
  social(ANA,'Ana',{a:'grupo',op:'criar_codigo'});
  const codigo=c.grupos.grupoDe(ANA)?.codigo;
  if(!codigo)throw new Error('sem código');
  social(BIA,'Bia',{a:'grupo',op:'entrar_codigo',codigo});
  social(BIA,'Bia',{a:'grupo',op:'consultar'});
  expect(campos.ultimo(BIA,'grupo')?.codigo).toBe(codigo);
  expect(campos.ultimo(BIA,'grupo')?.membros).toHaveLength(2);
  expect(vila.ultimo(ANA,'grupo')?.codigo).toBe(codigo);
});
