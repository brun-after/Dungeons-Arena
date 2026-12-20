import { describe, expect, it } from 'vitest';
import { iniciarAcao, processarAcoes, processarAutoAtaque, recargaRestante } from '../../src/combat/acao';
import { moverProjeteis } from '../../src/combat/projeteis';
import { usarMovimento } from '../../src/combat/movimento-classe';
import { processarTirosDoBalanco } from '../../src/combat/movimento-tiros';
import { fracaoMira } from '../../src/combat/mira';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA, comKit } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const pontas = ['flecha_perfurante', 'marca_do_cacador', 'olho_de_aguia', 'tiro_em_leque', 'flecha_explosiva'];

function cena() {
  const classe = CONTEUDO.classes.get('arqueiro'), boneco = CONTEUDO.presets.get('boneco');
  if (!classe || !boneco) throw Error('Faltam dados do arqueiro');
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const j = comKit(criarJogador(classe, 'j', 2, 5, ctx.balance), [...pontas, 'chuva_de_flechas']);
  j.manaMax = j.mana = 100;
  const a = criarInimigo(boneco, 'a', 4, 5, ctx.balance);
  const b = criarInimigo(boneco, 'b', 6, 5, ctx.balance);
  estado.entidades.push(j, a, b);
  const eventos: EventoSimulacao[] = [];
  const usar = (id: string, alvo?: string) => iniciarAcao(estado, ctx, j, id, alvo, eventos);
  const soltar = () => {
    if (!j.acao) throw Error('Faltou puxar o arco');
    estado.tick = j.acao.lancamentoTick;
    processarAcoes(estado, ctx, eventos);
    return estado.projeteis[0];
  };
  const acertar = () => { moverProjeteis(estado, ctx, eventos, 1000); };
  return { j, a, b, estado, usar, eventos, soltar, acertar };
}

