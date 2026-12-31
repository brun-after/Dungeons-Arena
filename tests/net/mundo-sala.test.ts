// Marco 29 (30/10/2026, D-128): a sala do Mundo: a entrada pela ficha reservada, o save na vila, a passagem pela
// borda, o portal, a porta da estrutura, a saída da masmorra com a recompensa, o renascer na vila salva e a gravação
// ao sair.
import { idDoInimigo } from '../../src/world/populacao';
import { describe, expect, it } from 'vitest';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { buscarEntidade } from '../../src/core/estado';
import { contarInvocacoes } from '../../src/combat/efeitos-fluxo';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { DT_MS } from '../../src/core/loop';
import { ticksDe } from '../../src/core/tempo';
import { criarEntidade, posicionar, type Entidade } from '../../src/entities/entidade';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { fichaNova, lerFichaDoMundo, progressoMasmorras, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { lerLugar } from '../../src/mundo/lugares';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import { reinoDoConteudo, type Reino } from '../../src/mundo/reino';
import { chegadaNaEntrada } from '../../src/mundo/escadas';
import { centroDoPasso } from '../../src/world/escadaria';
import { criarInimigo } from '../../src/entities/fabrica';
import { atacarPeloSelo } from '../../src/mundo/ataques-de-selo';
import { guardarItem } from '../../src/progression/inventario';
import { concederXpDeProgressao, curvaDeXp, xpParaProximo } from '../../src/progression/nivel';
import { PROFUNDIDADE_PASSAGEM } from '../../src/world/passagens-exterior';
import { ORIGEM_DE_FORA } from '../../src/mundo/bagagem';
import { CONTEUDO } from '../apoio/fases';
function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}
const REINO: Reino = obter(CONTEUDO.reinos.get('reino_central'), 'reino');
const relogio = 1_000_000;
function sala(lugar: string): SalaMundo {
  return new SalaMundo(REINO, obter(lerLugar(REINO, lugar), lugar), CONTEUDO, { semente: 9, agora: () => relogio });
}
function ficha(): FichaDoMundo {
  return obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'guerreiro', 'Tester', 'pers-0001-teste'), 'ficha');
}
function entrar(s: SalaMundo, identidade: string, f: FichaDoMundo = ficha(), chegada: { x: number; y: number } | null = null) {
  s.reservar(identidade, f, chegada);
  const recebidas: MensagemServidor[] = [];
  const conexao = s.conectar((t) => recebidas.push(JSON.parse(t) as MensagemServidor), identidade);
  conexao.receber(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
  const bem = recebidas.find((m) => m.t === 'bemVindo');
  if (bem?.t !== 'bemVindo') throw new Error(`não entrou: ${JSON.stringify(recebidas.slice(0, 2))}`);
  const avisos = () => recebidas.flatMap((m): AvisoDoMundo[] => (m.t === 'mundo' ? [m.aviso] : []));
  const e = (): Entidade => obter(buscarEntidade(s.estado, bem.entidadeId), 'entidade');
  const enviar = (msg: unknown) => {
    conexao.receber(JSON.stringify(msg));
  };
  return { conexao, recebidas, bem, avisos, e, enviar, seq: { n: 0 } };
}
const rodar = (s: SalaMundo, n = 1) => {
  for (let i = 0; i < n; i++) s.tick(DT_MS);
};
/** Põe a entidade ao lado do objeto e interage (o comando vai pela agenda da sala). */
function interagirCom(s: SalaMundo, c: ReturnType<typeof entrar>, tipo: string) {
  const o = obter(s.estado.objetos.find((x) => x.tipo === tipo && (tipo !== 'fogueira' || x.ref?.startsWith('acampamento:'))), tipo);
  posicionar(c.e(), o.x, o.y + (tipo === 'caixa_acampamento' || tipo === 'fogueira' ? 0 : 1));
  c.enviar({ t: 'cmd', pacote: { sessaoId: c.bem.sessaoId, seq: ++c.seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick, cmd: { t: 'interagir' } } });
  rodar(s, 4);
}
describe('Cargueiro', () => {
  function preparar(f = ficha()) {
    const s = sala('masmorra:toca_dos_goblins');
    const c = entrar(s, 'u1', f);
    s.estado.entidades = [c.e()];
    const bolsa = obter(c.e().bolsa, 'bolsa');
    bolsa.ouro = 20;
    bolsa.mochila = [];
    const pedir = (op: string, dados = {}) => { c.enviar({ t: 'acaoMundo', acao: { a: 'cargueiro', op, ...dados } }); };
    const painel = () => {
      const a = c.avisos().at(-1);
      if (a?.tipo !== 'cargueiro') throw Error(JSON.stringify(a));
      return a;
    };
    return { s, c, bolsa, pedir, painel };
  }
  it('o resgate do cargueiro envia aos três destinos e rejeita visita encerrada ou pilha insuficiente', () => {
    const f = ficha();
    f.bauResgate = { origens: [], ouro: 20, itens: [{ itemId: 'lenha', invId:'b1', ref:null, qtd:5 }] };
    f.acampamento = { regiao:'campos_do_oeste', x:2, y:2, ateMs:relogio+50000, acesoAteMs:0, caixa:{ itens:[], ouro:0 } };
    const { c, pedir, painel, bolsa } = preparar(f);
    pedir('chamar');
    const { visita } = painel();
    const retirar = (destino:string, qtd:number, invId='b1') => { c.enviar({ t:'acaoMundo', acao:{ a:'resgatarBau', visita, destino, invId, qtd } }); };
    retirar('mochila',1);
    retirar('acampamento',2);
    retirar('banco',1);
    retirar('banco',3);
    expect(painel().baus.map(b => b.itens[0]?.qtd)).toEqual([2,1]);
    expect(painel().bauResgate?.itens[0]?.qtd).toBe(1);
    expect(bolsa.mochila[0]?.qtd).toBe(1);
    retirar('mochila',5,'ouro');
    expect(bolsa.ouro).toBe(15);
    pedir('fechar',{ visita });
    retirar('mochila',1);
    expect(bolsa.mochila[0]?.qtd).toBe(1);
  });
  it('cobra só 10 de ouro por visita, mesmo sem orelhas', () => {
    const { s, c, bolsa, pedir } = preparar();
    bolsa.ouro = 9;
    pedir('chamar');
    expect(c.avisos().at(-1)).toMatchObject({ motivo: 'sem_ouro' });
    expect(bolsa.ouro).toBe(9);
    bolsa.ouro = 10;
    pedir('chamar');
    pedir('chamar');
    expect(bolsa.ouro).toBe(0);
    expect(s.estado.entidades.filter(e => e.invocacao?.cargueiro)).toHaveLength(1);
  });
  it('preserva as orelhas ao chamar e recusa guardá-las ou retirá-las de qualquer baú', () => {
    const f = ficha();
    const orelhas = { invId: 'b1', itemId: 'orelha_de_goblin', ref: null, qtd: 3 };
    f.banco.itens = [{ ...orelhas }];
    f.acampamento = { regiao: 'campos_do_oeste', x: 2, y: 2, ateMs: relogio + 50000, acesoAteMs: 0,
      caixa: { itens: [{ ...orelhas }], ouro: 0 },
      compartilhado: { grupo: 'grupo1', usuarios: [], bau: { itens: [{ ...orelhas }], ouro: 0 } } };
    const { pedir, painel, bolsa } = preparar(f);
    bolsa.mochila = [{ ...orelhas, invId: 'o1', qtd: 5 }];
    pedir('chamar');
    const { visita, baus } = painel();
    expect(baus).toHaveLength(2);
    for (const { id: bau } of baus) {
      pedir('guardar', { visita, bau, invId: 'o1', qtd: 1 });
      expect(painel().erro).toBe('cargueiro_recusa');
      pedir('tirar', { visita, bau, invId: 'b1', qtd: 3 });
      expect(painel().erro).toBe('cargueiro_recusa');
    }
    expect(bolsa.mochila).toEqual([{ ...orelhas, invId: 'o1', qtd: 5 }]);
    expect(painel().baus.map(b => b.itens)).toEqual([[orelhas], [orelhas]]);
    expect(bolsa.ouro).toBe(10);
  });
  it('respeita o destino entre baús com o mesmo invId e encerra ao fechar', () => {
    const f = ficha();
    const caixa = (regiao: string) => ({ regiao, x: 2, y: 2, ateMs: relogio + 50000, acesoAteMs: 0,
      caixa: { itens: [{ invId: 'b1', itemId: 'lenha', ref: null, qtd: 3 }], ouro: 0 } });
    f.acampamento = caixa('campos_do_oeste');
    f.acampamentos = [caixa('vila_do_centro')];
    const { pedir, painel, bolsa, s } = preparar(f);
    pedir('chamar');
    const { visita, baus } = painel();
    expect(baus).toHaveLength(3);
    expect(bolsa.mochila).toEqual([]);
    pedir('tirar', { visita, bau: obter(baus[1], 'segundo').id, invId: 'b1', qtd: 2 });
    expect(painel().baus.map(b => b.itens[0]?.qtd)).toEqual([3, 1, undefined]);
    const dados = { visita, bau: obter(baus[0], 'primeiro').id, invId: obter(bolsa.mochila[0], 'lenha').invId, qtd: 1 };
    pedir('guardar', dados);
    expect(painel().baus[0]?.itens[0]?.qtd).toBe(4);
    pedir('fechar', { visita });
    pedir('guardar', dados);
    expect(bolsa.mochila[0]?.qtd).toBe(1);
    expect(s.estado.entidades.some(e => e.invocacao?.cargueiro)).toBe(false);
    expect(bolsa.ouro).toBe(10);
  });
  it('não expõe o baú do anfitrião nem um antigo baú coletivo na party', () => {
    const { s, pedir, painel, bolsa } = preparar();
    const f = obter(fichaNova(s.ctx, REINO, 'mago', 'Vizinho', 'pers-vizinho'), 'ficha');
    const itens = [{ itemId: 'lenha', invId: 'b1', qtd: 1, ref: null }];
    f.acampamento = { regiao: 'campos_do_oeste', x: 2, y: 2, ateMs: relogio + 50000, acesoAteMs: 0,
      caixa: { itens, ouro: 0 }, compartilhado: { grupo: 'grupo1', usuarios: ['pers-vizinho'], acessos: { 'pers-0001-teste': 'bau' }, bau: { itens: [...itens], ouro: 0 } } };
    const outro = entrar(s, 'u2', f);
    s.definirGrupo('u1', 'grupo1');
    s.definirGrupo('u2', 'grupo1');
    pedir('chamar');
    const { visita, baus } = painel();
    expect(baus.map(b => b.itens.length)).toEqual([0]);
    expect(outro.avisos().some(a => a.tipo === 'cargueiro')).toBe(false);
    s.definirGrupo('u1', null);
    pedir('tirar', { visita, bau: '1', invId: 'b1', qtd: 1 });
    expect(painel().erro).toBe('destino_invalido');
    expect(painel().baus).toHaveLength(1);
    expect(bolsa.mochila).toEqual([]);
  });
  it('uma criatura hostil consegue acertar o Cargueiro sem ocupar a vaga de invocação do jogador', () => {
    const { s, c, bolsa, pedir } = preparar();
    pedir('chamar');
    expect(contarInvocacoes(s.estado, c.e().id)).toBe(0);
    const g = obter(s.estado.entidades.find(e => e.invocacao?.cargueiro), 'goblin');
    const inimigo = criarInimigo(obter(CONTEUDO.presets.get('goblin'), 'preset'), 'agressor', g.x, g.y + 1, s.ctx.balance);
    s.estado.entidades.push(inimigo);
    for (let i = 0; i < 12000 / DT_MS && buscarEntidade(s.estado, g.id); i++) rodar(s);
    expect(bolsa.ouro).toBe(-490);
    expect(c.avisos().filter(a => a.tipo === 'cargueiroSaiu')).toHaveLength(1);
  });
  it('dano periódico no goblin cobra uma vez e a dívida sobrevive à reconexão', () => {
    const { s, c, bolsa, pedir } = preparar();
    pedir('chamar');
    const g = obter(s.estado.entidades.find(e => e.invocacao?.cargueiro), 'goblin');
    aplicarEfeito(s.estado, s.ctx, g, construirEfeito('dano_periodico', { valor: 3, duracaoMs: 3000 }), c.e(), null, []);
    rodar(s, Math.ceil(3100 / DT_MS));
    expect(bolsa.ouro).toBe(-490);
    expect(c.avisos().filter(a => a.tipo === 'cargueiroSaiu')).toMatchObject([{ taxa: 500, saldo: -490 }]);
    expect(buscarEntidade(s.estado, g.id)).toBeUndefined();
    c.conexao.encerrar();
    const gravada = s.retirarPendencias().find(x => x.tipo === 'gravar');
    const retorno = entrar(sala('regiao:vila_do_centro'), 'u1', obter(gravada?.ficha, 'gravação'));
    expect(retorno.e().bolsa?.ouro).toBe(-490);
  });
});
describe('sala do Mundo', () => {
  it('separa as descobertas de visitas e mantém o histórico por personagem ao recarregar', () => {
    const descoberta = 'masmorra:caverna_de_gelo';
    const antiga = { ...ficha(), masmorrasVisitadas: undefined, descobertas: [descoberta, 'masmorra:toca_dos_goblins'] };
    const f = obter(lerFichaDoMundo(antiga, REINO), 'ficha antiga');
    expect(progressoMasmorras(f)).toEqual({ toca_dos_goblins: 'visitada' });
    const morte = obter(lerFichaDoMundo({ ...antiga, mortesDungeon: { caverna_de_gelo: 1 } }, REINO), 'ficha com morte');
    expect(progressoMasmorras(morte).caverna_de_gelo).toBe('visitada');
    const interior = sala(descoberta);
    const jogador = entrar(interior, 'visitante', f);
    expect(jogador.avisos()).toContainEqual({ tipo: 'progressoMasmorras', masmorras: { caverna_de_gelo: 'visitada', toca_dos_goblins: 'visitada' } });
    jogador.conexao.encerrar();
    const gravada = obter(interior.retirarPendencias().find(p => p.tipo === 'gravar'), 'gravação').ficha;
    const retorno = obter(lerFichaDoMundo(gravada, REINO), 'ficha recarregada');
    const fora = sala('regiao:vila_do_centro');
    const a = entrar(fora, 'visitante', retorno);
    const b = entrar(fora, 'outro');
    expect(a.avisos().filter(x => x.tipo === 'progressoMasmorras')).toEqual([{ tipo: 'progressoMasmorras', masmorras: { caverna_de_gelo: 'visitada', toca_dos_goblins: 'visitada' } }]);
    expect(b.avisos().filter(x => x.tipo === 'progressoMasmorras')).toEqual([{ tipo: 'progressoMasmorras', masmorras: {} }]);
  });
  it('preserva a lápide do Necromante em posse se a sala ficar vazia até o fim do prazo', () => {
    const s = sala('regiao:vila_do_centro');
    const c = entrar(s, 'necro', obter(fichaNova(s.ctx, REINO, 'necromante', 'Necro', 'pers-necro'), 'ficha'));
    rodar(s, 3);
    const servo = obter(s.estado.entidades.find(e => e.invocacao?.donoId === c.e().id), 'servo');
    c.enviar({ t: 'cmd', pacote: { sessaoId: c.bem.sessaoId, seq: ++c.seq.n, epocaSala: s.epoca,
      tickCliente: s.estado.tick, cmd: { t: 'possuir', alvo: servo.id } } });
    rodar(s, 4);
    expect(c.e().posseId).toBe(servo.id);
    const bolsa = obter(c.e().bolsa, 'bolsa');
    const reserva = bolsa.equipamento.arma_principal;
    expect(reserva?.itemId).toMatch(/^viagem_/);
    const itens = [...bolsa.mochila, ...Object.values(bolsa.equipamento)].flatMap(m => m && m!==reserva ? Array<string>(m.qtd).fill(m.itemId) : []);
    c.e().hp = 0;
    rodar(s, 4);
    const lapide = obter(s.estado.objetos.find(o => o.tipo === 'tumulo'), 'lápide');
    expect(lapide.ref).toBe('pers-necro');
    expect(c.e().bolsa?.equipamento.arma_principal).toEqual(reserva);
    expect(c.recebidas.filter(m => m.t === 'privado').at(-1)?.bolsa?.mochila).toEqual([]);
    c.conexao.encerrar();
    expect(s.jogadores).toBe(0);
    s.estado.tick = obter(lapide.largadoTick, 'criação') + ticksDe(120_000);
    rodar(s);
    expect(s.manterSalaVazia()).toBe(true);
    expect(s.estado.objetos.find(o => o.tipo === 'tumulo')?.itens).toEqual(itens);
    s.estado.tick = obter(lapide.largadoTick, 'criação') + ticksDe(s.ctx.balance.mundo.tumulo.duracaoS * 1000);
    rodar(s);
    expect(s.manterSalaVazia()).toBe(false);
  });
  it('avisa da morte sem lápide e mantém a sala vazia só até o saque noturno vencer', () => {
    const s = sala('regiao:vila_do_centro');
    const c = entrar(s, 'noturno');
    s.ctx = { ...s.ctx, modo: { ...s.ctx.modo, noite: 1 } };
    c.e().hp = 0;
    const inicio = s.estado.tick;
    rodar(s);
    const eventos = c.recebidas.flatMap(m => m.t === 'eventos' ? m.eventos : []);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'tumuloCriado', id: c.bem.entidadeId, objetoId: '' }));
    c.conexao.encerrar();
    expect(s.jogadores).toBe(0);
    s.estado.tick = inicio + ticksDe(120_000);
    rodar(s);
    expect(s.manterSalaVazia()).toBe(true);
    s.estado.tick = inicio + ticksDe(300_000) - 1;
    rodar(s);
    expect(s.manterSalaVazia()).toBe(true);
    rodar(s);
    expect(s.manterSalaVazia()).toBe(false);
  });
  it('a reserva de reconexão não conta como tempo online para habilidades feridas', () => {
    const s = sala('regiao:vila_do_centro');
    const c = entrar(s, 'ferida');
    const b = obter(c.e().bolsa, 'bolsa');
    b.feridas = { projetil_fogo: 10 };
    rodar(s, 2);
    expect(b.feridas.projetil_fogo).toBe(8);
    c.conexao.fechar();
    rodar(s, 10);
    expect(b.feridas.projetil_fogo).toBe(8);
    c.conexao.retomar();
    rodar(s, 8);
    expect(b.feridas).toBeUndefined();
  });
  it('o portal oferece a capital do segundo reino e permite a primeira visita', () => {
    const atlas = reinoDoConteudo(CONTEUDO);
    const s = new SalaMundo(atlas, obter(lerLugar(atlas,'regiao:vila_do_centro'),'capital'),CONTEUDO,{semente:9,agora:()=>relogio});
    const c = entrar(s,'viajante');
    obter(c.e().bolsa,'bolsa').ouro=10000;
    interagirCom(s,c,'pedra_portal');
    const portal=c.avisos().find(a=>a.tipo==='portais');
    if(portal?.tipo!=='portais')throw Error('portal ausente');
    expect(portal.destinos.map(d=>d.regiao)).toContain('eclipse_baluarte');
    c.enviar({t:'viajar',destino:'eclipse_baluarte',pagamento:'ouro'});
    expect(s.retirarPendencias()).toContainEqual(expect.objectContaining({tipo:'trocar',destino:'regiao:eclipse_baluarte'}));
  });

  it('conta dez mortes reais na dungeon por personagem, grava e restaura a assistência', () => {
    const s=sala('masmorra:toca_dos_goblins'), a=entrar(s,'u1'), b=entrar(s,'u2');
    // Só as mortes de propósito contam: sem os monstros, quem espera na chegada não morre (marco 57).
    s.estado.entidades=s.estado.entidades.filter(e=>e.controlador!=='ia');
    for(let i=1;i<=10;i++) {
      a.e().hp=0;
      rodar(s);
      expect(a.e().bolsa?.mortesNaDungeon).toBe(i);
      expect(b.e().bolsa?.mortesNaDungeon).toBe(0);
      a.enviar({t:'acaoMundo',acao:{a:'renascer',onde:'save'}});
      rodar(s,Math.max(1,a.e().reviverEmTick-s.estado.tick+1));
      expect(a.e().morto).toBe(false);
    }
    const gravadas=s.retirarPendencias().flatMap(x=>x.tipo==='gravar'&&x.identidade==='u1'?[x.ficha]:[]);
    const f=obter(gravadas.at(-1),'gravação');
    expect(f.mortesDungeon?.toca_dos_goblins).toBe(10);
    const nova=sala('masmorra:toca_dos_goblins'),c=entrar(nova,'u1',f);
    expect(c.e().bolsa?.mortesNaDungeon).toBe(10);
    const outra=sala('masmorra:catacumbas_pedravale'),d=entrar(outra,'u1',f);
    expect(d.e().bolsa?.mortesNaDungeon).toBe(0);
  });
  it('sem ficha reservada, a entrada é recusada', () => {
    const s = sala('regiao:vila_do_centro');
    const recebidas: MensagemServidor[] = [];
    const c = s.conectar((t) => recebidas.push(JSON.parse(t) as MensagemServidor), 'ninguem');
    c.receber(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: { bolsa: { classeId: 'mago' } }, versaoConteudo: versaoDoConteudo() }));
    expect(recebidas).toEqual([{ t: 'erro', motivo: 'personagem_invalido' }]);
  });

  it('entra com a ficha, recebe o lugar e salva na pedra da vila', () => {
    const s = sala('regiao:vila_do_centro');
    const c = entrar(s, 'u1');
    expect(c.avisos()).toContainEqual(expect.objectContaining({ tipo: 'lugar', lugar: 'regiao:vila_do_centro', pvp: false, canal: 1 }));
    expect(c.e().nome).toBe('Tester');
    interagirCom(s, c, 'pedra_save');
    expect(c.avisos()).toContainEqual({ tipo: 'salvo', vila: 'vila_do_centro' });
    expect(s.retirarPendencias()).toContainEqual(expect.objectContaining({ tipo: 'gravar', identidade: 'u1' }));
  });

  it.each(['guerreiro', 'alquimista', 'mago'])('confirma atributos por linha e em lote, atualiza a ficha privada e conserva os pontos ao reentrar (%s)', classe => {
    const lugar = 'regiao:vila_do_centro';
    const s = sala(lugar);
    const nova = fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, classe, 'Tester', 'pers-0001-teste');
    const c = entrar(s, 'u1', obter(nova, 'ficha'));
    const j = c.e();
    concederXpDeProgressao(j, s.ctx, xpParaProximo(j.nivel, curvaDeXp(s.ctx)), s.estado.tick, []);
    const bolsa = obter(j.bolsa, 'bolsa');
    const livres = bolsa.pontosAtributo;
    const base = { ...bolsa.atributosBase };
    const confirmar = (pontos: Partial<typeof base>) => {
      const pacote = { sessaoId: c.bem.sessaoId, seq: ++c.seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick };
      c.enviar({ t: 'cmd', pacote: { ...pacote, cmd: { t: 'distribuirPontos', pontos } } });
      rodar(s, 4);
      expect(c.recebidas.filter(m => m.t === 'rejeitado')).toEqual([]);
    };
    confirmar({ constituicao: 1 });
    expect(bolsa.pontosAtributo).toBe(livres - 1);
    confirmar({ constituicao: 1, destreza: 1 });
    const esperada = {
      pontosAtributo: livres - 3,
      atributosBase: { ...base, constituicao: base.constituicao + 2, destreza: base.destreza + 1 },
    };
    expect(bolsa).toMatchObject(esperada);
    expect(c.recebidas.filter(m => m.t === 'privado').at(-1)?.bolsa).toMatchObject(esperada);

    c.conexao.encerrar();
    const gravacao = obter(s.retirarPendencias().find(p => p.tipo === 'gravar'), 'gravação');
    expect(entrar(sala(lugar), 'u1', gravacao.ficha).e().bolsa).toMatchObject(esperada);
  });

  it('grava os atributos ao sair após um tick mesmo com o cliente 30 ticks à frente', () => {
    const lugar = 'regiao:vila_do_centro';
    const s = sala(lugar);
    const c = entrar(s, 'u1');
    const j = c.e();
    concederXpDeProgressao(j, s.ctx, xpParaProximo(j.nivel, curvaDeXp(s.ctx)), s.estado.tick, []);
    const bolsa = obter(j.bolsa, 'bolsa');
    const livres = bolsa.pontosAtributo;
    const base = { ...bolsa.atributosBase };
    for (const cmd of [
      { t: 'distribuirPonto', atributo: 'constituicao' },
      { t: 'distribuirPontos', pontos: { constituicao: 1, destreza: 1 } },
    ]) {
      c.enviar({ t: 'cmd', pacote: { sessaoId: c.bem.sessaoId, seq: ++c.seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick + 30, cmd } });
    }
    expect(bolsa.pontosAtributo).toBe(livres);
    rodar(s, 1);
    c.conexao.encerrar();
    const gravacao = obter(s.retirarPendencias().find(p => p.tipo === 'gravar'), 'gravação');
    expect(entrar(sala(lugar), 'u1', gravacao.ficha).e().bolsa).toMatchObject({
      pontosAtributo: livres - 3,
      atributosBase: { ...base, constituicao: base.constituicao + 2, destreza: base.destreza + 1 },
    });
  });

  it('a região perigosa liga o PvP', () => {
    const s = sala('regiao:ruinas_do_norte');
    expect(s.ctx.modo.fogoAmigo).toBe(true);
    expect(sala('regiao:campos_do_oeste').ctx.modo.fogoAmigo).toBe(false);
  });

  it('a passagem troca para a vizinha no meio, chegando no mesmo ponto da faixa do outro lado', () => {
    // Marco 41 (14/11/2026, D-169): a faixa é a mesma nas duas regiões; a sala troca depois do meio dela.
    const s = sala('regiao:vila_do_centro');
    const c = entrar(s, 'u1');
    const meio = Math.floor((REINO.regioes.find(r => r.id === 'vila_do_centro')?.tamanho ?? REINO.tamanhoRegiao) / 2);
    const la = REINO.regioes.find(r => r.id === 'campos_do_oeste')?.tamanho ?? REINO.tamanhoRegiao;
    // Na boca da passagem ainda não troca, mas a sala de lá é aquecida.
    posicionar(c.e(), PROFUNDIDADE_PASSAGEM - 2, meio);
    rodar(s);
    const antes = s.retirarPendencias();
    expect(antes.find((x) => x.tipo === 'trocar')).toBeUndefined();
    expect(antes.filter((x) => x.tipo === 'aquecer')).toEqual([{ tipo: 'aquecer', identidade: 'u1', lugar: 'regiao:campos_do_oeste' }]);
    // Aquece uma vez só por ida à passagem.
    rodar(s);
    expect(s.retirarPendencias().filter((x) => x.tipo === 'aquecer')).toEqual([]);
    posicionar(c.e(), 3, meio);
    rodar(s);
    const p = s.retirarPendencias().find((x) => x.tipo === 'trocar');
    expect(p).toMatchObject({ tipo: 'trocar', destino: 'regiao:campos_do_oeste', chegada: { x: la - 1 - (PROFUNDIDADE_PASSAGEM - 1 - 3), y: la / 2 } });
    s.despedir(c.bem.sessaoId, { tipo: 'trocarSala', lugar: 'regiao:campos_do_oeste', bilhete: 'b', instancia: null });
    expect(s.jogadores).toBe(0);
    // A troca não grava de novo (a ficha seguiu com a pendência).
    expect(s.retirarPendencias()).toEqual([]);
  });

  it('a troca leva vida, mana, recargas, efeitos e a mecânica de movimento escolhida', () => {
    // Marco 41 (D-169): antes a sala nova recriava tudo pela ficha (vida cheia, recargas prontas, o primeiro movimento).
    const f = obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'mago', 'Viajante', 'pers-0002-teste'), 'ficha');
    f.personagem = { ...f.personagem, nivel: 60 };
    const s = sala('regiao:vila_do_centro');
    const c = entrar(s, 'u2', f);
    const e = c.e();
    const movs = CONTEUDO.movimentos.get('mago') ?? [];
    const segundo = obter(movs.filter((m) => m.nivel <= e.nivel)[1], 'segundo movimento');
    e.movimentoClasse = { ativo: segundo.id, cargas: { [segundo.id]: [s.estado.tick + 300] } };
    e.hp = Math.floor(e.hpMax / 3);
    e.mana = 78;
    e.recargasItens = { poder_57: s.estado.tick + 400, F09: s.estado.tick + 20, ressonancia: s.estado.tick + 150 };
    s.estado.recargas[`${e.id}_bola_de_fogo`] = s.estado.tick + 400;
    // Sem a proteção de quem entrou no jogo (ela também viajaria, com o tempo que falta).
    e.efeitos = e.efeitos.filter((x) => x.tipo !== 'imune_dano');
    e.efeitos.push({ tipo: 'queimando', ateTick: s.estado.tick + 200, origemId: 'm999', valor: 1, pct: 0, proximoTick: s.estado.tick + 10, interno: null, ref: null, inicioTick: s.estado.tick, acumulos: 1 });
    const meio = Math.floor((REINO.regioes.find(r => r.id === 'vila_do_centro')?.tamanho ?? REINO.tamanhoRegiao) / 2);
    posicionar(e, 3, meio);
    const t0 = s.estado.tick;
    rodar(s);
    const viagem = 60, correu = s.estado.tick - t0 + viagem;
    const p = obter(s.retirarPendencias().find((x): x is Extract<typeof x, { tipo: 'trocar' }> => x.tipo === 'trocar'), 'troca');
    const outra = sala('regiao:campos_do_oeste');
    outra.reservar('u2', p.ficha, p.chegada, null, p.comitiva, p.viagem ?? null, viagem);
    const recebidas: MensagemServidor[] = [];
    const conexao = outra.conectar((t) => recebidas.push(JSON.parse(t) as MensagemServidor), 'u2');
    conexao.receber(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
    const bem = recebidas.find((m) => m.t === 'bemVindo');
    if (bem?.t !== 'bemVindo') throw new Error('não entrou');
    const j = obter(buscarEntidade(outra.estado, bem.entidadeId), 'chegou');
    expect(j.movimentoClasse?.ativo).toBe(segundo.id);
    expect(j.movimentoClasse?.cargas[segundo.id]).toEqual([outra.estado.tick + 300 - correu]);
    expect(j.hp).toBe(Math.floor(e.hpMax / 3));
    expect(j.mana).toBe(78);
    expect(j.recargasItens).toEqual({ poder_57: outra.estado.tick + 400 - correu, ressonancia: outra.estado.tick + 150 - correu });
    expect(outra.estado.recargas[`${j.id}_bola_de_fogo`]).toBe(outra.estado.tick + 400 - correu);
    const queimando = obter(j.efeitos.find((x) => x.tipo === 'queimando'), 'queimando');
    expect(queimando.ateTick).toBe(outra.estado.tick + 200 - correu);
    expect(queimando.origemId).toBe(ORIGEM_DE_FORA);
    // Chegou na passagem: a trégua, sem o escudo de chegada.
    expect(j.efeitos.some((x) => x.tipo === 'imune_dano')).toBe(false);
    rodar(outra);
    expect(j.efeitos.some((x) => x.tipo === 'tregua')).toBe(true);
  });

  it('a pedra só paga a central e a última cidade salva no portal', () => {
    const s = sala('regiao:vila_do_centro');
    const f = ficha();
    f.vilaSalva = 'encosta_do_leste';
    const c = entrar(s, 'retorno-cidade', f);
    const bolsa = obter(c.e().bolsa, 'bolsa');
    guardarItem(bolsa, obter(CONTEUDO.itens.get('pergaminho_retorno'), 'pedra'), 1, BALANCE_PADRAO.inventario);
    interagirCom(s, c, 'pedra_portal');
    const portal = c.avisos().find(a => a.tipo === 'portais');
    expect(portal?.destinos.filter(d => d.aceitaPedra).map(d => d.regiao)).toEqual(['encosta_do_leste']);
    c.enviar({ t: 'acaoMundo', acao: { a: 'destinosRetorno' } });
    expect(c.avisos()).toContainEqual({ tipo: 'destinosRetorno', central: REINO.inicio, salva: f.vilaSalva, acampamentos: [] });
    for (const destino of ['campos_do_oeste', 'masmorra:toca_dos_goblins', 'acampamento:campos_do_oeste']) {
      c.enviar({ t: 'viajar', destino, pagamento: 'pergaminho' });
      expect(c.avisos().at(-1)).toEqual({ tipo: 'recusa', motivo: 'destino_invalido' });
    }
    expect(bolsa.mochila.find(m => m.itemId === 'pergaminho_retorno')?.qtd).toBe(1);
    c.enviar({ t: 'viajar', destino: f.vilaSalva, pagamento: 'pergaminho' });
    rodar(s, Math.ceil(BALANCE_PADRAO.mundo.retorno.conjuracaoMs / DT_MS) + 2);
    expect(s.retirarPendencias().find(x => x.tipo === 'trocar')?.destino).toBe('regiao:encosta_do_leste');
  });

  it('a pedra leva à posição do acampamento sem cobrar fragmentos nem ouro', () => {
    const s = sala('regiao:vila_do_centro');
    const f = ficha();
    f.acampamento = { regiao: 'campos_do_oeste', x: 30, y: 32, ateMs: relogio + 3600000, acesoAteMs: 0, caixa: { itens: [], ouro: 0 } };
    const c = entrar(s, 'retorno-barraca', f);
    const bolsa = obter(c.e().bolsa, 'bolsa');
    const ouro = bolsa.ouro;
    guardarItem(bolsa, obter(CONTEUDO.itens.get('pergaminho_retorno'), 'pedra'), 1, BALANCE_PADRAO.inventario);
    c.enviar({ t: 'acaoMundo', acao: { a: 'destinosRetorno' } });
    const destino = 'acampamento:campos_do_oeste';
    expect(c.avisos().at(-1)).toMatchObject({ tipo: 'destinosRetorno', acampamentos: [{ destino }] });
    c.enviar({ t: 'viajar', destino, pagamento: 'pergaminho' });
    expect(bolsa.mochila.some(m => m.itemId === 'pergaminho_retorno')).toBe(false);
    rodar(s, Math.ceil(BALANCE_PADRAO.mundo.retorno.conjuracaoMs / DT_MS) + 2);
    expect(s.retirarPendencias().find(x => x.tipo === 'trocar')).toMatchObject({ destino: 'regiao:campos_do_oeste', chegada: { x: 30, y: 32 } });
    expect(bolsa.ouro).toBe(ouro);
  });

  it('o portal pago leva à vila descoberta, cobra ouro e arma a recarga', () => {
    const s = sala('regiao:vila_do_centro');
    const f = ficha();
    f.descobertas.push('regiao:encosta_do_leste');
    const c = entrar(s, 'u1', f);
    const bolsa = obter(c.e().bolsa, 'bolsa');
    bolsa.ouro = 500;
    interagirCom(s, c, 'pedra_portal');
    expect(c.avisos().find(a => a.tipo === 'portais')?.destinos.some(d => d.regiao === 'encosta_do_leste')).toBe(true);
    c.enviar({ t: 'viajar', destino: 'encosta_do_leste', pagamento: 'pergaminho' });
    expect(c.avisos().at(-1)).toEqual({ tipo: 'recusa', motivo: 'destino_invalido' });
    c.enviar({ t: 'viajar', destino: 'regiao_inexistente', pagamento: 'ouro' });
    expect(c.avisos()).toContainEqual({ tipo: 'recusa', motivo: 'destino_invalido' });
    c.enviar({ t: 'viajar', destino: 'encosta_do_leste', pagamento: 'ouro' });
    const custo = BALANCE_PADRAO.mundo.portal.ouroBase + BALANCE_PADRAO.mundo.portal.ouroPorRegiao;
    expect(bolsa.ouro).toBe(500 - custo);
    const troca = s.retirarPendencias().find((x) => x.tipo === 'trocar');
    expect(troca).toMatchObject({ destino: 'regiao:encosta_do_leste' });
    expect(troca?.ficha.portalLivreEm).toBe(relogio + BALANCE_PADRAO.mundo.portal.recargaS * 1000);
  });

  it('longe da pedra, o portal pago recusa; o pergaminho de retorno vale longe da pedra', () => {
    const s = sala('regiao:campos_do_oeste');
    const c = entrar(s, 'u1');
    c.enviar({ t: 'viajar', destino: 'encosta_do_leste', pagamento: 'ouro' });
    expect(c.avisos()).toContainEqual({ tipo: 'recusa', motivo: 'destino_invalido' });
    const bolsa = obter(c.e().bolsa, 'bolsa');
    expect(guardarItem(bolsa, obter(CONTEUDO.itens.get('pergaminho_retorno'), 'pergaminho'), 1, BALANCE_PADRAO.inventario)).toBe(true);
    c.enviar({ t: 'viajar', destino: 'vila_do_centro', pagamento: 'pergaminho' });
    expect(bolsa.mochila.some((m) => m.itemId === 'pergaminho_retorno')).toBe(false);
    // Marco 38 (D-142): a pedra conjura por 5 s dentro do círculo antes de levar.
    expect(s.retirarPendencias().find((x) => x.tipo === 'trocar')).toBeUndefined();
    rodar(s, Math.ceil(BALANCE_PADRAO.mundo.retorno.conjuracaoMs / DT_MS) + 2);
    expect(s.retirarPendencias().find((x) => x.tipo === 'trocar')).toMatchObject({ destino: 'regiao:vila_do_centro' });
  });

  it('o fim da escadaria de entrada leva à masmorra instanciada; a saída do último andar, aberta com o chefe, volta à escadaria com a recompensa', () => {
    const s = sala('regiao:campos_do_oeste');
    const c = entrar(s, 'u1');
    // Marco 57 (D-210): anda-se escadaria abaixo; no fim dela (o arco), troca de lugar sem apertar nada.
    const entrada = obter(s.ctx.fase.escadarias?.find((e) => e.ref === 'porta_toca_goblins'), 'escadaria de entrada');
    const fimDaEntrada = centroDoPasso(entrada, entrada.comprimento - 1);
    posicionar(c.e(), fimDaEntrada.x, fimDaEntrada.y);
    rodar(s, 2);
    const ida = s.retirarPendencias().find((x) => x.tipo === 'trocar');
    expect(ida).toMatchObject({ destino: 'masmorra:toca_dos_goblins' });
    expect(ida?.instancia).toMatch(/^u1:/);
    expect(ida?.ficha.descobertas).toContain('masmorra:toca_dos_goblins');

    // A recompensa sai pelo fim do último andar (a toca tem 3).
    const dentro = sala('masmorra:toca_dos_goblins:3');
    expect(dentro.ctx.modo.tumuloNaMorte).toBe(false);
    const ficha = obter(ida, 'ida').ficha;
    ficha.resgates = [{ id: 'saque-1', origem: 'campos_do_oeste', destino: 'toca_dos_goblins', chefe: 'goblin',
      invasor: 'goblin', ate: relogio + 43200000, aceita: true, carga: [{ origem: 'campos_do_oeste', invasor: 'goblin', ate: relogio + 86400000, ouro: 0, itens: [{ itemId: 'lenha', invId: 'l', qtd: 57, ref: 'resgate' }] }] }];
    const d = entrar(dentro, 'u1', ficha);
    expect(d.avisos()).toContainEqual({ tipo: 'progressoMasmorras', masmorras: { toca_dos_goblins: 'visitada' } });
    const saida = obter(dentro.ctx.fase.escadarias?.find((e) => e.papel === 'saida'), 'escadaria de saída');
    const fimDaSaida = centroDoPasso(saida, saida.comprimento - 1);
    // Com o chefe vivo, a saída não abre.
    posicionar(d.e(), fimDaSaida.x, fimDaSaida.y);
    rodar(dentro, 2);
    expect(dentro.retirarPendencias().some((x) => x.tipo === 'trocar')).toBe(false);
    const indice = obter(dentro.ctx.fase.portaSaida?.bossIndice, 'índice');
    const chefe = obter(dentro.estado.entidades.find(e => e.id === idDoInimigo(indice)), 'chefe');
    for (const e of dentro.estado.entidades) if (e.controlador === 'ia' && e !== chefe) e.hp = 0;
    rodar(dentro, 1);
    expect(dentro.estado.objetos.some(o => o.ref === 'resgate')).toBe(false);
    chefe.hp = 0;
    rodar(dentro, 4);
    expect(dentro.estado.objetos.filter(o => o.ref === 'resgate')).toMatchObject([{ itemId: 'lenha', valor: 57, x: chefe.x, y: chefe.y }]);
    const volta = dentro.retirarPendencias().find((x) => x.tipo === 'trocar');
    expect(volta?.ficha.resgates).toEqual([]);
    const estrutura = obter(REINO.regioes.find((r) => r.id === 'campos_do_oeste')?.estruturas.find((e) => e.id === 'porta_toca_goblins'), 'estrutura');
    expect(volta).toMatchObject({ destino: 'regiao:campos_do_oeste', chegada: chegadaNaEntrada(estrutura) });
    expect(d.avisos()).toContainEqual(expect.objectContaining({ tipo: 'recompensa', nome: 'Toca dos Goblins' }));
    expect(volta?.ficha.personagem.bolsa.mochila.some((m) => m.itemId === 'pergaminho_retorno')).toBe(true);
    expect(volta?.ficha.recargas.toca_dos_goblins).toBeGreaterThan(relogio);
    expect(d.avisos()).toContainEqual({ tipo: 'progressoMasmorras', masmorras: { toca_dos_goblins: 'vencida' } });
    const recarregada = obter(lerFichaDoMundo({ ...volta?.ficha, recargas: {} }, REINO), 'ficha após recarga');
    expect(progressoMasmorras(recarregada)).toEqual({ toca_dos_goblins: 'vencida' });
  });

  it('o covil é gerado com o chefe do reino e conta como fora de dungeon', () => {
    const s = sala('covil:minas_do_rei_goblin');
    expect(s.ctx.modo.tumuloNaMorte).toBe(true);
    expect(s.estado.entidades.some((e) => e.preset === 'rei_goblin')).toBe(true);
  });

  it('o chefe do covil respeita o prazo mesmo quando morre sem dano registrado antes', () => {
    const s = sala('covil:minas_do_rei_goblin');
    entrar(s, 'u1');
    const chefe = obter(s.estado.entidades.find(e => e.preset === 'rei_goblin'), 'chefe');
    chefe.hp = 0;
    rodar(s, 1);
    const covil = obter(REINO.covis.find(c => c.id === 'minas_do_rei_goblin'), 'covil');
    const volta = obter(s.estado.respawns.find(r => r.id === chefe.id), 'volta');
    expect(volta.noTick).toBeGreaterThanOrEqual(ticksDe(covil.renascerMin * 60_000));
  });

  it('morrer fora de dungeon deixa o túmulo e renasce na vila salva', () => {
    const s = sala('regiao:campos_do_oeste');
    const c = entrar(s, 'u1');
    c.e().hp = 0;
    rodar(s, 2);
    expect(s.estado.objetos.some((o) => o.tipo === 'tumulo')).toBe(true);
    rodar(s, 400);
    expect(c.e().morto).toBe(true);
    c.enviar({ t: 'acaoMundo', acao: { a: 'renascer', onde: 'save' } });
    rodar(s, 3);
    expect(s.retirarPendencias().find((x) => x.tipo === 'trocar')).toMatchObject({ destino: 'regiao:vila_do_centro' });
  });

  it('sair do jogo grava a ficha', () => {
    const s = sala('regiao:vila_do_centro');
    const c = entrar(s, 'u1');
    obter(c.e().bolsa, 'bolsa').ouro = 77;
    rodar(s, 3);
    c.conexao.encerrar();
    const g = s.retirarPendencias().find((x) => x.tipo === 'gravar');
    expect(g?.ficha.personagem.bolsa.ouro).toBe(77);
  });
});


