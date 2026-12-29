import { describe, expect, it } from 'vitest';
import { eventosPorInteresse, recortarPorInteresse } from '../../src/arena/interesse';
import { lerComando } from '../../src/arena/protocolo';
import { fonteDaHabilidade, iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { noNivelDoNecromante } from '../../src/combat/crescimento-necromante';
import { invocar, limiteDeInvocacoes } from '../../src/combat/efeitos-fluxo';
import { rampaDeInvocacao } from '../../src/combat/invocacoes';
import { magiasDaHorda, nivelDaHorda, poderDaHorda } from '../../src/combat/magias-horda';
import { erguer, processarServosNecromantes } from '../../src/combat/necromancia';
import { afinidadesNoNivel, habilidadeDoAtor } from '../../src/combat/perfil';
import { moverProjeteis } from '../../src/combat/projeteis';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { retirarVida, trocarFuncaoDoMorto } from '../../src/combat/reserva-necromante';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { clonarRng } from '../../src/core/rng';
import { simular } from '../../src/core/simulacao';
import { idGerada } from '../../src/combat/chave-habilidade';
import { novoObjeto } from '../../src/world/objeto-novo';
import { modeloVivoDe } from '../../src/render/sprites';
import { velocidadeAgora } from '../../src/world/movimento';
import { posicionar } from '../../src/entities/entidade';
import { atributosDoInimigo, criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { processarIa } from '../../src/entities/ia';
import { recolherComitiva, soltarComitiva } from '../../src/mundo/comitiva';
import { fatorDeDominio } from '../../src/progression/dominio';
import { fatorDosServos } from '../../src/combat/basico';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | null | undefined): T {
  if (v == null) throw new Error('Ausente no cenário da horda');
  return v;
}

function cena(preset = 'goblin', nivel = 15) {
  const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'cooperativo');
  const estado = criarEstado({ faseId: 'teste', semente: 123 });
  const eventos: EventoSimulacao[] = [];
  const j = criarJogador(obter(CONTEUDO.classes.get('necromante')), 'dono', 4, 5, ctx.balance);
  j.equipe = 'grupo';
  j.autoAtaque = false;
  j.nivel = nivel;
  estado.entidades.push(j);
  const fonte = criarInimigo(obter(CONTEUDO.presets.get(preset)), 'original', 7, 5, ctx.balance, { nivel: 30 });
  expect(erguer(estado, ctx, j, 'reanimado', fonte, eventos)).toBe(true);
  const morto = obter(estado.entidades.at(-1));
  const inv = obter(morto.invocacao);
  posicionar(morto, 4, 4);
  const inimigo = (x: number, y: number) => {
    const e = criarInimigo(obter(CONTEUDO.presets.get('goblin')), `alvo${estado.entidades.length}`, x, y, ctx.balance);
    e.equipe = 'monstros';
    e.arquetipo = 'boneco';
    e.hp = e.hpMax = 5000;
    estado.entidades.push(e);
    return e;
  };
  return { ctx, estado, eventos, j, morto, inv, fonte, inimigo };
}

