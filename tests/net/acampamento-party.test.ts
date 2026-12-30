// 06/12/2026 (D-217): o acampamento da party na sala do Mundo: a gestão liberada, a mescla com convite, a separação ao
// desfazer a party (cada um leva o que guardou, o acampamento mesclado volta ao lugar), mudar de lugar e levantar.

import { describe, expect, it } from 'vitest';
import { criarInimigo } from '../../src/entities/fabrica';
import { diaDoCiclo, duracaoDoCiclo } from '../../src/mundo/ciclo';
import { aplicarPatch } from '../../src/arena/patches';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { buscarEntidade, type EstadoJogo, type ObjetoNoMundo } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { lerAcaoDoMundo } from '../../src/mundo/acoes';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { fichaNova, lerFichaDoMundo, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { lerLugar } from '../../src/mundo/lugares';
import { SalaMundo, type RegistroDeAcampamentos } from '../../src/mundo/sala-mundo';
import type { Reino } from '../../src/mundo/reino';
import { CONTEUDO } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function estadoNaTela(mensagens: MensagemServidor[]): EstadoJogo {
  let estado: EstadoJogo | undefined;
  for (const m of mensagens) {
    if (m.t === 'estado') estado = m.estado;
    if (m.t === 'patch' && estado) estado = aplicarPatch(estado, m.patch);
  }
  return obter(estado, 'estado do cliente');
}

const REINO: Reino = obter(CONTEUDO.reinos.get('reino_central'), 'reino');

function montar(acampados = new Map<string, RegistroDeAcampamentos>(), amigos = [] as { id: string; nome: string }[], agora = () => 1_000_000) {
  const s = new SalaMundo(REINO, obter(lerLugar(REINO, 'regiao:campos_do_oeste'), 'campos'), CONTEUDO, { amigos: () => amigos, semente: 9, agora, acampados });
  s.restaurarAcampamentosDaSala();
  const entrar = (identidade: string, nome: string, id: string, classe = 'mago', salva?: FichaDoMundo) => {
    const f: FichaDoMundo = salva ?? obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, classe, nome, id), 'ficha');
    s.reservar(identidade, f, null);
    const recebidas: MensagemServidor[] = [];
    const conexao = s.conectar((t) => recebidas.push(JSON.parse(t) as MensagemServidor), identidade);
    conexao.receber(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
    const bem = recebidas.find((m) => m.t === 'bemVindo');
    if (bem?.t !== 'bemVindo') throw new Error('não entrou');
    const seq = { n: 0 };
    return {
      get f(): FichaDoMundo { return obter(s.fichaDaIdentidade(identidade), 'ficha viva'); },
      e: (): Entidade => obter(buscarEntidade(s.estado, bem.entidadeId), 'entidade'),
      recebidas,
      avisos: () => recebidas.flatMap((m): AvisoDoMundo[] => (m.t === 'mundo' ? [m.aviso] : [])),
      mapas: () => recebidas.flatMap(m => m.t === 'mundo' && m.aviso.tipo === 'acampamentos' ? [m.aviso.resumo] : []),
      acao: (acao: unknown) => { conexao.receber(JSON.stringify({ t: 'acaoMundo', acao })); },
      cmd: (cmd: unknown) => { conexao.receber(JSON.stringify({ t: 'cmd', pacote: { sessaoId: bem.sessaoId, seq: ++seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick, cmd } })); },
      interagir: (o: ObjetoNoMundo) => {
        posicionar(obter(buscarEntidade(s.estado, bem.entidadeId), 'entidade'), o.x, o.y);
        conexao.receber(JSON.stringify({ t: 'cmd', pacote: { sessaoId: bem.sessaoId, seq: ++seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick, cmd: { t: 'interagir' } } }));
        rodar(4);
      },
    };
  };
  const rodar = (n = 1) => { for (let i = 0; i < n; i++) s.tick(DT_MS); };
  // Pontos fora das vilas para montar os acampamentos.
  const pontos = s.estado.objetos.filter(o => o.tipo === 'coleta' && !(s.ctx.fase.refugios ?? []).some(r => Math.hypot(o.x - r.x, o.y - r.y) <= r.raio + 4));
  const acampar = (j: ReturnType<typeof entrar>, i: number, convidar = false) => {
    const p = obter(pontos.filter((o, k) => k === 0 || Math.hypot(o.x - (pontos[0]?.x ?? 0), o.y - (pontos[0]?.y ?? 0)) > 12)[i], `ponto ${String(i)}`);
    posicionar(j.e(), p.x, p.y);
    j.acao({ a: 'acampar', mover: !!j.f.acampamento, convidar });
  };
  const doAcampamento = (tipo: string, chave: string) => s.estado.objetos.filter(o => o.tipo === tipo && o.ref === `acampamento:${chave}`);
  return { s, entrar, rodar, acampar, doAcampamento };
}