it('retorna à vila salva na mesma região e não consome duas pedras em pedidos repetidos', () => {
  const s = sala('regiao:vila_do_centro');
  const c = entrar(s, 'retorno');
  const bolsa = obter(c.e().bolsa, 'bolsa');
  guardarItem(bolsa, obter(CONTEUDO.itens.get('pergaminho_retorno'), 'pedra'), 2, BALANCE_PADRAO.inventario);
  // A chegada da sala fornece uma célula navegável, inclusive após ampliar a região.
  c.enviar({ t: 'viajar', destino: 'ultima_vila_salva', pagamento: 'pergaminho' });
  c.enviar({ t: 'viajar', destino: 'ultima_vila_salva', pagamento: 'pergaminho' });
  expect(bolsa.mochila.find(m => m.itemId === 'pergaminho_retorno')?.qtd).toBe(1);
  // Marco 38 (D-142): a conjuração de 5 s.
  rodar(s, Math.ceil(BALANCE_PADRAO.mundo.retorno.conjuracaoMs / DT_MS) + 2);
  expect(s.retirarPendencias().filter(x => x.tipo === 'trocar')).toEqual([expect.objectContaining({ destino: 'regiao:vila_do_centro', chegada: null })]);
});


it('observação da party usa estado público sem inventários privados', () => {
  const s=sala('regiao:vila_do_centro');
  const a=entrar(s,'local:observado#1');
  expect(a.e().bolsa).not.toBeNull();
  const visao=s.visaoParty('local:observado#1');
  expect(visao?.idLocal).toBe(a.bem.entidadeId);
  expect(visao?.estado.entidades.every(e=>e.bolsa===null)).toBe(true);
  expect(a.e().bolsa).not.toBeNull();
  expect(s.visaoParty('local:nao-logado#1')).toBeNull();
});

