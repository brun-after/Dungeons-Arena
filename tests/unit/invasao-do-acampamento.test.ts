// 23/12/2026 (D-234): quem o selo barra não entra no acampamento por nenhum caminho (o salto, o teleporte, o puxão, a
// troca de lugar, o mergulho, o renascer), e quem já estava dentro quando a barreira se ergue é posto para fora.
import { describe, expect, it } from 'vitest';
import { iniciarAcao } from '../../src/combat/acao';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { vizinhasLivres } from '../../src/combat/efeitos-fluxo';
import { avancar, puxar, teleportar } from '../../src/combat/efeitos-instantaneos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { modoPorId } from '../../src/core/conteudo';
import type { ContextoSimulacao } from '../../src/core/contexto';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { comecarPerseguicao } from '../../src/entities/ia';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import type { Entidade } from '../../src/entities/entidade';
import { montarAcampamento } from '../../src/mundo/acampamento';
import type { AcampamentoDaFicha } from '../../src/mundo/acampamento-sala';
import { lerLugar, montarLugar } from '../../src/mundo/lugares';
import { MODO_MUNDO } from '../../src/mundo/sala-mundo';
import { defenderAcampamento } from '../../src/mundo/saques';
import type { Selo } from '../../src/mundo/selos';
import { diaDoCiclo } from '../../src/mundo/ciclo';
import { processarMortes } from '../../src/progression/morte';
import { passavel, tipoEm } from '../../src/world/fase';
import { emRefugio } from '../../src/world/refugio';
import { desnivel } from '../../src/world/relevo';
import { temTronco } from '../../src/world/troncos';
import { CONTEUDO } from '../apoio/fases';

/** Um campo aberto e plano, com o acampamento do jogador montado, só o selo de pé (o círculo do dia já gasto). */
function cena(selos: Selo[] = ['vigilia']) {
  const reino = CONTEUDO.reinos.get('reino_central');
  const lugar = reino && lerLugar(reino, 'regiao:campos_do_oeste');
  const classe = CONTEUDO.classes.get('mago');
  if (!reino || !lugar || !classe) throw new Error('cena');
  const m = montarLugar(CONTEUDO, reino, lugar, modoPorId(CONTEUDO, MODO_MUNDO));
  const ctx: ContextoSimulacao = m.ctx;
  const estado = m.estado;
  estado.entidades = [];
  estado.objetos = [];
  estado.respawns = [];
  const R = 9;
  const aberto = (x: number, y: number) => {
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (!passavel(ctx.fase, x + dx, y + dy) || tipoEm(ctx.fase, x + dx, y + dy) === 'agua' || temTronco(ctx.fase, x + dx, y + dy) || emRefugio(ctx.fase, x + dx, y + dy) || desnivel(ctx.fase, { x, y }, { x: x + dx, y: y + dy }) !== 0) return false;
    }
    return true;
  };
  let centro: { x: number; y: number } | null = null;
  for (let y = R + 1; y < ctx.fase.altura - R - 1 && !centro; y++) for (let x = R + 1; x < ctx.fase.largura - R - 1 && !centro; x++) if (aberto(x, y)) centro = { x, y };
  if (!centro) throw new Error('sem campo aberto');
  const eu = criarJogador(classe, 'p1', centro.x, centro.y, ctx.balance);
  if (eu.bolsa) eu.bolsa.personagemId = 'pers1';
  estado.entidades.push(eu);
  montarAcampamento(estado, ctx, eu, 'pers1', []);
  const fogo = estado.objetos.find((o) => o.tipo === 'fogueira');
  if (!fogo) throw new Error('sem fogueira');
  fogo.protecao = { circulo: false, selos, raio: 3 };
  const inimigo = (preset: string, dx: number, dy = 0, nivel = 9): Entidade => {
    const p = ctx.conteudo.presets.get(preset);
    if (!p) throw new Error(preset);
    const e = criarInimigo(p, `m${String(estado.entidades.length)}`, fogo.x + dx, fogo.y + dy, ctx.balance, { nivel });
    estado.entidades.push(e);
    return e;
  };
  const distancia = (e: Entidade) => Math.hypot(e.px - fogo.x, e.py - fogo.y);
  const ficha = (): AcampamentoDaFicha => ({
    regiao: 'campos_do_oeste', x: fogo.x, y: fogo.y, ateMs: 9e9, acesoAteMs: 0, dia: diaDoCiclo(1, ctx.balance.mundo.ciclo), circulo: 0,
    selos: selos.map((tipo) => ({ tipo, inicio: 0, ate: 8e9, vida: 60 })), caixa: { itens: [], ouro: 0 },
  });
  return { ctx, estado, eu, fogo, inimigo, distancia, ficha };
}

