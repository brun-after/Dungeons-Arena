import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { aplicarEfeito, processarEfeitos, sofrerDano } from '../../src/combat/efeitos';
import { causarDano } from '../../src/combat/efeitos-fluxo';
import { aplicarImpacto } from '../../src/combat/golpe';
import { explodirSeIsca } from '../../src/combat/invocacoes';
import { erguer, erguerEmprestado } from '../../src/combat/necromancia';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { lancarProjetil } from '../../src/combat/projeteis';
import { fonteDoProjetil } from '../../src/combat/projeteis-variacoes';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { placasRestantes, totalPlacas, vidaDaPlaca } from '../../src/entities/criaturas/placas-vida';
import { clonarEntidade } from '../../src/entities/entidade';
import { notasTaticas } from '../../src/ui/taticas-monstruario';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

function batalha(preset = 'orc', nivel = 100) {
  const ctx = contextoDoCenario('mundo');
  const j = jogadorTipico(ctx, 'necromante', 60);
  const e = inimigo(ctx, preset, nivel, 'alvo', 8, 9);
  e.hp = e.hpMax = 10000;
  const servo = inimigo(ctx, 'servo_ossuario', 60, 'servo', 7, 9);
  servo.equipe = j.equipe;
  servo.invocacao = { necromancia: 'servo', modo: 'front', donoId: j.id, expiraTick: 9999, dominado: false, comportamento: 'agressivo', avatar: false,
    golpesRestantes: 1, abates: 0, criadoTick: 0, nivelDominacao: 0 };
  const { estado, eventos } = mundo(ctx, 7, [j, servo, e]);
  return { ctx, estado, eventos, j, servo, e };
}

