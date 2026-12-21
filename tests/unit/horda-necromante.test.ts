import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { fonteDaHabilidade, iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { invocar } from '../../src/combat/efeitos-fluxo';
import { rampaDeInvocacao } from '../../src/combat/invocacoes';
import { magiasDaHorda, nivelDaHorda, poderDaHorda } from '../../src/combat/magias-horda';
import { erguer, processarServosNecromantes } from '../../src/combat/necromancia';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { moverProjeteis } from '../../src/combat/projeteis';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { aleatorio, clonarRng } from '../../src/core/rng';
import { simular } from '../../src/core/simulacao';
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
  it('sorteia pelo PRNG uma vez por entrada, inclusive no servo e nos reforços extras', () => {
    const { ctx, estado, eventos, j } = cena();
    const rng = clonarRng(estado.rng);
    processarServosNecromantes(estado, ctx, eventos);
    invocar(estado, ctx, j, construirEfeito('invocar_temporario', { ref: 'esqueleto_profano', valor: 10, duracaoMs: 12000 }), eventos);
    const novos = estado.entidades.slice(2);
    expect(novos).toHaveLength(11);
    expect(novos.at(-1)?.invocacao?.extra).toBe(true);
    const sorteados = novos.map(() => aleatorio(rng) < 0.5 ? 'front' : 'caster');
    expect(new Set(sorteados).size).toBe(2);
    processarServosNecromantes(estado, ctx, eventos);
    expect(novos.map(e => e.invocacao?.modo)).toEqual(sorteados);
    expect(estado.rng).toEqual(rng);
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
    expect(inv).toEqual({ ...antes, modo: 'caster' });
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
  it('quatro reforços usam o poder do dono sem reduzir o dano dos dez regulares', () => {
    const { ctx, estado, j, morto, fonte, eventos } = cena();
    processarServosNecromantes(estado, ctx, eventos);
    for (let i = 0; i < 8; i++) expect(erguer(estado, ctx, j, 'reanimado', fonte, eventos)).toBe(true);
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
      expect(extra.invocacao?.exercito).toBe(14);
      for (const caster of [false, true]) expect(rampaDeInvocacao(extra, estado.tick, ctx, caster)).toBeLessThan(dano(caster));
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

  it('aplica 10% uma vez, com bônus limitado de INT, e reduz o excesso sem mudar a rampa Front', () => {
    const { ctx, morto, j, inv } = cena();
    inv.exercito = 10;
    expect(rampaDeInvocacao(morto, 0, ctx, true)).toBeCloseTo(0.10);
    expect(rampaDeInvocacao(morto, 0, ctx)).toBeCloseTo(0.75 * 10 ** -0.8);
    inv.exercito = 14;
    expect(rampaDeInvocacao(morto, 0, ctx, true)).toBeLessThan(0.10);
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
