import { describe, expect, it } from 'vitest';
import { recortarPorInteresse } from '../../src/arena/interesse';
import { estadoPublico } from '../../src/arena/estado-publico';
import { lerComando } from '../../src/arena/protocolo';
import { contarInvocacoes } from '../../src/combat/efeitos-fluxo';
import { chebyshev } from '../../src/combat/geometria';
import { processarMovimentoClasse, usarMovimento } from '../../src/combat/movimento-classe';
import { aliadoProximo, eficiencia, morteNaHorda, mudarFormacao, poderDoMorto, registrarGolpeDaHorda, revisarDominio } from '../../src/combat/dominio-mortos';
import { erguer, vinculoDosMortos } from '../../src/combat/necromancia';
import { acaoDoPosto, aliadoEmTravessia, emViagem, ENVOLVER_POSTO_MS, podeUsarPostoAliado, usarPostoAliado } from '../../src/combat/posto-dos-mortos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { posicionar } from '../../src/entities/entidade';
import { multiplicadorDanoRecebido } from '../../src/combat/efeitos';
import { trocarPosse } from '../../src/combat/posse';
import { comecarPerseguicao, criarEstadoIa, leituraDoComando, processarIa } from '../../src/entities/ia';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { recolherComitiva } from '../../src/mundo/comitiva';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(valor: T | null | undefined): T {
  if (valor == null) throw new Error('Faltou o valor de teste');
  return valor;
}

const posto = 'posto_dos_mortos';
const espera = ticksDe(ENVOLVER_POSTO_MS);

function cena(nivel = 20) {
  const ctx = { ...contexto(faseDeTexto(SALA_ABERTA)) };
  const estado = criarEstado({ semente: 7, faseId: ctx.fase.id });
  const jogador = (classe: string, id: string, x: number, y: number) =>
    criarJogador(obter(CONTEUDO.classes.get(classe)), id, x, y, ctx.balance, id);
  const dono = jogador('necromante', 'n', 2, 6);
  dono.nivel = nivel;
  const aliado = jogador('arqueiro', 'a', 9, 5);
  const outro = jogador('mago', 'b', 10, 3);
  aliado.equipe = outro.equipe = dono.equipe;
  estado.entidades.push(dono, aliado, outro);
  const eventos: EventoSimulacao[] = [];
  function servo(tipo: 'servo' | 'reanimado' = 'servo') {
    expect(erguer(estado, ctx, dono, tipo, null, eventos)).toBe(true);
    return obter(estado.entidades.at(-1));
  }
  const ativar = (x = 8) => { usarMovimento(estado, ctx, dono, eventos, undefined, undefined, { x, y: 4 }, 1); };
  const passar = (ticks = espera) => {
    estado.tick += ticks;
    processarMovimentoClasse(estado, ctx, eventos);
  };
  const s = servo();
  const viajar = () => usarPostoAliado(estado, ctx, aliado, estado.entidades.find(e => e.invocacao?.posto)?.id ?? s.id);
  return { ctx, estado, dono, aliado, outro, eventos, servo, ativar, passar, s, viajar };
}