it('observar outra vila recorta o interesse antes de copiar as entidades da região', () => {
  const s = sala('regiao:vila_do_centro');
  const a = entrar(s, 'local:observado#1');
  posicionar(a.e(), 1, 1);
  const distante = criarEntidade({ id: 'distante', tipo: 'inimigo', x: 120, y: 120 });
  // Dados fora da visão não devem sequer ser lidos para construir o snapshot.
  Object.defineProperty(distante, 'bolsa', { enumerable: true, get: () => { throw new Error('cópia fora do interesse'); } });
  s.estado.entidades.push(distante);
  expect(s.visaoParty('local:observado#1')?.estado.entidades.map(e => e.id)).not.toContain('distante');
});

it('recusa o Portal temporário dentro da masmorra sem gastar o item', () => {
  const masmorra = obter(REINO.masmorras[0], 'masmorra');
  const s = sala(`masmorra:${masmorra.id}`);
  const c = entrar(s, 'dono');
  const mochila = obter(c.e().bolsa, 'bolsa').mochila;
  mochila.push({ invId: 'pt1', itemId: 'portal_temporario', qtd: 1, ref: null });
  c.enviar({ t: 'acaoMundo', acao: { a: 'portal', lugar: `regiao:${REINO.inicio}`, x: 30, y: 30 } });
  expect(c.avisos().at(-1)).toEqual({ tipo: 'recusa', motivo: 'portal_dungeon' });
  expect(mochila.find(m => m.itemId === 'portal_temporario')?.qtd).toBe(1);
  expect(s.estado.objetos.some(o => o.tipo === 'portal_temporario')).toBe(false);
});