describe('Comando da horda', () => {
  function partida(mundo = false) {
    const c = cena();
    if (mundo) c.ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'mundo');
    const { j, estado, ctx, eventos } = c;
    processarServosNecromantes(estado, ctx, eventos);
    const servo = obter(estado.entidades.find(e => e.invocacao?.necromancia === 'servo'));
    const passo = (...comandos: Comando[]) => {
      simular(estado, ctx, comandos.map(cmd => ({ cmd, entidadeId: j.id, tick: estado.tick })), eventos, DT_MS);
    };
    return { ...c, servo, passo };
  }

  it('um poder de equipamento só sai depois de devolver o controle ao corpo', () => {
    const { j, morto, passo } = partida(true);
    j.nivel = 50;
    obter(j.bolsa).equipamento.anel = { invId: 'anel', itemId: 'obra_f57', qtd: 1, ref: null };
    const ativar = { t: 'ativarItem', poder: 'poder_57' } as const;
    passo({ t: 'possuir', alvo: morto.id }, ativar);
    expect(j.posseId).toBe(morto.id);
    expect(j.guardia?.marca).toBeUndefined();
    expect(j.recargasItens?.poder_57).toBeUndefined();
    passo({ t: 'possuir', alvo: null }, ativar);
    expect(j.guardia?.marca?.item).toBe('anel');
    expect(j.recargasItens?.poder_57).toBeGreaterThan(0);
  });

  it('Shift percorre só as invocações disponíveis e não gasta a troca física do corpo', () => {
    const { j, morto, servo, passo, estado, ctx, eventos, fonte } = partida();
    expect(erguer(estado, ctx, j, 'reanimado', fonte, eventos)).toBe(true);
    const ultimo = obter(estado.entidades.at(-1));
    const shift = { t: 'movimentoClasse', botao: 0 } as const;
    passo({ t: 'possuir', alvo: morto.id });
    const cargas = structuredClone(j.movimentoClasse?.cargas);
    passo({ t: 'movimentoClasse', botao: 2 });
    expect(j.posseId).toBe(morto.id);
    for (const alvo of [servo, ultimo, morto]) {
      passo(shift);
      expect(j.posseId).toBe(alvo.id);
    }
    obter(servo.invocacao).dominado = true;
    passo(shift);
    expect(j.posseId).toBe(ultimo.id);
    morto.hp = 0;
    passo(shift);
    expect(j.posseId).toBe(ultimo.id);
    passo({ t: 'movimentoClasse', botao: 1 });
    expect(j.posseId).toBeUndefined();
    expect(j.movimentoClasse?.cargas).toEqual(cargas);
    expect(eventos.some(e => e.t === 'deslocado' && e.id === j.id)).toBe(false);
  });

  it('coleta ouro e itens pela invocação e confere a distância do saque manual a partir dela', () => {
    const { j, morto, estado, eventos, passo, ctx } = partida(true);
    const bolsa = obter(j.bolsa);
    const ouro = bolsa.ouro;
    posicionar(morto, j.x + ctx.balance.coletaLoot.raioPegar + 2, j.y);
    estado.objetos.push(
      novoObjeto('corpo', 'item', j.x, j.y, { itemId: 'minerio_ferro', valor: 7 }),
      novoObjeto('moedas', 'ouro', morto.x, morto.y, { valor: 42 }),
      novoObjeto('auto', 'item', morto.x, morto.y, { itemId: 'minerio_ferro', valor: 2 }),
      novoObjeto('manual', 'item', morto.x + 1, morto.y, { itemId: 'minerio_ferro', valor: 3 }),
    );
    passo({ t: 'possuir', alvo: morto.id });
    expect(bolsa.ouro).toBe(ouro + 42);
    passo({ t: 'pegarLoot', objetoId: 'corpo' }, { t: 'pegarLoot', objetoId: 'manual' });
    expect(estado.objetos.map(o => o.objetoId)).toEqual(['corpo']);
    expect(bolsa.mochila.find(m => m.itemId === 'minerio_ferro')?.qtd).toBe(5);
    expect(eventos.filter(ev => ev.t === 'coletou').map(ev => ev.id)).toEqual([j.id, j.id, j.id]);
  });

  it('a morte em posse deixa uma única lápide do dono com equipamento, mochila anterior e loot da posse', () => {
    const { j, morto, estado, eventos, passo } = partida(true);
    const bolsa = obter(j.bolsa);
    bolsa.personagemId = 'necromante-mundo';
    const arma = obter(bolsa.equipamento.arma_principal);
    const ref = idGerada(42, 15);
    bolsa.mochila = [{ invId: 'a', itemId: 'livro_raro', qtd: 1, ref }, { invId: 'b', itemId: 'tocha', qtd: 3, ref: null }];
    passo({ t: 'possuir', alvo: morto.id });
    estado.objetos.push(novoObjeto('loot', 'item', j.x, j.y, { itemId: 'minerio_ferro', valor: 2 }));
    passo({ t: 'pegarLoot', objetoId: 'loot' });
    expect(j.posseId).toBe(morto.id);
    expect(bolsa.mochila).toHaveLength(3);
    const local = { x: j.x, y: j.y };
    j.hp = 0;
    passo();
    expect(j.posseId).toBeUndefined();
    expect(bolsa.mochila).toEqual([]);
    expect(bolsa.equipamento.arma_principal).toBeNull();
    expect(eventos.filter(e => e.t === 'tumuloCriado')).toMatchObject([{ id: j.id, itens: 7, ...local }]);
    const tumulo = obter(estado.objetos.find(o => o.tipo === 'tumulo'));
    expect(tumulo.ref).toBe(bolsa.personagemId);
    j.reviverEmTick = estado.tick;
    passo();
    posicionar(j, local.x, local.y);
    passo({ t: 'interagir', objetoId: tumulo.objetoId });
    expect(bolsa.mochila).toMatchObject([
      { itemId: 'livro_raro', qtd: 1, ref }, { itemId: 'tocha', qtd: 3 },
      { itemId: 'minerio_ferro', qtd: 2 }, { itemId: arma.itemId, qtd: 1 },
    ]);
    expect(estado.objetos.some(o => o.tipo === 'tumulo')).toBe(false);
  });

  it.each(['rei_goblin', 'dragao_fogo', 'necromante_ancestral', 'goblin'])('mantém o modelo do %s depois de reanimar', preset => {
    const { fonte, morto, inv } = cena(preset);
    const modelo = obter(CONTEUDO.presets.get(preset)?.modelo);
    expect(inv.nivelOriginal).toBe(fonte.nivel);
    expect(modeloVivoDe(morto, obter(inv.modeloOriginal), 0)).toBe(modeloVivoDe(fonte, modelo, 0));
  });

  it('acompanha a velocidade atual do dono só durante a posse e troca de servo', () => {
    const { estado, ctx, j, morto, servo, passo } = partida();
    const vel = (e: typeof j) => velocidadeAgora(e, estado, ctx);
    const normal = vel(morto);
    passo({ t: 'possuir', alvo: morto.id });
    expect(vel(morto)).toBe(vel(j));
    j.atributos.destreza = 100;
    j.impulso = 1;
    expect(vel(morto)).toBe(vel(j));
    expect(vel(morto)).toBeGreaterThan(normal);
    passo({ t: 'possuir', alvo: servo.id });
    expect(vel(servo)).toBe(vel(j));
    expect(vel(morto)).toBe(normal);
    passo({ t: 'possuir', alvo: null });
    expect(vel(servo)).toBe(normal);
  });

  it('dispensa só a escolhida, inclusive durante a posse, e nunca interpreta um alvo inválido como todas', () => {
    const { j, morto, servo, passo, eventos } = partida();
    for (const alvo of [null, '', 2]) expect(lerComando({ t: 'dispensar', alvo })).toBeNull();
    expect(lerComando({ t: 'possuir' })).toBeNull();
    expect(lerComando({ t: 'possuir', alvo: null })).toEqual({ t: 'possuir', alvo: null });
    for (const t of ['possuir', 'dispensar']) {
      expect(lerComando({ t, alvo: morto.id })).toEqual({ t, alvo: morto.id });
      for (const modo of CONTEUDO.modos.values()) if (modo.comandosDeRede.includes('dispensar')) expect(modo.comandosDeRede).toContain(t);
    }
    passo({ t: 'possuir', alvo: morto.id }, { t: 'dispensar', alvo: 'ausente' });
    expect(j.posseId).toBe(morto.id);
    passo({ t: 'dispensar', alvo: morto.id });
    expect(j.posseId).toBeUndefined();
    expect(morto.hp).toBe(0);
    expect(servo.hp).toBeGreaterThan(0);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'dispensou', quantidade: 1 }));
  });

  it('a posse respeita o dono e a classe, não aceita dominados e termina se o corpo morre', () => {
    const { j, estado, ctx, eventos, inv, morto, passo } = partida();
    const outro = criarJogador(obter(CONTEUDO.classes.get('necromante')), 'outro', 8, 5, ctx.balance);
    estado.entidades.push(outro);
    for (const t of ['possuir', 'dispensar'] as const) {
      simular(estado, ctx, [{ tick: estado.tick, entidadeId: outro.id, cmd: { t, alvo: morto.id } }], eventos, DT_MS);
      expect(outro.posseId).toBeUndefined();
      expect(morto.hp).toBeGreaterThan(0);
    }
    inv.dominado = true;
    passo({ t: 'possuir', alvo: morto.id }, { t: 'dispensar', alvo: morto.id });
    expect(j.posseId).toBeUndefined();
    expect(morto.hp).toBeGreaterThan(0);
    inv.dominado = false;
    passo({ t: 'possuir', alvo: morto.id });
    expect(j.posseId).toBe(morto.id);
    j.hp = 0;
    passo();
    expect(j.posseId).toBeUndefined();
  });

  it('move a invocação, o corpo segue sem perseguir o inimigo e só inicia básicos mesmo com o automático desligado', () => {
    const { j, morto, passo, inimigo, eventos } = partida();
    const alvo = inimigo(3, 5);
    j.seguirAlvo = true;
    j.cargaUltimate = 100;
    posicionar(morto, 8, 5);
    passo({ t: 'possuir', alvo: morto.id }, { t: 'mover', dir: 'E' }, { t: 'usarUltimate' },
      { t: 'usarHabilidade', id: 'dardo_funesto' }, { t: 'selecionarAlvo', alvo: alvo.id });
    expect(morto.alvoSelecionado).toBe(alvo.id);
    expect(morto.px).toBeGreaterThan(8);
    expect(j.alvoSelecionado).toBeNull();
    passo({ t: 'mover', dir: 'parado' }, { t: 'irPara', x: 9, y: 5 });
    for (let i = 0; i < 180; i++) passo();
    expect(morto.x).toBe(9);
    expect(j.x).toBeGreaterThan(4);
    const ataques = eventos.flatMap(ev => ev.t === 'acaoIniciada' && ev.atorId === j.id ? [ev.habilidadeId] : []);
    expect(new Set(ataques)).toEqual(new Set([j.ataqueBasico]));
    passo({ t: 'possuir', alvo: null }, { t: 'mover', dir: 'O' });
    expect(j.direcao).toBe('O');
    expect(j.autoAtaque).toBe(false);
    expect(morto.direcao).toBe('parado');
  });

  it('Front e Caster usam os próprios golpes, consomem reservas e recuperam a IA ao trocar ou sair', () => {
    const { j, morto, servo, passo, inimigo, eventos, inv } = partida();
    const alvo = inimigo(5, 4);
    posicionar(servo, 3, 4);
    const antes = obter(inv.ataquesRestantes);
    passo({ t: 'possuir', alvo: morto.id }, { t: 'ataqueBasico', alvo: alvo.id });
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'acaoIniciada', atorId: morto.id, habilidadeId: morto.ataqueBasico }));
    for (let i = 0; i < 120; i++) passo();
    expect(inv.ataquesRestantes).toBe(antes - 1);
    passo({ t: 'possuir', alvo: servo.id });
    expect(j.posseId).toBe(servo.id);
    expect(morto.ia?.modo).toBe('perseguindo');
    for (let i = 0; i < 180; i++) passo();
    eventos.length = 0;
    passo({ t: 'ataqueBasico', alvo: alvo.id });
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'acaoIniciada', atorId: servo.id, habilidadeId: 'toque_funesto' }));
    servo.hp = 0;
    passo();
    expect(j.posseId).toBeUndefined();
  });

  it('mantém a visão da criatura distante até o fim da posse e devolve o controle se ela expirar', () => {
    const { passo, estado, j, morto, inv, ctx, inimigo } = partida();
    passo({ t: 'possuir', alvo: morto.id });
    posicionar(morto, 9, 9);
    const perto = inimigo(10, 9);
    const longe = inimigo(1, 10);
    const entidades = recortarPorInteresse(estado, j.id, 2).entidades;
    expect(entidades).toContain(perto);
    expect(entidades).not.toContain(longe);
    const posicoes = new Map(estado.entidades.map(e => [e.id, e]));
    expect(eventosPorInteresse([perto, longe], posicoes, j.id, 2)).toEqual([perto]);
    const reduzido = { ...ctx, balance: { ...ctx.balance, necromancia: { ...ctx.balance.necromancia, distanciaRetorno: 2 } } };
    processarServosNecromantes(estado, reduzido, []);
    expect(morto.x).toBe(9);
    inv.expiraTick = estado.tick;
    passo();
    expect(j.posseId).toBeUndefined();
    expect(recortarPorInteresse(estado, j.id, 2).entidades).not.toContain(perto);
  });

  it('na posse, a magia do Caster parte do morto e respeita o intervalo entre ataques', () => {
    const { passo, estado, j, morto, inv, inimigo, eventos, ctx } = partida();
    const alvo = inimigo(5, 4);
    inv.magiasDoEco = ['bola_de_fogo'];
    trocarFuncaoDoMorto(ctx, morto, 'caster');
    const id = obter(magiasDaHorda(ctx, morto, j)[0]);
    expect(id).toBe('bola_de_fogo');
    passo({ t: 'possuir', alvo: morto.id }, { t: 'usarHabilidade', id, alvo: alvo.id });
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'acaoIniciada', atorId: morto.id, habilidadeId: id }));
    expect(morto.ia?.proximoAtaqueTick).toBeGreaterThan(estado.tick);
    passo({ t: 'possuir', alvo: null }, { t: 'possuir', alvo: morto.id }, { t: 'ataqueBasico', alvo: alvo.id });
    expect(eventos.filter(ev => ev.t === 'acaoIniciada' && ev.atorId === morto.id)).toHaveLength(1);
  });

  it('divide a horda entre Front e Caster sem sorteio, inclusive no servo e nos reforços extras (D-247)', () => {
    const { ctx, estado, eventos, j } = cena();
    const rng = clonarRng(estado.rng);
    processarServosNecromantes(estado, ctx, eventos);
    invocar(estado, ctx, j, construirEfeito('invocar_temporario', { ref: 'esqueleto_profano', valor: 10, duracaoMs: 12000 }), eventos);
    const novos = estado.entidades.slice(2);
    expect(novos).toHaveLength(11);
    expect(novos.at(-1)?.invocacao?.extra).toBe(true);
    // O primeiro morto da cena já é Front: quem chega preenche a função que tem menos.
    const alternados = novos.map((_, i) => i % 2 === 0 ? 'caster' : 'front');
    processarServosNecromantes(estado, ctx, eventos);
    expect(novos.map(e => e.invocacao?.modo)).toEqual(alternados);
    expect(estado.rng).toEqual(rng);
    obter(novos.find(e => e.invocacao?.modo === 'front')).hp = 0;
    invocar(estado, ctx, j, construirEfeito('invocar_temporario', { ref: 'esqueleto_profano', valor: 1, duracaoMs: 12000 }), eventos);
    expect(estado.entidades.at(-1)?.invocacao?.modo).toBe('front');
  });

  it('o limite da horda são seis mortos, e os números deles crescem com o nível até o 20 (D-247)', () => {
    const { ctx, j } = cena();
    expect(limiteDeInvocacoes(ctx, j)).toBe(6);
    const r = ctx.balance.necromancia;
    const no = (par: [number, number], nivel: number) => noNivelDoNecromante(ctx.balance, par, nivel);
    expect([1, 20, 100].map(n => no(r.danoPct, n))).toEqual([75, 150, 150]);
    expect(no(r.danoPct, 10)).toBeGreaterThan(100);
    const vida = (nivel: number, modo: 'front' | 'caster') => {
      const c = cena('goblin', nivel);
      processarServosNecromantes(c.estado, c.ctx, c.eventos);
      return obter(c.estado.entidades.find(e => e.invocacao?.modo === modo)?.invocacao);
    };
    expect(vida(1, 'front').ataquesTotal).toBe(12);
    expect(vida(20, 'front').ataquesTotal).toBe(36);
    expect(vida(20, 'caster').ataquesTotal).toBe(36);
  });

  it('trocar a função leva a vida dela na mesma proporção, sem curar (D-247)', () => {
    const { ctx, morto, inv } = cena('goblin', 20);
    expect(inv.modo).toBe('front');
    const cheia = morto.hpMax;
    retirarVida(morto, Math.round(cheia / 4));
    const fracao = morto.hp / morto.hpMax;
    trocarFuncaoDoMorto(ctx, morto, 'caster');
    expect(morto.hpMax).toBe(Math.round(cheia / 2));
    expect(morto.hp / morto.hpMax).toBeCloseTo(fracao, 1);
    expect(inv.resistenciaRestante).toBe(morto.hp);
    trocarFuncaoDoMorto(ctx, morto, 'front');
    expect(Math.abs(morto.hpMax - cheia)).toBeLessThanOrEqual(1);
    expect(morto.hp / morto.hpMax).toBeCloseTo(fracao, 1);
  });

  it('o corte no dano direto do Necromante some até o nível 20 (D-247)', () => {
    const { ctx } = cena();
    const corte = (nivel: number) => obter(afinidadesNoNivel(ctx, 'necromante', nivel).find(p => p.tag === null)).danoPct;
    expect(corte(1)).toBe(-75);
    expect(corte(10)).toBeGreaterThan(-75);
    expect([corte(20), corte(100)].map(n => Math.abs(n))).toEqual([0, 0]);
  });

  it('a rede aceita só as duas funções, e só o dono altera o morto indicado sem renovar reservas', () => {
    const { ctx, estado, eventos, j, morto, inv } = cena();
    const outro = criarJogador(obter(CONTEUDO.classes.get('necromante')), 'outro', 8, 5, ctx.balance);
    estado.entidades.push(outro);
    inv.modo = 'front';
    const cmd = { t: 'modoInvocacao', alvo: morto.id, modo: 'caster' } as const;
    for (const m of CONTEUDO.modos.values()) {
      if (m.comandosDeRede.includes('dispensar')) expect(m.comandosDeRede).toContain(cmd.t);
    }
    expect(lerComando({ ...cmd, dono: outro.id })).toEqual(cmd);
    expect(lerComando({ ...cmd, modo: 'boss' })).toBeNull();
    expect(lerComando({ ...cmd, alvo: '' })).toBeNull();
    const aplicar = (entidadeId: string) => {
      simular(estado, ctx, [{ tick: estado.tick, entidadeId, cmd }], eventos, DT_MS, true);
    };
    aplicar(outro.id);
    expect(inv.modo).toBe('front');
    const antes = { ...inv };
    aplicar(j.id);
    expect(inv).toMatchObject({ modo: 'caster', ataquesRestantes: antes.ataquesRestantes, ataquesTotal: antes.ataquesTotal });
    expect(obter(inv.resistenciaRestante) / obter(inv.resistenciaTotal)).toBeCloseTo(obter(antes.resistenciaRestante) / obter(antes.resistenciaTotal), 1);
    const comitiva = recolherComitiva(estado, j.id);
    const chegada = criarEstado({ faseId: 'chegada', semente: 888 });
    chegada.entidades.push(j);
    soltarComitiva(chegada, ctx, j, comitiva, eventos);
    const voltou = obter(chegada.entidades.find(e => e.invocacao?.presetOriginal === 'goblin'));
    expect(voltou.invocacao?.modo).toBe('caster');
    expect(magiasDaHorda(ctx, voltou, j)).toEqual(['lamina_em_brasa', 'projetil_fogo']);
  });
});

