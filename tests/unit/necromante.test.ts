import { consumirAtaque, retirarVida } from '../../src/combat/reserva-necromante';
import { contarInvocacoes, invocar, processarFluxo } from '../../src/combat/efeitos-fluxo';
import { agendarFase } from '../../src/combat/fases';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { describe, expect, it } from 'vitest';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import type { Entidade } from '../../src/entities/entidade';
import { chaveDoExercito, chaveServo, colherMorto, processarServosNecromantes } from '../../src/combat/necromancia';
import { processarMortes } from '../../src/progression/morte';
import { ticksDe } from '../../src/core/tempo';
import { aplicarEfeito, multiplicadorCuraRecebida, multiplicadorDanoCausado } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { habilidadeDoAtor, perfilPara } from '../../src/combat/perfil';
import { lerRegistro, MIGRACOES, VERSAO_SCHEMA } from '../../src/save/esquema';
import { lerIdItemBase } from '../../src/progression/gerar-item-base';
import { estadoPublico } from '../../src/arena/estado-publico';
import { GeradorDePatches, aplicarPatch } from '../../src/arena/patches';
import { recolherXp } from '../apoio/xp';
import { verificarInvariantes } from '../sim/harness';

function obter<T>(v: T | null | undefined): T { if (v == null) throw Error('ausente'); return v; }

it('a foice de Colheita atinge a frente e puxa uma célula, conservando o flanco de fora', () => {
  const { ctx, estado, j, npc, eventos } = cena();
  comKit(j, ['ceifa_de_almas']);
  const presa = npc('na-frente'), flanco = npc('no-flanco');
  flanco.y = flanco.py = j.y + 3;
  flanco.x = flanco.px = j.x;
  expect(iniciarAcao(estado, ctx, j, 'ceifa_de_almas', presa.id, eventos)).toBe(true);
  estado.tick = obter(j.acao).lancamentoTick;
  processarAcoes(estado, ctx, eventos);
  const golpes = eventos.filter(e => e.t === 'impacto' && e.habilidadeId === 'ceifa_de_almas');
  expect(golpes).toHaveLength(1);
  expect(golpes[0]).toMatchObject({ alvoId: presa.id });
  expect(presa.x).toBe(j.x + 1);
});
function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'cooperativo');
  const estado = criarEstado({ faseId: 'teste', semente: 9 });
  const j = criarJogador(obter(CONTEUDO.classes.get('necromante')), 'j', 5, 5, ctx.balance);
  j.equipe = 'grupo'; j.autoAtaque = false;
  estado.entidades.push(j);
  const eventos: EventoSimulacao[] = [];
  const passiva = () => { processarServosNecromantes(estado, ctx, eventos); };
  const meus = () => estado.entidades.filter((e) => e.hp > 0 && e.invocacao?.donoId === j.id);
  const servo = () => obter(meus().find((e) => e.invocacao?.necromancia === 'servo'));
  const npc = (id = 'n') => {
    const e = criarInimigo(obter(CONTEUDO.presets.get('goblin')), id, 7, 5, ctx.balance);
    e.equipe = 'monstros'; estado.entidades.push(e); return e;
  };
  const matar = (e: Entidade, por?: Entidade) => { e.hp = 0; e.participacao = por ? [{ id: por.id, tick: estado.tick }] : []; processarMortes(estado, ctx, eventos); recolherXp(estado, ctx); };
  const aplicar = (e: Entidade, tipo: Parameters<typeof construirEfeito>[0], campos: Parameters<typeof construirEfeito>[1] = {}) => { aplicarEfeito(estado, ctx, e, construirEfeito(tipo, campos), j, null, eventos); };
  return { ctx, estado, j, eventos, passiva, meus, servo, npc, matar, aplicar };
}

