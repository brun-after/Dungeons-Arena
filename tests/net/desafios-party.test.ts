// 16/12/2026. Exercita o protocolo real da sala, inclusive clientes alheios ao desafio.
import { describe, expect, it } from 'vitest';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { erguerGolem } from '../../src/combat/golens';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { ticksDe } from '../../src/core/tempo';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { criarInimigo } from '../../src/entities/fabrica';
import { podeFerir } from '../../src/modos/relacao';
import { lerAcaoDoMundo } from '../../src/mundo/acoes';
import { CampoDesafio, distancia } from '../../src/mundo/campo-desafio';
import type { RegrasDesafio } from '../../src/mundo/desafio';
import { fichaNova } from '../../src/mundo/ficha-mundo';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import { OBSTACULO } from '../../src/world/geografia';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

function valor<T>(v: T | null | undefined): T {
  if (v == null) throw new Error('Faltou um dado da partida');
  return v;
}

const reino = valor(CONTEUDO.reinos.get('reino_central'));
const regiao = valor(reino.regioes.find(r => r.id === 'campos_do_oeste'));
const outra = valor(reino.regioes.find(r => r.id !== regiao.id));
class Sala extends SalaMundo {
  protected override regiaoDe(p: { x: number; y: number }) { return p.x < 80 ? regiao : outra; }
  partida(id: string) { return this.sessaoDaEntidade(id)?.partida; }
  rodar(n = 1) { for (let i = 0; i < n; i++) this.tick(DT_MS); }
  abate(por: Entidade, x: number) {
    const e = criarInimigo(valor(CONTEUDO.presets.get('goblin')), 'criatura-' + String(this.estado.proximoId++), x, 25, this.ctx.balance);
    this.estado.entidades.push(e);
    derrubar(e, por, this.estado.tick);
    this.rodar();
  }
}

function derrubar(e: Entidade, por: Entidade, tick: number) {
  e.hp = 0;
  e.participacao.push({ id: por.id, tick });
}

function nova(moitas = false) {
  const fase = faseDeTexto(Array.from({ length: 96 }, () => '.'.repeat(96)));
  const faseTeste = moitas ? { ...fase, obstaculos: new Uint8Array(96 * 96).fill(OBSTACULO.arbusto) } : fase;
  const ctx = contexto(faseTeste, BALANCE_PADRAO, 'mundo');
  const estado = criarEstado({ semente: 5, faseId: fase.id });
  return new Sala(reino, { tipo: 'regiao', regiao }, CONTEUDO, { agora: () => 1000, semente: 5, molde: { ctx, estado, exterior: null } });
}

