import { describe, expect, it, vi } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import type { EventoSimulacao, EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { criarJogador } from '../../src/entities/fabrica';
import type { CenaVfx, P } from '../../src/render/vfx/cena';
import type { DiretorVfx } from '../../src/render/vfx/diretor';
import type { Animacao, Pincel } from '../../src/render/vfx/pincel';
import { impactoDoVeiculo, ligarResultadosDeUltimate } from '../../src/render/vfx/resultados-ultimate';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cenario() {
  const estado = criarEstado({ semente: 13, faseId: 'teste' });
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const classe = CONTEUDO.classes.get('guerreiro');
  if (!classe) throw Error('Classe ausente');
  const ator = criarJogador(classe, 'dono', 2, 2, ctx.balance);
  estado.entidades.push(ator);
  const bus = new Barramento<EventosDaSimulacao>();
  const animacoes: Animacao[] = [];
  const projetar = (p: P) => ({ x: p.x * 32, y: p.y * 32 });
  const c = { tocar: (a: Animacao) => animacoes.push(a), tela: projetar, chao: projetar } as unknown as CenaVfx;
  const diretor = { gesto: (gesto: (cena: CenaVfx) => void) => { gesto(c); } } as unknown as DiretorVfx;
  ligarResultadosDeUltimate(bus, diretor, id => estado.entidades.find(e => e.id === id) ?? null, () => estado, () => undefined);
  const quadro = () => {
    const desenhar = vi.fn<Pincel['desenhar']>(), esticar = vi.fn<Pincel['esticar']>();
    for (const a of animacoes) a.desenhar(.25, 60, { desenhar, esticar } as unknown as Pincel);
    return { texturas: desenhar.mock.calls.map(chamada => chamada[0]), linhas: esticar.mock.calls.length };
  };
  return { ator, estado, ctx, bus, quadro };
}

describe('veículos das classes no combate', () => {
  it.each([
    ['etapa_glifos_arcanos', 'runa2'], ['etapa_onda_de_laminas', 'lamina'],
    ['etapa_saraivada', 'flecha'], ['etapa_grito_de_guerra', 'onda_som'],
  ])('%s usa a matéria da classe no centro e nas células alcançadas', (id, textura) => {
    const { bus, quadro } = cenario();
    expect(impactoDoVeiculo(id)).toBe(true);
    bus.emitir('faseLancada', { t: 'faseLancada', tick: 2, acaoId: 1, fonteId: 'dono', chave: id, habilidadeId: id,
      origem: { x: 2, y: 2 }, mira: { x: 5, y: 5 }, celulas: [{ x: 2, y: 2 }, { x: 3, y: 2 }] });
    const resultado = quadro();
    expect(resultado.texturas).toContain(textura);
    if (id === 'etapa_glifos_arcanos') expect(resultado.linhas).toBe(6);
  });

  it.each([
    ['etapa_parede_de_escudos', 'escudo', 'cristal'], ['etapa_cerca_de_armadilhas', 'enraizado', 'gancho'],
    ['etapa_unguento_do_cacador', 'acelerado', 'folha'], ['etapa_grito_de_guerra', 'acelerado', 'faisca'],
  ] as const)('%s acompanha o efeito aplicado e apaga ao gastar ou dissipar', (id, tipo, textura) => {
    const { ator, estado, ctx, bus, quadro } = cenario();
    const eventos: EventoSimulacao[] = [];
    aplicarEfeito(estado, ctx, ator, construirEfeito(tipo, { valor: 8, pct: 15, duracaoMs: 3000 }), { id: ator.id, x: ator.x, y: ator.y, habilidadeId: id }, null, eventos);
    for (const e of eventos) if (e.t === 'efeitoAplicado') bus.emitir(e.t, e);
    expect(quadro().texturas).toContain(textura);
    ator.efeitos = [];
    expect(quadro().texturas).toEqual([]);
  });
});
