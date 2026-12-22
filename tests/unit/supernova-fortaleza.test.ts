import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { processarCanais } from '../../src/combat/entrega/canal';
import { lancarEntrega } from '../../src/combat/entrega/lancar';
import { absorverFortaleza, iniciarFortaleza, processarFortaleza } from '../../src/combat/fusao/fortaleza';
import { iniciarFenomeno } from '../../src/combat/fusao/pulsar';
import { processarSupernovas } from '../../src/combat/fusao/supernova';
import { aplicarImpacto } from '../../src/combat/golpe';
import { lancarProjetil, moverProjeteis } from '../../src/combat/projeteis';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { ticksDe } from '../../src/core/tempo';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const supernova = 'f__projetil_fogo__rr_fogo__mm_filacterio_rachado';
const fortaleza = 'f__invocar_terra__muro_terra__rr_terra';
function obter<T>(v: T | undefined | null): T {
  if (v == null) throw Error('Dado de teste ausente');
  return v;
}

function cena() {
  const st = criarEstado({ semente: 3, faseId: ctx.fase.id });
  const ator = criarJogador(obter(ctx.conteudo.classes.get('mago')), 'm', 2, 5, ctx.balance);
  ator.olhando = 'E';
  ator.hp = ator.hpMax = 1000;
  st.entidades.push(ator);
  const inimigo = (id: string, x: number, y: number) => {
    const e = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), id, x, y, ctx.balance);
    e.hp = e.hpMax = 1000;
    st.entidades.push(e);
    return e;
  };
  const saida: EventoSimulacao[] = [];
  return { st, ator, inimigo, saida };
}

describe('Coração de Supernova', () => {
  it.each(['bobina_voltaica', 'mascara_partida', 'brasa_de_vidro', 'fragmento_portal'])('um lançamento com %s arma só um sol', material => {
    const { st, ator, inimigo, saida } = cena();
    const alvo = inimigo('alvo', 7, 5);
    ator.mana = ator.manaMax = 1000;
    const h = obter(resolverHabilidade(ctx, supernova + '__mm_' + material));
    const fonte = { ...fonteDaHabilidade(ator, ctx, 0, h), bonusAtributo: 20, d20Minimo: 20 };
    expect(lancarEntrega(st, ctx, ator, h, { acaoId: 17, fonte, hab: h }, ator, alvo, alvo, saida)).toBe(true);
    for (st.tick = 0; st.tick <= ticksDe(4500); st.tick++) {
      processarCanais(st, ctx, saida);
      processarSupernovas(st, ctx, saida);
      moverProjeteis(st, ctx, saida, DT_MS);
    }
    expect(saida.filter(e => e.t === 'projetilLancado').length).toBeGreaterThan(1);
    expect(saida.filter(e => e.t === 'extraordinaria' && e.fase === 'inicio')).toHaveLength(1);
    expect(saida.filter(e => e.t === 'extraordinaria' && e.fase === 'impacto')).toHaveLength(1);
    expect(st.supernovas).toBeUndefined();
  });

  it('uma colisão de um tiro perfurante fixa um único sol, com o dano da primeira vítima', () => {
    const { st, ator, inimigo, saida } = cena();
    const a = inimigo('a', 4, 5);
    const b = inimigo('b', 6, 5);
    const h = obter(resolverHabilidade(ctx, supernova));
    expect(h.extraordinaria).toBe('supernova');
    const fonte = { ...fonteDaHabilidade(ator, ctx, 0, h), bonusAtributo: 30, d20Minimo: 20 };
    expect(lancarEntrega(st, ctx, ator, h, { acaoId: 8, fonte, hab: h }, ator, b, b, saida)).toBe(true);
    obter(st.projeteis[0]).atravessa = true;
    moverProjeteis(st, ctx, saida, 800);
    const golpe = saida.find(e => e.t === 'impacto' && e.alvoId === a.id);
    if (golpe?.t !== 'impacto') throw Error('Faltou o primeiro impacto');
    expect(b.hp).toBeLessThan(b.hpMax);
    expect(st.supernovas).toEqual([{
      donoId: ator.id, acaoId: 8, x: 4, y: 5, dano: Math.round((golpe.danoEfetivo ?? 0) * .3), tick: ticksDe(1500),
    }]);
    expect(saida.filter(e => e.t === 'extraordinaria' && e.fase === 'inicio')).toHaveLength(1);
    const copia = clonarEstado(st);
    expect(copia.supernovas).toEqual(st.supernovas);
    expect(copia.supernovas?.[0]).not.toBe(st.supernovas?.[0]);
    posicionar(a, 10, 5);
    const hpA = a.hp, hpB = b.hp;
    st.tick = ticksDe(1500) - 1;
    processarSupernovas(st, ctx, saida);
    expect(b.hp).toBe(hpB);
    st.tick++;
    processarSupernovas(st, ctx, saida);
    processarSupernovas(st, ctx, saida);
    expect(st.supernovas).toBeUndefined();
    expect(a.hp).toBe(hpA);
    expect(b.hp).toBe(hpB - obter(copia.supernovas?.[0]).dano);
    expect(saida.filter(e => e.t === 'extraordinaria' && e.fase === 'impacto')).toHaveLength(1);
  });

  it('escolhe até três inimigos no círculo no instante da detonação, sem atingir aliados', () => {
    const { st, ator, inimigo, saida } = cena();
    const aliado = criarJogador(obter(ctx.conteudo.classes.get('mago')), 'aliado', 5, 6, ctx.balance);
    st.entidades.push(aliado);
    const canto = inimigo('canto', 7, 7);
    const quarto = inimigo('quarto', 7, 5);
    const perto = [inimigo('a', 5, 5), inimigo('b', 6, 5), inimigo('c', 5, 4)];
    st.supernovas = [{ donoId: ator.id, acaoId: 9, x: 5, y: 5, dano: 30, tick: 0 }];
    processarSupernovas(st, ctx, saida);
    for (const e of perto) expect(e.hp).toBe(e.hpMax - 30);
    for (const e of [ator, aliado, quarto, canto]) expect(e.hp).toBe(e.hpMax);
    expect(saida.some(e => e.t === 'impacto')).toBe(false);
    st.entidades = [ator, canto, quarto, aliado];
    st.supernovas = [{ donoId: ator.id, acaoId: 10, x: 5, y: 5, dano: 30, tick: 0 }];
    processarSupernovas(st, ctx, saida);
    expect(quarto.hp).toBe(quarto.hpMax - 30);
    expect(canto.hp).toBe(canto.hpMax);
  });
});

