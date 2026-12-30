import { describe, expect, it } from 'vitest';
import { carregarAcampamentos } from '../../server/acampamentos-conta';
import { contaSocial, consolidar } from '../../server/conta-social';
import { PersistenciaEmMemoria } from '../../server/persistencia-mundo';
import { VinculosMundo } from '../../server/vinculos-mundo';
import { GruposDoMundo } from '../../src/mundo/grupos';
import { ticksDe } from '../../src/core/tempo';
import { acordar, beneficio, DURACAO_DESCANSO } from '../../src/progression/descanso';
import { acampamentosDaConta, locaisAcessiveis } from '../../src/mundo/painel-acampamentos';
import { fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { criarJogador } from '../../src/entities/fabrica';
import { REGISTRO_EFEITOS } from '../../src/combat/registro-efeitos';
import { ICONES, ehIcone } from '../../src/data/icones';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import type { VinculosVistos } from '../../src/mundo/vinculos';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const eu = contaSocial('a'), outra = contaSocial('b');

describe('Conta, barraca e descanso', () => {
  it('consolida acampamentos e permissões por conta sem repetir o depósito ao reiniciar', async () => {
    const reino = ctx.conteudo.reinos.get('reino_central');
    if (!reino) throw new Error('reino');
    const banco = new PersistenciaEmMemoria();
    for (const conta of ['a','b']) for (const slot of [1,2]) {
      const id = conta + String(slot);
      const f = fichaNova(ctx,reino,'mago',id,id);
      if (!f) throw new Error('ficha');
      if (conta === 'a') {
        f.acampamento = { x:2,y:2,regiao:slot === 1 ? 'campos_do_oeste' : 'vila_do_centro',ateMs:100000,acesoAteMs:0,caixa:{ ouro:12,itens:[] } };
        if (slot === 1) f.acampamento.compartilhado = {
          grupo:'g',nomeParty:'Time',usuarios:[],bau:{ ouro:0,itens:[] },
          acessos:{ a2:'gestao',b1:'gestao',b2:'gestao' },
          barracas:['a1','a2','b1','b2'].map((dono,dx) => ({ dono, nome:dono, dx, dy:0 })),
        };
      }
      await banco.gravar(conta,slot,f);
    }
    for (let n=0;n<2;n++) {
      const lista = await carregarAcampamentos(banco,1);
      const c = lista[0]?.ficha.acampamento?.compartilhado;
      expect(c?.acessos).toEqual({ b1:'gestao' });
      expect(c?.contas?.['b1']).toBe(outra);
      expect(c?.barracas?.map(b => b.dono)).toEqual([]);
      expect((await banco.carregar('a',2))?.bauResgate?.ouro).toBe(12);
      expect((await banco.carregar('a',2))?.acampamento).toBeUndefined();
    }
  });

  it('migra cotas por personagem uma vez mesmo se o servidor cair antes de gravar o anfitrião', async () => {
    const reino = ctx.conteudo.reinos.get('reino_central');
    if (!reino) throw new Error('reino');
    const banco = new PersistenciaEmMemoria();
    const a = fichaNova(ctx, reino, 'mago', 'Lia', 'a1'), b = fichaNova(ctx, reino, 'mago', 'Sol', 'b1');
    if (!a || !b) throw new Error('ficha');
    const pilha = { invId:'i1', itemId:'lenha', ref:null, qtd:9 };
    a.acampamento = { regiao:'campos_do_oeste', x:1, y:1, ateMs:10000, acesoAteMs:0, caixa:{ itens:[{ ...pilha, qtd:2 }], ouro:4 },
      compartilhado: { grupo:'g', usuarios:[], cotas:{ b1:{ 'lenha|':6 } }, bau:{ itens:[pilha], ouro:5 } } };
    await banco.gravar('a',1,a);
    await banco.gravar('b',1,b);
    const gravar = banco.gravar.bind(banco);
    banco.gravar = (conta,slot,f) => conta === 'a' ? Promise.reject(new Error('queda')) : gravar(conta,slot,f);
    await expect(carregarAcampamentos(banco,1)).rejects.toThrow('queda');
    banco.gravar = gravar;
    await carregarAcampamentos(banco,1);
    const anfitria = await banco.carregar('a',1);
    if (!anfitria?.acampamento) throw new Error('camp');
    anfitria.acampamento.caixa.itens.push(pilha);
    await banco.gravar('a',1,anfitria);
    await carregarAcampamentos(banco,1);
    expect((await banco.carregar('a',1))?.acampamento?.caixa.itens).toEqual([pilha]);
    expect(lerFichaDoMundo(anfitria,reino)?.bauResgate).toMatchObject({ ouro:9, itens:[{ qtd:2 },{ qtd:3 }] });
    expect((await banco.carregar('b',1))?.bauResgate?.itens).toMatchObject([{ qtd:6 }]);
  });

  it('atualiza a versão do save ao migrar alguém que recebeu uma cota antes de migrar o próprio acampamento', async () => {
    const reino = ctx.conteudo.reinos.get('reino_central');
    if (!reino) throw new Error('reino');
    const banco = new PersistenciaEmMemoria();
    for (const id of ['a','b']) {
      const f = fichaNova(ctx,reino,'mago',id,id);
      if (!f) throw new Error('personagem');
      f.acampamento = { regiao:'campos_do_oeste', x:1, y:1, ateMs:1000, acesoAteMs:0, caixa:{ ouro:1,itens:[] },
        compartilhado:{ grupo:'g',usuarios:[],cotas:{ [id === 'a' ? 'b' : 'a']:{ 'lenha|':2 } },
          bau:{ itens:[{ invId:'b1',itemId:'lenha',qtd:2,ref:null }], ouro:0 } } };
      await banco.gravar(id,1,f);
    }
    const gravar = banco.gravar.bind(banco), carregar = banco.carregar.bind(banco);
    const gravadas = new Set<string>();
    banco.gravar = async (id,slot,f) => {
      if (gravadas.has(id)) throw new Error('versão desatualizada');
      await gravar(id,slot,f);
      gravadas.add(id);
    };
    banco.carregar = (id,slot) => { gravadas.delete(id); return carregar(id,slot); };
    await carregarAcampamentos(banco,1);
    for (const id of ['a','b']) expect((await carregar(id,1))?.bauResgate).toMatchObject({ ouro:1, itens:[{ qtd:2 }] });
  });

  it('conserva o baú compartilhado inteiro ao recarregar mais de 500 pilhas', () => {
    const reino = ctx.conteudo.reinos.get('reino_central');
    if (!reino) throw new Error('reino');
    const f = fichaNova(ctx, reino, 'mago', 'Lia', 'a1');
    if (!f) throw new Error('ficha');
    const itens = Array.from({ length: 520 }, (_, i) => ({ invId: String(i), itemId: 'lenha', qtd: 1, ref: null }));
    f.acampamento = { regiao: 'campos_do_oeste', x: 1, y: 1, ateMs: 10000, acesoAteMs: 0, caixa: { itens: [], ouro: 0 },
      compartilhado: { grupo: 'g', usuarios: [], bau: { itens, ouro: 0 } } };
    expect(lerFichaDoMundo(f, reino)?.acampamento?.compartilhado?.bau?.itens).toEqual(itens);
  });

  it('mantém liderança, convite e vaga ao trocar o slot', () => {
    const grupos = new GruposDoMundo(4, 5000);
    const convite = grupos.convidar('a#1','b#1',0);
    if (typeof convite === 'string') throw new Error(convite);
    grupos.ativar('a#2');
    grupos.ativar('b#3');
    const grupo = grupos.aceitar('b#3', convite.convite, 100);
    expect(grupo).toMatchObject({ lider: 'a#2', membros: ['a#2','b#3'] });
    grupos.ativar('a#4');
    expect(grupos.grupoDe('a#1')?.lider).toBe('a#4');
    expect(grupos.convidar('a#4','b#2',200)).toBe('ja_em_grupo');
  });

  it('consolida registros antigos sem duplicar amizade nem guilda', () => {
    const de = { id:'a1',nome:'Lia' }, alt = { id:'a2',nome:'Sol' }, para = { id:'b1',nome:'Lua' };
    const m = consolidar([
      { tipo:'amizade', id:'1', de, para, aceita:false },
      { tipo:'amizade', id:'2', de:para, para:alt, aceita:true },
      { tipo:'guilda', id:'3', nome:'Orvalho', membros:[de,alt], convidados:[para] },
    ], new Map([['a1','a'],['a2','a'],['b1','b']]));
    expect(m.excluir).toEqual(['1']);
    expect(m.gravar).toMatchObject([{ membros:[{ id:eu }], convidados:[{ id:outra }] }, { aceita:true, de:{ id:outra }, para:{ id:eu } }]);
  });

  it('permite administrar as duas guildas herdadas sem entrar em uma terceira', async () => {
    const banco = new PersistenciaEmMemoria();
    const pessoa = { id: eu, nome: 'Lua' };
    await banco.gravarVinculos({ excluir: [], gravar: ['A', 'B'].map(id =>
      ({ tipo: 'guilda', id, nome: id, membros: [pessoa], convidados: [] })) });
    const listas: VinculosVistos[] = [];
    const v = new VinculosMundo(banco, (_, a) => { if (a.tipo === 'vinculos') listas.push(a); return true; });
    v.entrou('a#1', pessoa, eu);
    await v.atender('a#1', { a: 'vinculos', op: 'consultar' });
    expect(listas.at(-1)?.guilda?.id).toBe('A');
    await v.atender('a#1', { a: 'vinculos', op: 'selecionarGuilda', id: 'B' });
    expect(listas.at(-1)?.guilda?.id).toBe('B');
    expect(listas.at(-1)?.guildasAnteriores).toEqual([{ id: 'A', nome: 'A' }]);
    await v.atender('a#1', { a: 'vinculos', op: 'selecionarGuilda', id: 'C' });
    await v.atender('a#1', { a: 'vinculos', op: 'consultar' });
    expect(listas.at(-1)?.guilda?.id).toBe('B');
  });

  it('reconecta em outro personagem com os mesmos amigos e guilda mesmo após exclusão', async () => {
    const banco = new PersistenciaEmMemoria();
    const listas = new Map<string,VinculosVistos>();
    const v = new VinculosMundo(banco, (s,a) => { if (a.tipo === 'vinculos') listas.set(s,a); return true; });
    v.entrou('a#1',{ id:'a1', nome:'Lia' },eu);
    v.entrou('b#1',{ id:'b1', nome:'Lua' },outra);
    await v.atender('a#1',{ a:'vinculos', op:'pedir', nome:'Lua' });
    await v.atender('b#1',{ a:'vinculos', op:'aceitar', id:eu });
    await v.atender('a#1',{ a:'vinculos', op:'criar', nome:'Orvalho' });
    v.saiu('a#1');
    await v.excluir('a1','a',1);
    v.entrou('a#2',{ id:'a2', nome:'Sol' },eu);
    await v.atender('a#2',{ a:'vinculos', op:'consultar' });
    expect(listas.get('a#2')).toMatchObject({ amigos:[{ id:outra }], guilda:{ lider:eu, membros:[{ nome:'Sol' }] } });
    expect(listas.get('b#1')?.amigos[0]?.nome).toBe('Sol');
  });

  it('exibe vários acampamentos na mesma região e omite o revogado e o alheio', () => {
    const reino = ctx.conteudo.reinos.get('reino_central');
    if (!reino) throw new Error('reino');
    const criar = (id:string, permissao?:string) => {
      const f = fichaNova(ctx,reino,'mago',id,id);
      if (!f) throw new Error('ficha');
      f.acampamento = { x:2,y:2,regiao:'campos_do_oeste',ateMs:100000,acesoAteMs:0,caixa:{ ouro:0,itens:[] },
        ...(permissao && { compartilhado:{ grupo:id,nomeParty:'Time '+id,usuarios:[],bau:{ ouro:0,itens:[] },
          mesclados:['antigo'],contas:{ antigo:permissao },acessos:{ antigo:'bau' },barracas:[{ dono:'antigo',nome:'Ana',dx:2,dy:0 }] } }) };
      return lerFichaDoMundo(f,reino) ?? f;
    };
    const atual = criar('atual');
    const mapa = new Map([['irmao',{ identidade:'a#2',ficha:criar('irmao') }],
      ['um',{ identidade:'b#1',ficha:criar('um',eu) }],['dois',{ identidade:'c#1',ficha:criar('dois',eu) }],
      ['tres',{ identidade:'d#1',ficha:criar('tres',outra) }]]);
    const locais = () => locaisAcessiveis(atual,1,{ ficha:atual,jogador:'Ana',acessiveis:acampamentosDaConta(mapa,'atual','a',eu,1) });
    expect(locais().map(o => o.info.criador)).toEqual(['atual','irmao','um','dois']);
    expect(new Set(locais().map(o => o.info.cor)).size).toBe(4);
    const c = mapa.get('um')?.ficha.acampamento?.compartilhado;
    if (!c) throw new Error('acesso');
    c.mesclados = [];
    expect(locais()).toHaveLength(3);
  });

  it('passa por 10%, 20% e 30% e limita a carga aos oito minutos, com decaimento da mana', () => {
    const classe = ctx.conteudo.classes.get('mago');
    if (!classe) throw new Error('classe');
    const e = criarJogador(classe,'eu',1,1,ctx.balance);
    e.sono = { inicio:100, objetoId:'b' };
    const tick = (s:number) => 100+ticksDe(s*1000);
    expect([0,119,120,299,300,480,700].map(s => beneficio(e,tick(s))?.estudo)).toEqual([10,10,20,20,30,30,30]);
    expect(beneficio(e,tick(240))?.carga).toBe(.5);
    acordar(e,tick(700));
    expect(beneficio(e,tick(700))).toMatchObject({ mana:30,estudo:10 });
    expect(beneficio(e,tick(700)+DURACAO_DESCANSO/2)?.mana).toBe(15);
    expect(beneficio(e,tick(700)+DURACAO_DESCANSO)).toBeNull();
  });

  it('cada efeito tem um desenho próprio', () => {
    const desenhos = Object.values(REGISTRO_EFEITOS).map(d => ehIcone(d.icone) ? ICONES[d.icone] : '');
    expect(desenhos).not.toContain('');
    expect(new Set(desenhos).size).toBe(desenhos.length);
  });
});
