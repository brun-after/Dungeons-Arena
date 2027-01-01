import { describe, expect, it } from 'vitest';
import { alvoOfensivoValido, autoAlvo, fonteDaHabilidade, iniciarAcao } from '../../src/combat/acao';
import { aplicarEfeito, processarEfeitos, processarGatilhosDeEfeito } from '../../src/combat/efeitos';
import { erguer } from '../../src/combat/necromancia';
import { lancarProjetil, moverProjeteis } from '../../src/combat/projeteis';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { posicionar } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { processarIa } from '../../src/entities/ia';
import { podeAjudar, podeFerir } from '../../src/modos/relacao';
import { definirGrupoDaComitiva, recolherComitiva, soltarComitiva } from '../../src/mundo/comitiva';
import { revelarAoRedor } from '../../src/world/armadilhas-ocultas';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined): T {
  if (!v) throw Error('Entidade ausente no cenário PvP');
  return v;
}

function cena(continua = false) {
  const base = contexto(faseDeTexto(SALA_ABERTA), undefined, 'mundo');
  const zonas = { largura: 12, altura: 12, celulas: new Uint8Array(144).fill(1), pvp: [true], lootPct: [100] };
  const ctx = { ...base, modo: { ...base.modo, fogoAmigo: !continua, ...(continua && { zonas }) } };
  const estado = criarEstado({ faseId: 'teste', semente: 4 });
  const eventos: EventoSimulacao[] = [];
  function jogador(id: string, x: number, grupo: string) {
    const classe = CONTEUDO.classes.get('necromante');
    if (!classe) throw Error('Classe ausente');
    const e = criarJogador(classe, id, x, 5, ctx.balance);
    e.grupo = grupo;
    e.autoAtaque = false;
    e.nivel = 15;
    estado.entidades.push(e);
    return e;
  }
  const dono = jogador('dono', 2, 'a');
  const aliado = jogador('aliado', 5, 'a');
  const rival = jogador('rival', 6, 'b');
  return { ctx, estado, eventos, dono, aliado, rival };
}

