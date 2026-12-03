import { Container, Graphics } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { lancarEntrega } from '../../src/combat/entrega/lancar';
import { moverProjeteis } from '../../src/combat/projeteis';
import { criarEstado } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import { DT_MS } from '../../src/core/loop';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { EntregaNaTela } from '../../src/render/entrega-tela';
import { desenharCanalDeMateria } from '../../src/render/materia-em-voo';
import type { SistemaParticulas } from '../../src/render/particulas';
import { centroNoChao, criarProjecao } from '../../src/render/projecao';
import { CamadaTelegrafia } from '../../src/render/telegrafia';
import { criarLuzesDeMagia } from '../../src/ui/luzes-magia';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(v: T | null | undefined): T {
  if (v == null) throw Error('Dado ausente no cenário visual');
  return v;
}

describe('matéria da magia em voo', () => {
  it.each([0, 100])('o aviso de Praga acompanha os pés do alvo antes da soltura (limite de partículas %i)', limite => {
    const estado = criarEstado({ semente: 41, faseId: 'teste' });
    const ator = criarJogador(obter(CONTEUDO.classes.get('mago')), 'm', 2, 4, ctx.balance);
    const alvo = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'g', 6, 5, ctx.balance);
    const id = 'maldicao_veneno';
    ator.acao = { acaoId: 42, habilidadeId: id, chave: id, alvoId: alvo.id, alvoX: 5, alvoY: 4, inicioTick: 0, lancamentoTick: 30, impactoPrevistoTick: 70 };
    estado.entidades.push(ator, alvo);
    const proj = criarProjecao('iso', 12, 12, () => 9);
    const chao = new Container(), voo = new Container();
    const particulas = { limite, emitir: vi.fn() };
    const tel = new CamadaTelegrafia(chao, voo, () => proj, () => false, particulas as unknown as SistemaParticulas);
    const g = chao.children[0];
    if (!(g instanceof Graphics)) throw Error('Aviso de alvo ausente');
    const arcos = vi.spyOn(g, 'arc'), linha = vi.spyOn(g, 'lineTo');
    tel.desenhar(estado, ctx, ator.id, 0);
    const destino = centroNoChao(proj, alvo.x, alvo.y);
    expect(arcos.mock.calls.map(([x, y]) => ({ x, y }))).toEqual([destino, destino]);
    expect(linha).not.toHaveBeenCalled();
    expect(particulas.emitir).not.toHaveBeenCalled();
    tel.destruir();
  });

  it.each(['maldicao_veneno', 'cadeia_veneno', 'campo_veneno', 'fragmentos_veneno'])('%s mostra um corpo de esporos por grão, sem haste e sem segunda camada de projétil', id => {
    const estado = criarEstado({ semente: 39, faseId: 'teste' });
    const ator = criarJogador(obter(CONTEUDO.classes.get('mago')), 'm', 2, 4, ctx.balance);
    const alvo = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'g', 6, 4, ctx.balance);
    estado.entidades.push(ator, alvo);
    const hab = obter(resolverHabilidade(ctx, id));
    expect(lancarEntrega(estado, ctx, ator, hab, { acaoId: 1, fonte: fonteDaHabilidade(ator, ctx, 0, hab), hab, mira: alvo }, ator, alvo, alvo, [])).toBe(true);
    expect(estado.projeteis.length).toBeGreaterThan(1);
    const emVoo = () => estado.projeteis.filter(p => (p.saiEm ?? 0) <= estado.tick);
    while (emVoo().length < 3 && estado.tick < 20) {
      estado.tick++;
      moverProjeteis(estado, ctx, [], DT_MS);
    }
    expect(emVoo().length).toBeGreaterThan(1);
    const luzes = criarLuzesDeMagia(ctx, new Barramento(), () => estado, () => 0x89aa61, 4);
    expect(luzes.pontos(estado, 240)).toEqual([]);
    const chao = new Container(), ar = new Container(), avisos = new Container();
    const particulas = { naTela: (x: number, y: number) => ({ x: x*48, y: y*48 }), noChao: (x: number, y: number) => ({ x: x*48, y: y*48 }), limite: 100, emitir: vi.fn(), emitirLista: vi.fn() };
    const sistema = particulas as unknown as SistemaParticulas;
    const entrega = new EntregaNaTela({ chao, ar, particulas: sistema, habilidades: chave => resolverHabilidade(ctx, chave) ?? undefined, reduzido: () => false });
    const g = ar.children[0];
    if (!(g instanceof Graphics)) throw Error('camada ausente');
    const linhas = vi.spyOn(g, 'lineTo'), bolhas = vi.spyOn(g, 'ellipse');
    entrega.quadro(estado, 240, e => e, () => true);
    expect(linhas).not.toHaveBeenCalled();
    expect(bolhas).toHaveBeenCalledTimes(emVoo().length);
    for (const limite of [0, 100]) {
      particulas.limite = limite;
      const reserva = new Container();
      const tel = new CamadaTelegrafia(avisos, reserva, () => criarProjecao('iso', 12, 12), () => false, sistema);
      tel.desenhar(estado, ctx, ator.id, .3);
      const camada = reserva.children[0];
      expect(camada instanceof Graphics && camada.context.instructions.length).toBe(0);
      expect(particulas.emitirLista).not.toHaveBeenCalled();
      expect(particulas.emitir).not.toHaveBeenCalled();
      tel.destruir();
    }
  });

  it('separa o sopro, a marca e a absorção dos canais de luz e eletricidade', () => {
    const g = new Graphics(), de = {x: 20, y: 20}, ate = {x: 160, y: 20};
    const lascas = vi.spyOn(g,'poly'), linha = vi.spyOn(g,'lineTo'), olho = vi.spyOn(g,'ellipse'), nevoa = vi.spyOn(g,'quadraticCurveTo');
    expect(desenharCanalDeMateria(g,'gelo',de,ate,150,.3,true,false)).toBe(true);
    expect(nevoa.mock.calls.length).toBeGreaterThan(lascas.mock.calls.length*3);
    expect(lascas).toHaveBeenCalled();
    expect(linha).not.toHaveBeenCalled();
    olho.mockClear();
    desenharCanalDeMateria(g,'psiquico',de,ate,150,0,true,false);
    expect(olho.mock.calls[0]?.[0]).toBe(ate.x);
    olho.mockClear();
    desenharCanalDeMateria(g,'trevas',de,ate,150,0,false,true);
    expect(olho.mock.calls.every(([x]) => x < 25)).toBe(true);
    lascas.mockClear();
    desenharCanalDeMateria(g,'raio',de,ate,150,0,true,false);
    expect(lascas).toHaveBeenCalledTimes(2);
    expect(desenharCanalDeMateria(g,'sagrado',de,ate,150,0,true,false)).toBe(false);
  });
});