describe('Necromante: passiva e colheita', () => {
  it('nasce com um servo mesmo sem inimigos; não cria duplicatas nem exige skill equipada', () => {
    const c = cena(); c.j.habilidades = []; c.passiva(); c.passiva();
    expect(c.meus()).toHaveLength(1);
    expect(c.servo().xpBase).toBe(0);
    expect(c.servo().equipe).toBe(c.j.equipe);
    expect(c.servo().invocacao?.expiraTick).toBeGreaterThan(1_000_000);
  });
  it('a ficha de treino sem bolsa também mantém a passiva da classe', () => {
    const c = cena(); c.j.bolsa = null; c.passiva();
    expect(c.meus()).toHaveLength(1);
  });
  it('servo retorna após oito segundos da morte, e não enquanto o dono estiver morto', () => {
    const c = cena(); c.passiva(); c.estado.tick = 5000; c.matar(c.servo());
    c.passiva(); expect(c.meus()).toHaveLength(0);
    c.estado.tick += ticksDe(8000) - 1; c.passiva(); expect(c.meus()).toHaveLength(0);
    c.estado.tick++; c.j.hp = 0; c.passiva(); expect(c.meus()).toHaveLength(0);
    c.j.hp = 1; c.passiva(); expect(c.meus()).toHaveLength(1);
    expect(c.estado.recargas[chaveServo(c.j.id)]).toBe(c.estado.tick);
  });
  it('abates próprios e dos mortos geram reanimados com aparência do inimigo e XP para o dono', () => {
    const c = cena(); c.passiva();
    c.matar(c.npc('a'), c.j);
    expect(c.meus()).toHaveLength(2);
    const a = obter(c.meus().find((e) => e.invocacao?.necromancia === 'reanimado'));
    expect(a.invocacao?.modeloOriginal).toBe('fagulheiro');
    expect(a.invocacao?.expiraTick).toBe(Number.MAX_SAFE_INTEGER);
    const xp = c.j.xp; c.matar(c.npc('b'), c.servo());
    expect(c.meus()).toHaveLength(3); expect(c.j.xp).toBeGreaterThan(xp);
    c.matar(a, c.j); expect(c.meus()).toHaveLength(2);
  });
  it('máximo de dez mortos (marco 22), com espaço reservado ao servo; sem abates distantes ou de outros', () => {
    const c = cena(); c.passiva();
    for (let i = 0; i < 14; i++) c.matar(c.npc(String(i)), c.j);
    expect(c.meus()).toHaveLength(10);
    c.matar(c.servo()); c.matar(c.npc('extra'), c.j); expect(c.meus()).toHaveLength(9);
    c.estado.tick += ticksDe(8000); c.passiva(); expect(c.meus()).toHaveLength(10);
    const d = cena(); const longe = d.npc(); longe.x = 30; d.matar(longe, d.j);
    expect(d.meus()).toHaveLength(0);
    d.matar(d.npc('outro')); expect(d.meus()).toHaveLength(0);
  });
  it('aliado deixa eco com modelo e equipamento, e revive como personagem independente', () => {
    const c = cena(); c.passiva();
    const aliado = criarJogador(obter(CONTEUDO.classes.get('mago')), 'aliado', 6, 5, c.ctx.balance);
    aliado.equipe = c.j.equipe; c.estado.entidades.push(aliado);
    c.matar(aliado);
    const eco = obter(c.meus().find((e) => e.invocacao?.necromancia === 'eco'));
    expect(eco.invocacao?.modeloOriginal).toBe('mago'); expect(eco.bolsa).toBeNull();
    expect(aliado.morto).toBe(true); expect(aliado.invocacao).toBeNull();
    c.estado.tick = aliado.reviverEmTick; processarMortes(c.estado, c.ctx, c.eventos);
    expect(aliado.morto).toBe(false); expect(aliado.hp).toBeGreaterThan(0);
    expect(c.meus()).toContain(eco);
    c.matar(aliado); expect(c.meus().filter((e) => e.invocacao?.necromancia === 'eco')).toHaveLength(1);
  });
  it('morte de invocações não gera novos mortos nem ecos em cascata', () => {
    const c = cena(); c.passiva(); const servo = c.servo(); c.matar(servo, c.j);
    colherMorto(c.estado, c.ctx, servo, c.j, c.eventos);
    expect(c.meus()).toHaveLength(0);
  });
  it('15/11/2026 (D-179): os necromantes roubam os mortos uns dos outros', () => {
    const c = cena();
    const boss = criarInimigo(obter(CONTEUDO.presets.get('necromante_ancestral')), 'boss', 9, 5, c.ctx.balance);
    boss.equipe = 'monstros'; c.estado.entidades.push(boss);
    const lacaio = criarInimigo(obter(CONTEUDO.presets.get('cavaleiro_profano')), 'l', 7, 5, c.ctx.balance);
    lacaio.equipe = 'monstros';
    lacaio.invocacao = { donoId: 'boss', expiraTick: 1e9, dominado: false, exercitoBoss: true } as Entidade['invocacao'];
    c.estado.entidades.push(lacaio);
    // O Necromante que abate o morto do necromante inimigo o ergue para si.
    c.matar(lacaio, c.j);
    expect(c.meus().filter((e) => e.invocacao?.necromancia === 'reanimado')).toHaveLength(1);
    // O necromante inimigo que abate um morto do jogador adianta a próxima invocação do exército.
    c.passiva();
    c.estado.recargas[chaveDoExercito('boss')] = c.estado.tick + 1000;
    c.matar(c.servo(), boss);
    expect(c.estado.recargas[chaveDoExercito('boss')]).toBe(c.estado.tick);
  });
  it('uma morte não cria cópias para dois Necromantes e dono morto não reanima abates', () => {
    const c = cena();
    const outro = criarJogador(obter(CONTEUDO.classes.get('necromante')), 'outro', 4, 5, c.ctx.balance);
    outro.equipe = c.j.equipe; c.estado.entidades.push(outro);
    const aliado = criarJogador(obter(CONTEUDO.classes.get('mago')), 'aliado', 5, 6, c.ctx.balance);
    aliado.equipe = c.j.equipe; c.estado.entidades.push(aliado); c.matar(aliado);
    expect(c.estado.entidades.filter((e) => e.invocacao?.necromancia === 'eco')).toHaveLength(1);
    c.j.hp = 0; c.matar(c.npc('fim'), c.j);
    expect(c.estado.entidades.some((e) => e.invocacao?.necromancia === 'reanimado')).toBe(false);
  });
  it('dominação existente transforma o original sem gerar reanimado duplicado', () => {
    const c = cena(); c.passiva(); const n = c.npc();
    c.aplicar(n, 'dominar_ao_matar', { duracaoMs: 8000 }); c.matar(n, c.j);
    expect(n.invocacao?.dominado).toBe(true);
    expect(c.meus().some((e) => e.invocacao?.necromancia === 'reanimado')).toBe(false);
  });
});

