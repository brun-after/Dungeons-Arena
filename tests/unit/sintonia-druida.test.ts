// Marco 61 (12/12/2026, D-223): a sintonia do Druida (no lugar da do falcão do Aventureiro): a geral de tecla muda o que
// a forma faz. Fogo queima na entrada, sombra dá o crítico ao golpe de fera depois de uma pausa e sagrado leva a cura das
// garras aos aliados perto.
import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { criticoDaFera, curaDasGarrasEmVolta } from '../../src/combat/druida/sintonia';
import { lerComando } from '../../src/arena/protocolo';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome = 'valor'): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function cena(geral: string) {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get('aventureiro')), 'j', 3, 5, ctx.balance);
  j.autoAtaque = false;
  const bolsa = obter(j.bolsa);
  bolsa.conhecidas.push({ id: geral, rank: 1, caminhos: [] });
  bolsa.barra[2] = geral;
  j.habilidades = bolsa.barra.filter((id): id is string => id !== null);
  const b = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b', 4, 5, ctx.balance);
  b.hp = b.hpMax = 5000;
  estado.entidades.push(j, b);
  const eventos: EventoSimulacao[] = [];
  const tick = (cmd?: Parameters<typeof lerComando>[0]) => {
    simular(estado, ctx, cmd ? [{ tick: estado.tick, entidadeId: 'j', cmd: obter(lerComando(cmd)) }] : [], eventos, DT_MS);
  };
  return { ctx, estado, j, b, eventos, tick };
}

describe('sintonia do Druida (D-223)', () => {
  it('fogo: a entrada da forma queima o alvo', () => {
    const c = cena('bola_de_fogo');
    c.tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    for (let i = 0; i < 30; i++) c.tick();
    expect(c.b.efeitos.some((f) => f.tipo === 'queimando')).toBe(true);
  });

  it('sem a geral de fogo, a entrada não queima', () => {
    const c = cena('curar');
    c.tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    for (let i = 0; i < 30; i++) c.tick();
    expect(c.b.efeitos.some((f) => f.tipo === 'queimando')).toBe(false);
  });

  it('sombra: o golpe de fera depois de uma pausa sai com o d20 mínimo; logo em seguida, não', () => {
    const c = cena('troca_sombria');
    c.j.formaCorpo = 'lobo';
    const golpe = obter(c.ctx.conteudo.habilidades.get('fera_lobo_1'));
    const fonte = fonteDaHabilidade(c.j, c.ctx, 0, golpe);
    expect(criticoDaFera(c.ctx, c.j, golpe, fonte, 1000).d20Minimo).toBe(16);
    expect(criticoDaFera(c.ctx, c.j, golpe, fonte, 1001).d20Minimo).toBeUndefined();
  });

  it('sagrado: a cura das garras também cura o aliado perto', () => {
    const c = cena('chuva_de_estrelas');
    const aliado = criarJogador(obter(CONTEUDO.classes.get('mago')), 'a', 3, 6, c.ctx.balance);
    aliado.equipe = c.j.equipe;
    aliado.hp = 1;
    c.estado.entidades.push(aliado);
    const saida: EventoSimulacao[] = [];
    curaDasGarrasEmVolta(c.estado, c.ctx, c.j, 5, saida);
    expect(aliado.hp).toBeGreaterThan(1);
  });
});
