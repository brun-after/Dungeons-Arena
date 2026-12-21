import { Container } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { FORMULAS, idFormula } from '../../src/combat/alquimista/tipos';
import { buracoNegro, FENOMENOS } from '../../src/combat/alquimista/ultimates-tipos';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { criarEstado } from '../../src/core/estado';
import type { EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { Barramento } from '../../src/core/events';
import { criarJogador } from '../../src/entities/fabrica';
import { EfeitosDeHabilidade } from '../../src/render/efeitos-habilidade';
import { ControladorImpacto } from '../../src/render/impacto';
import type { SistemaParticulas } from '../../src/render/particulas';
import { PRESETS_QUALIDADE } from '../../src/render/qualidade';
import { DiretorVfx } from '../../src/render/vfx/diretor';
import { instanteDaRetorta } from '../../src/render/vivos/instante-retorta';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const alquimicas = [...FORMULAS.map(idFormula), ...Object.keys(FENOMENOS)];

function preparar(retorta3d?: () => boolean) {
  const estado = criarEstado({ semente: 11, faseId: ctx.fase.id });
  const classe = CONTEUDO.classes.get('alquimista');
  if (!classe) throw Error('Classe ausente');
  const ator = criarJogador(classe, 'a', 2, 2, ctx.balance);
  estado.entidades.push(ator);
  const bus = new Barramento<EventosDaSimulacao>();
  const particulas = { iso: true, limite: 0, emitir: vi.fn() } as unknown as SistemaParticulas;
  const impacto = new ControladorImpacto(() => false);
  const diretor = new DiretorVfx({ particulas, impacto, efeitos: new Container(), chao: new Container(), reduzido: () => false });
  const desenho = vi.spyOn(diretor, 'cena');
  const habilidades = (id: string) => CONTEUDO.habilidades.get(id) ?? resolverHabilidade(ctx, id);
  const efeitos = new EfeitosDeHabilidade({
    diretor, particulas, impacto, habilidades, fase: ctx.fase, idLocal: ator.id, visivel: () => true,
    qualidade: () => PRESETS_QUALIDADE.minimo, ...(retorta3d && { retorta3d }),
  });
  efeitos.ligar(bus, () => estado, () => 0);
  let seq = 0;
  function iniciar(id: string) {
    const h = habilidades(id);
    if (!h) throw Error(id);
    bus.emitir('acaoIniciada', {
      t:'acaoIniciada', acaoId: ++seq, tick:0, inicioTick:0, atorId:ator.id, alvoId:null, alvoX:4, alvoY:4,
      chave:h.chave, habilidadeId:id, lancamentoTick:14, impactoPrevistoTick:20,
    });
    bus.emitir('faseLancada', {
      t:'faseLancada', acaoId:seq, tick:14, fonteId:ator.id, habilidadeId:id, chave:h.chave,
      origem:{ x:2, y:2 }, mira:{ x:4, y:4 }, celulas:[{ x:4, y:4 }],
    });
  }
  return { iniciar, desenho, diretor, ator, estado };
}

describe('fluxo de ações da Retorta', () => {
  it('a conjuração 3D preserva a fórmula em mãos e mostra o par de cada ultimate', () => {
    const { ator, diretor, estado } = preparar();
    estado.tick = 7;
    ator.retorta = { pressao: 10, preparo: { a: 'enxofre' } };
    for (const id of Object.keys(FENOMENOS)) {
      ator.acao = { acaoId: 1, habilidadeId: id, chave: id, alvoId: null, alvoX: 3, alvoY: 3,
        inicioTick: 0, lancamentoTick: 14, impactoPrevistoTick: 20 };
      const u = instanteDaRetorta(ctx, ator, estado, 120, false, 0.5)?.ultimate;
      if (!u) throw Error(id);
      expect(!!u.arremesso).toBe(buracoNegro(id));
      expect([idFormula(u.a), idFormula(u.b)]).toEqual(CONTEUDO.ultimates.get(id)?.par);
      expect(u.progresso).toBe(0.5);
    }
    expect(ator.retorta.preparo).toEqual({ a: 'enxofre' });
    diretor.limpar();
  });

  it('o frasco se quebra na última célula livre antes do muro', () => {
    const { ator, diretor, estado } = preparar();
    const id = 'ult_prisma_condensado';
    ator.acao = { acaoId: 7, habilidadeId: id, chave: id, alvoId: null, alvoX: 0, alvoY: 2,
      inicioTick: 0, lancamentoTick: 66, impactoPrevistoTick: 66 };
    const u = instanteDaRetorta(ctx, ator, estado, 950, false, 0.86)?.ultimate;
    expect(u?.arremesso).toEqual({ id:7, x:1, y:2 });
    diretor.limpar();
  });

  it('suprime a duplicação dos 28 preparos e fases na cena 3D, preservando habilidades comuns', () => {
    let no3d = true;
    const { iniciar, desenho, diretor } = preparar(() => no3d);
    for (const id of alquimicas) iniciar(id);
    expect(desenho).not.toHaveBeenCalled();
    iniciar('seta_arcana');
    expect(desenho).toHaveBeenCalled();
    desenho.mockClear();
    no3d = false;
    iniciar(idFormula('eter'));
    expect(desenho).toHaveBeenCalled();
    diretor.limpar();
  });

  it('sem a camada 3D o Grimório continua desenhando fórmulas e ultimates', () => {
    const { iniciar, desenho, diretor } = preparar();
    for (const id of alquimicas) {
      desenho.mockClear();
      iniciar(id);
      expect(desenho, id).toHaveBeenCalled();
      diretor.limpar();
    }
  });
});