describe('acampamento da party', () => {
  it('o vizinho vê a bancada, inclusive depois de fechar no acampamento e ao chamar em outro local', () => {
    const { entrar, rodar, acampar } = montar();
    const dona = entrar('a#1','Lia','personagem-lia'), outro = entrar('b#1','Sol','personagem-sol');
    acampar(dona, 0);
    const { x,y } = obter(dona.f.acampamento, 'acampamento');
    posicionar(outro.e(), x+1, y);
    const naTela = () => {
      rodar(8);
      let estado: EstadoJogo | undefined;
      for (const m of outro.recebidas) {
        if (m.t === 'estado') estado = m.estado;
        if (m.t === 'patch' && estado) estado = aplicarPatch(estado, m.patch);
      }
      return obter(buscarEntidade(obter(estado, 'estado recebido'), dona.e().id), 'artífice').bancadas;
    };
    dona.cmd({ t:'bancada', oficio:'Magias' });
    const mesa = obter(naTela()?.[0], 'mesa no mapa');
    expect(mesa).toMatchObject({ oficio:'Magias', ativa:true });
    dona.cmd({ t:'bancada', oficio:null });
    expect(naTela()).toEqual([{ ...mesa, ativa:false }]);
    posicionar(dona.e(), x+15, y);
    posicionar(outro.e(), x+16, y);
    dona.cmd({ t:'bancada', oficio:'Magias' });
    expect(naTela()).toEqual([{ oficio:'Magias', ativa:true, x:x+15, y }]);
    dona.cmd({ t:'bancada', oficio:null });
    expect(naTela()).toBeUndefined();
  });

  it.each([true, false])('ao mover, deixa os demais no local e só move quem aceita, convidar %s', convidar => {
    const { s, entrar, acampar, doAcampamento, rodar } = montar();
    const lia = entrar('a#1','Lia','personagem-lia'), sol = entrar('b#1','Sol','personagem-sol'), lua = entrar('c#1','Lua','personagem-lua');
    for (const id of ['a#1','b#1','c#1']) s.definirGrupo(id, 'grupo');
    acampar(lia, 0);
    acampar(sol, 1);
    acampar(lua, 2);
    const { x, y } = obter(lia.f.acampamento,'acampamento');
    lia.interagir(obter(doAcampamento('fogueira', 'personagem-lia')[0], 'fogo'));
    for (const j of [sol, lua]) {
      lia.acao({ a:'acampamento', op:'mesclar', nome:j.e().nome });
      j.acao({ a:'acampamento', op:'aceitarMescla', nome:'Lia' });
      expect(j.f.acampamento?.mesclado?.dono).toBe('personagem-lia');
    }
    const tendas = (host: string) => doAcampamento('barraca_acampamento', host).map(o => o.inquilino).sort();
    expect(tendas('personagem-lia')).toEqual(['personagem-lia', 'personagem-lua', 'personagem-sol']);
    lia.e().bolsa?.mochila.push({ invId: 'pedra', itemId: 'pedra_chamado', qtd: 1, ref: null });
    acampar(lia, 3, convidar);
    expect(lia.f.acampamento?.x === x && lia.f.acampamento.y === y).toBe(false);
    expect(sol.f.acampamento).toMatchObject({ x, y });
    expect(lua.f.acampamento?.mesclado).toMatchObject({ dono: 'personagem-sol', x, y });
    expect(tendas('personagem-lia')).toEqual(['personagem-lia']);
    expect(tendas('personagem-sol')).toEqual(['personagem-lua','personagem-sol']);
    expect(sol.avisos().some(a => a.tipo === 'mesclaAcampamento' && a.mudanca)).toBe(convidar);
    if (convidar) {
      sol.acao({ a:'acampamento', op:'aceitarMescla', nome:'Lia' });
      lua.acao({ a:'acampamento', op:'recusarMescla', nome:'Lia' });
      rodar(60);
      expect(sol.f.acampamento?.mesclado).toMatchObject({ dono:'personagem-lia', x:lia.f.acampamento?.x, y:lia.f.acampamento?.y });
      expect(lua.f.acampamento).toMatchObject({ x,y });
      expect(lua.f.acampamento?.mesclado).toBeUndefined();
      expect(doAcampamento('fogueira','personagem-lua')).toHaveLength(1);
      expect(doAcampamento('fogueira','personagem-sol')).toHaveLength(0);
      s.definirGrupo('b#1', null);
      rodar(60);
      const solta = obter(sol.f.acampamento, 'separado');
      const novo = obter(lia.f.acampamento, 'anfitrião');
      expect(solta.mesclado).toBeUndefined();
      expect(Math.hypot(solta.x-novo.x, solta.y-novo.y)).toBeLessThan(18);
      expect(doAcampamento('fogueira','personagem-sol')).toHaveLength(1);
    }
  });

  it('a gestão de um amigo fora da party não permite baú, barraca nem reembolso de terceiros', () => {
    const { entrar, acampar, doAcampamento } = montar(undefined, [{ id: 'b', nome: 'Sol' }]);
    const lia = entrar('a#1','Lia','personagem-lia');
    acampar(lia,0);
    const fogo = obter(doAcampamento('fogueira','personagem-lia')[0],'fogo');
    lia.interagir(fogo);
    expect(lia.avisos().at(-1)).toMatchObject({ gestao: { party: { barracas: 1, membros: [{ chave:'b', nome:'Sol' }] } } });
    lia.acao({ a:'acampamento', op:'acesso', nome:'Sol', chave:'b', nivel:'gestao' });
    const sol = entrar('b#1','Sol','personagem-sol');
    sol.interagir(fogo);
    expect(sol.avisos().at(-1)).toMatchObject({ tipo:'banco', gestao:{ party:{ meu:false } } });
    sol.e().bolsa?.mochila.push({ itemId:'lenha', qtd:3, ref:null, invId:'lenha' });
    sol.acao({ a:'manter', recurso:'acender' });
    expect(fogo.valor).toBeGreaterThan(0);
    sol.acao({ a:'fila', op:'remover', i:0, tipo:'fortaleza' });
    expect(sol.avisos().at(-1)).toMatchObject({ tipo:'recusa', motivo:'sem_permissao' });
    sol.interagir(obter(doAcampamento('caixa_acampamento','personagem-lia')[0],'caixa'));
    expect(sol.avisos().at(-1)).toMatchObject({ tipo:'recusa', motivo:'sem_permissao' });
    expect(sol.f.barraca).toBeUndefined();
    sol.interagir(obter(doAcampamento('barraca_acampamento','personagem-lia')[0], 'barraca da dona'));
    expect(sol.e().sono).toBeUndefined();
    expect(doAcampamento('barraca_acampamento','personagem-lia')).toMatchObject([{ inquilino:'personagem-lia' }]);
  });

  it('apaga o marcador do acampamento vazio expirado sem reabrir o mapa', () => {
    const { entrar, acampar, rodar } = montar();
    const dona = entrar('u1#1', 'Lia', 'personagem-lia');
    acampar(dona, 0);
    expect(dona.mapas().at(-1)).toHaveLength(1);
    obter(dona.f.acampamento, 'acampamento').ateMs = 1;
    rodar(60);
    expect(dona.mapas().at(-1)).toEqual([]);
  });

  it('só consome a pedra em uma mudança válida e leva a defesa e o fogo', () => {
    const { s, entrar, acampar, doAcampamento, rodar } = montar();
    const dona = entrar('u1#1', 'Lia', 'personagem-lia');
    const e = dona.e();
    e.participacao.push({ id: 'oponente', tick: s.estado.tick });
    acampar(dona, 0);
    expect(dona.f.acampamento).toBeUndefined();
    expect(dona.avisos().at(-1)).toMatchObject({ motivo: 'acampamento_combate' });
    e.participacao = [];
    acampar(dona, 0);
    const a = obter(dona.f.acampamento, 'camp');
    const origem = { x: a.x, y: a.y };
    const fogo = obter(doAcampamento('fogueira', 'personagem-lia')[0], 'fogo');
    expect(doAcampamento('totem_acampamento', 'personagem-lia')).toHaveLength(0);
    dona.acao({ a: 'gerenciar', objetoId: fogo.objetoId });
    expect(dona.avisos().at(-1)).toMatchObject({ gestao: { abrirEm: 'fila' } });
    acampar(dona, 1);
    expect(dona.avisos().at(-1)).toMatchObject({ motivo: 'sem_chamado' });
    const bolsa = obter(e.bolsa, 'bolsa');
    bolsa.mochila.push({ invId: 'pedra', itemId: 'pedra_chamado', qtd: 2, ref: null });
    e.participacao.push({ id: 'oponente', tick: s.estado.tick });
    acampar(dona, 1);
    expect(dona.avisos().at(-1)).toMatchObject({ motivo: 'acampamento_combate' });
    e.participacao = [];
    acampar(dona, 0);
    expect(a).toMatchObject(origem);
    expect(bolsa.mochila.find(i => i.invId === 'pedra')?.qtd).toBe(2);
    Object.assign(a, { grau: 10, circulo: 3, acesoAteMs: 1500000, magiaFogueira: 'revelar',
      selos: [{ tipo: 'brasa', vida: 27, inicio: 0, ate: 1600000 }] });
    acampar(dona, 1);
    expect(bolsa.mochila.find(i => i.invId === 'pedra')?.qtd).toBe(1);
    expect(a).toMatchObject({ grau: 10, circulo: 3, selos: [{ vida: 27, ate: 1600000 }] });
    expect(doAcampamento('fogueira', 'personagem-lia')).toMatchObject([{ x: a.x, y: a.y, magiaFogueira: 'revelar', protecao: { selos: ['brasa'] } }]);
    const tenda = obter(doAcampamento('barraca_acampamento', 'personagem-lia')[0], 'barraca movida');
    expect(Math.hypot(tenda.x - a.x, tenda.y - a.y)).toBeLessThan(s.ctx.balance.mundo.acampamento.party.raioBase);
    const portais = s.estado.objetos.filter(o => o.raioChamado);
    expect(portais).toMatchObject([origem, { x: a.x, y: a.y }]);
    expect(portais[0]?.valor).toBe(portais[1]?.abertoTick);
    rodar(130);
    expect(s.estado.objetos.some(o => o.raioChamado)).toBe(false);
  });

  it('a fogueira consome uma madeira por magia, respeita a gestão e não cobra por recusas', () => {
    let momento = 1_000_000;
    const { s, entrar, acampar, doAcampamento } = montar(undefined, [], () => momento);
    const dona = entrar('u1', 'Dona', 'p1'), gestora = entrar('u2', 'Lia', 'p2');
    acampar(dona, 0);
    s.definirGrupo('u1', 'g');
    s.definirGrupo('u2', 'g');
    const a = obter(dona.f.acampamento, 'acampamento');
    const totem = obter(doAcampamento('fogueira', 'p1')[0], 'totem');
    const fogo = obter(doAcampamento('fogueira', 'p1')[0], 'fogo');
    const mochila = obter(dona.e().bolsa, 'bolsa').mochila;
    mochila.push({ invId: 'feixe', itemId: 'lenha', ref: null, qtd: 3 });
    a.caixa.itens.push({ invId: 'antiga', itemId: 'madeira_antiga', ref: null, qtd: 2 });
    dona.interagir(totem);
    const painel = dona.avisos().at(-1);
    if (painel?.tipo !== 'banco') throw new Error('totem fechado');
    expect(painel.gestao?.abrirEm).toBe('magias');
    expect(painel.opcoes).toEqual(expect.arrayContaining([
      expect.objectContaining({ chave: 'afastar', estoque: { mochila: 0, bau: 2 }, indisponivel: false }),
      expect.objectContaining({ chave: 'revelar', indisponivel: true }),
      expect.objectContaining({ chave: 'enfraquecer', indisponivel: true }),
      expect.objectContaining({ chave: 'atrair', indisponivel: true }),
    ]));
    dona.acao({ a: 'manter', recurso: 'afastar' });
    expect(fogo.magiaFogueira).toBeUndefined();
    expect(a.caixa.itens[0]?.qtd).toBe(2);
    dona.acao({ a: 'manter', recurso: 'acender' });
    dona.acao({ a: 'manter', recurso: 'afastar' });
    dona.acao({ a: 'manter', recurso: 'afastar' });
    expect(a.caixa.itens[0]?.qtd).toBe(1);
    expect(fogo.magiaFogueira).toBe('afastar');
    dona.acao({ a: 'manter', recurso: 'tocha' });
    const tocha = () => dona.e().efeitos.find(f => f.tipo === 'tocha');
    expect(tocha()).toBeUndefined();
    expect(dona.avisos().at(-1)).toMatchObject({ motivo: 'tocha_dia' });
    expect(dona.f.tochaMagicaLivreEm ?? 0).toBe(0);
    momento = 1_900_000;
    s.tick(DT_MS);
    dona.acao({ a: 'manter', recurso: 'tocha' });
    expect(tocha()?.ref).toBe('afastar');
    expect((tocha()?.ateTick ?? 0) - s.estado.tick).toBe(Math.ceil(300000 / DT_MS));
    const prazo = momento + 10 * duracaoDoCiclo(s.ctx.balance.mundo.ciclo);
    expect(lerFichaDoMundo(JSON.parse(JSON.stringify(dona.f)), REINO)?.tochaMagicaLivreEm).toBe(prazo);
    dona.cmd({ t: 'apagarTocha', soMagia: true });
    for (let i = 0; i < 4; i++) s.tick(DT_MS);
    expect(tocha()?.ref).toBeNull();
    dona.cmd({ t: 'apagarTocha' });
    for (let i = 0; i < 4; i++) s.tick(DT_MS);
    expect(tocha()).toBeUndefined();
    dona.acao({ a: 'manter', recurso: 'tocha' });
    expect(tocha()?.ref).toBeNull();
    expect(dona.f.tochaMagicaLivreEm).toBe(prazo);
    expect(fogo.magiaFogueira).toBe('afastar');
    const lunar = { invId: 'lunar', itemId: 'madeira_lunar', ref: null, qtd: 2 };
    obter(gestora.e().bolsa, 'bolsa').mochila.push(lunar);
    gestora.interagir(totem);
    expect(gestora.e().efeitos.find(f => f.tipo === 'tocha')?.ref).toBe('afastar');
    expect(gestora.f.tochaMagicaLivreEm).toBe(prazo);
    gestora.acao({ a: 'manter', recurso: 'revelar' });
    expect(lunar.qtd).toBe(2);
    dona.acao({ a: 'acampamento', op: 'acesso', nome: 'Lia', nivel: 'gestao' });
    gestora.interagir(totem);
    gestora.acao({ a: 'manter', recurso: 'revelar' });
    expect(lunar.qtd).toBe(1);
    expect(gestora.avisos().at(-1)).toMatchObject({ tipo: 'banco', gestao: { magiaFogueira: 'revelar' } });
    gestora.acao({ a: 'manter', recurso: 'afastar' });
    expect(a.caixa.itens[0]?.qtd).toBe(1);
    expect(fogo.magiaFogueira).toBe('revelar');
    expect(a.magiaFogueira).toBe('revelar');
  });

  it('o arqueiro inscreve orbes com a runa de raio e recebe uma recusa se sair do alcance do totem', () => {
    const { entrar, acampar, doAcampamento } = montar();
    const dona = entrar('u1#1', 'Lia', 'personagem-lia', 'arqueiro');
    acampar(dona, 0);
    const totem = obter(doAcampamento('fogueira', 'personagem-lia')[0], 'totem');
    const bolsa = obter(dona.e().bolsa, 'bolsa');
    bolsa.mochila.push({ invId: 'escamas', itemId: 'escama_trovejante', qtd: 3, ref: null });
    dona.interagir(totem);
    const aviso = dona.avisos().at(-1);
    if (aviso?.tipo !== 'banco') throw new Error('totem fechado');
    const orbe = obter(aviso.opcoes?.find(o => o.chave === 'trovao'), 'orbe');
    expect(orbe).toMatchObject({ indisponivel: false, estoque: { mochila: 3, bau: 0 } });
    dona.acao({ a: 'manter', recurso: orbe.chave, qtd: 2 });
    expect(dona.avisos().at(-1)).toMatchObject({ tipo: 'banco', gestao: { fila: [{ tipo: 'trovao', ativo: true }, { tipo: 'trovao', ativo: false }] } });
    posicionar(dona.e(), totem.x + 10, totem.y);
    dona.acao({ a: 'manter', recurso: orbe.chave, qtd: 1 });
    expect(dona.avisos().at(-1)).toEqual({ tipo: 'recusa', motivo: 'longe' });
    expect(bolsa.mochila.find(i => i.invId === 'escamas')?.qtd).toBe(1);
  });

  it('só dorme após interagir com a própria barraca e acorda ao interagir outra vez', () => {
    const { s, entrar, acampar, doAcampamento, rodar } = montar();
    const dona = entrar('u1#1', 'Lia', 'personagem-lia');
    const outro = entrar('u2#1', 'Sol', 'personagem-sol');
    acampar(dona, 0);
    acampar(outro,1);
    s.definirGrupo('u1#1','g');
    s.definirGrupo('u2#1','g');
    dona.interagir(obter(doAcampamento('fogueira','personagem-lia')[0],'fogo'));
    dona.acao({ a:'acampamento', op:'mesclar', nome:'Sol' });
    outro.acao({ a:'acampamento', op:'aceitarMescla', nome:'Lia' });
    const tenda = obter(doAcampamento('barraca_acampamento', 'personagem-lia')[0], 'barraca');
    outro.interagir(tenda);
    expect(outro.e().sono).toBeUndefined();
    posicionar(outro.e(), tenda.x + 4, tenda.y);
    dona.interagir(tenda);
    expect(dona.e().sono?.objetoId).toBe(tenda.objetoId);
    dona.cmd({ t:'mover',dir:'E' });
    dona.cmd({ t:'irPara',x:tenda.x+5,y:tenda.y });
    dona.cmd({ t:'ataqueBasico' });
    rodar(65);
    expect(dona.e()).toMatchObject({ x:tenda.x,y:tenda.y,sono:{ objetoId:tenda.objetoId },acao:null });
    // Reconstruir o que chega ao cliente, inclusive a remoção da pose ao apertar E.
    const naTela = (mensagens: MensagemServidor[]) => obter(buscarEntidade(estadoNaTela(mensagens), dona.e().id), 'corpo na tela');
    const dormindo = naTela(dona.recebidas);
    expect(dormindo.sono?.objetoId).toBe(tenda.objetoId);
    expect(naTela(outro.recebidas).sono).toBeDefined();
    dona.cmd({ t: 'interagir' });
    rodar(6);
    expect(dona.e().sono).toBeUndefined();
    expect(dona.e().descanso?.carga).toBeGreaterThan(0);
    expect(naTela(dona.recebidas).sono).toBeUndefined();
    expect(naTela(outro.recebidas).sono).toBeUndefined();
    expect(naTela(dona.recebidas).descanso).toEqual(dona.e().descanso);
    expect(dormindo.sono?.objetoId).toBe(tenda.objetoId);
  });

  it('um acampamento por conta com baú individual e uma única barraca editável', () => {
    const { entrar, acampar, doAcampamento, rodar } = montar();
    const dona = entrar('u1#1','Lia','personagem-lia');
    const outra = entrar('u1#2','Lua','personagem-lua');
    acampar(dona,0);
    acampar(outra,1);
    expect(outra.f.acampamento).toBeUndefined();
    outra.interagir(obter(doAcampamento('caixa_acampamento','personagem-lia')[0],'caixa'));
    expect(outra.avisos().at(-1)).toMatchObject({ tipo:'banco', titulo:'Meu baú pessoal' });
    outra.acao({ a:'acampamentos',op:'ver' });
    const aviso = outra.avisos().at(-1);
    if (aviso?.tipo !== 'acampamentos') throw new Error('painel');
    const r = obter(aviso.resumo?.[0],'resumo');
    const minha = obter(r.minhaBarraca, 'edição da barraca da conta');
    const tendas = doAcampamento('barraca_acampamento','personagem-lia');
    expect(tendas).toMatchObject([{ inquilino:'personagem-lia' }]);
    const tenda = obter(tendas[0], 'tenda');
    outra.interagir(tenda);
    expect(outra.e().sono?.objetoId).toBe(tenda.objetoId);
    outra.cmd({ t:'interagir' });
    rodar(6);
    expect(outra.e().sono).toBeUndefined();
    const lona = { formato: 'triangular', cor: 0xa64338, aberta: false };
    outra.acao({ a:'acampamentos', op:'editar', destino:r.destino, estilo:{ ...lona, dx:minha.dx, dy:minha.dy } });
    rodar(8);
    const visiveis = estadoNaTela(outra.recebidas).objetos.filter(o => o.tipo === 'barraca_acampamento');
    expect(visiveis).toMatchObject([{ objetoId: tenda.objetoId, inquilino: 'personagem-lia', lona }]);
  });

  it('mesclar com outro personagem reutiliza a vaga e a revogação vale para toda a conta', () => {
    const { s, entrar, acampar, doAcampamento } = montar();
    const dona = entrar('u1#1', 'Lia', 'personagem-lia');
    entrar('u2#1', 'Sol', 'personagem-sol');
    acampar(dona, 0);
    s.definirGrupo('u1#1', 'g');
    s.definirGrupo('u2#1', 'g');
    const totem = obter(doAcampamento('fogueira', 'personagem-lia')[0], 'totem');
    dona.interagir(totem);
    dona.acao({ a: 'acampamento', op: 'acesso', nivel: 'gestao', nome: 'Sol' });
    s.definirGrupo('u2#1', null);
    const alt = entrar('u2#2', 'Lua', 'personagem-lua');
    acampar(alt, 1);
    s.definirGrupo('u2#2', 'g');
    alt.interagir(totem);
    expect(alt.avisos().at(-1)).toMatchObject({ tipo:'banco',gestao:{ party:{ meu:false } } });
    dona.acao({ a: 'acampamento', op: 'mesclar', nome: 'Lua' });
    alt.acao({ a: 'acampamento', op: 'aceitarMescla', nome: 'Lia' });
    expect(alt.f.acampamento?.mesclado?.dono).toBe('personagem-lia');
    const c = obter(dona.f.acampamento?.compartilhado, 'compartilhado');
    expect(c.acessos).toEqual({ 'personagem-lua': 'gestao' });
    expect(c.barracas).toHaveLength(2);
    s.definirGrupo('u2#2', null);
    dona.acao({ a: 'acampamento', op: 'acesso', nivel: 'nenhum', nome: 'Lua', chave: 'personagem-lua' });
    expect(c.acessos?.['personagem-lua']).not.toBe('gestao');
  });

  // 23/12/2026 (D-233): a party some com o servidor; o acesso que o dono deu está na ficha dele e continua valendo.
  it.each([['sem party', null], ['com a party refeita', 'nova']])('o acesso liberado vale depois de o servidor reiniciar, %s', (_, grupo) => {
    const antes = montar();
    const dona = antes.entrar('u1#1', 'Lia', 'personagem-lia');
    const visita = antes.entrar('u2#1', 'Sol', 'personagem-sol');
    antes.acampar(dona, 0);
    antes.s.definirGrupo('u1#1', 'g');
    antes.s.definirGrupo('u2#1', 'g');
    dona.interagir(obter(antes.doAcampamento('fogueira', 'personagem-lia')[0], 'totem'));
    dona.acao({ a: 'acampamento', op: 'acesso', nivel: 'gestao', nome: 'Sol' });
    const salvar = (f: FichaDoMundo) => obter(lerFichaDoMundo(JSON.parse(JSON.stringify(f)), REINO), 'ficha salva');
    const daDona = salvar(dona.f), daVisita = salvar(visita.f);

    // Só o que foi gravado volta. A dona ainda não entrou.
    const { s, entrar, doAcampamento, rodar } = montar(new Map([['personagem-lia', { identidade: 'u1#1', ficha: daDona, salas: new Map<string, symbol>() }]]));
    const sol = entrar('u2#1', 'Sol', 'personagem-sol', 'mago', daVisita), alheio = entrar('u3#1', 'Leo', 'personagem-leo');
    const caixa = obter(doAcampamento('caixa_acampamento', 'personagem-lia')[0], 'caixa');
    const totem = obter(doAcampamento('fogueira', 'personagem-lia')[0], 'totem');
    const abre = () => {
      sol.interagir(caixa);
      expect(sol.avisos().at(-1)).toMatchObject({ tipo: 'recusa', motivo: 'sem_permissao' });
      sol.interagir(totem);
      expect(sol.avisos().at(-1)).toMatchObject({ tipo: 'banco', titulo: 'Gerenciar acampamento' });
    };
    abre();
    const volta = entrar('u1#1', 'Lia', 'personagem-lia', 'mago', daDona);
    for (const id of ['u1#1', 'u2#1', 'u3#1']) s.definirGrupo(id, grupo);
    rodar(60);
    abre();
    // Quem não recebeu acesso continua fora, mesmo na party da dona, e a dona ainda pode revogar.
    alheio.interagir(caixa);
    expect(alheio.avisos().at(-1)).toMatchObject({ tipo: 'recusa', motivo: 'sem_permissao' });
    volta.interagir(totem);
    volta.acao({ a: 'acampamento', op: 'acesso', nivel: 'nenhum', nome: 'Sol', chave: 'personagem-sol' });
    sol.interagir(caixa);
    expect(sol.avisos().at(-1)).toMatchObject({ tipo: 'recusa', motivo: 'sem_permissao' });
  });

  it('o gestor vê só os elementos conhecidos e primeiro os selos com material acessível', () => {
    const { s, entrar, acampar, doAcampamento } = montar();
    const dona = entrar('u1#1', 'Lia', 'personagem-lia');
    const membro = entrar('u2#1', 'Sol', 'personagem-sol');
    acampar(dona, 0);
    s.definirGrupo('u1#1', 'g');
    s.definirGrupo('u2#1', 'g');
    const totem = obter(doAcampamento('fogueira', 'personagem-lia')[0], 'totem');
    dona.interagir(totem);
    dona.acao({ a: 'acampamento', op: 'acesso', nome: 'Sol', nivel: 'gestao' });
    const a = obter(dona.f.acampamento, 'acampamento');
    const bolsa = obter(membro.e().bolsa, 'bolsa');
    obter(dona.e().bolsa, 'bolsa da dona').conhecidas.push({ id: 'escudo_terra', rank: 1, caminhos: [] });
    dona.interagir(totem);
    const daDona = dona.avisos().at(-1);
    if (daDona?.tipo !== 'banco') throw new Error('totem da dona fechado');
    expect(daDona.opcoes?.some(o => o.chave === 'estaca')).toBe(true);
    bolsa.conhecidas = [{ id: 'f__projetil_fogo__feixe_gelo__explosao_raio', rank: 1, caminhos: [] }];
    a.caixa.itens.push({ itemId: 'pano_cultista', invId: 'pessoal', qtd: 2, ref: null });
    bolsa.mochila.push({ itemId: 'cristal_de_gelo', invId: 'gelo', qtd: 1, ref: null });
    bolsa.mochila.push({ itemId: 'escama_trovejante', invId: 'raio', qtd: 2, ref: null });
    const listar = () => {
      const aviso = membro.avisos().at(-1);
      if (aviso?.tipo !== 'banco' || !aviso.opcoes) throw new Error('totem fechado');
      return aviso.opcoes.map(o => o.chave);
    };
    membro.interagir(totem);
    const antes = listar();
    expect(antes).not.toContain('estaca');
    expect(antes).not.toContain('raizes');
    expect(antes.filter(id => ['brasa', 'geada', 'trovao'].includes(id))).toEqual(['geada', 'trovao', 'brasa']);
    expect(antes.filter(id => ['incendio', 'frio', 'tempestade'].includes(id))).toEqual([]);
    membro.acao({ a: 'manter', recurso: 'geada' });
    expect(listar().filter(id => ['brasa', 'geada', 'trovao'].includes(id))).toEqual(['trovao', 'brasa', 'geada']);
    membro.acao({ a: 'manter', recurso: 'trovao', qtd: 2 });
    expect(a.selos?.map(selo => selo.tipo)).toEqual(['geada', 'trovao', 'trovao']);
    expect(a.caixa.itens[0]?.qtd).toBe(2);
  });

  it('a gestão liberada não permite gastar a lenha do dono', () => {
    const { s, entrar, acampar, doAcampamento } = montar();
    const dono = entrar('u1', 'Dona', 'pers-dona'), membro = entrar('u2', 'Membro', 'pers-membro');
    acampar(dono, 0);
    s.definirGrupo('u1', 'g');
    s.definirGrupo('u2', 'g');
    const totem = obter(doAcampamento('fogueira', 'pers-dona')[0], 'totem');
    dono.interagir(totem);
    dono.acao({ a: 'acampamento', op: 'acesso', nome: 'Membro', nivel: 'gestao' });
    // Somente o dono tem lenha.
    const caixa = obter(doAcampamento('caixa_acampamento', 'pers-dona')[0], 'caixa');
    dono.interagir(caixa);
    obter(dono.e().bolsa, 'bolsa').mochila.push({ invId: 'lenhas', itemId: 'lenha', ref: null, qtd: 3 });
    dono.acao({ a: 'banco', op: 'guardar', invId: 'lenhas', qtd: 3, caixa: true });
    membro.interagir(totem);
    const aviso = membro.avisos().at(-1);
    expect(aviso).toMatchObject({ tipo: 'banco', gestao: { party: { meu: false, dono: 'Dona' } } });
    membro.acao({ a: 'manter', recurso: 'acender' });
    expect(obter(doAcampamento('fogueira', 'pers-dona')[0], 'fogo').valor).toBe(0);
    expect(dono.f.acampamento?.compartilhado?.bau).toBeUndefined();
  });

  it('o saque na fogueira mesclada distribui os resgates sem criar ouro público', () => {
    const { s, entrar, acampar, doAcampamento, rodar } = montar();
    const dona = entrar('u1', 'Dona', 'pers-dona'), visita = entrar('u2', 'Visita', 'pers-visita');
    acampar(dona, 0);
    acampar(visita, 1);
    s.definirGrupo('u1', 'g');
    s.definirGrupo('u2', 'g');
    dona.interagir(obter(doAcampamento('fogueira', 'pers-dona')[0], 'totem'));
    dona.acao({ a: 'acampamento', op: 'mesclar', nome: 'Visita' });
    visita.acao({ a: 'acampamento', op: 'aceitarMescla', nome: 'Dona' });
    rodar(59 - s.estado.tick % 60);
    const a = obter(dona.f.acampamento, 'host');
    const fogo = obter(doAcampamento('fogueira', 'pers-dona')[0], 'fogo');
    a.dia = diaDoCiclo(1000000, s.ctx.balance.mundo.ciclo);
    a.circulo = 0;
    a.acesoAteMs = 0;
    fogo.valor = -1;
    a.caixa.ouro = 11;
    obter(visita.f.acampamento, 'visita').caixa.ouro = 22;
    expect(a.compartilhado?.bau).toBeUndefined();
    const invasor = criarInimigo(obter(CONTEUDO.presets.get('goblin'), 'goblin'), 'invasor', fogo.x + 1, fogo.y, s.ctx.balance);
    s.estado.entidades.push(invasor);
    rodar();
    expect(dona.f.resgates?.[0]?.carga.map(l => l.ouro)).toEqual([11]);
    expect(visita.f.resgates?.[0]?.carga.map(l => l.ouro)).toEqual([22]);
    expect(s.estado.objetos.filter(o => o.objetoId.startsWith('saque-party-'))).toEqual([]);
  });

  it('a mescla preserva cada baú individual e devolve as barracas quando a party termina', () => {
    const { s, entrar, acampar, doAcampamento, rodar } = montar();
    const dono = entrar('u1', 'Dona', 'pers-dona'), visita = entrar('u2', 'Visita', 'pers-visita');
    acampar(dono, 0);
    acampar(visita, 1);
    const lugarDaVisita = { x: obter(visita.f.acampamento, 'acampamento').x, y: obter(visita.f.acampamento, 'acampamento').y };
    s.definirGrupo('u1', 'g');
    s.definirGrupo('u2', 'g');
    dono.interagir(obter(doAcampamento('fogueira', 'pers-dona')[0], 'totem'));
    dono.acao({ a: 'acampamento', op: 'mesclar', nome: 'Visita' });
    expect(visita.avisos().at(-1)).toMatchObject({ tipo: 'mesclaAcampamento', de: 'Dona' });
    // Sem o aceite, nada muda.
    expect(doAcampamento('fogueira', 'pers-visita')).toHaveLength(1);
    visita.acao({ a: 'acampamento', op: 'aceitarMescla', nome: 'Dona' });
    expect(doAcampamento('fogueira', 'pers-visita')).toHaveLength(0);
    expect(visita.f.acampamento?.mesclado?.dono).toBe('pers-dona');
    expect(doAcampamento('barraca_acampamento', 'pers-dona')).toHaveLength(2);
    // A visita acessa o próprio baú no acampamento mesclado.
    visita.interagir(obter(doAcampamento('caixa_acampamento', 'pers-dona')[0], 'caixa'));
    obter(visita.e().bolsa, 'bolsa').mochila.push({ invId: 'minha', itemId: 'erva_lunar', ref: null, qtd: 4 });
    visita.acao({ a: 'banco', op: 'guardar', invId: 'minha', qtd: 4, caixa: true });
    expect(visita.f.acampamento?.caixa.itens).toMatchObject([{ itemId: 'erva_lunar', qtd: 4 }]);
    expect(dono.f.acampamento?.caixa.itens).toEqual([]);
    const caixa = obter(doAcampamento('caixa_acampamento','pers-dona')[0], 'caixa');
    dono.interagir(caixa);
    const abrir = () => { dono.acao({ a:'acampamento', op:'abrirBau', chave:'pers-visita' }); };
    abrir();
    expect(dono.avisos().at(-1)).toMatchObject({ tipo:'recusa', motivo:'sem_permissao' });
    visita.acao({ a:'acampamento', op:'liberarBau', chave:'pers-dona' });
    abrir();
    expect(dono.avisos().at(-1)).toMatchObject({ tipo:'banco', titulo:'Baú de Visita', itens:[{ qtd:4 }] });
    visita.acao({ a:'acampamento', op:'fecharBau', chave:'pers-dona' });
    dono.acao({ a:'banco', op:'tirar', caixa:true, invId:'b1', qtd:1 });
    expect(dono.avisos().at(-1)).toMatchObject({ tipo:'recusa', motivo:'sem_permissao' });
    // A party acaba e a erva continua no baú individual.
    s.definirGrupo('u2', null);
    rodar(80);
    expect(visita.f.acampamento?.mesclado).toBeUndefined();
    expect(doAcampamento('fogueira', 'pers-visita')).toHaveLength(1);
    expect(visita.f.acampamento).toMatchObject(lugarDaVisita);
    expect(visita.f.acampamento?.caixa.itens).toMatchObject([{ itemId: 'erva_lunar', qtd: 4 }]);
    expect(dono.f.acampamento?.compartilhado?.bau).toBeUndefined();
    expect(doAcampamento('barraca_acampamento', 'pers-dona')).toMatchObject([{ inquilino: 'pers-dona' }]);
    expect(doAcampamento('barraca_acampamento', 'pers-visita')).toMatchObject([{ inquilino: 'pers-visita' }]);
    visita.interagir(obter(doAcampamento('caixa_acampamento', 'pers-dona')[0], 'caixa'));
    expect(visita.avisos().at(-1)).toMatchObject({ tipo: 'recusa', motivo: 'sem_permissao' });
  });

  it('muda de lugar sem perder nada e, ao levantar, o que não couber vira loot', () => {
    const { s, entrar, acampar, doAcampamento } = montar();
    const dono = entrar('u1', 'Dona', 'pers-dona');
    acampar(dono, 0);
    const a = obter(dono.f.acampamento, 'acampamento');
    a.caixa.itens.push({ invId: 'b1', itemId: 'erva_lunar', ref: null, qtd: 2 });
    a.selos = [{ tipo: 'fortaleza', inicio: 0, ate: 9_000_000, vida: 60 }];
    dono.interagir(obter(doAcampamento('fogueira', 'pers-dona')[0], 'totem'));
    const destino = obter(s.estado.objetos.filter(o => o.tipo === 'coleta').find(o => Math.hypot(o.x - a.x, o.y - a.y) > 15 && !(s.ctx.fase.refugios ?? []).some(r => Math.hypot(o.x - r.x, o.y - r.y) <= r.raio + 4)), 'destino');
    dono.e().bolsa?.mochila.push({ invId: 'pedra', itemId: 'pedra_chamado', qtd: 1, ref: null });
    posicionar(dono.e(), destino.x, destino.y);
    dono.acao({ a: 'acampar', mover: true });
    expect(Math.hypot(a.x - destino.x, a.y - destino.y)).toBeLessThan(3);
    expect(a.caixa.itens).toMatchObject([{ itemId: 'erva_lunar', qtd: 2 }]);
    expect(a.selos).toHaveLength(1);
    expect(doAcampamento('fogueira', 'pers-dona')).toHaveLength(1);
    // Mochila cheia: o baú vai para o chão como loot.
    const bolsa = obter(dono.e().bolsa, 'bolsa');
    for (let i = 0; i < BALANCE_PADRAO.inventario.capacidade; i++) bolsa.mochila.push({ invId: `cheia${String(i)}`, itemId: 'espada_curta', ref: null, qtd: 1 });
    dono.interagir(obter(doAcampamento('fogueira', 'pers-dona')[0], 'totem'));
    dono.acao({ a: 'acampamento', op: 'levantar' });
    expect(dono.f.acampamento).toBeUndefined();
    expect(doAcampamento('fogueira', 'pers-dona')).toHaveLength(0);
    expect(s.estado.objetos.some(o => o.tipo === 'item' && o.itemId === 'erva_lunar' && o.valor === 2)).toBe(true);
  });

  it('recusa remessa vazia e valores inválidos', () => {
    const pedido = { a: 'remessa', itens: [] };
    expect(lerAcaoDoMundo(pedido)).toBeNull();
    for (const valor of [-1, 1.5, '1', null, 100_000_001]) {
      expect(lerAcaoDoMundo({ ...pedido, ouroBau: valor, ouroMochila: 1 })).toBeNull();
      expect(lerAcaoDoMundo({ ...pedido, ouroMochila: valor, ouroBau: 1 })).toBeNull();
    }
  });

  it('envia só ouro das duas origens e reserva a taxa na mochila antes de debitar', () => {
    const { entrar, acampar, doAcampamento } = montar();
    const dono = entrar('u1', 'Dona', 'pers-dona');
    acampar(dono, 0);
    dono.interagir(obter(doAcampamento('caixa_acampamento', 'pers-dona')[0], 'caixa'));
    const bolsa = obter(dono.e().bolsa, 'bolsa');
    const bau = obter(dono.f.acampamento, 'acampamento').caixa;
    bau.ouro = 50;
    bolsa.ouro = 120;
    dono.f.banco.ouro = 7;
    const pedido = { a: 'remessa' as const, itens: [], ouroBau: 50, ouroMochila: 20 };
    dono.acao({ ...pedido, ouroBau: 51 });
    dono.acao({ ...pedido, ouroMochila: 21 });
    expect([bau.ouro, bolsa.ouro, dono.f.banco.ouro]).toEqual([50, 120, 7]);
    dono.acao(pedido);
    expect([bau.ouro, bolsa.ouro, dono.f.banco.ouro]).toEqual([0, 0, 77]);
    expect(dono.avisos()).toContainEqual({ tipo: 'remessaConcluida' });
  });

  it('envia baú e mochila em uma cobrança e recusa remessas incompletas ou repetidas', () => {
    const { s, entrar, acampar, doAcampamento } = montar();
    const dono = entrar('u1', 'Dona', 'pers-dona');
    acampar(dono, 0);
    dono.interagir(obter(doAcampamento('caixa_acampamento', 'pers-dona')[0], 'caixa'));
    const bolsa = obter(dono.e().bolsa, 'bolsa');
    const bau = obter(dono.f.acampamento, 'acampamento').caixa;
    const madeira = { invId: 'igual', itemId: 'lenha', ref: null, qtd: 4 };
    const pocao = { invId: 'igual', itemId: 'pocao_vida', ref: null, qtd: 2 };
    bau.itens.push(madeira);
    bolsa.mochila.push(pocao);
    const itens = [{ ...madeira, origem: 'bau' as const }, { ...pocao, origem: 'mochila' as const }];
    bau.ouro = 30;
    const saldo = dono.f.banco.ouro;
    bolsa.ouro = 159;
    dono.acao({ a: 'remessa', itens });
    expect(dono.avisos()).toContainEqual({ tipo: 'recusa', motivo: 'sem_ouro' });
    bolsa.ouro = 200;
    dono.acao({ a: 'remessa', itens: [obter(itens[0], 'madeira'), obter(itens[0], 'madeira')] });
    expect(bolsa.ouro).toBe(200);
    const slots = s.ctx.balance.mundo.banco.mochilas * s.ctx.balance.inventario.capacidade;
    dono.f.banco.itens = Array.from({ length: slots - 1 }, (_, i) => ({ ...pocao, itemId: 'pedra', invId: 'b' + String(i) }));
    dono.acao({ a: 'remessa', itens, ouroBau: 30 });
    expect([bau.ouro, dono.f.banco.ouro]).toEqual([30, saldo]);
    expect(dono.avisos()).toContainEqual({ tipo: 'recusa', motivo: 'banco_cheio' });
    expect(bau.itens).toContainEqual(madeira);
    expect(bolsa.mochila).toContainEqual(pocao);
    expect(bolsa.ouro).toBe(200);
    dono.f.banco.itens = [];
    dono.acao({ a: 'remessa', itens, ouroBau: 30 });
    dono.acao({ a: 'remessa', itens, ouroBau: 30 });
    expect([bau.ouro, dono.f.banco.ouro]).toEqual([0, saldo + 30]);
    expect(bolsa.ouro).toBe(40);
    expect(dono.f.banco.itens).toMatchObject([{ itemId: 'lenha', qtd: 4 }, { itemId: 'pocao_vida', qtd: 2 }]);
    expect(bau.itens).not.toContainEqual(madeira);
    expect(bolsa.mochila).not.toContainEqual(pocao);
    expect(dono.avisos()).toContainEqual({ tipo: 'remessaConcluida' });
    expect(s.estado.objetos.some(o => o.itemId === 'mensageiro_banco')).toBe(true);
  });

  it('o Pergaminho do entregador leva ao banco o que foi marcado, com o lobo só para quem usa e a cidade aberta', () => {
    const { s, entrar, rodar, acampar, doAcampamento } = montar();
    const dono = entrar('u1', 'Dona', 'pers-dona'), outro = entrar('u2', 'Outro', 'pers-outro');
    acampar(dono, 0);
    const caixa = obter(doAcampamento('caixa_acampamento', 'pers-dona')[0], 'caixa');
    dono.interagir(caixa);
    const bolsa = obter(dono.e().bolsa, 'bolsa');
    bolsa.mochila.push({ invId: 'l1', itemId: 'lenha', ref: null, qtd: 4 }, { invId: 'p1', itemId: 'pocao_vida', ref: null, qtd: 2 });
    dono.acao({ a: 'banco', op: 'guardar', invId: 'l1', qtd: 4, caixa: true });
    dono.acao({ a: 'banco', op: 'guardar', invId: 'p1', qtd: 2, caixa: true });
    const bau = () => obter(dono.f.acampamento, 'acampamento').caixa.itens;
    const lenha = obter(bau().find(i => i.itemId === 'lenha'), 'lenha no baú');
    // Sem o pergaminho, nada vai.
    dono.acao({ a: 'entregador', invIds: [lenha.invId] });
    expect(dono.avisos().some(a => a.tipo === 'recusa' && a.motivo === 'sem_item')).toBe(true);
    bolsa.mochila.push({ invId: 'pg', itemId: 'pergaminho_entregador', ref: null, qtd: 2 });
    // Com todas as cidades fechadas, também não (D-229: basta uma aberta).
    // (o calendário da sala vem do relógio; aqui só a lista, sem passar dias e vencer o acampamento)
    s.ctx.modo.vilasAbertas = [];
    dono.acao({ a: 'entregador', invIds: [lenha.invId] });
    expect(dono.avisos().some(a => a.tipo === 'recusa' && a.motivo === 'vila_fechada')).toBe(true);
    s.ctx.modo.vilasAbertas = ['encosta_do_leste'];
    dono.acao({ a: 'entregador', invIds: [lenha.invId] });
    expect(dono.f.banco.itens).toMatchObject([{ itemId: 'lenha', qtd: 4 }]);
    expect(bau().map(i => i.itemId)).toEqual(['pocao_vida']);
    expect(bolsa.mochila.find(i => i.itemId === 'pergaminho_entregador')?.qtd).toBe(1);
    // O lobo está na sala, mas só o dono o recebe.
    expect(s.estado.objetos.some(o => o.tipo === 'lobo_entregador' && o.ref === dono.e().id)).toBe(true);
    posicionar(outro.e(), dono.e().x + 1, dono.e().y);
    outro.recebidas.length = 0;
    dono.recebidas.length = 0;
    rodar(3);
    const viu = (m: { recebidas: unknown[] }) => JSON.stringify(m.recebidas).includes('lobo_entregador');
    expect(viu(dono)).toBe(true);
    expect(viu(outro)).toBe(false);
    // Ele parte e some.
    rodar(Math.ceil(s.ctx.balance.mundo.entregador.duracaoMs / DT_MS) + 60);
    expect(s.estado.objetos.some(o => o.tipo === 'lobo_entregador')).toBe(false);
  });
});
