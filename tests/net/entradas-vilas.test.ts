import { criarInimigo } from '../../src/entities/fabrica';
import { duracaoDoCiclo } from '../../src/mundo/ciclo';
import { concederPasse } from '../../src/mundo/reputacao';
import { podePisarNoRefugio } from '../../src/world/refugio';
import { expect, it } from 'vitest';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { buscarEntidade } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { fichaNova, lerFichaDoMundo, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import { lerLugar } from '../../src/mundo/lugares';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import type { Reino } from '../../src/mundo/reino';
import { CONTEUDO } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

const REINO: Reino = obter(CONTEUDO.reinos.get('reino_central'), 'reino');
const relogio = 1_000_000;

class SalaDeTeste extends SalaMundo {
  curar(origemId: string, alvoId: string) {
    this.eventosDeFora.push({ t: 'efeitoResultado', origemId, alvoId, tick: this.estado.tick, tipo: 'cura', dano: 0, cura: 5, mana: 0 });
  }
}

function sala(lugar: string) {
  return new SalaDeTeste(REINO, obter(lerLugar(REINO, lugar), lugar), CONTEUDO, { semente: 9, agora: () => relogio });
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
  const o = obter(s.estado.objetos.find((x) => x.tipo === tipo), tipo);
  posicionar(c.e(), o.x, o.y + (tipo === 'caixa_acampamento' || tipo === 'totem_acampamento' ? 0 : 1));
  c.enviar({ t: 'cmd', pacote: { sessaoId: c.bem.sessaoId, seq: ++c.seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick, cmd: { t: 'interagir' } } });
  rodar(s, 4);
}

it('nasce fora da vila paga, perde a proteção ao sair e recebe a pedra do ciclo', () => {
  const dia = duracaoDoCiclo(BALANCE_PADRAO.mundo.ciclo);
  let agora = dia;
  const s = new SalaMundo(REINO, obter(lerLugar(REINO, 'regiao:encosta_do_leste'), 'vila'), CONTEUDO, { semente: 9, agora: () => agora });
  const c = entrar(s, 'guardado'), v = obter(s.ctx.fase.refugios?.find(r => r.vila), 'refúgio');
  expect(c.e().nascimentoNoPortao).toEqual({ x: v.x, y: v.y + Math.floor(v.raio) + 1 });
  expect(Math.hypot(c.e().x - v.x, c.e().y - v.y)).toBeGreaterThan(v.raio);
  const pedras = () => c.e().bolsa?.mochila.reduce((n, i) => n + (i.itemId === 'pergaminho_retorno' ? i.qtd : 0), 0) ?? 0;
  rodar(s, 60);
  const antes = pedras();
  posicionar(c.e(), v.x, v.y + Math.floor(v.raio) + 12);
  rodar(s);
  expect(c.e().nascimentoNoPortao).toBeUndefined();
  agora = dia * 11;
  rodar(s, 120);
  expect(pedras()).toBe(antes + 1);
  const outro = entrar(s, 'recem-chegado', { ...ficha(), reputacao: { encosta_do_leste: 5 } });
  expect(Math.hypot(outro.e().x-v.x, outro.e().y-v.y)).toBeLessThan(v.raio);
});

it('valida preço, distância e saldo no servidor e libera só quem pagou, por visita', () => {
  const regiao = 'encosta_do_leste', s = sala('regiao:' + regiao);
  const c = entrar(s, 'a', { ...ficha(), reputacao: { [regiao]: 2 } });
  const outro = entrar(s, 'b');
  const v = obter(s.ctx.fase.refugios?.find(r => r.vila), 'vila');
  const bolsa = obter(c.e().bolsa, 'bolsa');
  const pagar = (ouro: number) => { c.enviar({ t: 'acaoMundo', acao: { a: 'entrarVila', regiao, ouro } }); };
  const livre = (e: Entidade) => podePisarNoRefugio(s.estado, s.ctx, e, v.x, v.y);
  const guarda = obter(s.estado.objetos.find(o => o.ref === 'guarda' && o.y > v.y && o.valor === 1), 'guarda sul');
  c.enviar({ t: 'cmd', pacote: { sessaoId: c.bem.sessaoId, seq: ++c.seq.n, epocaSala: s.epoca, tickCliente: s.estado.tick,
    cmd: { t: 'interagir', objetoId: guarda.objetoId } } });
  rodar(s, 4);
  expect(c.avisos().find(a => a.tipo === 'guarda')).toMatchObject({ entrada: { regiao, ouro: 30 } });
  const chegada = { x: c.e().x, y: c.e().y };
  posicionar(c.e(), v.x + 14, v.y + 14);
  bolsa.ouro = 70;
  pagar(30);
  expect(c.avisos().at(-1)).toMatchObject({ motivo: 'longe' });
  expect(bolsa.ouro).toBe(70);
  posicionar(c.e(), chegada.x, chegada.y);
  bolsa.ouro = 29;
  pagar(30);
  expect(c.avisos().at(-1)).toMatchObject({ motivo: 'sem_ouro' });
  bolsa.ouro = 70;
  pagar(1);
  expect(livre(c.e())).toBe(false);
  pagar(30);
  pagar(30);
  expect(bolsa.ouro).toBe(40);
  expect(livre(c.e())).toBe(true);
  expect(livre(outro.e())).toBe(false);
  interagirCom(s, c, 'pedra_save');
  expect(c.avisos().some(a => a.tipo === 'salvo' && a.vila === regiao)).toBe(true);
  posicionar(c.e(), v.x, v.y + Math.floor(v.raio) + 10);
  rodar(s);
  pagar(30);
  expect(c.avisos().at(-1)).toMatchObject({ motivo: 'longe' });
  expect(bolsa.ouro).toBe(40);
  expect(livre(c.e())).toBe(false);
});

it('encerra o passe no instante certo sem expulsar quem já entrou', () => {
  const regiao = 'encosta_do_leste', f = ficha(), ciclo = BALANCE_PADRAO.mundo.ciclo;
  let agora = 123;
  concederPasse(f, REINO.id, agora, ciclo);
  const s = new SalaMundo(REINO, obter(lerLugar(REINO, 'regiao:' + regiao), 'vila'), CONTEUDO, { semente: 9, agora: () => agora });
  const c = entrar(s, 'com-passe', f);
  const v = obter(s.ctx.fase.refugios?.find(r => r.vila), 'vila');
  const acesso = () => c.avisos().filter(a => a.tipo === 'acessoVilas').at(-1)?.entradas.find(a => a.regiao === regiao);
  expect(c.e().nascimentoNoPortao).toBeUndefined();
  agora += duracaoDoCiclo(ciclo) * 365 - 1;
  rodar(s);
  expect(acesso()).toMatchObject({ ouro: 0, visita: false, passeAte: agora + 1 });
  agora++;
  rodar(s);
  expect(acesso()).toMatchObject({ ouro: 0, visita: true, passeAte: 0 });
  posicionar(c.e(), v.x, v.y + Math.floor(v.raio) + 10);
  rodar(s);
  expect(acesso()).toMatchObject({ ouro: 50, visita: false });
});

function matar(s: SalaMundo, por: Entidade, aliado: boolean) {
  const npc = criarInimigo(obter(CONTEUDO.presets.get('slime'), 'slime'), 'encontro-' + String(s.estado.proximoId++), por.x + 1, por.y, s.ctx.balance);
  if (aliado) npc.equipe = por.equipe;
  npc.participacao.push({ id: por.id, tick: s.estado.tick });
  npc.hp = 0;
  s.estado.entidades.push(npc);
  rodar(s, 2);
}

it('a morte de NPC em PvP livre pesa só para o autor, mesmo após sair da região', () => {
  const s = sala('regiao:ruinas_do_norte');
  const c = entrar(s, 'autor'), outro = entrar(s, 'aliado');
  const acessos = () => c.avisos().filter(a => a.tipo === 'acessoVilas').at(-1)?.entradas;
  const taxa = () => acessos()?.find(a => a.regiao === 'encosta_do_leste')?.ouro;
  expect(taxa()).toBe(50);
  matar(s, c.e(), false);
  expect(taxa()).toBe(50);
  matar(s, c.e(), true);
  expect(taxa()).toBe(60);
  expect(acessos()?.find(a => a.regiao === REINO.inicio)?.ouro).toBe(0);
  expect(c.avisos().filter(a => a.tipo === 'perdaReputacao')).toHaveLength(1);
  expect(outro.avisos().some(a => a.tipo === 'perdaReputacao')).toBe(false);
  const inv = criarInimigo(obter(CONTEUDO.presets.get('slime'), 'slime'), 'inv-teste', c.e().x, c.e().y, s.ctx.balance);
  inv.equipe = c.e().equipe;
  inv.invocacao = { donoId: c.e().id, comportamento: 'agressivo', expiraTick: s.estado.tick + 1000,
    dominado: false, avatar: false, golpesRestantes: 0, abates: 0, criadoTick: s.estado.tick, nivelDominacao: 0 };
  s.estado.entidades.push(inv);
  matar(s, inv, true);
  expect(taxa()).toBe(70);
  c.conexao.encerrar();
  const salva = s.retirarPendencias().filter(a => a.tipo === 'gravar').at(-1);
  expect(lerFichaDoMundo(salva?.ficha, REINO)?.penalidadesNpc).toEqual({ ruinas_do_norte: 2 });
});

it('não pune morte de NPC fora do PvP livre', () => {
  const s = sala('regiao:campos_do_oeste'), c = entrar(s, 'viajante');
  matar(s, c.e(), true);
  expect(c.avisos().some(a => a.tipo === 'perdaReputacao')).toBe(false);
});

it('recompensa quem ajudou o viajante uma vez por ameaça, com crédito das invocações, e salva o desconto', () => {
  const s = sala('regiao:ruinas_do_norte');
  const c = entrar(s, 'autor'), outro = entrar(s, 'passante');
  const j = c.e();
  const criar = (id: string) => criarInimigo(obter(CONTEUDO.presets.get('slime'), 'slime'), id, j.x + 1, j.y, s.ctx.balance);
  const npc = criar('encontro-viajante'), servo = criar('servo');
  npc.equipe = servo.equipe = j.equipe;
  servo.invocacao = { donoId: j.id, comportamento: 'agressivo', expiraTick: 1000, dominado: false, avatar: false,
    golpesRestantes: 0, abates: 0, criadoTick: 0, nivelDominacao: 0 };
  s.estado.entidades.push(npc, servo);
  const derrotar = (id: string, ...envolvidos: string[]) => {
    const alvo = criar(id);
    alvo.hp = 0;
    alvo.participacao = envolvidos.map(id => ({ id, tick: s.estado.tick }));
    s.estado.entidades.push(alvo);
    rodar(s);
  };
  const ajudas = () => c.avisos().filter(a => a.tipo === 'ajudaNpc');
  derrotar('sem-npc', j.id);
  derrotar('sozinho', npc.id);
  expect(ajudas()).toHaveLength(0);
  expect(npc.obrigadoAteTick).toBeUndefined();
  derrotar('compartilhado', j.id, servo.id, npc.id);
  expect(ajudas()).toHaveLength(1);
  expect(ajudas()[0]?.pontos).toBe(0.1);
  expect(npc.obrigadoAteTick).toBeGreaterThan(s.estado.tick);
  npc.participacao.push({ id: 'agressor', tick: s.estado.tick });
  derrotar('agressor', servo.id);
  expect(ajudas()).toHaveLength(2);
  expect(outro.avisos().some(a => a.tipo === 'ajudaNpc')).toBe(false);
  const acesso = c.avisos().filter(a => a.tipo === 'acessoVilas').at(-1);
  expect(acesso?.entradas.find(a => a.regiao === 'encosta_do_leste')).toMatchObject({ missoes: 0, ajudas: 2, ouro: 48 });
  npc.participacao.push({ id: j.id, tick: s.estado.tick });
  derrotar('fogo-amigo', npc.id, j.id);
  expect(ajudas()).toHaveLength(2);
  c.conexao.encerrar();
  const salva = s.retirarPendencias().filter(a => a.tipo === 'gravar' && a.identidade === 'autor').at(-1);
  expect(salva?.tipo === 'gravar' && lerFichaDoMundo(salva.ficha, REINO)?.ajudasNpc).toEqual({ encosta_do_leste: 2 });
});

it('a cura efetiva de um NPC em combate conta se ele sobreviver e vencer', () => {
  const s = sala('regiao:campos_do_oeste');
  const c = entrar(s, 'curador'), j = c.e();
  const preset = obter(CONTEUDO.presets.get('slime'), 'slime');
  const npc = criarInimigo(preset, 'encontro-ferido', j.x, j.y, s.ctx.balance);
  const inimigo = criarInimigo(preset, 'agressor', j.x, j.y, s.ctx.balance);
  npc.equipe = j.equipe;
  npc.participacao.push({ id: inimigo.id, tick: s.estado.tick });
  s.estado.entidades.push(npc, inimigo);
  s.curar(j.id, npc.id);
  rodar(s);
  expect(c.avisos().some(a => a.tipo === 'ajudaNpc')).toBe(false);
  inimigo.participacao.push({ id: npc.id, tick: s.estado.tick });
  inimigo.hp = 0;
  rodar(s);
  expect(c.avisos().filter(a => a.tipo === 'ajudaNpc')).toHaveLength(1);
});
