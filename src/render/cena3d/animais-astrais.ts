import * as THREE from 'three';
import { PACOTE, type FilaDeProgramas } from './fila-de-programas';
import pacote from '../../assets/animais-astrais.bin?url';
import { ANIMAIS, type Animal } from '../../combat/druida/dados';

interface Modelo {
  geo: THREE.BufferGeometry;
  medida: number;
  poses: Float32Array;
  passo: number;
  quadros: number;
}

/** O pacote de tools/sprites/animais-astrais.ts é compartilhado por todos os druidas da cena. */
function ler(dados: ArrayBuffer) {
  const modelos = new Map<Animal, Modelo>();
  let offset = 0;
  for (const animal of ANIMAIS) {
    const cab = new DataView(dados, offset);
    const n = cab.getFloat32(0, true), ni = cab.getFloat32(4, true);
    const passo = cab.getFloat32(8, true) * 16, quadros = cab.getFloat32(12, true);
    const medida = cab.getFloat32(16, true);
    offset += 20;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dados, offset, n * 3), 3));
    offset += n * 12;
    geo.setAttribute('normalPivo', new THREE.BufferAttribute(new Int8Array(dados, offset, n * 4), 4));
    offset += n * 4;
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(dados, offset, ni), 1));
    offset += 2 * (ni + ni % 2);
    const poses = new Float32Array(dados, offset, passo * quadros);
    offset += poses.byteLength;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3 * medida);
    modelos.set(animal, { geo, medida, poses, passo, quadros });
  }
  return modelos;
}

// Uma só passada. A borda de Fresnel e as ondas de luz seguem a superfície
// da fera no espaço local, sem luz extra, texturas de tela ou cópia do ator.
function uniformes() {
  return {
    ossos: { value: new Float32Array(32 * 16) }, tempo: { value: 0 },
    intensidade: { value: 1 }, tom: { value: new THREE.Color() },
  };
}