// 09/11/2026 (D-143): o Portal temporário pela sala: abrir gasta o item, a ponta aparece no chão, o dono atravessa
// (troca de sala) e quem não é do grupo é recusado.
it('o Portal temporário abre com o item, põe a ponta no chão e leva o dono à outra região', () => {
  const s = sala('regiao:vila_do_centro');
  const dono = entrar(s, 'dono');
  const outro = entrar(s, 'outro');
  const f = dono.e();
  obter(f.bolsa, 'bolsa').mochila.push({ invId: 'pt1', itemId: 'portal_temporario', qtd: 1, ref: null });
  const vizinha = obter(REINO.regioes.find((r) => r.id !== 'vila_do_centro'), 'vizinha');
  // Coordenadas fora da região: recusa e não gasta.
  dono.enviar({ t: 'acaoMundo', acao: { a: 'portal', lugar: `regiao:${vizinha.id}`, x: 999, y: 20 } });
  expect(dono.avisos()).toContainEqual({ tipo: 'recusa', motivo: 'destino_invalido' });
  // Na própria região: abre, gasta e a ponta aparece no chão.
  dono.enviar({ t: 'acaoMundo', acao: { a: 'portal', lugar: 'regiao:vila_do_centro', x: 30, y: 30 } });
  expect(dono.avisos().some((a) => a.tipo === 'portalAberto')).toBe(true);
  expect(f.bolsa?.mochila.some((m) => m.itemId === 'portal_temporario')).toBe(false);
  const pontas = s.estado.objetos.filter((o) => o.tipo === 'portal_temporario');
  expect(pontas).toHaveLength(2);
  // Quem não é do grupo não atravessa.
  const ponta = obter(pontas[0], 'ponta');
  posicionar(outro.e(), ponta.x, ponta.y + 1);
  outro.enviar({ t: 'cmd', pacote: { sessaoId: outro.bem.sessaoId, seq: ++outro.seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick, cmd: { t: 'interagir' } } });
  rodar(s, 4);
  expect(outro.avisos()).toContainEqual({ tipo: 'recusa', motivo: 'portal_alheio' });
  // O dono atravessa: a outra ponta é nesta mesma região, então ele só muda de lugar.
  posicionar(f, ponta.x, ponta.y + 1);
  dono.enviar({ t: 'cmd', pacote: { sessaoId: dono.bem.sessaoId, seq: ++dono.seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick, cmd: { t: 'interagir' } } });
  rodar(s, 4);
  const outraPonta = obter(pontas[1], 'outra ponta');
  expect(Math.max(Math.abs(dono.e().x - outraPonta.x), Math.abs(dono.e().y - outraPonta.y))).toBeLessThanOrEqual(3);
});