describe('proteção do grupo em PvP', () => {
  it.each([false, true])('a horda ignora a party e a horda dela (Mundo contínuo %s)', (continua) => {
    const { ctx, estado, eventos, dono, aliado, rival } = cena(continua);
    expect(erguer(estado, ctx, aliado, 'servo', null, eventos)).toBe(true);
    const servo = obter(estado.entidades.at(-1));
    expect(erguer(estado, ctx, dono, 'reanimado', rival, eventos)).toBe(true);
    const morto = obter(estado.entidades.at(-1));
    posicionar(morto, 4, 5);
    posicionar(servo, 4, 4);
    for (const a of [dono, morto]) for (const b of [aliado, servo]) {
      expect(alvoOfensivoValido(estado, ctx, a, b, true)).toBe(false);
      expect(alvoOfensivoValido(estado, ctx, b, a, true)).toBe(false);
      expect(podeAjudar(a, b, ctx.modo)).toBe(true);
    }
    expect(autoAlvo(estado, ctx, dono, 6)).toBe(rival);
    processarIa(estado, ctx, eventos);
    expect(morto.ia?.alvoId).toBeNull();
    expect(servo.ia?.alvoId).toBeNull();
    dono.alvoSelecionado = rival.id;
    processarIa(estado, ctx, eventos);
    expect(morto.ia?.alvoId).toBe(rival.id);
    expect(servo.ia?.alvoId).toBeNull();
    aliado.alvoSelecionado = rival.id;
    processarIa(estado, ctx, eventos);
    expect(morto.ia?.alvoId).toBe(rival.id);
    expect(servo.ia?.alvoId).toBe(rival.id);
  });

  it.each([false, true])('o solo do Necromante só atinge o rival (Mundo contínuo %s)', (continua) => {
    const { ctx, estado, eventos, dono, aliado, rival } = cena(continua);
    expect(iniciarAcao(estado, ctx, dono, dono.ataqueBasico, rival.id, eventos)).toBe(true);
    for (let i = 0; i < 100; i++) simular(estado, ctx, [], eventos, DT_MS);
    const impactos = eventos.filter(e => e.t === 'impacto' && e.fonteId === dono.id);
    expect(impactos).toContainEqual(expect.objectContaining({ alvoId: rival.id }));
    expect(impactos).not.toContainEqual(expect.objectContaining({ alvoId: aliado.id }));
  });

  it('o rastro confere o grupo atual de quem pisa', () => {
    const { ctx, estado, eventos, dono, aliado } = cena();
    estado.rastros.push({ x: aliado.x, y: aliado.y, donoId: dono.id, equipeDono: dono.equipe,
      tipo: 'rastro_dano', valor: 10, interno: null, ateTick: 100, atingidos: [] });
    processarGatilhosDeEfeito(estado, ctx, eventos);
    expect(eventos).toHaveLength(0);
    aliado.grupo = null;
    processarGatilhosDeEfeito(estado, ctx, eventos);
    expect(eventos).toContainEqual(expect.objectContaining({ tipo: 'rastro_dano', alvoId: aliado.id }));
  });

  it('a armadilha poupa o aliado e continua armada para o rival', () => {
    const { ctx, estado, eventos, dono, aliado, rival } = cena();
    aplicarEfeito(estado, ctx, dono, construirEfeito('armadilha', { valor: 5 }), dono, aliado, eventos);
    revelarAoRedor(estado, ctx, aliado, aliado, 2, eventos);
    revelarAoRedor(estado, ctx, rival, rival, 2, eventos);
    expect(estado.armadilhas[0]?.reveladaPara).not.toContain(aliado.id);
    expect(estado.armadilhas[0]?.reveladaPara).toContain(rival.id);
    processarGatilhosDeEfeito(estado, ctx, eventos);
    expect(estado.armadilhas).toHaveLength(1);
    expect(eventos.some(e => e.t === 'armadilhaDisparou')).toBe(false);
    posicionar(rival, aliado.x, aliado.y);
    processarGatilhosDeEfeito(estado, ctx, eventos);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'armadilhaDisparou', alvoId: rival.id }));
  });

  it('o tiro do servo em voo atravessa quem entrou na party e acerta o rival atrás', () => {
    const { ctx, estado, eventos, dono, aliado, rival } = cena(true);
    dono.grupo = null;
    expect(erguer(estado, ctx, dono, 'servo', null, eventos)).toBe(true);
    const servo = obter(estado.entidades.at(-1));
    posicionar(servo, 3, 5);
    const magia = obter(ctx.conteudo.habilidades.get('projetil_fogo'));
    lancarProjetil(estado, servo, magia, 1, fonteDaHabilidade(servo, ctx, 0, magia), rival, eventos);
    definirGrupoDaComitiva(estado, dono, 'a');
    for (let i = 0; i < 50 && estado.projeteis.length; i++) {
      estado.tick++;
      moverProjeteis(estado, ctx, eventos, DT_MS);
    }
    const impactos = eventos.filter(e => e.t === 'impacto');
    expect(impactos).not.toContainEqual(expect.objectContaining({ alvoId: aliado.id }));
    expect(impactos).toContainEqual(expect.objectContaining({ alvoId: rival.id }));
  });

  it('entrar na party bloqueia o dano pendente mesmo sob encantamento', () => {
    const { ctx, estado, eventos, dono, aliado, rival } = cena();
    const origem = { id: rival.id, x: rival.x, y: rival.y };
    aplicarEfeito(estado, ctx, aliado, construirEfeito('enfeiticado', { duracaoMs: 4000 }), origem, null, eventos);
    expect(podeFerir(dono, aliado, ctx.modo)).toBe(false);
    aplicarEfeito(estado, ctx, aliado, construirEfeito('sangrando', { valor: 8, duracaoMs: 4000 }), origem, null, eventos);
    const ferida = obter(aliado.efeitos.find(f => f.tipo === 'sangrando'));
    const vida = aliado.hp;
    rival.grupo = 'a';
    estado.tick = ferida.proximoTick;
    processarEfeitos(estado, ctx, eventos);
    expect(aliado.hp).toBe(vida);
    rival.grupo = 'b';
    estado.tick = ferida.proximoTick;
    processarEfeitos(estado, ctx, eventos);
    expect(aliado.hp).toBeLessThan(vida);
  });

  it('a comitiva usa o grupo do dono no destino', () => {
    const { ctx, estado, eventos, dono, aliado, rival } = cena();
    expect(erguer(estado, ctx, dono, 'servo', null, eventos)).toBe(true);
    const comitiva = recolherComitiva(estado, dono.id);
    dono.grupo = 'b';
    soltarComitiva(estado, ctx, dono, comitiva, eventos);
    const servo = obter(estado.entidades.at(-1));
    expect(podeFerir(servo, rival, ctx.modo)).toBe(false);
    expect(podeFerir(servo, aliado, ctx.modo)).toBe(true);
  });
});