describe('Fortaleza Viva', () => {
  it('a guarda surge ao fixar a muralha, segue o conjurador e acaba aos quatro segundos', () => {
    const { st, ator, saida } = cena();
    const h = obter(resolverHabilidade(ctx, fortaleza));
    expect(h.extraordinaria).toBe('fortaleza');
    const mira = { x: 6, y: 5 };
    iniciarFenomeno(st, ctx, ator, h, { acaoId: 11, fonte: fonteDaHabilidade(ator, ctx, 0, h), hab: h }, null, mira, 6, saida);
    expect(ator.fortaleza).toBeUndefined();
    for (let i = 0; i < 6 && st.fases?.[0]; i++) {
      st.tick = st.fases[0].tick;
      processarAcoes(st, ctx, saida);
    }
    expect(ator.fortaleza).toMatchObject({ placas: 3, resistencia: 150, ateTick: st.tick + ticksDe(4000) });
    expect(clonarEstado(st).entidades[0]?.fortaleza).not.toBe(ator.fortaleza);
    posicionar(ator, 3, 4);
    st.tick += ticksDe(4000) - 1;
    processarFortaleza(st, ator, saida);
    expect(ator.fortaleza).toBeDefined();
    st.tick++;
    processarFortaleza(st, ator, saida);
    expect(ator.fortaleza).toBeUndefined();
    expect(saida).toContainEqual(expect.objectContaining({ t: 'extraordinaria', fase: 'fim', x: 3, y: 4 }));
    expect(st.camposTaticos?.some(c => c.tipo === 'muralha' && c.x === mira.x)).toBe(true);
  });

  it('considera a direção atual e o limite de 45 graus e gasta no máximo três placas', () => {
    const { st, ator, inimigo, saida } = cena();
    const fonte = inimigo('r', 6, 5);
    const h = obter(resolverHabilidade(ctx, 'projetil_fogo'));
    const p = obter(lancarProjetil(st, fonte, h, 1, fonteDaHabilidade(fonte, ctx, 0, h), ator, saida)[0]);
    iniciarFortaleza(st, ctx, ator, fortaleza, fonte, saida);
    const tiro = (dirX: number, dirY: number) => absorverFortaleza(st, ctx, ator, { ...p, dirX, dirY }, 10, saida);
    expect(tiro(0, 1)).toBe(10);
    expect(tiro(1, 0)).toBe(10);
    expect(tiro(-1, 1)).toBe(0);
    expect(ator.fortaleza).toMatchObject({ placas: 2, resistencia: 140 });
    ator.olhando = 'N';
    expect(tiro(-1, 0)).toBe(10);
    expect(tiro(0, 1)).toBe(0);
    expect(tiro(0, 1)).toBe(0);
    expect(tiro(0, 1)).toBe(10);
    expect(ator.fortaleza).toBeUndefined();
  });

  it('a placa detém o projétil inteiro e seus efeitos ou deixa passar apenas o dano excedente', () => {
    const { st, ator, inimigo, saida } = cena();
    const fonte = inimigo('r', 6, 5);
    const h = obter(resolverHabilidade(ctx, 'projetil_fogo'));
    const ataque = { ...fonteDaHabilidade(fonte, ctx, 0, h), bonusAtributo: 30, d20Minimo: 20 };
    lancarProjetil(st, fonte, h, 1, ataque, ator, saida);
    const sem = clonarEstado(st);
    moverProjeteis(sem, ctx, [], 800);
    const dano = ator.hp - obter(sem.entidades[0]).hp;
    expect(dano).toBeGreaterThan(3);
    iniciarFortaleza(st, ctx, ator, fortaleza, fonte, saida);
    const parcial = clonarEstado(st);
    obter(obter(parcial.entidades[0]).fortaleza).resistencia = 3;
    moverProjeteis(parcial, ctx, [], 800);
    expect(parcial.entidades[0]?.hp).toBe(ator.hp - dano + 3);
    expect(parcial.entidades[0]?.fortaleza).toBeUndefined();
    moverProjeteis(st, ctx, saida, 800);
    expect(st.projeteis).toHaveLength(0);
    expect(ator.hp).toBe(ator.hpMax);
    expect(ator.efeitos.some(e => e.tipo === 'queimando')).toBe(false);
    expect(saida).toContainEqual(expect.objectContaining({ t: 'projetilFim', interceptadoPor: ator.id, defesa: fortaleza }));
    for (const politicaImpacto of ['area', 'contato'] as const) {
      aplicarImpacto(st, ctx, ator, { acaoId: 2, fonte: ataque, hab: { ...h, politicaImpacto }, indice: 0 }, saida);
    }
    expect(ator.fortaleza?.placas).toBe(2);
    expect(ator.hp).toBeLessThan(ator.hpMax);
  });
});