describe('rituais, combos e Trevas', () => {
  it('Dízimo transfere vida real, não drena jogador nem invocação alheia e respeita redução de cura', () => {
    const c = cena(); c.passiva(); c.j.hp -= 30;
    const s = c.servo(), antes = s.hp, vida = c.j.hp;
    c.aplicar(c.j, 'envenenado', { pct: 50, valor: 0, duracaoMs: 5000 });
    c.aplicar(c.j, 'drenar_invocacao', { valor: 18 });
    expect(s.hp).toBe(antes - 18); expect(c.j.hp).toBe(vida + 9);
    c.j.hp = c.j.hpMax; c.aplicar(c.j, 'drenar_invocacao', { valor: 18 }); expect(s.hp).toBe(antes - 18);
    s.invocacao = { ...obter(s.invocacao), donoId: 'outro' }; c.j.hp -= 10;
    c.aplicar(c.j, 'drenar_invocacao', { valor: 18 }); expect(c.j.hp).toBe(c.j.hpMax - 10);
  });
  it('sem morto ao alcance, o Dízimo ergue o servo caído, mesmo com a vida cheia, e libera o retorno dele', () => {
    const c = cena(); c.passiva(); c.matar(c.servo());
    expect(c.meus()).toHaveLength(0);
    expect(c.estado.recargas[chaveServo(c.j.id)]).toBeGreaterThan(c.estado.tick);
    c.aplicar(c.j, 'drenar_invocacao', { valor: 18 });
    expect(c.servo().invocacao?.necromancia).toBe('servo');
    expect(c.estado.recargas[chaveServo(c.j.id)]).toBeLessThanOrEqual(c.estado.tick);
    expect(c.j.hp).toBe(c.j.hpMax);
  });
  it('com o servo vivo mas longe, o Dízimo ergue um reanimado', () => {
    const c = cena(); c.passiva();
    const s = c.servo(); s.x = 13;
    c.aplicar(c.j, 'drenar_invocacao', { valor: 18 });
    expect(c.meus().map((e) => e.invocacao?.necromancia).sort()).toEqual(['reanimado', 'servo']);
  });
  it('o morto além da distância de retorno volta para o lado do Necromante', () => {
    const c = cena(); c.passiva();
    const s = c.servo(); s.x = 5 + c.ctx.balance.necromancia.distanciaRetorno; s.y = 5;
    c.passiva();
    expect(s.x).toBe(5 + c.ctx.balance.necromancia.distanciaRetorno);
    s.x = 5 + c.ctx.balance.necromancia.distanciaRetorno + 1;
    c.passiva();
    expect(Math.max(Math.abs(s.x - c.j.x), Math.abs(s.y - c.j.y))).toBeLessThanOrEqual(2);
    expect(c.eventos.filter((e) => e.t === 'invocacaoRetornou')).toEqual([expect.objectContaining({ id: s.id, donoId: c.j.id })]);
  });
  it('conjuração real do Dízimo pode consumir um servo e arma seu retorno', () => {
    const c = cena(); c.passiva(); c.servo().hp = 4; c.j.hp -= 20;
    c.aplicar(c.j, 'drenar_invocacao', { valor: 18 });
    processarMortes(c.estado, c.ctx, c.eventos);
    expect(c.meus()).toHaveLength(0); expect(c.estado.recargas[chaveServo(c.j.id)]).toBe(c.estado.tick + ticksDe(8000));
  });
  // Marco 40 (13/11/2026, D-163): os combos do kit de antes (Sepultura aberta e Tributo da legião) saíram com os
  // combos feitos só de skills de uma classe; os assinados do Necromante estão em combos-papel.test.ts.
  it('Trevas unifica Sombra, preserva Eclipse e aplica Definhando com afinidade da classe', () => {
    const c = cena(); expect(CONTEUDO.elementos.has('trevas')).toBe(true);
    expect([...CONTEUDO.elementos.keys()]).not.toContain('sombra');
    expect(obter(CONTEUDO.habilidades.get('punhal_das_sombras')).elemento).toBe('trevas');
    expect(obter(CONTEUDO.interacoes.sinergias.find((s) => s.id === 'eclipse')).elemento).toBe('trevas');
    const h = obter(resolverHabilidade(c.ctx, 'dardo_funesto'));
    expect(perfilPara(c.ctx, c.j, h)).toMatchObject({ danoPct: -65, custoPct: -20 });
    c.aplicar(c.j, 'definhando', { pct: 20, duracaoMs: 4000 });
    expect(multiplicadorDanoCausado(c.j, 0)).toBe(0.8); expect(multiplicadorCuraRecebida(c.j, 0)).toBe(0.8);
  });
  it.each([17, 18])('save v%i migra para Trevas sem reativar enxames concluídos', (versaoSchema) => {
    const c = cena();
    const estado = { ...c.estado, entidades: [{ ...c.j, aparencia: { elementoArma: 'sombra' } }] };
    const faseRef = { tipo: 'gerada', id: 'gerada-1', numero: 1, params: {
      id: 'gerada-1', nome: 'Profundezas', semente: 41, salas: 12, nivelInimigos: 5, matizGraus: 28,
      largura: 60, altura: 40, ambientesVivos: true, eventos: [], enxameConcluido: true,
    } };
    const lido = lerRegistro({ versaoSchema, slot: 1, faseRef, estado,
      fasesVisitadas: { 'oficial:fase-02': estado }, referenciasFases: { 'gerada:gerada-1': faseRef }, certificado: null });
    expect(lido.ok).toBe(true);
    if (!lido.ok) return;
    expect(lido.registro.versaoSchema).toBe(VERSAO_SCHEMA);
    expect(lido.registro.estado.entidades[0]?.aparencia?.elementoArma).toBe('trevas');
    expect(lido.registro.fasesVisitadas['oficial:fase-02']?.entidades[0]?.aparencia?.elementoArma).toBe('trevas');
    expect(lido.registro.faseRef).toEqual(faseRef);
    expect(lido.registro.referenciasFases?.['gerada:gerada-1']).toEqual(faseRef);
  });

  it('saves/patches conservam mortos e a migração converte o elemento antigo sem trocar IDs', () => {
    const c = cena(); c.passiva(); c.matar(c.npc(), c.j);
    const clone = clonarEstado(c.estado); expect(clone.entidades).toEqual(c.estado.entidades);
    const gerador = new GeradorDePatches();
    const publico = estadoPublico(c.estado); gerador.gerar(publico);
    obter(c.meus()[0]).hp--; const novo = estadoPublico(c.estado);
    expect(aplicarPatch(publico, obter(gerador.gerar(novo)))).toEqual(novo);
    const antigo = { estado: { entidades: [{ aparencia: { elementoArma: 'sombra' } }] }, fasesVisitadas: { a: { fonte: { elemento: 'sombra' } } }, itemId: 'ib_cajado_comum_sombra_1_1', certificado: { dados: { elemento: 'sombra' }, assinatura: 'preservada' } };
    const migrado = obter(MIGRACOES[18])(antigo);
    expect(JSON.stringify(migrado)).toContain('"elementoArma":"trevas"'); expect(JSON.stringify(migrado)).toContain('"elemento":"trevas"');
    expect(migrado.itemId).toBe(antigo.itemId);
    expect(migrado.certificado).toEqual(antigo.certificado);
    expect(lerIdItemBase(antigo.itemId)?.elemento).toBe('trevas'); expect(VERSAO_SCHEMA).toBe(36);
    expect(CONTEUDO.itens.get(antigo.itemId)).toMatchObject({ id: antigo.itemId, elemento: 'trevas' });
  });
});


