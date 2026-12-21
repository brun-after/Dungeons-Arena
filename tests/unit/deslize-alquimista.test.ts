import { describe, expect, it } from 'vitest';
import { Color, InstancedMesh, Matrix4, Scene } from 'three';
import { beber } from '../../src/combat/alquimista/corpo';
import { usarMovimento } from '../../src/combat/movimento-classe';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { TrilhasDeslize } from '../../src/render/movimento/trilhas-deslize';
import { Retorta3d } from '../../src/render/vfx/ultimates/retorta3d';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function montar() {
  const mapa = [...SALA_ABERTA];
  mapa[5] = '#......#...#';
  const ctx = contexto(faseDeTexto(mapa));
  const classe = CONTEUDO.classes.get('alquimista');
  if (!classe) throw Error('Classe ausente');
  const s = criarEstado({ semente: 11, faseId: ctx.fase.id });
  const e = criarJogador(classe, 'a', 2, 5, ctx.balance);
  s.entidades.push(e);
  const avancar = (n: number) => {
    for (let i = 0; i < n; i++) simular(s, ctx, [], [], DT_MS);
  };
  const deslizar = (botao: number) => { usarMovimento(s, ctx, e, [], 1, 0, undefined, botao); };
  return { ctx, e, s, avancar, deslizar };
}

describe('Deslizamento do Alquimista', () => {
  it('baixa o corpo ao arrancar e freia antes do fim da viagem, sem depender de eventos', () => {
    const { e, s, deslizar } = montar();
    const corpo = new CorpoEmMovimento({ posicao: j => ({ x: j.px, y: j.py }), tipoDe: () => null });
    deslizar(1);
    const m = e.movimentoClasse?.modo;
    if (!m) throw Error('Movimento ausente');
    expect(corpo.ajuste(e, 0, s)?.deslize?.peso).toBe(0);
    s.tick += 12;
    expect(corpo.ajuste(e, 200, s)?.deslize).toMatchObject({ peso: 1, freio: 0 });
    m.restante = .3;
    const fim = corpo.ajuste(e, 800, s)?.deslize;
    expect(fim?.peso).toBeLessThan(.1);
    expect(fim?.freio).toBeGreaterThan(.9);
  });

  it('desenha o metal até os pés, para no muro e seca com o campo', () => {
    const { e, s, deslizar, avancar } = montar();
    const trilhas = new TrilhasDeslize();
    const corpo = new CorpoEmMovimento({ posicao: j => ({ x: j.px, y: j.py }), tipoDe: () => null });
    deslizar(1);
    const marcas: number[] = [];
    const quadro = () => {
      trilhas.quadro(s, r => {
        expect(r.resina).toBe(false);
        marcas.push(r.ate.x);
      });
    };
    quadro();
    expect(marcas).toHaveLength(0);
    for (let i = 0; i < 23; i++) {
      avancar(1);
      corpo.ajuste(e, s.tick * DT_MS, s);
      quadro();
    }
    expect(e.movimentoClasse?.modo).toBeUndefined();
    expect(corpo.ajuste(e, s.tick * DT_MS, s)?.deslize?.peso).toBeGreaterThan(0);
    expect(corpo.ajuste(e, s.tick * DT_MS + 160, s)?.deslize).toBeUndefined();
    expect(marcas.at(-1)).toBeCloseTo(e.px);
    expect(Math.max(...marcas)).toBeLessThan(7);
    e.x = e.px = 1;
    quadro();
    expect(marcas.at(-1)).toBeGreaterThan(5);
    s.tick = e.alquimia?.rio?.ateTick ?? 0;
    marcas.length = 0;
    quadro();
    expect(marcas).toHaveLength(0);
  });

  for (const botao of [0, 1]) it(`liga a resina da mistura entre pulsos no botão ${botao}`, () => {
    const { e, s, ctx, deslizar, avancar } = montar();
    const cena = new Scene();
    const efeitos = new Retorta3d(cena, () => 0);
    const trilha = cena.getObjectByName('retorta-trilha');
    if (!(trilha instanceof InstancedMesh)) throw Error('Faixa ausente');
    beber(s, ctx, e, 'eter', 'resina', []);
    deslizar(botao);
    avancar(11);
    expect(s.residuos?.length ?? 0).toBe(0);
    efeitos.quadro(s);
    expect(trilha.count).toBeGreaterThan(1);
    let fim = 2;
    for (let i = 0; i < trilha.count; i++) {
      const cor = new Color(), m = new Matrix4();
      trilha.getColorAt(i, cor);
      trilha.getMatrixAt(i, m);
      expect(cor.r).toBeGreaterThan(cor.b);
      const x = m.elements[12] - .5, raio = m.elements[0];
      expect(x - raio).toBeLessThan(fim);
      fim = x + raio;
    }
    expect(fim).toBeGreaterThanOrEqual(e.px);
    if (e.retorta) delete e.retorta.mutacoes;
    efeitos.quadro(s);
    const cor = new Color();
    trilha.getColorAt(0, cor);
    expect(cor.r).toBeGreaterThan(cor.b);
    efeitos.destruir();
  });
});