function entrar(s: Sala, nome: string, grupo = 'g1') {
  s.reservar(nome, valor(fichaNova(s.ctx, reino, 'guerreiro', nome, 'pers-' + nome)), null, grupo);
  const recebidas: MensagemServidor[] = [];
  const c = s.conectar(t => recebidas.push(JSON.parse(t) as MensagemServidor), nome);
  c.receber(JSON.stringify({ t: 'entrar', nome, pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
  const bem = valor(recebidas.find(m => m.t === 'bemVindo'));
  const id = bem.entidadeId;
  const original = valor(buscarEntidade(s.estado, id));
  posicionar(original, 30 + s.jogadores, 30);
  original.autoAtaque = false;
  const acao = (a: object) => { c.receber(JSON.stringify({ t: 'acaoMundo', acao: { a: 'desafio', ...a } })); };
  const placar = () => recebidas.flatMap(m => m.t === 'mundo' && m.aviso.tipo === 'desafio' ? [m.aviso.placar] : []).at(-1);
  const responder = (op: string) => { acao({ op, id: valor(placar()).id }); };
  const e = () => valor(buscarEntidade(valor(s.partida(id)), id));
  const cmd = (comando: object, epocaSala = 2, seq = 1) => { c.receber(JSON.stringify({ t: 'cmd', pacote: {
    sessaoId: bem.sessaoId, epocaSala, seq, tickCliente: s.estado.tick, cmd: comando,
  } })); };
  return { id, original, acao, c, placar, responder, e, cmd, recebidas };
}

function dupla(regras: RegrasDesafio, moitas = false) {
  const s = nova(moitas), a = entrar(s, 'Ana'), b = entrar(s, 'Bia'), fora = entrar(s, 'Cris');
  a.acao({ op: 'convidar', convidados: [b.id], regras });
  expect(a.placar()?.fase).toBe('convite');
  expect(fora.placar()).toBeUndefined();
  b.responder('aceitar');
  expect(a.placar()?.fase).toBe('jogando');
  return { s, a, b, fora };
}

describe('desafios da party', () => {
  it('ao entrar em um duelo privado não deixa um golem sem o encanto no Mundo', () => {
    const s = nova(), a = entrar(s, 'Ana'), b = entrar(s, 'Bia');
    const fonte = { id:a.id, equipe:a.original.equipe, bonusAtributo:0, multRolagem:1, potencia:1, carisma:10, multDano:1, multCura:1 };
    erguerGolem(s.estado,s.ctx,a.original,{ donoId:a.id, chave:'forja_de_auras', acaoId:0, fonte },{ x:31,y:31 },'fogo',[]);
    expect(s.estado.entidades.some(e=>e.invocacao?.golem)).toBe(true);
    a.acao({ op:'convidar', convidados:[b.id], regras:{ modo:'duelo' } });
    b.responder('aceitar');
    s.rodar();
    expect(a.placar()?.fase).toBe('jogando');
    expect(s.estado.encantos ?? []).toHaveLength(0);
    expect(s.estado.entidades.some(e=>e.invocacao?.golem)).toBe(false);
  });

  it.each<RegrasDesafio>([
    { modo: 'baus', total: 3, meta: 1 }, { modo: 'caca', preset: 'goblin' }, { modo: 'duelo' },
    { modo: 'npc' }, { modo: 'acampamento' },
  ])('em $modo os monstros da região atacam e renascem sem afetar a sala original', regras => {
    const s = nova(), a = entrar(s, 'Ana'), b = entrar(s, 'Bia');
    const goblin = (id: string, x: number) => criarInimigo(valor(CONTEUDO.presets.get('goblin')), id, x, 30, s.ctx.balance);
    const local = goblin('local', 30);
    s.estado.entidades.push(local, goblin('vizinho', 82));
    s.estado.respawns.push({ id: 'pendente', x: 40, y: 35, preset: 'goblin', nivel: 2, habilidades: [], noTick: 2, geracao: 1, abates: 1 });
    a.acao({ op: 'convidar', convidados: [b.id], regras });
    b.responder('aceitar');
    const campo = valor(s.partida(a.id)), monstro = valor(buscarEntidade(campo, local.id));
    expect(monstro).not.toBe(local);
    expect(monstro).toMatchObject({ x: local.x, y: local.y, hp: local.hp, nivel: local.nivel });
    expect(buscarEntidade(campo, 'vizinho')).toBeUndefined();
    expect(podeFerir(monstro, a.e(), s.ctx.modo)).toBe(true);
    s.rodar(4);
    expect(buscarEntidade(campo, 'pendente')).toMatchObject({ nivel: 2 });
    expect(monstro.ia).toBeTruthy();
    derrubar(monstro, a.e(), campo.tick);
    s.rodar();
    expect(local.hp).toBe(local.hpMax);
    expect(a.placar()?.fase).toBe('jogando');
    if (regras.modo === 'baus' || regras.modo === 'caca' || regras.modo === 'duelo') {
      expect(a.placar()?.membros[0]?.pontos).toBe(0);
    }
    const volta = valor(campo.respawns.find(r => r.id === local.id));
    volta.noTick = campo.tick;
    s.rodar();
    expect(buscarEntidade(campo, local.id)).toMatchObject({ geracao: 1 });
    if (regras.modo === 'caca') expect(buscarEntidade(valor(s.partida(b.id)), local.id)?.geracao).toBe(0);
  });

  it('os goblins da região não consomem vagas na onda nem renascem no lugar dos invasores', () => {
    const s = nova(), a = entrar(s, 'Ana'), b = entrar(s, 'Bia');
    for (let i = 0; i < s.ctx.balance.mundo.desafios.invasoresMax; i++) {
      s.estado.entidades.push(criarInimigo(valor(CONTEUDO.presets.get('goblin')), 'local-' + String(i), i + 2, 10, s.ctx.balance));
    }
    a.acao({ op: 'convidar', convidados: [b.id], regras: { modo: 'acampamento' } });
    b.responder('aceitar');
    const campo = valor(s.partida(a.id)), onda = campo.entidades.filter(e => e.id.includes('-onda-'));
    expect(onda).toHaveLength(2);
    const invasor = valor(onda[0]);
    derrubar(invasor, a.e(), campo.tick);
    s.rodar();
    expect(campo.respawns.some(r => r.id === invasor.id)).toBe(false);
  });

  it('a caça aos baús termina em derrota se os inimigos eliminarem todos', () => {
    const { s, a, b } = dupla({ modo: 'baus', meta: 1, total: 3 });
    a.e().hp = b.e().hp = 0;
    s.rodar();
    expect(a.placar()?.fim).toBe('derrota');
    expect(a.original.hp).toBeGreaterThan(0);
    expect(s.partida(b.id)).toBeUndefined();
  });

  it('a invocação pontua pelo dono e nunca vira uma vítima válida', () => {
    const { s, a, b } = dupla({ modo: 'abates', meta: 2 });
    const servo = criarInimigo(valor(CONTEUDO.presets.get('goblin')), 'servo', 30, 32, s.ctx.balance);
    servo.equipe = a.original.equipe;
    servo.invocacao = { donoId: a.id, expiraTick: 999, dominado: false, comportamento: 'agressivo',
      avatar: false, golpesRestantes: 0, abates: 0, criadoTick: 0, nivelDominacao: 0 };
    s.estado.entidades.push(servo);
    s.abate(servo, 30);
    derrubar(servo, b.original, s.estado.tick);
    s.rodar();
    s.abate(b.original, 31);
    expect(a.placar()?.membros.map(m => m.pontos)).toEqual([1, 1]);
  });

  it('sorteia escolta ou defesa fixa e os invasores conseguem ferir o guardião', () => {
    const s = nova(), a = entrar(s, 'Ana'), b = entrar(s, 'Bia');
    const variantes = new Set<boolean>();
    for (let i = 0; i < 20 && variantes.size < 2; i++) {
      const campo = new CampoDesafio(s.ctx, 0, { modo: 'npc' }, [a.original, b.original], () => true, 'defesa-' + String(i));
      expect(campo.preparar()).toBe(true);
      const protegido = valor(campo.protegido), movel = valor(campo.defesa(a.original)).movel;
      if (variantes.has(movel)) continue;
      variantes.add(movel);
      const inicio = { x: protegido.x, y: protegido.y };
      for (let j = 0; j < ticksDe(3000); j++) campo.tick([], DT_MS);
      expect(distancia(inicio, protegido) > 0).toBe(movel);
      if (!movel) {
        for (let j = 0; j < ticksDe(17000) && protegido.hp === protegido.hpMax; j++) campo.tick([], DT_MS);
        expect(protegido.hp).toBeLessThan(protegido.hpMax);
      }
    }
    expect(variantes.size).toBe(2);
  });
  it('espera todos, ignora um aceite vencido, recusa e permite um novo desafio', () => {
    const s = nova(), a = entrar(s, 'Ana'), b = entrar(s, 'Bia'), c = entrar(s, 'Cris');
    const convidar = () => {
      a.acao({ op: 'convidar', convidados: [b.id, c.id], regras: { modo: 'abates', meta: 1 } });
    };
    convidar();
    const vencido = a.placar()?.id;
    b.responder('aceitar');
    s.abate(a.original, 33);
    expect(a.placar()?.fase).toBe('convite');
    c.responder('sair');
    expect(b.placar()?.fim).toBe('cancelado');
    convidar();
    b.acao({ op: 'aceitar', id: vencido });
    c.responder('aceitar');
    expect(a.placar()?.fase).toBe('convite');
    s.estado.tick += ticksDe(60000);
    s.rodar();
    expect(a.placar()?.fim).toBe('expirou');
  });

  it('mantém duas partidas disjuntas da mesma party sem cruzar campos ou placares', () => {
    const { s, a, b, fora } = dupla({ modo: 'duelo' });
    const d = entrar(s, 'Davi');
    fora.acao({ op: 'convidar', convidados: [d.id], regras: { modo: 'caca', preset: 'goblin' } });
    d.responder('aceitar');
    expect(d.placar()?.id).not.toBe(a.placar()?.id);
    expect(s.partida(d.id)?.entidades.some(e => e.id === a.id)).toBe(false);
    b.responder('sair');
    expect(d.placar()?.fase).toBe('jogando');
    expect(s.partida(a.id)).toBeUndefined();
    expect(s.partida(d.id)).toBeDefined();
  });

  it('o escudo cai em cinco segundos e só volta se alguém renovar de perto', () => {
    const { s, a, b } = dupla({ modo: 'acampamento' });
    const campo = valor(s.partida(a.id));
    const guardiao = valor(campo.entidades.find(e => e.preset === 'peregrino'));
    posicionar(b.e(), 10, 15);
    s.rodar(ticksDe(5000));
    expect(a.placar()?.defesa?.escudoS).toBe(0);
    b.responder('renovar');
    expect(b.recebidas.at(-1)).toMatchObject({ t: 'mundo', aviso: { tipo: 'erroDesafio', motivo: 'longe' } });
    posicionar(a.e(), guardiao.x + 1, guardiao.y);
    a.responder('renovar');
    expect(b.placar()?.defesa?.escudoS).toBe(5);
    s.rodar(ticksDe(4000));
    expect(a.placar()?.defesa?.onda).toBeGreaterThanOrEqual(2);
    expect(campo.objetos.some(o => o.tipo === 'totem_acampamento')).toBe(true);
  });

  it('o grupo vence junto se o protegido chega vivo ao fim', () => {
    const { s, a, b } = dupla({ modo: 'npc' });
    s.estado.tick += ticksDe(s.ctx.balance.mundo.desafios.defesaS * 1000) - 1;
    valor(s.partida(a.id)).tick = s.estado.tick;
    s.rodar();
    expect(a.placar()?.vencedores).toEqual([a.id, b.id]);
    expect(b.placar()?.fim).toBe('vitoria');
  });
  it('rejeita dados fora da faixa, participantes duplicados e times desiguais', () => {
    const ler = (regras: object, convidados = ['b']) => lerAcaoDoMundo({ a: 'desafio', op: 'convidar', convidados, regras });
    expect(ler({ modo: 'baus', total: 3, meta: 4 })).toBeNull();
    expect(ler({ modo: 'tempo', segundos: -10 })).toBeNull();
    expect(ler({ modo: 'caca', preset: 'boss' })).toBeNull();
    expect(ler({ modo: 'abates', meta: 3 }, ['b', 'b'])).toBeNull();
    expect(ler({ modo: 'times', timeB: ['c', 'd'] }, ['b', 'c', 'd', 'e'])).toBeNull();
    expect(ler({ modo: 'times', timeB: ['c', 'x'] }, ['b', 'c', 'd'])).toBeNull();
  });

  it('confere a party e a região ao convidar, ao aceitar e durante a partida', () => {
    const s = nova(), a = entrar(s, 'Ana'), b = entrar(s, 'Bia'), c = entrar(s, 'Cris', 'g2');
    const convidar = (id: string) => { a.acao({ op: 'convidar', convidados: [id], regras: { modo: 'tempo', segundos: 60 } }); };
    convidar(c.id);
    expect(c.placar()).toBeUndefined();
    posicionar(b.original, 82, 25);
    convidar(b.id);
    expect(b.placar()).toBeUndefined();
    posicionar(b.original, 40, 25);
    convidar(b.id);
    posicionar(b.original, 82, 25);
    b.responder('aceitar');
    expect(a.placar()?.fim).toBe('regiao');
    posicionar(b.original, 40, 25);
    convidar(b.id);
    b.responder('aceitar');
    posicionar(b.original, 82, 25);
    s.rodar();
    expect(a.placar()?.fim).toBe('regiao');
    expect(s.situacaoParty('Bia')).toMatchObject({ id: b.id, lugar: 'regiao:' + outra.id, x: 82, hp: b.original.hp });
  });

  it('só credita o golpe final da região, sem duplicar pela XP do grupo', () => {
    const { s, a, b, fora } = dupla({ modo: 'abates', meta: 2 });
    s.abate(a.original, 82);
    s.abate(fora.original, 30);
    s.abate(a.original, 30);
    expect(b.placar()?.membros.map(m => m.pontos)).toEqual([1, 0]);
    s.abate(a.original, 30);
    expect(a.placar()?.vencedores).toEqual([a.id]);
    expect(fora.placar()).toBeUndefined();
  });

  it('fecha o placar por tempo no tick exato e reconhece empate', () => {
    const { s, a, b } = dupla({ modo: 'tempo', segundos: 10 });
    s.abate(a.original, 30);
    s.abate(b.original, 31);
    s.rodar(ticksDe(10000) - 3);
    expect(a.placar()?.fase).toBe('jogando');
    s.rodar();
    expect(a.placar()?.fim).toBe('empate');
  });

  it('baús separados e ocultos só contam ao terminar a interação real', () => {
    const { s, a, b, fora } = dupla({ modo: 'baus', total: 8, meta: 1 }, true);
    const baus = valor(s.partida(a.id)).objetos;
    expect(baus).toHaveLength(8);
    for (const x of baus) for (const y of baus) if (x !== y) expect(distancia(x, y)).toBeGreaterThanOrEqual(6);
    const bau = valor(baus[0]);
    posicionar(a.e(), bau.x, bau.y);
    s.rodar(3);
    const visao = (c: typeof a) => c.recebidas.filter(m => m.t === 'estado').at(-1)?.estado.objetos.map(o => o.objetoId);
    expect(visao(a)).toContain(bau.objetoId);
    expect(visao(b)).not.toContain(bau.objetoId);
    expect(JSON.stringify(fora.recebidas)).not.toContain(bau.objetoId);
    expect(s.visaoParty('Ana')).toBeNull();
    expect(s.situacaoParty('Ana', 'Cris')?.x).toBe(a.original.x);
    expect(s.situacaoParty('Ana', 'Bia')?.x).toBe(bau.x);
    a.cmd({ t: 'interagir', objetoId: bau.objetoId });
    s.rodar(2);
    expect(a.placar()?.fase).toBe('jogando');
    s.rodar(ticksDe(s.ctx.balance.economia.bauCongelaMs));
    expect(a.placar()?.vencedores).toEqual([a.id]);
    expect(s.partida(b.id)).toBeUndefined();
  });

  it('uma presa por caçador, no nível dele, em simulações separadas', () => {
    const { s, a, b } = dupla({ modo: 'caca', preset: 'orc' });
    const alvo = (id: string) => valor(s.partida(id)?.entidades.find(e => e.preset === 'orc'));
    expect(alvo(a.id).id).not.toBe(alvo(b.id).id);
    expect(alvo(a.id).nivel).toBe(a.original.nivel);
    expect(distancia(alvo(a.id), a.original)).toBeGreaterThanOrEqual(12);
    derrubar(alvo(b.id), b.e(), s.estado.tick);
    s.rodar();
    expect(a.placar()?.vencedores).toEqual([b.id]);
  });

  it('duelo usa o combate real, sem morte, perda de ouro, itens ou comandos atrasados no Mundo', () => {
    const { s, a, b, fora } = dupla({ modo: 'duelo' });
    const bolsa = valor(b.original.bolsa), hp = b.original.hp;
    bolsa.ouro = 42;
    valor(b.e().bolsa).ouro = 0;
    expect(podeFerir(a.e(), b.e(), s.ctx.modo)).toBe(true);
    expect(podeFerir(a.original, b.original, s.ctx.modo)).toBe(false);
    b.e().hp = 1;
    a.e().autoAtaque = true;
    a.cmd({ t: 'ataqueBasico', alvo: b.id });
    for (let i = 0; i < 600 && s.partida(b.id); i++) s.rodar();
    expect(a.placar()?.vencedores).toEqual([a.id]);
    expect(b.original.hp).toBe(hp);
    expect(b.original.bolsa?.ouro).toBe(42);
    expect(b.original.morto).toBe(false);
    expect(s.estado.objetos.some(o => o.tipo === 'tumulo')).toBe(false);
    expect(fora.recebidas.some(m => m.t === 'eventos' && m.eventos.some(ev => ev.t === 'impacto' && ev.alvoId === b.id))).toBe(false);
    b.cmd({ t: 'mover', dir: 'N' });
    expect(b.recebidas.at(-1)).toMatchObject({ t: 'rejeitado', motivo: 'epoca' });
  });

  it('encerra a 30 células, por desistência, desconexão ou expulsão', () => {
    const { s, a, b } = dupla({ modo: 'duelo' });
    posicionar(b.e(), a.e().x + 30, a.e().y);
    s.rodar();
    expect(a.placar()?.fim).toBe('distancia');
    for (const motivo of ['sair', 'desconectar', 'expulsar']) {
      a.acao({ op: 'convidar', convidados: [b.id], regras: { modo: 'duelo' } });
      b.responder('aceitar');
      if (motivo === 'sair') b.responder('sair');
      if (motivo === 'desconectar') b.c.fechar();
      if (motivo === 'expulsar') s.definirGrupo('Bia', null);
      s.rodar();
      expect(a.placar()?.fim).toBe('cancelado');
      expect(s.partida(a.id)).toBeUndefined();
      b.c.retomar();
    }
  });

  it.each([2, 3, 4, 5])('%ix por lado só termina quando cai o time inteiro', n => {
    const s = nova(), time = Array.from({ length: n * 2 }, (_, i) => entrar(s, 'Pessoa' + String(i)));
    const a = valor(time[0]), outros = time.slice(1);
    const timeB = time.slice(n);
    a.acao({ op: 'convidar', convidados: outros.map(p => p.id), regras: { modo: 'times', timeB: timeB.map(p => p.id) } });
    for (const p of outros) p.responder('aceitar');
    expect(podeFerir(a.e(), valor(time[1]).e(), s.ctx.modo)).toBe(false);
    for (const p of timeB) {
      expect(a.placar()?.fase).toBe('jogando');
      derrubar(p.e(), a.e(), s.estado.tick);
      s.rodar();
    }
    expect(a.placar()?.vencedores).toEqual(time.slice(0, n).map(p => p.id));
  });

  it.each(['npc', 'acampamento'] as const)('defesa %s cria ondas e perde com a queda do protegido', modo => {
    const { s, a } = dupla({ modo });
    const campo = valor(s.partida(a.id));
    const protegido = valor(campo.entidades.find(e => e.preset === 'peregrino'));
    const inimigo = valor(campo.entidades.find(e => e.preset === 'goblin'));
    expect(inimigo.ia?.alvoId).toBe(protegido.id);
    if (modo === 'acampamento') {
      expect(a.placar()?.defesa?.escudoS).toBe(5);
      s.rodar(100);
      a.responder('renovar');
      expect(a.placar()?.defesa?.escudoS).toBe(5);
      expect(s.estado.objetos.some(o => o.tipo === 'fogueira')).toBe(false);
    }
    derrubar(protegido, inimigo, s.estado.tick);
    s.rodar();
    expect(a.placar()?.fim).toBe('derrota');
  });
});