describe('Reservas dos mortos (01/11/2026)', () => {
  it('não expira com o tempo e conserva reservas no clone', () => {
    const c = cena(); c.passiva(); c.matar(c.npc(), c.j);
    c.estado.tick += ticksDe(120000);
    processarFluxo(c.estado, c.ctx, () => {});
    expect(c.meus()).toHaveLength(2);
    const copia = clonarEstado(c.estado);
    const m = c.servo();
    expect(copia.entidades.find(e => e.id === m.id)?.invocacao).toEqual(m.invocacao);
  });
  it('conta ações, não dano nem alvos, e bloqueia o ataque excedente', () => {
    const c = cena(); c.passiva(); const m = c.servo(); const alvo = c.npc();
    obter(m.invocacao).ataquesRestantes = 2;
    expect(consumirAtaque(m, 1)).toBe(true);
    retirarVida(alvo, 1);
    expect(consumirAtaque(m, 1)).toBe(true);
    expect(m.invocacao?.ataquesRestantes).toBe(1);
    expect(consumirAtaque(m, 2)).toBe(true);
    expect(consumirAtaque(m, 3)).toBe(false);
    processarFluxo(c.estado, c.ctx, () => {});
    expect(m.hp).toBe(0);
  });
  it('cura não renova resistência, e dano zero não gasta', () => {
    const c = cena(); c.passiva(); const m = c.servo(); const inv = obter(m.invocacao);
    const total = obter(inv.resistenciaRestante);
    retirarVida(m, 0); expect(inv.resistenciaRestante).toBe(total);
    retirarVida(m, total - 1); m.hp = m.hpMax;
    expect(inv.resistenciaRestante).toBe(1);
    expect(retirarVida(m, 100)).toBe(1); expect(m.hp).toBe(0);
  });
  it('Sabedoria aumenta resistência sem aumentar orçamento ofensivo', () => {
    const a = cena(); a.passiva(); const b = cena(); b.j.atributos.sabedoria += 50; b.passiva();
    expect(b.servo().hpMax).toBeGreaterThan(a.servo().hpMax);
    expect(b.servo().invocacao?.ataquesTotal).toBe(a.servo().invocacao?.ataquesTotal);
  });
});


