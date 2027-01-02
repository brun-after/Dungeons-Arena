import { GlProgram, Mesh, MeshGeometry, Shader, UniformGroup, type Container } from 'pixi.js';
import { GAS } from './gas-artifice';
import { alturaDoJetpack, type propulsao } from './voo-artifice';
import type { Espaco } from '../vfx/grimorio/espaco';

type Ponto = { x: number; y: number };

/** Pulso simétrico. O raio se fecha antes da mudança de posição no meio do teleporte. */
export function desenharVortice(espaco: Espaco, p: Ponto, u: number, rei: boolean, reduzido: boolean): void {
  const t = 1 - Math.abs(2 * u - 1);
  const pulso = Math.min(1, t * 3.2, (1 - t) * 5);
  const peso = pulso * pulso * (3 - 2 * pulso);
  const raio = 35 + 58 * Math.sin(Math.PI * t);
  espaco.lente(p.x, p.y - 25, raio, peso * (reduzido ? .24 : 1), (rei ? 1 : -1) * t);
}

// O atlas não tem ossos. As duas saídas usam cortes frontais do mesmo volume.
function chama(pai: Container) {
  const dados = new UniformGroup({
    uTempo: { value: 0, type: 'f32' }, uRei: { value: 0, type: 'f32' },
  });
  const shader = new Shader({
    resources: { motor: dados },
    glProgram: GlProgram.from({
      name: 'jato-artifice',
      vertex: `
        in vec2 aPosition;
        uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix;
        out vec2 vPonto;
        void main() {
          vPonto = aPosition;
          vec3 p = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.);
          gl_Position = vec4(p.xy, 0., 1.);
        }`,
      fragment: `
        in vec2 vPonto;
        uniform float uTempo, uRei;
        out vec4 finalColor;
        ${GAS}
        void main() {
          vec3 p = vec3((vPonto.x - .5) * .48, -vPonto.y, .24);
          finalColor = plasma(p, vec3(0.,0.,-1.), uTempo, uRei > .5);
        }`,
    }),
  });
  const malha = pai.addChild(new Mesh({ geometry: new MeshGeometry({}), shader }));
  malha.blendMode = 'add';
  malha.pivot.x = .5;
  return { malha, shader, u: dados.uniforms };
}

export class JatosDoAtlas {
  private readonly jatos: ReturnType<typeof chama>[] = [];
  private usados = 0;

  constructor(private readonly pai: Container) {}

  limpar(): void {
    for (const jato of this.jatos) jato.malha.visible = false;
    this.usados = 0;
  }

  desenhar(p: Ponto, motor: ReturnType<typeof propulsao>, rei: boolean): void {
    const y = p.y - alturaDoJetpack(motor);
    for (const lado of [-1, 1]) {
      const i = this.usados++;
      const { malha, u } = this.jatos[i] ??= chama(this.pai);
      malha.visible = true;
      malha.position.set(p.x + lado * 6, y - 3);
      malha.scale.set(22 * motor.motor, (30 - motor.alto * 10 + motor.pulso * 2 + motor.impulso * 8) * motor.motor);
      malha.rotation = -lado * (.18 - .13 * motor.alto);
      u.uTempo = (motor.tempo ?? 0) + lado * 2;
      u.uRei = rei ? 1 : 0;
    }
  }

  destruir(): void {
    for (const { malha, shader } of this.jatos) {
      malha.geometry.destroy();
      malha.destroy();
      shader.destroy();
    }
  }
}