describe('Magias e poder dos mortos', () => {
  it('quatro reforços usam o poder do dono sem reduzir o dano dos seis regulares', () => {
    const { ctx, estado, j, morto, fonte, eventos } = cena();
    processarServosNecromantes(estado, ctx, eventos);
    for (let i = 0; i < 4; i++) expect(erguer(estado, ctx, j, 'reanimado', fonte, eventos)).toBe(true);
    const dano = (caster: boolean) => rampaDeInvocacao(morto, estado.tick, ctx, caster);
    const antes = [dano(false), dano(true)];
    invocar(estado, ctx, j, construirEfeito('invocar_temporario', { ref: 'esqueleto_profano', valor: 4, duracaoMs: 12000 }), eventos);
    processarServosNecromantes(estado, ctx, eventos);
    expect([dano(false), dano(true)]).toEqual(antes);
    const extras = estado.entidades.filter(e => e.invocacao?.extra);
    expect(extras).toHaveLength(4);
    for (const extra of extras) {
      expect(extra.nivel).toBe(j.nivel);
      expect(extra.atributos.vontade).toBe(morto.atributos.vontade);
      expect(extra.atributos.inteligencia).toBe(morto.atributos.inteligencia);
      expect(extra.invocacao?.exercito).toBe(10);
      expect(rampaDeInvocacao(extra, estado.tick, ctx)).toBeLessThan(dano(false));
      expect(rampaDeInvocacao(extra, estado.tick, ctx, true)).toBeCloseTo(dano(true));
      expect(poderDaHorda(ctx, extra, j).adicional).toBeLessThan(poderDaHorda(ctx, morto, j).adicional);
    }
  });

  it('usa a versão de nível 15 do inimigo de nível 30 e acompanha as mudanças de nível do dono', () => {
    const { ctx, morto, j, fonte } = cena();
    expect(fonte.nivel).toBe(30);
    expect(nivelDaHorda(ctx, morto, j)).toBe(15);
    expect(poderDaHorda(ctx, morto, j).atributos).toEqual(atributosDoInimigo(15, ctx.balance));
    expect(magiasDaHorda(ctx, morto, j)).toEqual(['lamina_em_brasa', 'projetil_fogo']);
    j.nivel = 14;
    expect(magiasDaHorda(ctx, morto, j)).toEqual(['lamina_em_brasa']);
    j.nivel = 60;
    expect(nivelDaHorda(ctx, morto, j)).toBe(45);
    expect(magiasDaHorda(ctx, morto, j)).toContain('investida_fogo');
    const raro = cena('dragao_das_ruinas');
    expect(nivelDaHorda(ctx, raro.morto, raro.j)).toBe(25);
  });

  it('aplica a parcela do nível uma vez, com bônus limitado de INT, e reduz o excesso sem mudar a rampa Front', () => {
    const { ctx, morto, j, inv } = cena();
    inv.exercito = 10;
    const parcela = noNivelDoNecromante(ctx.balance, ctx.balance.necromancia.caster.danoPct, 15) / 100;
    expect(parcela).toBeCloseTo(0.10 + 0.10 * 14 / 19);
    expect(rampaDeInvocacao(morto, 0, ctx, true)).toBeCloseTo(parcela);
    expect(rampaDeInvocacao(morto, 0, ctx)).toBeCloseTo((0.75 + 0.75 * 14 / 19) * 10 ** -0.8);
    inv.exercito = 14;
    expect(rampaDeInvocacao(morto, 0, ctx, true)).toBeLessThan(parcela);
    j.atributos.inteligencia = 10;
    const base = () => fatorDeDominio(ctx, j, 'servos') * fatorDosServos(ctx, j) * (1 + (inv.estiloPct ?? 0) / 100);
    expect(poderDaHorda(ctx, morto, j).fator).toBeCloseTo(base());
    expect(poderDaHorda(ctx, morto, j).adicional).toBe(0);
    inv.exercito = 1;
    const solo = poderDaHorda(ctx, morto, j);
    expect(solo.adicional).toBeGreaterThan(0);
    j.atributos.inteligencia = 30;
    expect(poderDaHorda(ctx, morto, j).fator).toBeCloseTo(base() * 1.2);
    expect(poderDaHorda(ctx, morto, j).adicional).toBeGreaterThan(solo.adicional);
    j.atributos.inteligencia = 500;
    expect(poderDaHorda(ctx, morto, j).fator).toBeCloseTo(base() * 1.5);
  });

  it('limita o bônus conjunto do Caster sem reaplicar o estilo no projétil ou limitar o Front', () => {
    const { ctx, estado, j, morto, inv } = cena();
    j.atributos.inteligencia = 100;
    inv.modo = 'caster';
    inv.estiloPct = 136;
    inv.exercito = 10;
    const magia = obter(habilidadeDoAtor(ctx, morto, 'projetil_fogo', estado.tick));
    const basico = obter(habilidadeDoAtor(ctx, morto, morto.ataqueBasico, estado.tick));
    const multiplicador = (h: typeof magia) => fonteDaHabilidade(morto, ctx, estado.tick, h).multDano;
    const caster = multiplicador(magia);
    const front = multiplicador(basico);
    expect(poderDaHorda(ctx, morto, j).fator).toBeCloseTo(2 * fatorDosServos(ctx, j));
    inv.estiloPct = 0;
    expect(multiplicador(magia)).toBeCloseTo(caster);
    expect(multiplicador(basico) * 2.36).toBeCloseTo(front);
  });

  it('o disparo iniciado antes da troca mantém a versão reduzida, o nível certo e a recarga', () => {
    const { ctx, estado, eventos, j, morto, inv, inimigo } = cena();
    inv.modo = 'caster';
    const alvo = inimigo(8, 4);
    inv.exercito = 10;
    processarIa(estado, ctx, eventos);
    const acao = obter(morto.acao);
    expect(acao.habilidadeId).toBe('projetil_fogo');
    const reduzida = obter(resolverHabilidade(ctx, acao.chave));
    expect(reduzida).toMatchObject({ daHorda: true, custoRecurso: 0, efeitos: [], elemento: 'fogo' });
    expect(resolverHabilidade(ctx, acao.habilidadeId)?.efeitos.length).toBeGreaterThan(0);
    const { atributos, fator } = poderDaHorda(ctx, morto, j);
    const base = fonteDaHabilidade({ ...morto, atributos }, ctx, 0, reduzida);
    const reservas = obter(inv.ataquesRestantes);
    inv.modo = 'front';
    estado.tick = acao.lancamentoTick;
    processarAcoes(estado, ctx, eventos);
    const tiro = obter(estado.projeteis[0]);
    expect(tiro.chave).toBe(acao.chave);
    expect(tiro.bonusAtributo).toBe(base.bonusAtributo);
    expect(tiro.multRolagem).toBeCloseTo(base.multRolagem);
    expect(tiro.multDano).toBeCloseTo(base.multDano * fator);
    expect(inv.ataquesRestantes).toBe(reservas - 1);
    moverProjeteis(estado, ctx, eventos, 1000);
    expect(eventos.some(e => e.t === 'impacto' && e.alvoId === alvo.id && e.habilidadeId === 'projetil_fogo')).toBe(true);
    expect(alvo.efeitos.some(e => e.tipo === 'queimando')).toBe(false);
    inv.modo = 'caster';
    expect(iniciarAcao(estado, ctx, morto, 'projetil_fogo', alvo.id, eventos)).toBe(false);
  });

  it('mira a área da magia original, limita a três alvos e gasta um ataque', () => {
    const { ctx, estado, eventos, morto, inv, inimigo } = cena('piromante_profano');
    inv.modo = 'caster';
    for (const y of [4, 5, 6]) for (const x of [7, 8]) inimigo(x, y);
    processarIa(estado, ctx, eventos);
    const acao = obter(morto.acao);
    expect(acao.habilidadeId).toBe('bola_de_fogo');
    estado.tick = acao.lancamentoTick;
    processarAcoes(estado, ctx, eventos);
    expect(eventos.filter(e => e.t === 'impacto' && e.fonteId === morto.id)).toHaveLength(3);
    expect(inv.ataquesRestantes).toBe(obter(inv.ataquesTotal) - 1);
  });

  it('todas as espécies e generais têm ataque utilizável, sem trazer invocações ou controle em cascata', () => {
    const { ctx, morto, inv, j } = cena();
    inv.modo = 'caster';
    const testados = new Set<string>();
    for (const p of ctx.conteudo.presets.values()) {
      if (p.invocacao || p.arquetipo === 'boneco') continue;
      inv.presetOriginal = p.id;
      for (const general of p.general ? [true, false] : [false]) {
        inv.generalOriginal = general;
        for (j.nivel of [1, 15, 30, 100]) {
          const magias = magiasDaHorda(ctx, morto, j);
          expect(magias.length).toBeGreaterThan(0);
          for (const id of magias) {
            if (testados.has(id)) continue;
            testados.add(id);
            const h = obter(habilidadeDoAtor(ctx, morto, id));
            expect(h.formulaDano, id).toBeTruthy();
            expect(h, id).toMatchObject({ daHorda: true, efeitos: [], formulaCura: null, saltos: null, perfura: false });
            expect(h.entrega, id).toBeUndefined();
            expect(h.lanca, id).toBeUndefined();
            expect(resolverHabilidade(ctx, h.chave)).toBe(h);
          }
        }
      }
    }
    expect(testados).toContain('bola_de_fogo');
    expect(testados).toContain('projetil_fogo');
    expect(testados).not.toContain('invocar_lacaios');
  });

  it('durante a recarga de uma técnica lenta o Caster intercala Toque funesto', () => {
    const { ctx, estado, eventos, morto, inv, inimigo } = cena('orc');
    inv.modo = 'caster';
    inimigo(5, 4);
    processarIa(estado, ctx, eventos);
    expect(morto.acao?.habilidadeId).toBe('golpe_atordoante');
    estado.tick = obter(morto.acao).lancamentoTick;
    processarAcoes(estado, ctx, eventos);
    estado.tick = obter(morto.ia).proximoAtaqueTick;
    processarIa(estado, ctx, eventos);
    expect(morto.acao?.habilidadeId).toBe('toque_funesto');
  });

  it('o servo sem técnica ofensiva dispara Toque funesto e em Front volta ao básico', () => {
    const { ctx, estado, eventos, morto, inv, inimigo, j } = cena('esqueleto_profano');
    inv.modo = 'caster';
    expect(magiasDaHorda(ctx, morto, j)).toEqual(['toque_funesto']);
    expect(habilidadeDoAtor(ctx, morto, 'toque_funesto')?.daHorda).toBe(true);
    inv.modo = 'front';
    inimigo(5, 4);
    processarIa(estado, ctx, eventos);
    expect(morto.acao?.habilidadeId).toBe(morto.ataqueBasico);
  });
});