describe('Formações e Domínio dos mortos', () => {
  it('valida a ordem de rede e pula aliado só no ciclo sem outro jogador por perto', () => {
    const { estado, dono, ctx, aliado, outro } = cena(60);
    for (const modo of ['mestre', 'aliado', 'alvo', 'livre', 'alternar']) {
      const cmd = { t:'formacaoHorda', modo };
      expect(lerComando(cmd)).toEqual(cmd);
    }
    expect(lerComando({ t:'formacaoHorda', modo:'todos' })).toBeNull();
    expect(aliadoProximo(estado,ctx,dono)).toBe(aliado);
    const avancar = () => { mudarFormacao(estado, ctx, dono, 'alternar'); }
    avancar();
    expect(dono.formacaoHorda).toBe('mestre');
    avancar();
    expect(dono.formacaoHorda).toBe('aliado');
    posicionar(aliado, 14, 5);
    expect(aliadoProximo(estado,ctx,dono)).toBe(outro);
    outro.hp = 0;
    expect(aliadoProximo(estado,ctx,dono)).toBeUndefined();
    avancar();
    avancar();
    avancar();
    avancar();
    expect(dono.formacaoHorda).toBe('alvo');
    mudarFormacao(estado, ctx, dono, 'aliado');
    expect(dono.formacaoHorda).toBe('aliado');
    expect(dono.dominioMortos?.pontos).toBe(50);
  });

  it('protege sem adquirir alvos exclusivos do aliado e respeita o foco estrito', () => {
    const { estado, dono, s, ctx, aliado, outro, eventos } = cena(60);
    posicionar(s, 4, 5);
    const perto = criarInimigo(obter(CONTEUDO.presets.get('orc')), 'perto', 4, 6, ctx.balance);
    const ameaca = criarInimigo(obter(CONTEUDO.presets.get('orc')), 'ameaca', 7, 5, ctx.balance);
    estado.entidades.push(perto, ameaca);
    outro.hp = 0;
    posicionar(aliado, 15, 5);
    mudarFormacao(estado,ctx,dono,'aliado');
    processarIa(estado,ctx,eventos);
    expect(s.ia?.alvoId).toBe(perto.id);
    posicionar(aliado, 8, 5);
    const ia = ameaca.ia = criarEstadoIa(estado, ameaca, ctx.balance.ia);
    comecarPerseguicao(estado, ctx, ameaca, ia, aliado.id, eventos);
    processarIa(estado,ctx,eventos);
    expect(s.ia?.alvoId).toBe(perto.id);
    mudarFormacao(estado,ctx,dono,'alvo');
    dono.alvoSelecionado = null;
    processarIa(estado,ctx,eventos);
    expect(s.ia?.alvoId).toBeNull();
    dono.alvoSelecionado = perto.id;
    processarIa(estado,ctx,eventos);
    expect(s.ia?.alvoId).toBe(perto.id);
  });

  it('só recompensa ordens cumpridas, limita repetições e desconta inatividade', () => {
    const { estado, dono, s, ctx } = cena(60);
    const a = criarInimigo(obter(CONTEUDO.presets.get('orc')), 'a1', 4, 6, ctx.balance);
    estado.entidades.push(a);
    registrarGolpeDaHorda(estado,ctx,s,a);
    dono.alvoSelecionado = a.id;
    for (let i=0;i<6;i++) mudarFormacao(estado,ctx,dono,i%2 ? 'alvo' : 'livre');
    expect(dono.dominioMortos?.pontos).toBe(50);
    registrarGolpeDaHorda(estado,ctx,s,a);
    expect(dono.dominioMortos?.pontos).toBe(58);
    registrarGolpeDaHorda(estado,ctx,dono,a);
    expect(dono.dominioMortos?.pontos).toBe(63);
    estado.tick += ticksDe(4100);
    revisarDominio(estado,dono);
    expect(dono.dominioMortos?.pontos).toBe(58);
    expect(eficiencia(dono,true)).toBe(.75);
    expect(eficiencia(dono)).toBe(1);
  });

  it('a posse fortalece o servo, cura pelo ataque e o abate fortalece os demais sem duplicar o vínculo', () => {
    const { estado, dono, s, ctx, servo, eventos } = cena(60);
    const outro = servo('reanimado');
    const a = criarInimigo(obter(CONTEUDO.presets.get('orc')), 'a1', 4, 6, ctx.balance);
    estado.entidades.push(a);
    trocarPosse(estado, dono, s.id);
    expect(poderDoMorto(estado,s)).toBe(1.25);
    dono.hpMax = 1000;
    dono.hp = 100;
    registrarGolpeDaHorda(estado,ctx,s,a);
    vinculoDosMortos(estado,ctx,s,a,100,eventos);
    expect(dono.hp).toBe(109);
    morteNaHorda(estado,a,s);
    expect(dono.dominioMortos?.pontos).toBe(70);
    expect(poderDoMorto(estado,outro)).toBeCloseTo(1.15);
    vinculoDosMortos(estado,ctx,s,a,10000,eventos);
    expect(dono.hp).toBe(220);
  });

  it('o Posto deixa a cópia no ponto abandonado durante a fuga e o perseguidor retoma a caçada', () => {
    const { estado, dono, ctx, eventos, ativar } = cena(20);
    const a = criarInimigo(obter(CONTEUDO.presets.get('orc')), 'vigia', 3, 6, ctx.balance);
    estado.entidades.push(a);
    const ia = a.ia = criarEstadoIa(estado, a, ctx.balance.ia);
    ativar(8);
    const copia = obter(estado.entidades.find(e => e.invocacao?.copiaPostoDe));
    comecarPerseguicao(estado,ctx,a,ia,dono.id,eventos);
    ativar();
    expect(copia.x).toBe(2);
    expect(ia.alvoId).toBe(copia.id);
    expect(dono.dominioMortos?.pontos).toBe(65);
    estado.tick = obter(ia.enganoAte);
    processarIa(estado,ctx,eventos);
    expect(ia.alvoId).toBe(dono.id);
  });
});

