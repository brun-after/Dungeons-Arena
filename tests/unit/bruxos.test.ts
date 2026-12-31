import { describe, expect, it } from 'vitest';
import { aplicarEfeito, multiplicadorCuraRecebida, multiplicadorDanoCausado, processarEfeitos } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { curarAoBater } from '../../src/combat/druida/garras';
import { gravarSelo, reducaoDoOcaso, SELO_DO_OCASO } from '../../src/combat/selo-do-ocaso';
import { processarCampos } from '../../src/combat/tatica';
import { clonarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import { criaturasDaDimensao } from '../../src/entities/criaturas/dimensoes';
import { chamarReforcos } from '../../src/entities/criaturas/reforcos';
import { posicionar } from '../../src/entities/entidade';
import { comecarPerseguicao, criarEstadoIa } from '../../src/entities/ia';
import { BRUXOS_FILO } from '../../src/render/vivos/filo/bruxos';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

const ctx = contextoDoCenario('mundo');
function cena(preset = 'bruxo_hiemalia') {
  const j = jogadorTipico(ctx, 'guerreiro', 100, 'j1', 4, 9);
  const e = inimigo(ctx, preset, 60, 'i1', 14, 9);
  const m = mundo(ctx, 982, [j, e]);
  const ia = e.ia = criarEstadoIa(m.estado, e, ctx.balance.ia);
  comecarPerseguicao(m.estado, ctx, e, ia, j.id, m.eventos);
  const pulso = () => { processarCampos(m.estado, ctx, m.eventos); processarEfeitos(m.estado, ctx, m.eventos); };
  return { j, e, m, ...m, pulso };
}

describe('Bruxos do Selo do Ocaso', () => {
  it.each([...ctx.conteudo.dimensoes.keys()])('uma espécie de reforço com modelo próprio em %s', dim => {
    const { bruxos, chefes, comuns } = criaturasDaDimensao(ctx.conteudo.presets, dim);
    const p = bruxos[0], chefe = chefes[0];
    if (!p || !chefe) throw Error(dim);
    expect(bruxos).toHaveLength(1);
    expect(comuns).toHaveLength(4);
    expect(p.habilidades).toEqual([SELO_DO_OCASO]);
    const modelo = BRUXOS_FILO[p.modelo]?.criar();
    expect(modelo?.grupo.getObjectByName('f_chapeu')).toBeDefined();
    expect(modelo?.grupo.getObjectByName('f_cajado')).toBeDefined();
    const { e, estado, eventos } = cena(chefe.id);
    const chamar = () => { chamarReforcos(estado, ctx, e, eventos); };
    const vivos = () => estado.entidades.filter(o => o.preset === p.id && o.hp > 0);
    chamar();
    estado.tick = e.criatura?.proximoReforco ?? 0;
    chamar();
    expect(vivos()).toHaveLength(1);
    for (const o of estado.entidades) if (o.criatura?.reforcoDoChefe) o.hp = 0;
    estado.tick = e.criatura?.proximoReforco ?? 0;
    chamar();
    expect(vivos()).toHaveLength(0);
    estado.tick = e.criatura?.proximoReforco ?? 0;
    chamar();
    expect(vivos()).toHaveLength(1);
  });

  it('conjura de longe pela IA real e grava a área uma única vez', () => {
    const { j, e, estado, m } = cena();
    m.rodar(ticksDe(3000), () => !!estado.camposTaticos?.length);
    const campos = estado.camposTaticos?.filter(c => c.habilidadeId === SELO_DO_OCASO);
    expect(campos).toHaveLength(1);
    expect(campos?.[0]).toMatchObject({ x: j.x, y: j.y, raio: 4, tipo: 'amaldicoado', elemento: 'trevas', donoId: e.id });
    m.rodar(3);
    expect(j.efeitos.find(f => f.tipo === 'maldicao_cura')?.pct).toBe(80);
  });

  it('fixa a mira no aviso, dando tempo de escapar antes do lançamento', () => {
    const { j, e, m, estado } = cena();
    m.rodar(ticksDe(1000), () => !!e.acao);
    expect(e.acao).toMatchObject({ habilidadeId: SELO_DO_OCASO, alvoX: 4, alvoY: 9 });
    posicionar(j, 4, 15);
    m.rodar(ticksDe(2000));
    expect(estado.camposTaticos?.[0]).toMatchObject({ x: 4, y: 9 });
    expect(multiplicadorCuraRecebida(j, estado.tick)).toBe(1);
  });

  it('permite interromper a conjuração antes de o selo tocar o chão', () => {
    const { j, e, m, estado, eventos } = cena();
    m.rodar(ticksDe(1000), () => !!e.acao);
    expect(e.acao?.habilidadeId).toBe(SELO_DO_OCASO);
    aplicarEfeito(estado, ctx, e, construirEfeito('atordoar', { duracaoMs: 2500 }), j, null, eventos);
    m.rodar(ticksDe(2000));
    expect(estado.camposTaticos ?? []).toHaveLength(0);
  });

  it('também reduz uma única vez a cura das garras', () => {
    const { e, estado, eventos, pulso } = cena();
    const d = jogadorTipico(ctx, 'aventureiro', 100, 'd', 5, 9);
    estado.entidades.push(d);
    d.hp = 1;
    curarAoBater(estado, ctx, d, 1000, eventos);
    const cheia = d.hp - 1;
    expect(cheia).toBeGreaterThan(0);
    d.hp = 1;
    gravarSelo(estado, e, d);
    pulso();
    curarAoBater(estado, ctx, d, 1000, eventos);
    expect(Math.abs(d.hp - 1 - cheia * 0.2)).toBeLessThan(1);
  });

  it('preserva a área sem o dono e usa o nível de cada vítima, sem reduzir dano ou mana', () => {
    const { j, e, estado, eventos, pulso } = cena();
    const aliado = jogadorTipico(ctx, 'mago', 50, 'j2', 8, 9);
    const longe = jogadorTipico(ctx, 'mago', 25, 'j3', 9, 9);
    const outro = inimigo(ctx, 'orc', 50, 'i2', 3, 9);
    estado.entidades.push(aliado, longe, outro);
    gravarSelo(estado, e, j);
    e.hp = 0;
    estado.entidades = estado.entidades.filter(x => x !== e);
    pulso();
    expect(reducaoDoOcaso(150)).toBe(80);
    expect(multiplicadorCuraRecebida(j, 0)).toBeCloseTo(0.2);
    expect(multiplicadorCuraRecebida(aliado, 0)).toBeCloseTo(0.6);
    expect(multiplicadorCuraRecebida(longe, 0)).toBe(1);
    expect(multiplicadorCuraRecebida(outro, 0)).toBe(1);
    expect(multiplicadorDanoCausado(j, 0)).toBe(1);
    j.hp = j.mana = 1;
    aplicarEfeito(estado, ctx, j, construirEfeito('cura', { valor: 100, duracaoMs: 0 }), aliado, null, eventos);
    aplicarEfeito(estado, ctx, j, construirEfeito('recuperar_recurso', { valor: 10, duracaoMs: 0 }), aliado, null, eventos);
    expect(j.hp).toBe(21);
    expect(j.mana).toBe(11);
    posicionar(longe, 4, 10);
    estado.tick++;
    pulso();
    expect(multiplicadorCuraRecebida(longe, estado.tick)).toBeCloseTo(0.8);
    expect(clonarEstado(estado).camposTaticos).toEqual(estado.camposTaticos);
  });

  it('dura exatamente 5 s mesmo fora da área e após matar o bruxo, depois rejeita selos por 2 s', () => {
    const { j, e, estado, eventos, pulso } = cena();
    gravarSelo(estado, e, j);
    pulso();
    posicionar(j, 10, 9);
    e.hp = 0;
    const b = inimigo(ctx, 'bruxo_ignarea', 10, 'outro');
    estado.tick = ticksDe(4000);
    gravarSelo(estado, b, j);
    pulso();
    const cura = (tick: number) => {
      estado.tick = tick;
      pulso();
      return multiplicadorCuraRecebida(j, estado.tick);
    };
    expect(cura(ticksDe(5000) - 1)).toBeCloseTo(0.2);
    expect(cura(ticksDe(5000))).toBe(1);
    expect(cura(ticksDe(7000) - 1)).toBe(1);
    expect(cura(ticksDe(7000))).toBeCloseTo(0.2);
    expect(eventos.filter(x => x.t === 'efeitoAplicado' && x.tipo === 'maldicao_cura')).toHaveLength(2);
  });
});
