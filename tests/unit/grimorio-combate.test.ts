import { Container, Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { fonteDaHabilidade, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { lancarEntrega } from '../../src/combat/entrega/lancar';
import { celulasDoCone } from '../../src/combat/formas';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao, EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { Barramento } from '../../src/core/events';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { EfeitosDeHabilidade } from '../../src/render/efeitos-habilidade';
import { ControladorImpacto } from '../../src/render/impacto';
import type { SistemaParticulas } from '../../src/render/particulas';
import { PRESETS_QUALIDADE } from '../../src/render/qualidade';
import { DiretorVfx } from '../../src/render/vfx/diretor';
import { previaDeVoo } from '../../src/render/vfx/grimorio/previa';
import { ficha, prepararForma } from '../../src/render/vfx/grimorio/cena';
import { COMBOS, RECEITAS } from '../../src/render/vfx/grimorio/receitas';
import { Pincel, type NomeTextura } from '../../src/render/vfx/pincel';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(x: T | undefined | null): T {
  if (!x) throw new Error('Ficha de teste ausente');
  return x;
}

/** O barramento, efeitos, diretor, animações e sprites reais. Só a fonte de
 * texturas e a projeção são substituídas para rodar sem WebGL no Vitest. */
function montar(limite: number) {
  const estado = criarEstado({ semente: 23, faseId: 'teste' });
  const ator = criarJogador(obter(CONTEUDO.classes.get('mago')), 'm', 2, 4, ctx.balance);
  const alvo = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'g', 6, 4, ctx.balance);
  estado.entidades.push(ator, alvo);
  const bus = new Barramento<EventosDaSimulacao>();
  const pecas: NomeTextura[] = [];
  const tela = (x: number, y: number) => ({ x: x * 48, y: y * 48 });
  const particulas = {
    limite, iso: true, naTela: tela, noChao: tela, emitir: vi.fn(),
    texturaDoPincel(nome: NomeTextura) { pecas.push(nome); return Texture.WHITE; },
  } as unknown as SistemaParticulas;
  const impacto = new ControladorImpacto(() => false);
  const diretor = new DiretorVfx({ particulas, impacto, efeitos: new Container(), chao: new Container(), reduzido: () => false });
  const habilidades = (id: string) => CONTEUDO.habilidades.get(id) ?? resolverHabilidade(ctx, id);
  const efeitos = new EfeitosDeHabilidade({
    diretor, particulas, impacto, habilidades, fase: ctx.fase, idLocal: ator.id,
    visivel: () => true, qualidade: () => PRESETS_QUALIDADE.minimo,
  });
  efeitos.ligar(bus, () => estado, () => 0);
  const desenhar = (ms = 50, passo = false) => {
    pecas.length = 0;
    efeitos.quadro(estado, ms, e => passo ? { x: e.px, y: e.py } : { x: e.x, y: e.y });
    return [...pecas];
  };
  const reiniciar = () => {
    diretor.limpar();
    diretor.relogio(0);
  };
  const iniciar = (id: string, acaoId: number, lancamentoTick = 30) => {
    bus.emitir('acaoIniciada', {
      t: 'acaoIniciada', tick: 0, inicioTick: 0, acaoId, atorId: ator.id, alvoId: alvo.id, alvoX: alvo.x,
      alvoY: alvo.y, chave: id, habilidadeId: id, lancamentoTick, impactoPrevistoTick: 35,
    });
  };
  return { estado, ator, alvo, diretor, bus, desenhar, iniciar, reiniciar };
}

describe('Grimório no caminho da partida', () => {
  it.each([0, 300])('as mãos de cada invocação formam um par preso ao chão, limite %i', limite => {
    const { ator, alvo, bus, desenhar, reiniciar } = montar(limite);
    const pincel = vi.spyOn(Pincel.prototype, 'desenhar');
    try {
      for (const habilidadeId of ['levante_profano', 'ult_legiao_sepulcral_1', 'ult_seara_dos_mortos_1', 'ult_cemiterio_desperto_2']) {
        reiniciar();
        pincel.mockClear();
        bus.emitir('invocou', { t: 'invocou', tick: 0, donoId: ator.id, id: alvo.id, habilidadeId });
        desenhar(150);
        const maos = pincel.mock.calls.filter(([nome]) => nome.startsWith('mao_ossea'));
        expect(maos, habilidadeId).toHaveLength(2);
        for (const [, x, y, traco] of maos) {
          expect(traco?.ay).toBeGreaterThan(0.9);
          expect(y).toBeCloseTo(alvo.y * 48 + 4);
          expect(Math.sign(traco?.sx ?? 0)).toBe(Math.sign(x - alvo.x * 48));
          expect(traco?.sy).toBeGreaterThan(0);
        }
        const poses = (ms: number) => desenhar(ms).filter(nome => nome.startsWith('mao_ossea'));
        const apoio = poses(250);
        expect(apoio).toHaveLength(2);
        expect(apoio[0]).not.toBe(apoio[1]);
        expect(apoio).toContain('mao_ossea5');
        expect(poses(470)).toContain('mao_ossea');
        expect(poses(670)).toContain('mao_ossea5');
        expect(poses(790)).toHaveLength(0);
      }
    } finally { pincel.mockRestore(); }
  });

  it.each([0, 300])('o Golpe furioso do Fagulheiro espalha brasas pelo cone sem o corte do Guerreiro, limite %i', limite => {
    const { ator, alvo: fagulheiro, bus, desenhar, reiniciar, iniciar } = montar(limite);
    const id = 'lamina_em_brasa';
    const origem = { x: fagulheiro.x, y: fagulheiro.y };
    const mira = { x: origem.x - 2, y: origem.y };
    const celulas = celulasDoCone(origem, mira, 3);
    bus.emitir('acaoIniciada', {
      t: 'acaoIniciada', tick: 0, inicioTick: 0, acaoId: 1, atorId: fagulheiro.id, alvoId: ator.id,
      alvoX: mira.x, alvoY: mira.y, chave: id, habilidadeId: id, lancamentoTick: 30, impactoPrevistoTick: 30,
    });
    const preparo = desenhar(420);
    expect(preparo.length).toBeGreaterThan(0);
    expect(preparo).not.toContain('arco_luz');
    bus.emitir('faseLancada', {
      t: 'faseLancada', tick: 30, acaoId: 1, fonteId: fagulheiro.id, chave: id, habilidadeId: id, origem, mira, celulas,
    });
    const jato = desenhar(540);
    expect(jato).not.toContain('arco_luz');
    expect(jato.filter(n => n === 'brasa').length).toBeGreaterThan(2);
    const marca = vi.spyOn(Pincel.prototype, 'desenhar');
    try {
      desenhar(740);
      const pousos = marca.mock.calls.map(([, x, y]) => ({ x: Math.round(x / 48), y: Math.round(y / 48) }));
      expect(pousos.length).toBeGreaterThan(2);
      for (const ponto of pousos) expect(celulas).toContainEqual(ponto);
    } finally { marca.mockRestore(); }
    reiniciar();
    iniciar(id, 2);
    expect(desenhar(180)).toContain('arco_luz');
  });

  it('o cone reconstruído sem fase explícita também usa a mão do Fagulheiro', () => {
    const { estado, alvo, bus, desenhar } = montar(300);
    const id = 'lamina_em_brasa';
    bus.emitir('acaoIniciada', {
      t: 'acaoIniciada', tick: 0, inicioTick: 0, acaoId: 3, atorId: alvo.id, alvoId: null,
      alvoX: alvo.x - 2, alvoY: alvo.y, chave: id, habilidadeId: id, lancamentoTick: 30, impactoPrevistoTick: 30,
    });
    desenhar(480);
    estado.tick = 30;
    desenhar(500);
    const jato = desenhar(600);
    expect(jato).toContain('brasa');
    expect(jato).not.toContain('arco_luz');
  });

  it.each([0, 300])('a conjuração da ficha e a do barramento pedem as mesmas texturas com limite %i', limite => {
    const { desenhar, reiniciar, iniciar, ator, alvo, diretor, bus } = montar(limite);
    let id = 0;
    for (const h of CONTEUDO.habilidades.values()) {
      reiniciar();
      iniciar(h.id, ++id);
      const emJogo = desenhar();
      bus.emitir('acaoCancelada', { t: 'acaoCancelada', tick: 3, atorId: ator.id, acaoId: id, motivo: 'interrompido' });
      if (h.passiva) {
        expect(emJogo, h.id).toEqual([]);
        continue;
      }
      expect(emJogo.length, h.id).toBeGreaterThan(0);
      reiniciar();
      prepararForma(diretor.cena(), h, 500, () => ator, () => alvo);
      expect(desenhar(), h.id).toEqual(emJogo);
    }
    for (const combo of Object.keys(COMBOS)) {
      reiniciar();
      bus.emitir('comboFeito', { t: 'comboFeito', tick: 0, id: ator.id, alvoId: alvo.id, combo });
      expect(desenhar().length, combo).toBeGreaterThan(0);
    }
    for (const mov of Object.keys(RECEITAS).filter(k => !CONTEUDO.habilidades.has(k))) {
      reiniciar();
      bus.emitir('movimentoClasse', { t: 'movimentoClasse', tick: 0, id: ator.id, mov, fase: 'inicio' });
      expect(desenhar().length, mov).toBeGreaterThan(0);
    }
  });

  it('mantém o leque dos frascos e os contornos da arma e do animal', () => {
    const { diretor, ator, alvo, desenhar, reiniciar } = montar(300);
    const voo = (id: string) => {
      reiniciar();
      const h = obter(CONTEUDO.habilidades.get(id));
      previaDeVoo(diretor.cena(), h, ator, alvo, 0);
      return desenhar(220);
    };
    expect(voo('frasco_cobre').filter(n => n === 'frasco')).toHaveLength(2);
    expect(voo('frasco_bandoleira').filter(n => n === 'frasco')).toHaveLength(3);
    expect(voo('basico_chakram')).toContain('disco');
    expect(voo('basico_shuriken')).toContain('shuriken');
    expect(ficha(obter(CONTEUDO.habilidades.get('fera_cervo_2'))).identidade?.animal).toBe('cervo_lunar');
  });

  it('desenha o gesto instantâneo e troca a matéria e a paleta quando recebe uma runa', () => {
    const { iniciar, desenhar } = montar(0);
    iniciar('projetil_gelo', 1, 0);
    expect(desenhar().filter(n => n === 'glifo')).toHaveLength(3);
    const h = obter(CONTEUDO.habilidades.get('orbe_instavel'));
    expect(ficha({ ...h, runa: 'fogo' })).toMatchObject({ textura: 'brasa', visual: { tinta: 'fogo' } });
    expect(ficha(h).visual?.tinta).toBe('psiquico');
  });

  it.each([0, 300])('a Lança de gelo em voo nasce em três pontos e respeita a espera e a invisibilidade, limite %i', limite => {
    const { estado, ator, alvo, desenhar } = montar(limite);
    const hab = obter(resolverHabilidade(ctx, 'projetil_gelo'));
    const fonte = fonteDaHabilidade(ator, ctx, 0, hab);
    expect(lancarEntrega(estado, ctx, ator, hab, { acaoId: 1, fonte, hab, mira: alvo }, ator, alvo, alvo, [])).toBe(true);
    expect(estado.projeteis).toHaveLength(3);
    for (const p of estado.projeteis) p.saiEm = 2;
    expect(desenhar()).toEqual([]);
    estado.tick = 2;
    expect(desenhar().filter(n => n === 'faceta')).toHaveLength(limite ? 6 : 3);
    for (const p of estado.projeteis) p.invisivel = true;
    expect(desenhar()).toEqual([]);
  });
});

describe('Origem da conjuração durante o movimento', () => {
  it.each(['lanca_de_gelo', 'basico_prisma', 'lanca_tempestuosa', 'pedregulho'])(
    '%s sai dos círculos atuais, mesmo entre células, e não acompanha os passos posteriores', id => {
      const { estado, ator, alvo, iniciar, desenhar, bus } = montar(300);
      ator.equipe = 'grupo';
      alvo.equipe = 'monstros';
      ator.acao = {
        acaoId: 42, habilidadeId: id, chave: id, alvoId: alvo.id, alvoX: alvo.x, alvoY: alvo.y,
        inicioTick: 0, lancamentoTick: 30, impactoPrevistoTick: 30,
      };
      const marca = vi.spyOn(Pincel.prototype, 'desenhar');
      const tiro = vi.spyOn(Pincel.prototype, 'esticar');
      const circulos = () => marca.mock.calls.filter(([n]) => n === 'glifo').map(([, x, y]) => ({ x, y }));
      const bocas = () => tiro.mock.calls.filter(([n]) => n === 'feixe' || n === 'voltaico').map(([, p]) => p);
      try {
        iniciar(id, 42);
        desenhar(10);
        const iniciais = circulos();
        marca.mockClear();
        ator.y = 3;
        ator.py = 3.25;
        // O alvo também andou. A mira da linha é a célula escolhida no início.
        alvo.y = alvo.py = 5;
        desenhar(320, true);
        const finais = circulos();
        expect(finais).toHaveLength(2);
        expect(finais).not.toEqual(iniciais);
        estado.tick = 30;
        const eventos: EventoSimulacao[] = [];
        processarAcoes(estado, ctx, eventos);
        const fase = obter(eventos.find(e => e.t === 'faseLancada'));
        expect(fase.origem).toEqual({ x: 2, y: 3 });
        expect(fase.origemVisual).toEqual({ x: 2, y: 3.25 });
        expect(fase.mira).toEqual({ x: 6, y: 4 });
        expect(fase.celulas[0]).toEqual({ x: 3, y: 3 });
        ator.y = ator.py = 6;
        bus.emitir('faseLancada', fase);
        tiro.mockClear();
        desenhar(510);
        expect(bocas()).toEqual(expect.arrayContaining(finais));
        for (const no of iniciais) expect(bocas()).not.toContainEqual(no);
        tiro.mockClear();
        desenhar(590);
        expect(bocas()).toEqual(expect.arrayContaining(finais));
      } finally {
        marca.mockRestore();
        tiro.mockRestore();
      }
    },
  );

  it('o disparo sem fase explícita também acompanha o autor até sair', () => {
    const { estado, ator, iniciar, desenhar } = montar(0);
    const tiro = vi.spyOn(Pincel.prototype, 'esticar');
    try {
      iniciar('basico_prisma', 1);
      ator.x = 4;
      estado.tick = 30;
      desenhar(510);
      const feixes = tiro.mock.calls.filter(([n]) => n === 'feixe');
      expect(feixes).toHaveLength(2);
      for (const [, de] of feixes) expect(de.x).toBeGreaterThan(4 * 48);
    } finally { tiro.mockRestore(); }
  });

  it.each(['projetil_gelo', 'cadeia_raio', 'circulo_sagrado'])(
    '%s mostra na frente ou atrás os mesmos pontos de onde cada projétil parte', id => {
      const { estado, ator, alvo, iniciar, desenhar } = montar(300);
      const hab = obter(CONTEUDO.habilidades.get(id));
      const marca = vi.spyOn(Pincel.prototype, 'desenhar');
      try {
        iniciar(id, 1);
        ator.y = 3;
        desenhar(320);
        const circulos = marca.mock.calls.filter(([nome]) => nome === 'glifo').map(([, x, y]) => ({ x, y }));
        const fonte = fonteDaHabilidade(ator, ctx, 0, hab);
        expect(lancarEntrega(estado, ctx, ator, hab, { acaoId: 1, fonte, hab, mira: alvo }, ator, alvo, alvo, [])).toBe(true);
        expect(estado.projeteis.length).toBeGreaterThan(0);
        for (const pr of estado.projeteis) {
          const rota = obter(pr.rota);
          expect(circulos).toContainEqual({ x: rota.ox * 48, y: rota.oy * 48 });
        }
      } finally { marca.mockRestore(); }
    },
  );

  it('um círculo alquímico permanece no ponto marcado enquanto o dono anda', () => {
    const { ator, alvo, iniciar, desenhar } = montar(300);
    const marca = vi.spyOn(Pincel.prototype, 'desenhar');
    try {
      iniciar('circulo_refracao', 2);
      ator.x = 3;
      alvo.y = 6;
      desenhar(230);
      expect(marca.mock.calls.some(([n, x, y]) => n === 'glifo' && x === 6 * 48 && y === 4 * 48)).toBe(true);
    } finally { marca.mockRestore(); }
  });
});
