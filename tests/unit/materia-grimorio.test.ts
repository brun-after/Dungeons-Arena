import { Container, Texture } from 'pixi.js';
import { BufferGeometry, InstancedMesh, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { desenharVortice } from '../../src/render/movimento/vortice-artifice';
import { Materia3d } from '../../src/render/cena3d/materia3d';
import { Pincel } from '../../src/render/vfx/pincel';
import { Espaco, espacoDo, projetarLente, type Frente } from '../../src/render/vfx/grimorio/espaco';
import { formaDe } from '../../src/render/vfx/grimorio/formas';
import { voo } from '../../src/render/vfx/grimorio/continuos';
import { passagem, reacao } from '../../src/render/vfx/grimorio/reacao';
import type { Tela } from '../../src/render/vfx/grimorio/tracos';
import { PRESETS_PARTICULA } from '../../src/render/presets-particula';
import { CONTEUDO } from '../apoio/fases';

describe('Matéria no espaço da câmera', () => {
  it('as chamas e a fumaça sobem em qualquer direção de tiro e o sprite seguinte recupera a rotação', () => {
    const pai = new Container();
    const p = new Pincel(pai, () => Texture.WHITE);
    for (const nome of ['labareda', 'fagulha_alta', 'fagulha_baixa', 'chama3', 'espectro', 'lamina'] as const) {
      for (const ang of [Math.PI / 2, -Math.PI / 2, Math.PI, 5.9]) {
        p.comecar();
        p.desenhar(nome, 2, 2, { rot: ang, sy: -1, plano: 0.4 });
        const s = pai.children[0]?.children[0];
        if (!s) throw new Error('Sprite ausente');
        s.updateLocalTransform();
        if (nome === 'lamina') expect(s.localTransform.d).toBeCloseTo(-Math.cos(ang) * 0.4);
        else {
          expect(s.localTransform.d).toBeGreaterThan(0.98);
          expect(Math.abs(s.localTransform.c)).toBeLessThan(0.13);
        }
      }
    }
    p.destruir();
  });

  it.each([false, true])('a fumaça de trevas sobe no rastro e se dispersa no impacto (mínimo %s)', simples => {
    const h = CONTEUDO.habilidades.get('projetil_trevas');
    if (!h) throw new Error('Projétil ausente');
    const f = formaDe(h);
    const em = { x: 60, y: 40 };
    const amostra = (t: number, impacto: boolean) => {
      const fios: number[] = [];
      const p: Tela = {
        desenhar(nome, _x, y, traco) {
          expect(nome).toBe('espectro');
          if (traco?.alpha) fios.push(y);
        },
        esticar() { throw new Error('Rastro sólido'); },
      };
      if (impacto) reacao(p, f, em, em, t, simples, true);
      else passagem(p, f, { x: 0, y: 40 }, em, t, simples);
      return fios;
    };
    for (const impacto of [true, false]) {
      const inicio = amostra(0.1, impacto);
      expect(inicio.length).toBeGreaterThan(0);
      expect(amostra(0.2, impacto)[0]).toBeLessThan(inicio[0] ?? 0);
    }
    expect(amostra(1, true)).toHaveLength(0);
  });

  it('as trevas emitem fumaça ascendente que conserva o preto e se apaga', () => {
    for (const nome of ['mat_trevas', 'con_trevas', 'trans_trevas', 'portal_trevas', 'aura_definhando'] as const) {
      for (const e of PRESETS_PARTICULA[nome]) {
        expect(e).toMatchObject({ textura: 'espectro', direcao: 'cima', aditivo: false, cor: 0xffffff });
        expect(e.velocidade[0]).toBeGreaterThan(0);
        expect(e.gravidade).toBeLessThan(0);
        expect(e.alpha[1]).toBe(0);
      }
    }
  });

  it('a refração acompanha o caminho do disparo e desaparece no quadro seguinte', () => {
    const mundo = new Container();
    const efeitos = mundo.addChild(new Container());
    const p = new Pincel(efeitos, () => Texture.WHITE);
    const h = CONTEUDO.habilidades.get('agulha_mental');
    if (!h) throw new Error('Agulha ausente');
    const pontos = [{ x: 4, y: 14 }, { x: 56, y: 70 }];
    voo(p, formaDe(h), pontos, 0.6, false);
    const espaco = espacoDo(mundo);
    expect(espaco.lentes[0]).toMatchObject(pontos[1] ?? {});
    mundo.scale.set(2);
    mundo.position.set(10, 20);
    mundo.pivot.set(1, 1);
    const u = new Float32Array(4);
    projetarLente(mundo, espaco.lentes[0], u);
    expect(Array.from(u).slice(0, 3)).toEqual([120, 158, 102]);
    p.comecar();
    voo(p, formaDe(h), pontos, 0.6, true);
    expect(espaco.lentes).toHaveLength(0);
    p.destruir();
  });

  it('o vórtice fecha no salto e inverte a mesma refração na chegada', () => {
    const lente = (u: number, rei = false, reduzido = false) => {
      const espaco = new Espaco();
      desenharVortice(espaco, { x: 8, y: 40 }, u, rei, reduzido);
      return espaco.lentes[0];
    };
    for (const u of [0, .5, 1]) expect(lente(u)).toBeUndefined();
    expect(lente(.25)).toEqual(lente(.75));
    expect(lente(.25)).toMatchObject({ x: 8, y: 15, vortice: -.5, forca: 1 });
    expect(lente(.25, true)).toMatchObject({ vortice: .5 });
    expect(lente(.25, false, true)?.forca).toBeLessThan(1);
  });

  it('limita o custo de lentes simultâneas e isola as câmeras', () => {
    const a = new Espaco();
    for (let i = 0; i < 100; i++) a.lente(i, 7, 13, 1);
    expect(a.lentes).toHaveLength(3);
    expect(espacoDo(new Container()).lentes).toHaveLength(0);
    const dados = new Float32Array(4).fill(1);
    projetarLente(new Container(), undefined, dados);
    expect(Array.from(dados)).toEqual([0, 0, 0, 0]);
  });

  it('as rochas, cristais e gotas têm geometria, obedecem ao relevo e são reaproveitados', () => {
    const cena = new Scene();
    const sistema = new Materia3d(cena, () => 2);
    const frentes: Frente[] = (['terra', 'gelo', 'veneno'] as const).map(tinta => ({
      x: 3, y: 5, t: 0.42, raio: 1, giro: true, tumulo: false, muralha: false, fincado: false, tinta,
    }));
    sistema.quadro(frentes, []);
    const pedra = cena.children[0];
    if (!(pedra instanceof InstancedMesh)) throw new Error('Malha de terra ausente');
    expect(pedra.count).toBe(0); // Nenhuma órbita solta, só há relevo onde existe colisão.
    const campo = { tipo: 'muralha' as const, elemento: 'terra' as const, x: 3, y: 5, id: 1,
      donoId: 'm', equipe: 'grupo', raio: 0, ateTick: 180, proximoPulso: 0, intervaloTicks: 0, efeito: null };
    sistema.quadro(frentes, [], [campo], 30, [0, 0, 10, 10]);
    expect(cena.children).toHaveLength(3);
    for (const obj of cena.children) {
      if (!(obj instanceof InstancedMesh)) throw new Error('Lote ausente');
      if (obj === pedra) {
        expect(obj.count).toBe(3);
        expect(obj.instanceMatrix.array[13]).toBeCloseTo(1.92);
        expect(obj.instanceMatrix.array[5]).toBeGreaterThan(0.5);
      } else {
        expect(obj.count).toBe(8);
        expect(obj.instanceMatrix.array[13]).toBeGreaterThan(2);
      }
      expect((obj.geometry as BufferGeometry).getAttribute('normal').count).toBeGreaterThan(20);
    }
    sistema.quadro([], [], [campo], 35, [10, 10, 20, 20]);
    expect(pedra.visible).toBe(false);
    sistema.quadro([], [], [campo], 180);
    expect(cena.children.every(o => !o.visible)).toBe(true);
    sistema.destruir();
    expect(cena.children).toHaveLength(0);
  });
});