describe('Flechas preparadas do Arqueiro', () => {
  it.each(pontas)('%s arma sem alvo, não substitui o básico e só cobra uma vez', id => {
    const { j, estado, usar, soltar, eventos } = cena();
    expect(usar(id)).toBe(true);
    expect(j.acao).toBeNull();
    expect(estado.projeteis).toHaveLength(0);
    expect(eventos.some(e => e.t === 'impacto')).toBe(false);
    expect(j.efeitos).toHaveLength(0);
    const mana = j.mana;
    expect(mana).toBeLessThan(100);
    expect(usar(id === pontas[0] ? 'marca_do_cacador' : 'flecha_perfurante')).toBe(false);
    expect(j.flechaPronta?.id).toBe(id);
    expect(recargaRestante(estado, j.id, j.ataqueBasico)).toBe(0);
    j.alvoSelecionado = 'a';
    j.autoAtaque = true;
    processarAutoAtaque(estado, ctx, eventos);
    expect(soltar()?.habilidadeId).toBe(j.ataqueBasico);
    expect(j.flechaPronta).toBeUndefined();
    expect(j.armas?.golpes).toBe(1);
    expect(j.mana).toBe(mana);
    expect(recargaRestante(estado, j.id, id)).toBeGreaterThan(0);
    expect(recargaRestante(estado, j.id, j.ataqueBasico)).toBeGreaterThan(0);
  });

  it('o Olho dá crítico apenas se encaixado na puxada, sem reiniciar a ação', () => {
    for (const durante of [false, true]) {
      const { j, usar, soltar } = cena();
      if (!durante) usar('olho_de_aguia');
      usar(j.ataqueBasico, 'a');
      const puxada = j.acao;
      if (durante) expect(usar('olho_de_aguia')).toBe(true);
      expect(j.acao).toBe(puxada);
      expect(soltar()?.d20Minimo === 20).toBe(durante);
      expect(j.efeitos.some(f => f.tipo === 'ab_recarga')).toBe(true);
      expect(j.efeitos.some(f => f.tipo === 'critico_garantido')).toBe(false);
    }
  });

  it('o carregado atravessa até a segunda vítima com uma única flecha', () => {
    const { j, a, b, usar, soltar, acertar, estado } = cena();
    usar('flecha_perfurante');
    usar(j.ataqueBasico, 'a');
    expect(soltar()?.atravessa).toBe(true);
    expect(estado.projeteis).toHaveLength(1);
    expect(a.hp).toBe(a.hpMax);
    acertar();
    expect(a.hp).toBeLessThan(a.hpMax);
    expect(b.hp).toBeLessThan(b.hpMax);
  });

  it('uma presa na frente intercepta a marca da presa travada e não recebe a duração extra', () => {
    const duracoes = [false, true].map(intercepta => {
      const { j, a, usar, soltar, acertar } = cena();
      j.alvoTravado = true;
      j.alvoSelecionado = intercepta ? 'b' : 'a';
      usar('marca_do_cacador');
      usar(j.ataqueBasico, j.alvoSelecionado);
      soltar();
      expect(a.efeitos).toHaveLength(0);
      acertar();
      return a.efeitos.find(f => f.tipo === 'marca_cacador')?.ateTick ?? 0;
    });
    expect(duracoes[1]).toBeGreaterThan(0);
    expect(duracoes[0]).toBeGreaterThan(duracoes[1] ?? 0);
  });

  it('a supressão explode só no primeiro contato e ganha área contra quem conjura', () => {
    for (const conjura of [false, true]) {
      const { j, a, usar, eventos, soltar, acertar } = cena();
      usar('flecha_explosiva');
      usar(j.ataqueBasico, 'b');
      if (conjura && j.acao) a.acao = { ...j.acao, alvoId: j.id, lancamentoTick: j.acao.lancamentoTick + ticksDe(1200) };
      soltar();
      expect(eventos.some(e => e.t === 'faseLancada')).toBe(false);
      acertar();
      const area = eventos.filter(e => e.t === 'faseLancada' && e.habilidadeId === 'flecha_explosiva');
      expect(area).toHaveLength(1);
      expect(area[0]).toMatchObject({ mira: { x: 4, y: 5 } });
      const fase = eventos.find(e => e.t === 'faseLancada');
      expect(fase?.celulas.some(c => c.x === 6 && c.y === 5)).toBe(conjura);
    }
  });

  it('o combo Olho no alvo viaja na flecha e só aplica as marcas ao acertar', () => {
    const { estado, j, a, usar, soltar, acertar } = cena();
    usar('olho_de_aguia');
    usar(j.ataqueBasico, a.id);
    soltar();
    acertar();
    estado.tick += recargaRestante(estado, j.id, j.ataqueBasico);
    usar('marca_do_cacador');
    usar(j.ataqueBasico, a.id);
    const tiro = soltar();
    expect(tiro?.pontaArqueiro?.efeitos).toContainEqual(expect.objectContaining({ tipo: 'marca_estilo', valor: 3 }));
    expect(a.efeitos.some(f => f.tipo === 'marca_cacador')).toBe(false);
    acertar();
    expect(a.efeitos.some(f => f.tipo === 'marca_cacador')).toBe(true);
  });

  it('a Chuva mantém a própria mira e o preparo da flecha vence sem disparar', () => {
    const { estado, j, usar, eventos } = cena();
    usar('tiro_em_leque');
    expect(iniciarAcao(estado, ctx, j, 'chuva_de_flechas', undefined, eventos, false, 'iniciar')).toBe(true);
    expect(j.miraChuva).toBeTruthy();
    expect(j.flechaPronta).toBeTruthy();
    estado.tick = ticksDe(5000);
    processarAcoes(estado, ctx, eventos);
    expect(j.flechaPronta).toBeUndefined();
    expect(j.miraChuva).toBeTruthy();
  });

  it('a corda respeita a trava e soltar no meio ganha Mira sem devolver a carga', () => {
    const { estado, j, eventos } = cena();
    j.alvoSelecionado = 'b';
    j.alvoTravado = true;
    usarMovimento(estado, ctx, j, eventos, 1000, 0);
    processarTirosDoBalanco(estado, ctx, eventos);
    expect(j.acao?.alvoId).toBe('b');
    const m = j.movimentoClasse?.modo;
    if (!m) throw Error('Sem corda');
    m.restante = (m.restante ?? 0) - 2.5;
    usarMovimento(estado, ctx, j, eventos);
    expect(j.movimentoClasse?.modo).toBeUndefined();
    expect(fracaoMira(ctx, j, estado.tick)).toBeCloseTo(0.3, 2);
    usarMovimento(estado, ctx, j, eventos);
    expect(j.movimentoClasse?.modo).toBeUndefined();
  });
});