it('guarda o loot do golpe fatal da barreira no mesmo tick, mesmo com o dono longe', () => {
  const s = sala('regiao:campos_do_oeste'), dono = entrar(s, 'u1');
  const ponto = obter(s.estado.objetos.find(o => o.tipo === 'coleta' && !(s.ctx.fase.refugios ?? []).some(r => Math.hypot(o.x-r.x, o.y-r.y) <= r.raio + 2)), 'ermo');
  posicionar(dono.e(), ponto.x, ponto.y);
  dono.enviar({ t: 'acaoMundo', acao: { a: 'acampar' } });
  const fogo = obter(s.estado.objetos.find(o => o.tipo === 'fogueira' && o.ref?.startsWith('acampamento:')), 'fogueira');
  const aviso = dono.avisos().reverse().find(a => a.tipo === 'acampamentos');
  expect(aviso).toMatchObject({ pontos: [{ regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y }] });
  const spawn = obter(s.ctx.fase.spawns[0], 'entrada');
  posicionar(dono.e(), spawn.x, spawn.y);
  const preset = obter(CONTEUDO.presets.get('goblin'), 'goblin');
  const itensAntes = s.estado.objetos.filter(o => o.tipo === 'item').length;
  for (let i = 0; i < 16; i++) {
    const invasor = criarInimigo(preset, `ataque${i}`, fogo.x + 2, fogo.y, s.ctx.balance);
    invasor.hp = 1;
    s.estado.entidades.push(invasor);
    atacarPeloSelo(s.estado, s.ctx, fogo, invasor, 'terra', []);
  }
  rodar(s);
  expect(s.estado.objetos.filter(o => o.tipo === 'item')).toHaveLength(itensAntes);
  expect(s.estado.objetos.some(o => o.tipo === 'orbe_xp' && o.ref === null)).toBe(true);
  interagirCom(s, dono, 'caixa_acampamento');
  const bau = dono.avisos().at(-1);
  if (bau?.tipo !== 'banco') throw new Error('baú');
  expect(bau.itens.length).toBeGreaterThan(0);
});

