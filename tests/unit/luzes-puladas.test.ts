// 24/12/2026 (D-242): o entardecer não pode mudar o número de luzes da cena (cada mudança recompila todos os materiais).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { comLuzesPuladas } from '../../src/render/cena3d/luzes-puladas';
import { criarLuz3d, forcaDasTochas, LUZES_PONTUAIS, type FonteDeLuz } from '../../src/render/cena3d/luz3d';
import BALANCE from '../../src/data/balance.json' with { type: 'json' };

// Lido antes dos testes: criar a luz da cena troca o trecho.
const original = THREE.ShaderChunk.lights_fragment_begin;

describe('as luzes da cena 3D ao longo do dia', () => {
  const quadros = BALANCE.mundo.ciclo.quadros;
  const fontes: FonteDeLuz[] = [{ x: 1, y: 1, z: 1, cor: 0xffa040, forca: 2, raio: 4 }];

  it('são sempre as mesmas, do meio-dia à noite fechada', () => {
    const cena = new THREE.Scene();
    const luz = criarLuz3d(cena, null, false);
    const acesas = () => {
      const l: THREE.Light[] = [];
      cena.traverseVisible((o) => { if (o instanceof THREE.Light) l.push(o); });
      return l;
    };
    const iluminando = () => acesas().filter((l) => l instanceof THREE.PointLight && l.intensity > 0).length;
    const inicio = acesas();
    expect(inicio.filter((l) => l instanceof THREE.PointLight)).toHaveLength(LUZES_PONTUAIS);
    for (const nivel of [quadros.dia.nivel, 0.1, 0.16, 0.23, quadros.entardecer.nivel, quadros.noite.nivel, 0.2, 0.1, quadros.dia.nivel]) {
      luz.atualizar(0, 0, 0, 0, 10, fontes, { ambiente: 0, nivel });
      expect(acesas()).toEqual(inicio);
      expect(iluminando()).toBe(nivel > quadros.dia.nivel ? 1 : 0);
    }
  });

  it('as tochas acendem aos poucos, de zero no dia claro', () => {
    expect(forcaDasTochas(quadros.dia.nivel)).toBe(0);
    let antes = 0;
    for (let e = quadros.dia.nivel; e <= 1; e += 0.005) {
      const f = forcaDasTochas(e);
      expect(f).toBeGreaterThanOrEqual(antes);
      expect(f - antes).toBeLessThan(0.12);
      antes = f;
    }
  });
});

describe('o trecho das luzes pontuais no shader', () => {
  it('ainda tem a forma que a troca espera nesta versão do three, e o resto fica igual', () => {
    const novo = comLuzesPuladas(original) ?? '';
    // Um laço só, que pula a apagada e a que não alcança o ponto, antes do trecho do three (que segue como alternativa).
    expect(novo).toContain('if ( pointLights[ i ].color == vec3( 0.0 ) ) continue;');
    expect(novo).toMatch(/if \( directLight\.visible \) RE_Direct\(/);
    const inicio = novo.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && ( NUM_POINT_LIGHT_SHADOWS == 0 )');
    const alternativa = novo.indexOf('#elif ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )');
    expect(inicio).toBeGreaterThan(0);
    expect(alternativa).toBeGreaterThan(inicio);
    expect(novo.slice(0, inicio) + novo.slice(alternativa).replace('#elif', '#if')).toBe(original);
    // A conta da luz e a soma são as do three: se ele mudar os argumentos, este laço muda junto.
    expect(original).toContain('getPointLightInfo( pointLight, geometryPosition, directLight );');
    expect(original).toContain(/RE_Direct\([^;]+;/.exec(novo)?.[0] ?? 'sem a soma');
  });

  it('não mexe num trecho desconhecido', () => {
    expect(comLuzesPuladas('void main() {}')).toBeNull();
  });
});