describe('o selo barra todos os caminhos para dentro do acampamento', () => {
  it('o salto do Saltafaísca de nível 9 para na barreira do selo de nível 15', () => {
    const { ctx, estado, eu, fogo, inimigo, distancia } = cena();
    Object.assign(eu, { x: fogo.x + 1, y: fogo.y, px: fogo.x + 1, py: fogo.y });
    const m = inimigo('duende_saltador', 5);
    const saida: EventoSimulacao[] = [];
    expect(iniciarAcao(estado, ctx, m, 'salto_do_duende', eu.id, saida), JSON.stringify(saida)).toBe(true);
    const hp = eu.hp;
    for (let i = 0; i < 40; i++) { estado.tick++; simular(estado, ctx, [], [], DT_MS); expect(distancia(m)).toBeGreaterThanOrEqual(3); }
    expect(eu.hp).toBe(hp);
  });

  it('o avanço, o teleporte e o puxão param fora; acima do nível do selo, entram', () => {
    const { ctx, estado, fogo, inimigo, distancia } = cena();
    const alvo = { x: fogo.x + 1, y: fogo.y };
    for (const mover of [
      (e: Entidade) => avancar(estado, ctx, e, alvo, 5),
      (e: Entidade) => teleportar(estado, ctx, e, alvo),
      (e: Entidade) => puxar(estado, ctx, e, { x: fogo.x, y: fogo.y }, 5),
    ]) {
      const fraco = inimigo('duende_saltador', 6);
      mover(fraco);
      expect(distancia(fraco)).toBeGreaterThanOrEqual(3);
      estado.entidades = estado.entidades.filter((e) => e !== fraco);
      const forte = inimigo('duende_saltador', 6, 0, 16);
      mover(forte);
      expect(distancia(forte)).toBeLessThan(3);
      estado.entidades = estado.entidades.filter((e) => e !== forte);
    }
  });

  it('o avanço não atravessa o acampamento para sair do outro lado', () => {
    const { ctx, estado, fogo, inimigo } = cena();
    const m = inimigo('duende_saltador', 5);
    avancar(estado, ctx, m, { x: fogo.x - 5, y: fogo.y }, 12);
    expect(m.px).toBeGreaterThanOrEqual(fogo.x + 3);
  });

  it('a troca de lugar não põe o monstro para dentro', () => {
    const { ctx, estado, eu, inimigo, distancia } = cena();
    const m = inimigo('duende_saltador', 5);
    aplicarEfeito(estado, ctx, m, construirEfeito('trocar_lugar'), { id: eu.id, x: eu.x, y: eu.y }, null, []);
    expect(distancia(m)).toBeGreaterThanOrEqual(3);
  });

  it('o mergulho e a cova escolhem só células de fora; as invocações do dono nascem dentro', () => {
    const { ctx, estado, eu, fogo, inimigo } = cena();
    const m = inimigo('duende_saltador', 6);
    const longe = (c: { x: number; y: number }) => Math.hypot(c.x - fogo.x, c.y - fogo.y);
    expect(vizinhasLivres(estado, ctx, m, { x: fogo.x, y: fogo.y })).toEqual([]);
    expect(vizinhasLivres(estado, ctx, m, { x: fogo.x + 2, y: fogo.y }).every((c) => longe(c) >= 3)).toBe(true);
    expect(vizinhasLivres(estado, ctx, eu, { x: fogo.x, y: fogo.y }).length).toBeGreaterThan(0);
  });

  it('a bola do Floquinho encostada na barreira não fere quem está do lado de dentro', () => {
    const { ctx, estado, eu, fogo, inimigo, distancia } = cena();
    Object.assign(eu, { x: fogo.x + 2, y: fogo.y, px: fogo.x + 2, py: fogo.y });
    const m = inimigo('floquinho', 7);
    const hp = eu.hp;
    simular(estado, ctx, [], [], DT_MS);
    if (!m.ia) throw new Error('ia');
    comecarPerseguicao(estado, ctx, m, m.ia, eu.id, []);
    let encostou = false;
    for (let i = 0; i < 200; i++) { estado.tick++; simular(estado, ctx, [], [], DT_MS); encostou ||= distancia(m) < 3.5; expect(distancia(m)).toBeGreaterThanOrEqual(3); }
    expect(encostou).toBe(true);
    expect(eu.hp).toBe(hp);
  });

  it('o monstro cuja origem ficou dentro espera para renascer', () => {
    const { ctx, estado, fogo } = cena();
    const pendente = { id: 'e1', preset: 'duende_saltador', x: fogo.x + 2, y: fogo.y, nivel: 9, geracao: 1, abates: 1, noTick: 0, habilidades: [] };
    estado.respawns = [pendente];
    processarMortes(estado, ctx, []);
    expect(estado.entidades.some((e) => e.id === 'e1')).toBe(false);
    expect(estado.respawns).toHaveLength(1);
    fogo.protecao = { circulo: false, selos: [], raio: 3 };
    processarMortes(estado, ctx, []);
    expect(estado.entidades.some((e) => e.id === 'e1')).toBe(true);
  });
});

describe('quem já estava dentro quando a barreira se ergue', () => {
  it('é posto para fora na conferência, e o forte demais para o selo fica', () => {
    const { ctx, estado, fogo, inimigo, distancia, ficha } = cena();
    const fraco = inimigo('duende_saltador', 1), forte = inimigo('duende_saltador', -1, 1, 16);
    const saida: EventoSimulacao[] = [];
    defenderAcampamento(estado, ctx, fogo, ficha(), 1, saida);
    expect(distancia(fraco)).toBeGreaterThanOrEqual(3);
    expect(distancia(forte)).toBeLessThan(3);
    expect(saida.some((ev) => ev.t === 'deslocado' && ev.id === fraco.id)).toBe(true);
  });

  it('sem defesa de pé, ninguém é posto para fora', () => {
    const { ctx, estado, fogo, inimigo, distancia, ficha } = cena([]);
    const m = inimigo('duende_saltador', 1);
    defenderAcampamento(estado, ctx, fogo, ficha(), 1);
    expect(distancia(m)).toBeLessThan(3);
  });
});