it('preserva ouro e itens no baú pessoal e recusa conceder acesso fora da mescla', () => {
  const s = sala('regiao:campos_do_oeste'), dono = entrar(s, 'u1');
  const f = obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'mago', 'Visita', 'pers-visita'), 'ficha');
  const visita = entrar(s, 'u2', f);
  const acao = (c: ReturnType<typeof entrar>, payload: unknown) => { c.enviar({ t: 'acaoMundo', acao: payload }); };
  const livre = obter(s.ctx.fase.spawns[0], 'spawn');
  // Use o chão alcançável de um nó de coleta fora do abrigo.
  const ponto = s.estado.objetos.find(o => o.tipo === 'coleta' && !(s.ctx.fase.refugios ?? []).some(r => Math.hypot(o.x-r.x, o.y-r.y) <= r.raio + 2)) ?? livre;
  posicionar(dono.e(), ponto.x, ponto.y);
  acao(dono, { a: 'acampar' });
  expect(s.estado.objetos.filter(o => o.tipo === 'caixa_acampamento')).toHaveLength(1);
  acao(dono, { a: 'acampar' });
  expect(s.estado.objetos.filter(o => o.tipo === 'caixa_acampamento')).toHaveLength(1);
  s.definirGrupo('u1', 'party');
  s.definirGrupo('u2', 'party');
  interagirCom(s, dono, 'caixa_acampamento');
  const capacidadeMochila = BALANCE_PADRAO.inventario.capacidade;
  expect(dono.avisos().at(-1)).toMatchObject({ tipo: 'banco', slots: 10 * capacidadeMochila, titulo: 'Meu baú pessoal' });
  acao(dono, { a: 'manter', recurso: 'party' });
  expect(dono.avisos().at(-1)).toMatchObject({ tipo:'recusa' });
  const bolsa = obter(dono.e().bolsa, 'bolsa');
  bolsa.ouro = 100;
  acao(dono, { a: 'bancoOuro', op: 'guardar', valor: 75, caixa: true });
  expect(dono.avisos().at(-1)).toMatchObject({ tipo: 'banco', ouro: 75 });
  expect(bolsa.ouro).toBe(25);
  acao(dono, { a: 'bancoOuro', op: 'tirar', valor: 80, caixa: true });
  expect(bolsa.ouro).toBe(25);
  bolsa.ouro = BALANCE_PADRAO.economia.ouroMax;
  acao(dono, { a: 'bancoOuro', op: 'tirar', valor: 1, caixa: true });
  expect(dono.avisos()).toContainEqual({ tipo: 'recusa', motivo: 'limite_ouro' });
  expect(dono.avisos().at(-1)).toMatchObject({ tipo: 'banco', ouro: 75 });
  expect(bolsa.ouro).toBe(BALANCE_PADRAO.economia.ouroMax);
  bolsa.ouro = 25;
  acao(dono, { a: 'bancoOuro', op: 'tirar', valor: 10, caixa: true });
  expect(dono.avisos().at(-1)).toMatchObject({ tipo: 'banco', ouro: 65 });
  expect(bolsa.ouro).toBe(35);
  bolsa.mochila.push({ invId: 'deposito', itemId: 'lenha', ref: null, qtd: 3 });
  acao(dono, { a: 'banco', op: 'guardar', invId: 'deposito', qtd: 3, caixa: true });
  expect(dono.avisos().at(-1)).toMatchObject({ tipo: 'banco', itens: [{ itemId:'lenha', qtd:3 }] });
  interagirCom(s, dono, 'fogueira');
  acao(dono, { a: 'acampamento', op: 'acesso', nome: 'Visita', nivel: 'bau' });
  expect(dono.avisos().at(-1)).toMatchObject({ tipo: 'recusa', motivo: 'sem_permissao' });
  expect(s.estado.objetos.filter(o => o.tipo === 'barraca_acampamento')).toHaveLength(1);
  interagirCom(s, visita, 'caixa_acampamento');
  expect(visita.avisos().at(-1)).toMatchObject({ tipo: 'recusa', motivo: 'sem_permissao' });
  expect(s.fichaDaIdentidade('u1')?.acampamento?.caixa.itens).toMatchObject([{ itemId: 'lenha', qtd: 3 }]);
});
