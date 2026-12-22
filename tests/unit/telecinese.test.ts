import { describe, expect, it } from 'vitest';
import { aplicarPatch, GeradorDePatches } from '../../src/arena/patches';
import { iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { forcaDoArremesso } from '../../src/combat/arremesso-em-massa';
import { tiroLivre } from '../../src/combat/linha-de-tiro';
import { quebrarEm } from '../../src/combat/quebraveis';
import { moldarTerra } from '../../src/combat/relevo-temporario';
import { muralhaEm } from '../../src/combat/tatica';
import { porteDaLanca, processarTelecineses, raioDoCerco, REUNIR_MS, voos, type Telecinese } from '../../src/combat/telecinese';
import { TELECINESE, VORTICE_MS } from '../../src/combat/telecinese-catalogo';
import { expirarDrops } from '../../src/world/objetos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { coreografia } from '../../src/render/coreografia-telecinese';
import { materialDaPeca, pecaDaPilha } from '../../src/render/pecas-de-cenario';
import { ticksDe } from '../../src/core/tempo';
import { clonarEntidade, posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { processarObjetosDoMundo } from '../../src/mundo/objetos-mundo';
import { novoObjeto } from '../../src/world/objeto-novo';
import { DURACAO_RECONSTRUCAO, inicioDaVolta } from '../../src/world/reconstrucao';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function montar(id = 'telecinese_rajada') {
  const estado = criarEstado({ semente: 23, faseId: 'teste' });
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const classe = CONTEUDO.classes.get('mago');
  const preset = CONTEUDO.presets.get('goblin');
  if (!classe || !preset) throw new Error('Conteúdo do cenário ausente');
  const mago = (nome: string, y: number) => comKit(criarJogador(classe, nome, 2, y, ctx.balance), [id]);
  const ator = mago('m', 4);
  const outro = mago('n', 5);
  const alvo = criarInimigo(preset, 'g', id === 'telecinese_redemoinho' ? 4 : 5, 4, ctx.balance);
  alvo.hp = 9999;
  estado.entidades.push(ator, outro, alvo);
  estado.tick = 10;
  const eventos: EventoSimulacao[] = [];
  function objeto(x: number, ref = 'barril') {
    const o = novoObjeto(`q:${x}`, 'quebravel', x, 4, { ref });
    estado.objetos.push(o);
    return o;
  }
  const usar = (e = ator) => iniciarAcao(estado, ctx, e, id, { x: 6, y: 4 }, eventos);
  function avancar() {
    for (let i = 0; i < ticksDe(3500); i++) {
      estado.tick++;
      processarAcoes(estado, ctx, eventos);
      processarTelecineses(estado, ctx, eventos);
    }
    // Uma falha crítica também conta como disparo. A cadência independe da rolagem do d20.
    return eventos.filter(e => e.t === 'impacto' && e.alvoId === alvo.id && e.habilidadeId === id).map(e => e.tick);
  }
  return { estado, ctx, ator, outro, alvo, usar, objeto, avancar, eventos };
}

describe('cenário elemental', () => {
  it('a luz antecipa a reconstrução uma vez e mantém os 3 s de proteção', () => {
    const { estado, ctx, ator, objeto, eventos, usar } = montar();
    const o = objeto(6);
    const atingir = () => quebrarEm(estado, ctx, [o], ator, eventos, 'sagrado');
    quebrarEm(estado, ctx, [o], ator, eventos, 'fogo');
    expect(o.reacao).toBe('fogo');
    expect(inicioDaVolta(o)).toBe(estado.tick + ticksDe(60000));
    estado.tick += 40;
    expect(atingir()).toBe(0);
    expect(inicioDaVolta(o)).toBe(estado.tick);
    expect(usar()).toBe(false);
    estado.tick += DURACAO_RECONSTRUCAO - 1;
    processarObjetosDoMundo(estado, ctx);
    expect(atingir()).toBe(0);
    estado.tick++;
    processarObjetosDoMundo(estado, ctx);
    expect(o.destrocos).toBeUndefined();
    expect(atingir()).toBe(1);
    expect(inicioDaVolta(o)).toBe(estado.tick);
  });

  it('raio alcança dois vizinhos sem duplicar a recompensa', () => {
    const { estado, ctx, ator, objeto, eventos } = montar();
    const o = objeto(4);
    objeto(6);
    objeto(8);
    objeto(10);
    expect(quebrarEm(estado, ctx, [o], ator, eventos, 'raio')).toBe(1);
    expect(o.arcos).toEqual([{ x: 6, y: 4 }, { x: 8, y: 4 }]);
    expect(eventos.filter(e => e.t === 'quebrou')).toHaveLength(1);
  });

  it.each(['trevas', 'gelo', 'terra', 'veneno', 'psiquico'] as const)('reage ao impacto de %s na vegetação', elemento => {
    const { estado, ctx, ator, objeto, eventos } = montar();
    const o = objeto(4, 'arbusto');
    quebrarEm(estado, ctx, [o], ator, eventos, elemento);
    expect(o.reacao).toBe(['veneno', 'psiquico'].includes(elemento) ? undefined : elemento);
    expect(o.destrocos).toBe(3);
  });

  it('a terra impede passagem e disparos por 3 s, preservando a célula ocupada', () => {
    const { estado, ctx, ator } = montar();
    const origem = { x: 4, y: 2 }, destino = { x: 4, y: 6 };
    const caminho = () => tiroLivre(estado, ctx, origem, destino);
    expect(caminho()).toBe(true);
    moldarTerra(estado, ctx, ator, 'pedregulho', 17, { x: 4, y: 4 });
    expect(muralhaEm(estado, 4, 3)).toBeTruthy();
    expect(muralhaEm(estado, 4, 5)).toBeTruthy();
    expect(caminho()).toBe(false);
    expect(tiroLivre(estado, ctx, ator, { x: 5, y: 4 })).toBe(true);
    moldarTerra(estado, ctx, ator, 'forma_urso', 18, ator);
    expect(muralhaEm(estado, 2, 5)).toBeFalsy(); // O segundo jogador já está nesta célula.
    estado.tick += ticksDe(3000);
    expect(caminho()).toBe(true);
  });
});

describe('telecinese', () => {
  it('reserva no servidor e não gasta mana sem peças ou quando a pilha está disputada', () => {
    const { estado, ctx, ator, outro, objeto, usar, eventos } = montar();
    const o = objeto(4, 'arbusto');
    const mana = ator.mana;
    expect(usar()).toBe(false);
    expect(ator.mana).toBe(mana);
    quebrarEm(estado, ctx, [o], ator, eventos);
    expect(o.destrocos).toBe(3);
    const barril = objeto(6);
    quebrarEm(estado, ctx, [barril], ator, eventos);
    expect(usar()).toBe(true);
    expect(ator.mana).toBeLessThan(mana);
    expect(barril.destrocos).toBe(3);
    expect(ator.acao?.destrocos).toMatchObject([
      { forma: 'arbusto', primeira: 0, quantidade: 3 },
      { forma: 'barril', primeira: 3, quantidade: 2 },
    ]);
    expect(usar(outro)).toBe(true);
    expect(outro.acao?.destrocos).toMatchObject([{quantidade:3}]);
    expect(barril.destrocos).toBe(0);
  });

  it.each([...TELECINESE.keys()])('%s acompanha o conjurador por até 2 s e devolve a peça aos pés dele sem renovar o prazo', id => {
    const {estado,ctx,ator,outro,alvo,objeto,eventos} = montar(id);
    alvo.hp = 0;
    const pilha = objeto(6);
    pilha.abertoTick = 1;
    pilha.destrocos = 1;
    expect(iniciarAcao(estado,ctx,ator,id,undefined,eventos)).toBe(true);
    estado.tick++;
    processarAcoes(estado,ctx,eventos);
    const t = estado.telecineses?.[0];
    if (!t) throw new Error('Faltou o vórtice');
    expect(t.esperaAte).toBe(t.inicio+ticksDe(VORTICE_MS));
    expect(coreografia(t,900,false)).toHaveLength(1);
    expect(coreografia(t,900,false)[0]?.disparada).toBe(false);
    expect(coreografia(t,1050,false)[0]?.x).not.toBe(coreografia(t,900,false)[0]?.x);
    expect(voos(t,900)).toHaveLength(0);
    expect(pilha.destrocos).toBe(0);
    const mana = outro.mana;
    expect(iniciarAcao(estado,ctx,outro,id,undefined,eventos)).toBe(false);
    expect(outro.mana).toBe(mana);
    posicionar(ator, 5, 6);
    estado.tick += ticksDe(VORTICE_MS)-1;
    processarTelecineses(estado,ctx,eventos);
    expect(estado.telecineses).toHaveLength(1);
    expect(t).toMatchObject({ x: 5, y: 6 });
    posicionar(ator, 6, 6);
    estado.tick++;
    processarTelecineses(estado,ctx,eventos);
    expect(estado.telecineses).toBeUndefined();
    const solta = estado.objetos.find(o => o.tipo === 'destrocos');
    expect(solta).toMatchObject({x:6,y:6,destrocos:1,ref:'barril',reconstruirEm:inicioDaVolta(pilha)});
    expect(iniciarAcao(estado,ctx,outro,id,undefined,eventos)).toBe(true);
    expect(solta?.destrocos).toBe(0);
    expect(eventos.some(ev=>ev.t==='quebrou')).toBe(false);
  });

  it.each([...TELECINESE.keys()])('%s encontra um alvo fora do alcance da pilha e do local de conjuração', id => {
    const { estado, ctx, ator, alvo, objeto, eventos, avancar } = montar(id);
    posicionar(alvo, 10, 6);
    quebrarEm(estado, ctx, [objeto(1)], ator, eventos);
    expect(iniciarAcao(estado, ctx, ator, id, undefined, eventos)).toBe(true);
    estado.tick++;
    processarAcoes(estado, ctx, eventos);
    const t = estado.telecineses?.[0];
    if (!t?.esperaAte) throw new Error('Faltou o vórtice em espera');
    posicionar(ator, 3, 5);
    estado.tick += ticksDe(200);
    processarTelecineses(estado, ctx, eventos);
    expect(t).toMatchObject({ x: 3, y: 5 });
    posicionar(ator, 8, 6);
    estado.tick += ticksDe(900);
    processarTelecineses(estado, ctx, eventos);
    expect(t).toMatchObject({ x: 8, y: 6, mira: { x: 10, y: 6 } });
    expect(t.esperaAte).toBeUndefined();
    posicionar(ator, 8, 2);
    const acertos = avancar();
    expect(t).toMatchObject({ x: 8, y: 6 });
    if (id === 'telecinese_cerco') expect(muralhaEm(estado, 9, 6)).toBeTruthy();
    else expect(acertos.length).toBeGreaterThan(0);
  });

  it('ignora o inimigo que só está no alcance da posição antiga do conjurador', () => {
    const { estado, ctx, ator, alvo, objeto, eventos } = montar();
    alvo.hp = 0;
    quebrarEm(estado, ctx, [objeto(3)], ator, eventos);
    expect(iniciarAcao(estado, ctx, ator, 'telecinese_rajada', undefined, eventos)).toBe(true);
    estado.tick++;
    processarAcoes(estado, ctx, eventos);
    posicionar(ator, 10, 4);
    posicionar(alvo, 2, 4);
    alvo.hp = 9999;
    estado.tick += ticksDe(1000);
    processarTelecineses(estado, ctx, eventos);
    expect(estado.telecineses?.[0]?.esperaAte).toBeDefined();
  });

  it('o vórtice lança a rajada na direção de um inimigo que apareceu durante a espera',()=>{
    const {estado,ctx,ator,alvo,objeto,eventos,avancar} = montar();
    alvo.hp=0;
    quebrarEm(estado,ctx,[objeto(4)],ator,eventos);
    expect(iniciarAcao(estado,ctx,ator,'telecinese_rajada',undefined,eventos)).toBe(true);
    estado.tick++;
    processarAcoes(estado,ctx,eventos);
    estado.tick+=60;
    alvo.hp=9999;
    processarTelecineses(estado,ctx,eventos);
    expect(estado.telecineses?.[0]?.mira).toEqual({x:5,y:4});
    expect(avancar()).toHaveLength(5);
    expect(estado.objetos.some(o=>o.tipo==='destrocos')).toBe(false);
  });

  it('ignora o alvo atrás da parede e as peças devolvidas expiram no prazo da pilha',()=>{
    const {estado,ctx,ator,objeto,eventos} = montar();
    const mapa=SALA_ABERTA.slice();
    mapa[4]='#...#......#';
    const fechado={...ctx,fase:faseDeTexto(mapa)};
    const pilha=objeto(3);
    quebrarEm(estado,fechado,[pilha],ator,eventos);
    expect(iniciarAcao(estado,fechado,ator,'telecinese_rajada',undefined,eventos)).toBe(true);
    estado.tick++;
    processarAcoes(estado,fechado,eventos);
    estado.tick+=60;
    processarTelecineses(estado,fechado,eventos);
    expect(estado.telecineses?.[0]?.esperaAte).toBeDefined();
    estado.tick+=60;
    processarTelecineses(estado,fechado,eventos);
    expect(estado.objetos.filter(o=>o.tipo==='destrocos')).toHaveLength(1);
    estado.tick=Math.ceil(inicioDaVolta(pilha)/60)*60;
    expirarDrops(estado,fechado);
    expect(estado.objetos.some(o=>o.tipo==='destrocos')).toBe(false);
  });

  it('aumenta a lança e o anel conforme a quantidade', () => {
    expect(TELECINESE.size).toBe(10);
    expect(porteDaLanca(10)).toBeGreaterThan(porteDaLanca(3));
    expect(raioDoCerco(10)).toBeGreaterThan(raioDoCerco(3));
  });

  it.each([...TELECINESE.keys()])('%s depende de escombros e resolve seu efeito', id => {
    const { estado, ctx, ator, objeto, usar, avancar, eventos } = montar(id);
    expect(usar()).toBe(false);
    const o = objeto(7);
    quebrarEm(estado, ctx, [o], ator, eventos);
    expect(usar()).toBe(true);
    const acertos = avancar();
    expect(estado.telecineses).toBeUndefined();
    if (id === 'telecinese_cerco') {
      expect(muralhaEm(estado, 6, 3)).toBeTruthy();
      estado.tick += ticksDe(1000);
      expect(muralhaEm(estado, 6, 3)).toBeFalsy();
    } else {
      expect(acertos.length).toBeGreaterThan(0);
      expect(estado.entidades.find(e => e.id === 'g')?.hp).toBeLessThan(9999);
    }
    if (id === 'telecinese_trinca' || id === 'telecinese_rajada') {
      const forte = id === 'telecinese_trinca';
      expect(acertos).toHaveLength(forte ? 3 : 5);
      expect(Math.abs((acertos[1] ?? 0) - (acertos[0] ?? 0) - ticksDe(forte ? 420 : 125))).toBeLessThanOrEqual(1);
    }
  });
});

function arremessar(quantidade: number) {
  const sala = montar('telecinese_arremesso');
  const { estado, ctx, usar, objeto, eventos } = sala;
  const pilha = objeto(7);
  pilha.abertoTick = 1;
  pilha.destrocos = quantidade;
  expect(usar()).toBe(true);
  estado.tick++;
  processarAcoes(estado, ctx, eventos);
  const t = estado.telecineses?.[0];
  if (!t) throw new Error('Arremesso não iniciado');
  return { ...sala, t, pilha };
}

describe('Arremesso em Massa', () => {
  it('reserva uma peça por trajetória, sem consumir sobras nem alinhar as saídas', () => {
    const { t, pilha } = arremessar(26);
    expect(pilha.destrocos).toBe(5);
    const ms = REUNIR_MS + 200;
    const lista = voos(t, ms);
    expect(lista).toHaveLength(21);
    expect(new Set(lista.map(p => p.partida)).size).toBeGreaterThan(10);
    expect(new Set(lista.map(p => p.angulo)).size).toBeGreaterThan(10);
    expect(Math.max(...lista.map(p => p.x)) - Math.min(...lista.map(p => p.x))).toBeGreaterThan(1);
    expect(voos(t, ms)).toEqual(lista);
    expect(voos({ ...t, acaoId: t.acaoId + 1 }, ms)).not.toEqual(lista);
  });

  it('soma apenas os contatos por vítima e limita os golpes diretos e os desviados', () => {
    const { ctx, t, avancar, alvo } = arremessar(21);
    const regra = ctx.balance.arremesso;
    expect([0, 1, 2, 3, 4, 5, 21].map(n => forcaDoArremesso(regra, n, 0))).toEqual([0, 0.6, 0.75, 0.9, 1.05, 1.2, 1.2]);
    expect(forcaDoArremesso(regra, 0, 1)).toBe(0.3);
    expect(forcaDoArremesso(regra, 0, 21)).toBe(0.6);
    expect(forcaDoArremesso(regra, 2, 2)).toBe(0.9);
    expect(forcaDoArremesso(regra, 5, 2)).toBe(1.2);
    const golpes = avancar();
    const contatos = t.choques?.filter(c => c.alvoId === alvo.id) ?? [];
    expect(contatos.length).toBeGreaterThan(5);
    expect(new Set(contatos.map(c => c.indice)).size).toBe(contatos.length);
    expect(golpes.length).toBeGreaterThan(1);
    expect(golpes.length).toBeLessThanOrEqual(5);
    expect(alvo.parcelasRecebidas).toEqual([t.acaoId]);
  });

  it('uma peça que erra não aumenta o primeiro golpe nem permite perfurar o inimigo', () => {
    const uma = arremessar(1);
    const muitas = arremessar(21);
    const atras = { ...clonarEntidade(uma.alvo), id: 'atras', x: 6, px: 6 };
    uma.estado.entidades.push(atras);
    expect(uma.avancar()).toHaveLength(1);
    muitas.avancar();
    const primeiro = (s: typeof uma) => s.eventos.find(e => e.t === 'impacto' && e.alvoId === s.alvo.id);
    expect(primeiro(muitas)).toEqual(primeiro(uma));
    expect(atras.hp).toBe(9999);
    expect(uma.t.choques).toHaveLength(1);
  });

  it('desvia para o lado do contato e atinge um segundo alvo uma única vez, inclusive na réplica', () => {
    const { ctx, estado, eventos, t, alvo, outro } = arremessar(21);
    const vizinho = { ...clonarEntidade(alvo), id: 'vizinho', y: 6, py: 6 };
    estado.entidades.push(vizinho);
    const gerador = new GeradorDePatches();
    const base = clonarEstado(estado);
    gerador.gerar(base);
    for (let i = 0; i < ticksDe(900); i++) {
      estado.tick++;
      processarTelecineses(estado, ctx, eventos);
    }
    const replica = aplicarPatch(base, gerador.gerar(clonarEstado(estado)));
    const copia = clonarEstado(estado);
    const salvo = copia.telecineses?.[0];
    expect(salvo?.choques?.length).toBeGreaterThan(0);
    expect(salvo?.choques?.[0]).not.toBe(t.choques?.[0]);
    expect(replica.telecineses).toEqual(estado.telecineses);
    for (let i = 0; i < ticksDe(900); i++) {
      estado.tick++;
      processarTelecineses(estado, ctx, eventos);
    }
    const c = t.choques?.find(c => c.alvoId === alvo.id && c.segundoId === vizinho.id);
    if (!c?.fimMs || !salvo) throw new Error('Faltou o segundo contato');
    expect(c.lateral).toBeGreaterThan(0);
    const naBatida = voos(t, c.ms).find(p => p.indice === c.indice);
    const ms = (c.ms + c.fimMs) / 2;
    const depois = voos(t, ms).find(p => p.indice === c.indice);
    if (!naBatida || !depois) throw new Error('A peça desapareceu no ricochete');
    expect(depois.desvio).toEqual({ x: naBatida.x, y: naBatida.y, altura: naBatida.altura, ms: c.ms });
    expect(depois.y).toBeGreaterThan(naBatida.y);
    expect(coreografia(t, ms, false).find(p => p.indice === c.indice)).toMatchObject({ x: depois.x, y: depois.y, altura: depois.altura });
    expect(voos(t, c.fimMs).some(p => p.indice === c.indice)).toBe(false);
    expect(salvo.choques?.find(p => p.indice === c.indice)?.fimMs).toBeUndefined();
    expect(vizinho.hp).toBeLessThan(9999);
    expect(t.choques?.some(p => p.alvoId === outro.id || p.segundoId === outro.id)).toBe(false);
    expect(estado.telecineses).toBeUndefined();
  });

  it('interrompe a trajetória na parede antes do alvo', () => {
    const { estado, ctx, t, alvo, eventos } = arremessar(1);
    const mapa = SALA_ABERTA.slice();
    mapa[4] = '#...#......#';
    const fechado = { ...ctx, fase: faseDeTexto(mapa) };
    for (let i = 0; i < ticksDe(1500); i++) {
      estado.tick++;
      processarTelecineses(estado, fechado, eventos);
    }
    expect(t.choques).toHaveLength(1);
    expect(t.choques?.[0]?.alvoId).toBeUndefined();
    expect(alvo.hp).toBe(9999);
    expect(estado.telecineses).toBeUndefined();
  });
});

function cena(id: string, quantidade = 5): Telecinese {
  return { id: 'telecinese_' + id, chave: 'telecinese_' + id, acaoId: 1, atingidos: [],
    fonte: { id: 'm', equipe: 'jogadores', bonusAtributo: 0, multRolagem: 1, potencia: 1, carisma: 1, multDano: 1, multCura: 1 },
    x: 3, y: 5, mira: { x: 7, y: 5 }, inicio: 150, quantidade,
    origens: [{ x: 3, y: 2, quantidade, forma: 'barril', reacao: 'gelo', abertoTick: 1, primeira: 0 }] };
}

describe('continuidade dos destroços', () => {
  it('apanha a mesma peça de uma pilha parcial, inclusive durante a quebra', () => {
    const t = cena('puxao', 1);
    t.origens = [{ x: 3, y: 2, quantidade: 1, forma: 'vaso', reacao: 'fogo', primeira: 4, abertoTick: 102 }];
    const p = coreografia(t, 0, false)[0];
    const de = pecaDaPilha({ x: 3, y: 2 }, 4, materialDaPeca('vaso', 'fogo'), 0.5);
    expect(p).toMatchObject({ x: de.x, y: de.y, cor: de.cor, modelo: de.modelo, tamanho: de.tamanho, altura: de.altura });
    expect(coreografia(t, REUNIR_MS + 200, false)[0]).toMatchObject({ modelo: de.modelo, cor: de.cor });
  });

  it.each([['trinca', 3, 420], ['rajada', 5, 125], ['chuva', 5, 45]] as const)('%s mantém a fila sem adiantar os acertos', (id, n, intervalo) => {
    const t = cena(id, n);
    const antes = coreografia(t, REUNIR_MS - 140, false);
    expect(new Set(antes.map(p => [p.x, p.y, p.altura].join('/'))).size).toBe(n);
    for (let i = 0; i < n; i++) {
      const ms = REUNIR_MS + intervalo * i;
      expect(voos(t, ms - 1).some(v => v.indice === i)).toBe(false);
      expect(coreografia(t, ms - 1, false).find(p => p.indice === i)?.disparada).toBe(false);
      const v = voos(t, ms).find(v => v.indice === i);
      expect(coreografia(t, ms, false).find(p => p.indice === i)).toMatchObject({
        x: v?.x, y: v?.y, altura: v?.altura, disparada: true,
      });
    }
  });

  it('separa as duas fileiras da prensa e preserva a formação com movimento reduzido', () => {
    const t = cena('prensa', 2);
    expect(coreografia(t, 0, false)).toHaveLength(2);
    const filas = coreografia(t, REUNIR_MS - 120, true);
    expect(filas).toHaveLength(6);
    expect(filas.filter(p => p.x === 5)).toHaveLength(3);
    expect(filas.filter(p => p.x === 9)).toHaveLength(3);
    expect(filas.every(p => p.giro === 0)).toBe(true);
  });

  it('não troca o índice dos últimos projéteis ao sair o primeiro', () => {
    for (const id of ['chuva', 'rajada']) {
      const pecas = coreografia(cena(id), REUNIR_MS + 501, false);
      expect(pecas.map(p => p.indice)).toEqual([1, 2, 3, 4]);
    }
  });
});
