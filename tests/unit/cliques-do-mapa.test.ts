import { expect, it, vi } from 'vitest';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { Camera } from '../../src/render/camera';
import { criarProjecao } from '../../src/render/projecao';
import { criarCliquesDoMapa } from '../../src/ui/cliques-do-mapa';
import { novoObjeto } from '../../src/world/objeto-novo';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ faseId: ctx.fase.id, semente: 2 });
  const classe = ctx.conteudo.classes.get('guerreiro'), preset = ctx.conteudo.presets.get('slime');
  if (!classe || !preset) throw new Error('Conteúdo ausente');
  const j = criarJogador(classe, 'j', 3, 3, ctx.balance);
  const a = criarInimigo(preset, 'a', 4, 4, ctx.balance);
  const b = criarInimigo(preset, 'b', 6, 4, ctx.balance);
  estado.entidades.push(j, a, b);
  const comandos: Comando[] = [];
  const abrir = vi.fn(), bloqueado = vi.fn(() => false), pocao = vi.fn(() => false);
  const tocarAliado = vi.fn(() => true), golpear = vi.fn(() => true);
  const camera = new Camera(criarProjecao('iso', 12, 12), 'janela', false);
  let escolhido: string | null = null;
  const cliques = criarCliquesDoMapa({
    ctx, estado: () => estado, jogador: () => j, camera, emitir: c => comandos.push(c), abrir, bloqueado,
    objetos: { npcEm: () => null },
    sprites: { npcEm: () => null, inspecionar: p => {
      const e = [a, b].find(e => e.x === p.x && e.y === p.y);
      return e ? { id: e.id, preset: e.preset, ponto: p === e } : null;
    } },
    miraPocao: { tocar: pocao }, movToque: { tocar: () => false },
    suporte: { get escolhido() { return escolhido; }, tocar(_c, id) { escolhido = id ?? null; return id ? tocarAliado() : false; },
      mirarChao: () => false, esquecer() { escolhido = null; }, destruir: vi.fn(), alvoPara: () => undefined },
    golpeQuebravel: { tocar: c => c.x === a.x && c.y === a.y && !!a.arvore && golpear(), atualizar: vi.fn(), esquecer: vi.fn(), escudoSelecionado: () => null },
  });
  const clicar = (p: { x: number; y: number }, ms: number, ponto = false) =>
    cliques.tocar(p, p, ponto ? p : { x: p.x, y: p.y }, false, ms);
  return { j, a, b, estado, tocarAliado, golpear, comandos, abrir, bloqueado, pocao, clicar, ...cliques };
}

it('primeiro escolhe a árvore para cura e só ataca no toque seguinte', () => {
  const { a, clicar, atualizar, tocarAliado, golpear } = cena();
  a.arvore = { tipo: 'pacifica', modo: 'andando', proximoTick: 100, expiraTick: 500,
    visual: { nome: 'faia_1', x: a.x, y: a.y, escala: 1 } };
  clicar(a, 0);
  atualizar(300);
  expect(tocarAliado).toHaveBeenCalledOnce();
  expect(golpear).not.toHaveBeenCalled();
  clicar(a, 450);
  atualizar(720);
  expect(golpear).toHaveBeenCalledOnce();
});

it('um clique trava ou destrava só após a janela e o ponto não alterna a trava', () => {
  const { j, a, comandos, abrir, clicar, atualizar } = cena();
  clicar(a, 0);
  atualizar(239);
  expect(comandos).toEqual([]);
  atualizar(240);
  j.alvoSelecionado = a.id;
  j.alvoTravado = true;
  clicar(a, 300);
  atualizar(600);
  clicar(a, 650, true);
  expect(abrir).toHaveBeenCalledExactlyOnceWith({ criatura: 'slime', nivel: a.nivel, chefe: false });
  atualizar(1000);
  expect(comandos).toEqual([{ t: 'selecionarAlvo', alvo: a.id }, { t: 'selecionarAlvo', alvo: a.id, travar: false }]);
});

it('o duplo acompanha o indivíduo, inclusive em movimento, sem confundir dois da mesma espécie', () => {
  const { a, b, comandos, abrir, clicar, atualizar } = cena();
  clicar(a, 0);
  clicar(b, 80);
  expect(abrir).not.toHaveBeenCalled();
  b.x++;
  clicar(b, 190);
  atualizar(800);
  expect(abrir).toHaveBeenCalledOnce();
  expect(comandos).toEqual([]);
});

it('um mercador distante só recebe o pedido de aproximação no clique simples confirmado', () => {
  const { estado, comandos, abrir, clicar, atualizar } = cena();
  const loja = novoObjeto('loja', 'loja', 9, 9);
  estado.objetos.push(loja);
  clicar(loja, 0);
  clicar(loja, 100);
  atualizar(600);
  expect(abrir).toHaveBeenCalledOnce();
  expect(comandos).toEqual([]);
  clicar(loja, 700);
  loja.x = 8;
  atualizar(950);
  loja.x = 4; loja.y = 3;
  atualizar(1000);
  atualizar(1100);
  expect(comandos).toEqual([{ t: 'irPara', x: 8, y: 9 }, { t: 'interagir', objetoId: 'loja' }]);
});

it('morte, cancelamento, modal e clique no chão invalidam a seleção pendente. A poção sai na hora', () => {
  const { a, b, abrir, comandos, bloqueado, pocao, clicar, atualizar, cancelar } = cena();
  clicar(a, 0);
  a.morto = true;
  atualizar(250);
  clicar(b, 300);
  cancelar();
  atualizar(550);
  clicar(b, 600);
  bloqueado.mockReturnValueOnce(true);
  atualizar(650);
  atualizar(900);
  clicar(b, 1000);
  pocao.mockReturnValueOnce(true);
  clicar(b, 1050);
  expect(pocao).toHaveBeenLastCalledWith(b.id, b);
  clicar(b, 1150);
  clicar({ x: 9, y: 7 }, 1180);
  expect(comandos).toEqual([{ t: 'irPara', x: 9, y: 7 }]);
  atualizar(1600);
  expect(comandos).toHaveLength(1);
  expect(abrir).not.toHaveBeenCalled();
});