describe('Resistência das placas à horda do Necromante', () => {
  it('isola a autoria e os dados do servo nas cópias de combate', () => {
    const { servo } = batalha();
    const inv = servo.invocacao;
    if (!inv) throw Error('Faltou invocação');
    inv.posto = { x: 2, y: 3 };
    inv.magiasDoEco = ['flecha'];
    inv.perigoHorda = { x: 1, y: 2, raio: 2, inicio: 1, ate: 5 };
    const copia = clonarEntidade(servo).invocacao;
    expect(copia).toEqual(inv);
    expect(copia?.posto).not.toBe(inv.posto);
    expect(copia?.magiasDoEco).not.toBe(inv.magiasDoEco);
    expect(copia?.perigoHorda).not.toBe(inv.perigoHorda);
  });

  it.each(['orc', 'rei_goblin'])('%s recebe 30 na placa por 100, com a vida independente e integral', preset => {
    const { j, servo, e } = batalha(preset);
    const placa = vidaDaPlaca(e);
    expect(placa).toBe(2000);
    expect(sofrerDano(e, 100, 0, 1, undefined, servo)).toBe(30);
    expect(e.hp).toBe(10000);
    expect(sofrerDano(e, 100, 0, 1, undefined, servo, true)).toBe(100);
    expect(e.hp).toBe(9900);
    expect(vidaDaPlaca(e)).toBe(placa - 60);
    expect(sofrerDano(e, 100, 0, 1, undefined, j, true)).toBe(100);
    expect(vidaDaPlaca(e)).toBe(placa - 160);
    expect(e.hp).toBe(9800);
    e.criatura = { placasQuebradas: totalPlacas(e) };
    expect(sofrerDano(e, 100, 0, 1, undefined, servo)).toBe(100);
    expect(e.hp).toBe(9700);
  });

  it.each(['servo', 'reanimado', 'eco'] as const)('reduz o dano de %s da horda em ambas as funções', necromancia => {
    const { e, servo } = batalha();
    if (!servo.invocacao) throw Error('Faltou invocação');
    for (const modo of ['front', 'caster'] as const) {
      Object.assign(servo.invocacao, { necromancia, modo });
      expect(sofrerDano(e, 100, 0, 1, undefined, servo)).toBe(30);
    }
  });

  it.each([
    ['Flecha-âncora', { comportamento: 'torre' }],
    ['golem da Forja', { golem: 'fogo' }],
    ['construto', { tecno: 'peca' }],
    ['máquina', { tecno: 'maquina' }],
    ['reanimado emprestado pelo cajado', { necromancia: 'reanimado' }],
    ['isca', { comportamento: 'isca' }],
  ] as const)('%s mantém o dano integral na placa, inclusive após sair do mapa', (_, dados) => {
    const { j, servo, e, ctx, estado, eventos } = batalha();
    const inv = servo.invocacao;
    if (!inv) throw Error('Faltou invocação');
    delete inv.necromancia;
    delete inv.modo;
    Object.assign(inv, dados);
    expect(sofrerDano(e, 100, 0, 1, undefined, servo)).toBe(100);
    causarDano(estado, ctx, e, 100, servo.id, 'rastro_dano', eventos);
    expect(vidaDaPlaca(e)).toBe(1800);

    const hab = habilidadeDoAtor(ctx, j, j.ataqueBasico);
    if (!hab) throw Error('Faltou ataque');
    const fonte = { ...fonteDaHabilidade(servo, ctx, 0, hab), multDano: 1, d20Minimo: 20, bonusAtributo: 100, perfuraPlaca: true };
    const [p] = lancarProjetil(estado, servo, hab, 45, fonte, e, eventos);
    if (!p) throw Error('Faltou projétil');
    aplicarEfeito(estado, ctx, e, construirEfeito('queimando', { valor: 100, duracaoMs: 4000 }),
      { id: servo.id, x: 7, y: 9, perfuraPlaca: true }, null, eventos);
    const f = e.efeitos.find(x => x.tipo === 'queimando');
    if (!f) throw Error('Faltou queimadura');
    estado.entidades = [j, e];
    aplicarImpacto(estado, ctx, e, { fonte: fonteDoProjetil(estado, p), hab, indice: 0, acaoId: 45 }, eventos);
    const depois = e.hp;
    expect(depois).toBeLessThan(10000);
    expect(vidaDaPlaca(e)).toBe(1800 - (10000 - depois));
    estado.tick = f.proximoTick;
    processarEfeitos(estado, ctx, eventos);
    expect(e.hp).toBeLessThan(depois);
    expect(vidaDaPlaca(e)).toBe(1800 - (10000 - e.hp));
  });

  it('distingue o reanimado do Necromante do reanimado emprestado pelo cajado', () => {
    for (const classe of ['necromante', 'mago'] as const) {
      const { ctx, e } = batalha();
      const dono = jogadorTipico(ctx, classe, 60);
      const { estado, eventos } = mundo(ctx, 7, [dono, e]);
      const fonte = inimigo(ctx, 'orc', 60, 'abatido', 6, 9);
      const criado = classe === 'necromante'
        ? erguer(estado, ctx, dono, 'reanimado', fonte, eventos)
        : erguerEmprestado(estado, ctx, dono, fonte, 5000, eventos);
      expect(criado).toBe(true);
      const morto = estado.entidades.find(a => a.invocacao?.necromancia === 'reanimado');
      if (!morto) throw Error('Faltou o reanimado');
      expect(sofrerDano(e, 100, 0, 1, undefined, morto)).toBe(classe === 'necromante' ? 30 : 100);
    }
  });

  it.each(['orc', 'rei_goblin'])('o Monstruário restringe os 30%% de %s à horda', id => {
    const { ctx } = batalha();
    const preset = ctx.conteudo.presets.get(id);
    if (!preset) throw Error('Faltou o inimigo');
    expect(notasTaticas(preset, 100, false).sinais.join(' ')).toContain('30% do dano da horda do Necromante');
  });

  it('um comum sem placas recebe todo o dano', () => {
    const { e, servo } = batalha('orc', 49);
    expect(placasRestantes(e)).toBe(0);
    expect(sofrerDano(e, 100, 0, 1, undefined, servo)).toBe(100);
  });

  it('mantém as frações entre ataques pequenos e descarta o excesso ao quebrar', () => {
    const { e, servo } = batalha();
    for (let n = 0; n < 10; n++) sofrerDano(e, 1, 0, 1, undefined, servo);
    expect(vidaDaPlaca(e)).toBe(1997);
    e.criatura = { danoNaPlaca: 1980 };
    expect(sofrerDano(e, 100, 0, 1, undefined, servo, true)).toBe(100);
    expect(placasRestantes(e)).toBe(2);
    expect(vidaDaPlaca(e)).toBe(2000);
    expect(sofrerDano(e, 100, 1, 1, undefined, servo, true)).toBe(0);
    expect(e.hp).toBe(9900);
    expect(sofrerDano(e, 100, 60, 1, undefined, servo)).toBe(30);
  });

  it('o primeiro golpe sob posse perfura sem reduzir o dano ao corpo', () => {
    const { j, servo, e, ctx, estado, eventos } = batalha();
    j.posseId = servo.id;
    const h = habilidadeDoAtor(ctx, j, j.ataqueBasico);
    if (!h) throw Error('Faltou ataque');
    const fonte = { ...fonteDaHabilidade(servo, ctx, 0, h), d20Minimo: 20, multDano: 1, bonusAtributo: 100 };
    aplicarImpacto(estado, ctx, e, { fonte, hab: h, indice: 0, acaoId: 99 }, eventos);
    const corpo = 10000 - e.hp;
    expect(corpo).toBeGreaterThan(0);
    expect(e.criatura?.danoNaPlaca).toBeCloseTo(corpo * .3);
  });

  it('mantém a autoria do tiro após o servo sair do mapa', () => {
    const { j, servo, e, ctx, estado, eventos } = batalha();
    const hab = habilidadeDoAtor(ctx, j, j.ataqueBasico);
    if (!hab) throw Error('Faltou ataque');
    const fonte = { ...fonteDaHabilidade(servo, ctx, 0, hab), multDano: 1, d20Minimo: 20, bonusAtributo: 100, perfuraPlaca: true };
    const [p] = lancarProjetil(estado, servo, hab, 45, fonte, e, eventos);
    if (!p) throw Error('Faltou projétil');
    estado.entidades = [j, e];
    aplicarImpacto(estado, ctx, e, { fonte: fonteDoProjetil(estado, p), hab, indice: 0, acaoId: 45 }, eventos);
    expect(e.hp).toBeLessThan(10000);
    expect(e.criatura?.danoNaPlaca).toBeCloseTo((10000 - e.hp) * .3);
  });

  it('preserva a autoria da queimadura mesmo depois de expirar a invocação', () => {
    const { j, servo, e, ctx, estado, eventos } = batalha();
    aplicarEfeito(estado, ctx, e, construirEfeito('queimando', { valor: 100, duracaoMs: 4000 }),
      { id: servo.id, x: 7, y: 9, perfuraPlaca: true }, null, eventos);
    const f = e.efeitos.find(x => x.tipo === 'queimando');
    if (!f) throw Error('Faltou queimadura');
    estado.entidades = [j, e];
    estado.tick = f.proximoTick;
    processarEfeitos(estado, ctx, eventos);
    expect(e.hp).toBeLessThan(10000);
    expect(e.criatura?.danoNaPlaca).toBeCloseTo((10000 - e.hp) * .3);
  });

  it('separa o crédito do dono da origem de explosões e efeitos no chão', () => {
    const { j, servo, e, ctx, estado, eventos } = batalha();
    aplicarEfeito(estado, ctx, servo, construirEfeito('explodir_ao_cair', { valor: 100, duracaoMs: 2000 }),
      { id: j.id, x: j.x, y: j.y }, null, eventos);
    explodirSeIsca(estado, ctx, servo, eventos);
    expect(vidaDaPlaca(e)).toBe(1970);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'efeitoResultado', origemId: j.id, alvoId: e.id, dano: 30 }));
    causarDano(estado, ctx, e, 100, servo.id, 'rastro_dano', eventos);
    expect(vidaDaPlaca(e)).toBe(1940);
    causarDano(estado, ctx, e, 100, j.id, 'armadilha', eventos);
    expect(vidaDaPlaca(e)).toBe(1840);
  });
});