function materialAstral() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: uniformes(),
    vertexShader: `
      attribute vec4 normalPivo;
      uniform mat4 ossos[32];
      varying vec3 local;
      varying float borda, luz;
      void main() {
        mat4 osso = ossos[int(normalPivo.w)];
        local = (osso * vec4(position, 1.)).xyz;
        vec3 n = normalize(normalMatrix * mat3(osso) * normalPivo.xyz);
        vec4 vista = modelViewMatrix * vec4(local, 1.);
        vec3 olho = isOrthographic ? vec3(0.,0.,1.) : normalize(-vista.xyz);
        borda = 1. - abs(dot(n, olho));
        luz = clamp(dot(n, vec3(-.36,.8,.48)) * .5 + .5, 0., 1.);
        gl_Position = projectionMatrix * vista;
      }`,
    fragmentShader: `
      uniform float tempo, intensidade;
      uniform vec3 tom;
      varying vec3 local;
      varying float borda, luz;
      void main() {
        float fita = sin(local.z * 7. + local.y * 12. + tempo * 5. + sin(5. * local.x + tempo));
        float fio = smoothstep(.85,1.,fita);
        float halo = smoothstep(.13,.95,borda);
        vec3 sombra = vec3(.016,.034,.15);
        vec3 corpo = mix(sombra, tom, .08 + .62*luz*luz + .12*fita);
        vec3 luzFria = mix(tom,vec3(.82,1.,.96),halo);
        vec3 cor = mix(corpo, luzFria, min(1.,halo + .32*fio));
        gl_FragColor = vec4(cor, intensidade * (.64 + .32*halo + .04*fio));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const TONS: Record<Animal, number> = {
  lobo: 0x4affda, urso: 0xffbf64, falcao: 0x65dcff, cervo: 0x9fffa5,
  sapo: 0xb7ef76, tatu: 0xf49d78, revoada: 0xb997ff,
};

export class AnimaisAstrais {
  private modelos?: Map<Animal, Modelo>;
  private iniciado = false;
  /** 24/12/2026 (D-240): o pacote e o programa ainda não chegaram (até lá, quem está em forma astral é o próprio corpo). */
  preparando = false;
  private destruido = false;
  private readonly livres: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private usados = 0;

  constructor(private readonly cena: THREE.Scene) {}

  preparar(fila: Pick<FilaDeProgramas, 'aquecer'>): Promise<void> | undefined {
    if (this.iniciado || this.destruido) return;
    this.iniciado = this.preparando = true;
    return this.carregar(fila);
  }

  /** Lido de novo depois de cada espera: a cena pode ter acabado no meio dela. */
  private encerrado(): boolean { return this.destruido; }

  private async carregar(fila: Pick<FilaDeProgramas, 'aquecer'>) {
    try {
      const resposta = await fetch(pacote);
      if (!resposta.ok) throw Error('Pacote astral indisponível');
      const dados = await resposta.arrayBuffer();
      if (this.destruido) return;
      const modelos = ler(dados);
      const lobo = modelos.get('lobo');
      if (lobo) await fila.aquecer({ raiz: null, distancia: 0 }, [this.criar(lobo.geo)], PACOTE.detalhe);
      // Só agora: com os modelos à mão antes do programa, o primeiro desenho parava a página até ele compilar.
      if (this.encerrado()) for (const m of modelos.values()) m.geo.dispose();
      else this.modelos = modelos;
    } catch {
      // Sem o pacote, conserva o modelo de jogo.
      // Falha persistente não deve provocar uma requisição por quadro.
    } finally {
      this.preparando = false;
    }
  }

  private criar(geo: THREE.BufferGeometry) {
    const malha = new THREE.Mesh(geo, materialAstral());
    malha.visible = false;
    this.cena.add(malha);
    this.livres.push(malha);
    return malha;
  }

  mostrar(animal: Animal, origem: THREE.Vector3, angulo: number, escala: number, segundos: number, impulso?: number, tom = TONS[animal]) {
    const modelo = this.modelos?.get(animal);
    if (!modelo || (impulso !== undefined && impulso >= 1)) return false;
    const malha = this.livres[this.usados] ?? this.criar(modelo.geo);
    this.usados++;
    malha.geometry = modelo.geo;
    malha.visible = true;
    malha.position.copy(origem);
    malha.rotation.set(0, Math.PI / 2 - angulo, 0, 'YXZ');
    const u = malha.material.uniforms as ReturnType<typeof uniformes>;
    const fase = (segundos % 0.6) / 0.6 * modelo.quadros;
    const k = Math.floor(fase), f = fase - k;
    const a = k * modelo.passo, b = (k + 1) % modelo.quadros * modelo.passo;
    const matrizes = u.ossos.value;
    for (let i = 0; i < modelo.passo; i++) {
      const x = modelo.poses[a + i] ?? 0;
      matrizes[i] = x + ((modelo.poses[b + i] ?? x) - x) * f;
    }
    u.tempo.value = segundos;
    u.tom.value.setHex(tom);
    u.intensidade.value = 1;
    let tamanho = escala * 1.22;
    if (impulso !== undefined) {
      const t = Math.min(1, impulso);
      const recuo = (0.18 + t * 0.76) * escala;
      malha.position.x -= Math.cos(angulo) * recuo;
      malha.position.z -= Math.sin(angulo) * recuo;
      malha.position.y -= escala * (0.82 + 0.46 * t);
      malha.rotation.x = -0.42 + 0.52 * t;
      u.intensidade.value = 1 - t * t;
      tamanho *= 0.95 - 0.45 * t * t;
    }
    malha.scale.setScalar(tamanho / modelo.medida);
    return true;
  }

  /** Mesma malha e mesmo programa da Disparada. Devolve a vaga antes do primeiro pedido real. */
  amostrar(desenhar: () => void): void {
    if (!this.modelos || this.usados) return;
    const origem = new THREE.Vector3(0.5, 0, 0.5);
    try {
      for (const animal of ANIMAIS) {
        if (this.mostrar(animal, origem, 0, 1, 0.3)) desenhar();
        this.usados = 0;
      }
    } finally {
      this.usados = 0;
      this.finalizarPedidos();
    }
  }

  finalizarPedidos() {
    for (let i = this.usados; i < this.livres.length; i++) {
      const m = this.livres[i];
      if (m) m.visible = false;
    }
    this.usados = 0;
  }

  destruir() {
    this.destruido = true;
    for (const m of this.livres) { m.removeFromParent(); m.material.dispose(); }
    for (const modelo of this.modelos?.values() ?? []) modelo.geo.dispose();
    this.livres.length = 0;
    this.modelos?.clear();
  }
}