describe('reforços temporários do Necromante', () => {
  function horda(n = 10) {
    const c = cena();
    c.passiva();
    for (let i = 1; i < n; i++) c.matar(c.npc(`alvo${i}`), c.j);
    expect(c.meus()).toHaveLength(n);
    return c;
  }

  it.each([9, 10])('Erguer mortos com %i vivos preenche as vagas e só o excedente expira', (n) => {
    const c = horda(n);
    const anteriores = c.meus();
    comKit(c.j, ['levante_profano']);
    const efeito = obter(habilidadeDoAtor(c.ctx, c.j, 'levante_profano', c.estado.tick)?.efeitos.find(ef => ef.tipo === 'invocar_temporario'));
    expect(iniciarAcao(c.estado, c.ctx, c.j, 'levante_profano', undefined, c.eventos)).toBe(true);
    for (let i = 0; i < ticksDe(3000); i++) simular(c.estado, c.ctx, [], c.eventos, DT_MS);
    const extras = c.meus().filter(e => e.invocacao?.extra);
    expect(c.meus()).toHaveLength(n + 2);
    expect(contarInvocacoes(c.estado, c.j.id)).toBe(10);
    expect(extras).toHaveLength(n + 2 - 10);
    expect(verificarInvariantes(c.estado, c.ctx)).toEqual([]);
    for (const e of extras) {
      const inv = obter(e.invocacao);
      expect(inv.expiraTick).toBe(inv.criadoTick + ticksDe(efeito.duracaoMs));
      expect(inv.ataquesRestantes).toBeGreaterThan(0);
      expect(inv.resistenciaRestante).toBeGreaterThan(0);
    }
    c.estado.tick = obter(extras[0]?.invocacao).expiraTick;
    processarFluxo(c.estado, c.ctx, () => {});
    expect(c.meus()).toHaveLength(10);
    expect(c.meus()).toEqual(expect.arrayContaining(anteriores));
    expect(c.meus().every(e => e.invocacao?.expiraTick === Number.MAX_SAFE_INTEGER)).toBe(true);
  });

  it.each([
    ['ult_portao_dos_lamentos_1', 2, 10000],
    ['ult_guarda_de_ossos_1', 2, 10000],
    ['ult_legiao_sepulcral_1', 4, 12000],
    ['ult_seara_dos_mortos_1', 3, 10000],
    ['ult_cripta_1', 2, 10000],
    ['ult_cemiterio_desperto_2', 2, 10000],
  ] as const)('a fase %s soma reforços à horda cheia pelo prazo da ultimate', (id, quantidade, duracaoMs) => {
    const c = horda();
    const anteriores = c.meus();
    agendarFase(c.estado, c.j, id, null, 500);
    c.estado.tick += ticksDe(500);
    processarAcoes(c.estado, c.ctx, c.eventos);
    c.estado.tick += ticksDe(duracaoMs) - 1;
    processarFluxo(c.estado, c.ctx, () => {});
    expect(c.meus().filter(e => e.invocacao?.extra)).toHaveLength(quantidade);
    expect(contarInvocacoes(c.estado, c.j.id)).toBe(10);
    c.estado.tick++;
    processarFluxo(c.estado, c.ctx, () => {});
    expect(c.meus()).toEqual(anteriores);
  });

  it('reserva a vaga do servo caído e não prorroga os reforços quando o servo volta', () => {
    const c = horda();
    c.matar(c.servo());
    const efeito = construirEfeito('invocar_temporario', { ref: 'esqueleto_profano', valor: 2, duracaoMs: 12000 });
    invocar(c.estado, c.ctx, c.j, efeito, c.eventos);
    expect(contarInvocacoes(c.estado, c.j.id)).toBe(9);
    c.estado.tick += ticksDe(8000);
    c.passiva();
    expect(c.meus()).toHaveLength(12);
    expect(c.servo().invocacao?.expiraTick).toBe(Number.MAX_SAFE_INTEGER);
    c.estado.tick += ticksDe(4000);
    processarFluxo(c.estado, c.ctx, () => {});
    expect(c.meus()).toHaveLength(10);
  });

  it('o próximo abate repõe a vaga normal, sem renovar o prazo de reforços de lançamentos diferentes', () => {
    const c = horda();
    const efeito = construirEfeito('invocar_temporario', { ref: 'esqueleto_profano', valor: 1, duracaoMs: 6000 });
    invocar(c.estado, c.ctx, c.j, efeito, c.eventos);
    c.estado.tick += ticksDe(2000);
    invocar(c.estado, c.ctx, c.j, efeito, c.eventos);
    c.matar(obter(c.meus().find(e => e.invocacao?.necromancia === 'reanimado' && !e.invocacao.extra)));
    c.matar(c.npc('novo'), c.j);
    expect(c.meus()).toHaveLength(12);
    expect(contarInvocacoes(c.estado, c.j.id)).toBe(10);
    for (const [ms, n] of [[4000, 11], [2000, 10]] as const) {
      c.estado.tick += ticksDe(ms);
      processarFluxo(c.estado, c.ctx, () => {});
      expect(c.meus()).toHaveLength(n);
    }
  });

  it('respeita o teto de NPCs da sala antes de gastar mana', () => {
    const c = horda();
    const ctx = { ...c.ctx, modo: { ...c.ctx.modo, limites: { ...c.ctx.modo.limites, npcs: 11 } } };
    comKit(c.j, ['levante_profano']);
    const mana = c.j.mana;
    expect(iniciarAcao(c.estado, ctx, c.j, 'levante_profano', undefined, c.eventos)).toBe(false);
    expect(c.j.mana).toBe(mana);
    expect(c.meus()).toHaveLength(10);
  });
});


it('o lançamento real gasta o último ataque e só depois o servo desaparece', () => {
  const c = cena(); c.passiva(); const m = c.servo(); const alvo = c.npc();
  Object.assign(alvo, { x: m.x + 1, y: m.y, px: m.x + 1, py: m.y, hp: 10000, hpMax: 10000 });
  obter(m.invocacao).ataquesRestantes = 1;
  expect(iniciarAcao(c.estado, c.ctx, m, m.ataqueBasico, alvo.id, c.eventos)).toBe(true);
  expect(m.invocacao?.ataquesRestantes).toBe(1);
  c.estado.tick = obter(m.acao).lancamentoTick;
  processarAcoes(c.estado, c.ctx, c.eventos);
  expect(m.invocacao?.ataquesRestantes).toBe(0);
  expect(c.eventos.some(e => e.t === 'impacto' && e.fonteId === m.id)).toBe(true);
  processarFluxo(c.estado, c.ctx, () => {});
  processarMortes(c.estado, c.ctx, c.eventos);
  expect(c.estado.recargas[chaveServo(c.j.id)]).toBe(c.estado.tick + ticksDe(8000));
});
