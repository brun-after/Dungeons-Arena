import * as THREE from 'three';

/** Sol suspenso sobre a coroa. A luz atinge o traje e o chão sem cobrir o corpo. */
export class LuzAlvorada extends THREE.Group {
  private readonly luz = new THREE.SpotLight(0xffdf95, 4, 3.2, 0.49, 0.85, 1.5);
  private readonly sol = new THREE.Mesh(new THREE.OctahedronGeometry(0.095), new THREE.MeshBasicMaterial({ color: 0xfffbee }));
  private readonly raios = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({
    color: 0xffdb73, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }), 24);
  private readonly brilho = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 ponto;
      void main() {
        ponto = uv * 2. - 1.;
        vec4 centro = modelViewMatrix * vec4(0., 0., 0., 1.);
        centro.xy += position.xy;
        gl_Position = projectionMatrix * centro;
      }`,
    fragmentShader: `
      varying vec2 ponto;
      void main() {
        float r = length(ponto);
        float eixo = min(abs(ponto.x), abs(ponto.y));
        float estrela = exp(-eixo * 58.) * (1. - smoothstep(.08, .92, r));
        float intensidade = pow(max(0., 1. - r), 3.) + estrela * .65;
        gl_FragColor = vec4(1., .68, .24, intensidade);
      }`,
  }));
  private readonly matriz = new THREE.Matrix4();

  constructor() {
    super();
    this.luz.position.set(0.24, 2.05, 0.28);
    this.add(this.luz, this.luz.target, this.sol, this.raios, this.brilho);
    this.raios.frustumCulled = false;
  }

  atualizar(origem: THREE.Vector3, ms: number): void {
    this.position.copy(origem);
    const t = ms / 1000;
    this.luz.intensity = 4 + 0.45 * Math.sin(t * 3);
    this.sol.position.y = 1.68 + 0.035 * Math.sin(t * 2);
    this.brilho.position.copy(this.sol.position);
    this.sol.rotation.y = t;
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 6 + t * 0.32;
      const f = (i * 0.618 + t * 0.45) % 1;
      const raio = i < 12 ? 0.21 : 0.19 + 0.29 * f;
      const largura = i < 12 ? 0.018 : 0.015 * Math.sin(f * Math.PI);
      const h = i < 12 ? (i % 2 ? 0.045 : 0.09) : largura * 4;
      this.matriz.makeScale(largura, h, largura);
      this.matriz.setPosition(Math.cos(a) * raio, this.sol.position.y - (i < 12 ? 0 : f * 1.44), Math.sin(a) * raio);
      this.raios.setMatrixAt(i, this.matriz);
    }
    this.raios.instanceMatrix.needsUpdate = true;
  }

  destruir(): void {
    this.removeFromParent();
    this.luz.dispose();
    this.raios.dispose();
    for (const m of [this.sol, this.raios, this.brilho]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