describe('Posto dos Mortos', () => {
  it('a proteção da posse só se aplica ao corpo original enquanto controla um servo', () => {
    const { estado, dono, s } = cena();
    const antes = multiplicadorDanoRecebido(s, 0);
    trocarPosse(estado, dono, s.id);
    expect(multiplicadorDanoRecebido(dono, 0)).toBeCloseTo(0.8);
    expect(multiplicadorDanoRecebido(s, 0)).toBe(antes);
    trocarPosse(estado, dono, null);
    expect(multiplicadorDanoRecebido(dono, 0)).toBe(1);
  });

  it('observar um servo exige tempo, e a chance e a velocidade crescem com o nível', () => {
    const { estado, ctx, dono, s, eventos } = cena();
    const orc = criarInimigo(obter(CONTEUDO.presets.get('orc')), 'vigia', 6, 6, ctx.balance, { nivel: 100 });
    estado.entidades.push(orc);
    const ia = orc.ia = criarEstadoIa(estado, orc, ctx.balance.ia);
    dono.alvoSelecionado = orc.id;
    processarIa(estado, ctx, eventos);
    comecarPerseguicao(estado, ctx, orc, ia, s.id, eventos);
    expect(ia.perceberDonoTick).toBe(leituraDoComando(orc.nivel).intervalo);
    expect(leituraDoComando(1).intervalo).toBeGreaterThan(leituraDoComando(100).intervalo);
    expect(leituraDoComando(1).chance).toBeLessThan(leituraDoComando(100).chance);
    estado.tick = obter(ia.perceberDonoTick) - 1;
    ia.proximoAtaqueTick = 999;
    processarIa(estado, ctx, eventos);
    expect(ia.alvoId).toBe(s.id);
    ia.rng = { a: 0, b: 0, c: 0, d: 1 };
    estado.tick++;
    processarIa(estado, ctx, eventos);
    expect(ia.alvoId).toBe(dono.id);
    expect(ia.observandoDono).toBeUndefined();
  });

  it('só um servo vivo da passiva habilita o botão e consultá-lo preserva o sorteio', () => {
    const { estado, dono, s, ativar, servo, eventos } = cena();
    servo('reanimado');
    s.hp = 0;
    expect(acaoDoPosto(estado, dono, 1)).toBeNull();
    ativar();
    expect(eventos.at(-1)).toMatchObject({ fase: 'recusado', motivo: 'sem_servo_posto' });
    expect(dono.movimentoClasse?.cargas[posto]).toBeUndefined();
    s.hp = 1;
    obter(s.invocacao).modo = 'caster';
    const rng = { ...estado.rng };
    expect(acaoDoPosto(estado, dono, 1)).toBe('deixar');
    expect(estado.rng).toEqual(rng);
    ativar();
    const copia = obter(estado.entidades.at(-1));
    expect(copia.invocacao).toMatchObject({ copiaPostoDe: s.id, posto: { x: 8, y: 4 } });
    expect(s.invocacao?.posto).toBeUndefined();
    expect(contarInvocacoes(estado, dono.id)).toBe(2);
    expect(recolherComitiva(estado, dono.id)).toHaveLength(2);
  });

  it('no nível 50, outro servo livre não bloqueia a troca durante a recarga da colocação', () => {
    const { estado, dono, s, ativar, servo, passar } = cena(50);
    ativar();
    const prazo = obter(dono.movimentoClasse?.cargas[posto]?.[0]);
    servo();
    passar(1);
    expect(acaoDoPosto(estado, dono, 2)).toBe('trocar');
    ativar(6);
    expect(dono).toMatchObject({ x: 8, y: 4 });
    expect(s.invocacao?.posto).toBeUndefined();
    expect(dono.movimentoClasse?.cargas[posto]).toEqual([prazo]);
  });

  it('libera o segundo posto no fim da recarga e troca com o mais distante sem esperar de novo', () => {
    const { estado, dono, s, ativar, servo, passar } = cena(50);
    ativar(8);
    const segundo = servo();
    passar(obter(dono.movimentoClasse?.cargas[posto]?.[0]) - estado.tick - 1);
    expect(acaoDoPosto(estado, dono, 2)).toBe('trocar');
    passar(1);
    expect(acaoDoPosto(estado, dono, 2)).toBe('deixar');
    ativar(5);
    expect(acaoDoPosto(estado, dono, 2)).toBe('trocar');
    ativar();
    expect(dono).toMatchObject({ x: 8, y: 4 });
    expect(s.invocacao?.posto).toBeUndefined();
    expect(segundo.invocacao?.posto).toBeUndefined();
    expect(estado.entidades.find(e => e.invocacao?.posto)?.invocacao?.posto).toMatchObject({ x: 5, y: 4 });
  });

  it('com dois espaços e só um servo, o dono ainda pode voltar pelo posto ativo', () => {
    const { estado, dono, s, ativar } = cena(50);
    ativar();
    expect(acaoDoPosto(estado, dono, 2)).toBe('trocar');
    ativar();
    expect(dono).toMatchObject({ x: 8, y: 4 });
    expect(s.invocacao?.posto).toBeUndefined();
  });

  it('o dono continua vendo a troca mesmo se o posto estiver além do recorte de rede', () => {
    const { estado, dono, outro, s, ativar } = cena();
    ativar();
    const doDono = recortarPorInteresse(estado, dono.id, 1);
    expect(acaoDoPosto(doDono, dono, 1)).toBe('trocar');
    const copia = obter(estado.entidades.find(e => e.invocacao?.copiaPostoDe === s.id));
    expect(doDono.entidades).toContain(copia);
    expect(recortarPorInteresse(estado, outro.id, 1).entidades).not.toContain(copia);
  });

  it('o clique de rede reserva o servo e leva o aliado ao lado da posição atual do dono, liberando novo uso', () => {
    const { ctx, estado, dono, aliado, outro, ativar, eventos, passar } = cena();
    ativar();
    const s = obter(estado.entidades.at(-1));
    const mc = obter(dono.movimentoClasse);
    mc.cargas.troca_de_corpo = [999];
    expect(mc.cargas[posto]).toHaveLength(1);
    aliado.caminho = [{ x: 1, y: 2 }];
    const cmd = obter(lerComando({ t: 'viajarNasTrevas', alvo: s.id }));
    simular(estado, ctx, [{ entidadeId: aliado.id, tick: estado.tick, cmd }], eventos, DT_MS);
    expect(s.invocacao?.posto).toMatchObject({ aliadoId: aliado.id, travessiaTick: espera });
    expect(aliado.caminho).toEqual([]);
    expect(emViagem(aliado, estado.tick)).toBe(true);
    expect(usarPostoAliado(estado, ctx, outro, s.id)).toBe(false);
    expect(acaoDoPosto(estado, dono, 1)).toBeNull();
    ativar();
    expect(dono).toMatchObject({ x: 2, y: 6 });
    const publico = estadoPublico(estado);
    expect(recolherComitiva(estado, dono.id)[0]?.invocacao.posto).toBeUndefined();
    passar(espera - estado.tick - 1);
    expect(aliado).toMatchObject({ x: 9, y: 5 });
    posicionar(dono, 4, 9);
    posicionar(outro, 3, 8);
    passar(1);
    expect(dono).toMatchObject({ x: 4, y: 9 });
    expect(chebyshev(aliado, dono)).toBe(1);
    expect(s.hp).toBe(0);
    expect(chebyshev(outro, aliado)).toBeGreaterThan(0);
    expect(s.invocacao?.posto).toBeUndefined();
    expect(aliadoEmTravessia(estado, aliado)).toBe(false);
    expect(publico.entidades.find(e => e.id === s.id)?.invocacao?.posto?.aliadoId).toBe(aliado.id);
    expect(publico.entidades.find(e => e.id === aliado.id)?.movimentoClasse?.travessiaAteTick).toBe(espera);
    expect(eventos.filter(e => e.t === 'deslocado' && e.habilidadeId === posto)).toMatchObject([
      { id: aliado.id, causa: 'teleporte', origemId: s.id, paraX: aliado.x, paraY: aliado.y },
    ]);
    expect(mc.cargas).toEqual({ troca_de_corpo: [999] });
    ativar();
    expect(estado.entidades.at(-1)?.invocacao?.posto).toBeDefined();
  });

  it('consome apenas o posto clicado e rejeita duas viagens simultâneas pelo mesmo aliado', () => {
    const { ctx, estado, dono, aliado, ativar, passar } = cena(50);
    ativar(7);
    const s = obter(estado.entidades.at(-1));
    passar(ticksDe(5000));
    ativar(8);
    const segundo = obter(estado.entidades.at(-1));
    expect(usarPostoAliado(estado, ctx, aliado, segundo.id)).toBe(true);
    expect(usarPostoAliado(estado, ctx, aliado, s.id)).toBe(false);
    expect(acaoDoPosto(estado, dono, 2)).toBe('trocar');
    passar();
    expect(segundo.invocacao?.posto).toBeUndefined();
    expect(s.invocacao?.posto).toMatchObject({ x: 7, y: 4 });
  });

  it('rejeita o próprio dono, um alvo inexistente, hostis, jogadores distantes e passageiros da Névoa', () => {
    const { ctx, estado, dono, aliado, ativar, viajar } = cena();
    expect(viajar()).toBe(false);
    ativar();
    const s = obter(estado.entidades.at(-1));
    expect(usarPostoAliado(estado, ctx, dono, s.id)).toBe(false);
    expect(usarPostoAliado(estado, ctx, aliado, 'ausente')).toBe(false);
    aliado.equipe = 'hostil';
    expect(viajar()).toBe(false);
    aliado.equipe = dono.equipe;
    aliado.movimentoClasse = { ativo: 'chegada', cargas: {}, passageiroDe: dono.id };
    expect(viajar()).toBe(false);
    delete aliado.movimentoClasse.passageiroDe;
    posicionar(aliado, 50, 3);
    expect(viajar()).toBe(false);
  });

  it('no PvP considera o grupo do dono mesmo sem grupo no servo', () => {
    const { ctx, estado, dono, aliado, ativar } = cena();
    ativar();
    const s = obter(estado.entidades.at(-1));
    const pvp = { ...ctx, modo: { ...ctx.modo, fogoAmigo: true } };
    expect(podeUsarPostoAliado(estado, pvp, aliado, s)).toBe(false);
    dono.grupo = aliado.grupo = 'grupo';
    expect(podeUsarPostoAliado(estado, pvp, aliado, s)).toBe(true);
  });

  it('não invade o acampamento protegido nem registra agressão por testar os lugares de chegada', () => {
    const { ctx, estado, dono, aliado, ativar, viajar, passar } = cena();
    ctx.modo = { ...ctx.modo, acampamento: true };
    estado.objetos.push({
      tipo: 'fogueira', objetoId: 'f', ref: 'acampamento:' + dono.id, x: dono.x, y: dono.y,
      protecao: { circulo: true, selos: [], raio: 3 },
      valor: 0, modo: 'abs', geracao: 0, itemId: null, efeito: null, itens: [], ouro: 0,
      chave: null, abertoTick: 0, abridorId: null,
    });
    ativar();
    const s = obter(estado.entidades.at(-1));
    expect(viajar()).toBe(true);
    passar();
    expect(aliado).toMatchObject({ x: 9, y: 5 });
    expect(s.invocacao?.posto?.aliadoId).toBeUndefined();
    expect(aliado.agressaoAcampamento).toBeUndefined();
    expect(estado.objetos[0]?.impactoRunicoTick).toBeUndefined();
  });

  it.each(['morte', 'hostilidade', 'sem espaço', 'servo morto', 'dono morto', 'distância', 'prazo'])('cancela sem deslocar o aliado se houver %s', motivo => {
    const { ctx, estado, dono, aliado, ativar, viajar, passar } = cena();
    ativar();
    const s = obter(estado.entidades.at(-1));
    expect(viajar()).toBe(true);
    if (motivo === 'morte') aliado.hp = 0;
    if (motivo === 'hostilidade') aliado.equipe = 'inimigo';
    if (motivo === 'servo morto') s.hp = 0;
    if (motivo === 'dono morto') dono.hp = 0;
    if (motivo === 'prazo') obter(s.invocacao?.posto).ateTick = espera;
    if (motivo === 'distância') ctx.balance = { ...ctx.balance, movimentoClasse: { ...ctx.balance.movimentoClasse, posto: { limite: 2 } } };
    if (motivo === 'sem espaço') ctx.fase = faseDeTexto(SALA_ABERTA.map((linha, i) => i >= 5 && i <= 7 ? (i === 6 ? '##.##' : '#####') + linha.slice(5) : linha));
    passar();
    expect(aliado).toMatchObject({ x: 9, y: 5 });
    expect(aliadoEmTravessia(estado, aliado)).toBe(false);
    expect(dono.movimentoClasse?.cargas[posto]).toHaveLength(1);
    if (motivo === 'sem espaço' || motivo === 'hostilidade' || motivo === 'morte') {
      expect(s.invocacao?.posto).toMatchObject({ x: 8, y: 4 });
      expect(s.invocacao?.posto?.aliadoId).toBeUndefined();
    }
  });
});
