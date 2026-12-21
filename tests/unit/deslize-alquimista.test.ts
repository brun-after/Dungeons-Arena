import { describe, expect, it } from 'vitest';
import { Color, InstancedMesh, Matrix4, Scene, ShaderMaterial, Vector3 } from 'three';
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

function faixaNaCena(cena: Scene): InstancedMesh {
  const faixa = cena.getObjectByName('retorta-deslize');
  if (!(faixa instanceof InstancedMesh)) throw Error('Faixa ausente');
  return faixa as InstancedMesh;
}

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

  it('desenha o líquido até os pés, para no muro e seca com o campo', () => {
    const { e, s, deslizar, avancar } = montar();
    const trilhas = new TrilhasDeslize();
    const corpo = new CorpoEmMovimento({ posicao: j => ({ x: j.px, y: j.py }), tipoDe: () => null });
    deslizar(1);
    const marcas: number[] = [];
    const quadro = () => {
      trilhas.quadro(s, r => {
        expect(r.resina).toBe(false);
        marcas.push(r.pontos.at(-1)?.x ?? NaN);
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

  it('recupera a curva completa ao entrar e a corta nos pés interpolados durante o movimento', () => {
    const { e, s, deslizar } = montar();
    deslizar(1);
    const celulas = [{x:2,y:5},{x:2.5,y:5},{x:2.9,y:4.8},{x:3.1,y:4.4},{x:3.1,y:4}];
    e.alquimia = { rio: { celulas, ateTick:120, resina:true } };
    const trilhas = new TrilhasDeslize();
    const pes = {x:3,y:4.6};
    const quadros: unknown[] = [];
    trilhas.quadro(s, t => quadros.push(t), () => pes);
    if (e.movimentoClasse) delete e.movimentoClasse.modo;
    new TrilhasDeslize().quadro(s, t => quadros.push(t), () => ({x:1,y:1}));
    expect(quadros).toEqual([
      { pontos: [...celulas.slice(0,3), pes], resina:true },
      { pontos: celulas, resina:true },
    ]);
    expect(celulas).toHaveLength(5);
  });

  it('une as duas margens na curva sem sobrepor o verde nem cobrir o chão com polígonos opacos', () => {
    const { e, s } = montar();
    const celulas = [{x:2,y:5},{x:2.5,y:5},{x:2.9,y:4.8},{x:3.1,y:4.4},{x:3.1,y:4}];
    e.alquimia = { rio: { celulas, ateTick:120 } };
    const cena = new Scene();
    const efeitos = new Retorta3d(cena, x => x*.2);
    efeitos.quadro(s);
    const trilha = faixaNaCena(cena);
    if (!(trilha.material instanceof ShaderMaterial)) throw Error('Material ausente');
    expect(trilha.material.transparent).toBe(true);
    expect(trilha.material.depthWrite).toBe(false);
    expect(trilha.count).toBe(celulas.length-1);
    const cortes = trilha.geometry.getAttribute('cortes');
    const borda = (i: number, ponta: number, lado: number) => {
      const m = new Matrix4();
      trilha.getMatrixAt(i,m);
      const curva = ponta === 1 ? cortes.getY(i) : cortes.getX(i);
      const v = new Vector3(ponta,0,lado).applyMatrix4(m);
      v.x += m.elements[10]*curva*lado;
      v.z -= m.elements[8]*curva*lado;
      return v;
    };
    for (let i=1; i<trilha.count; i++) {
      for (const lado of [-1,1]) expect(borda(i-1,1,lado).distanceTo(borda(i,-1,lado))).toBeLessThan(.00001);
    }
    expect(trilha.geometry.getAttribute('secundario').getY(0)).toBeGreaterThan(.8);
    efeitos.destruir();
  });

  for (const botao of [0, 1]) it(`liga a resina da mistura entre pulsos no botão ${botao}`, () => {
    const { e, s, ctx, deslizar, avancar } = montar();
    const cena = new Scene();
    const efeitos = new Retorta3d(cena, () => 0);
    const trilha = faixaNaCena(cena);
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
      expect(cor.g).toBeGreaterThan(Math.max(cor.r, cor.b));
      const x = m.elements[12] - .5, raio = m.elements[0];
      expect(x - raio).toBeCloseTo(fim, 5);
      fim = x + raio;
    }
    expect(fim).toBeCloseTo(e.px, 5);
    if (e.retorta) delete e.retorta.mutacoes;
    efeitos.quadro(s);
    const filete = trilha.geometry.getAttribute('secundario');
    expect(filete.getX(0)).toBeGreaterThan(filete.getY(0));
    expect(filete.getY(0)).toBeGreaterThan(filete.getZ(0));
    efeitos.destruir();
  });
});
