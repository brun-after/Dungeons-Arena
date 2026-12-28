// Preparação do WebGL para o primeiro uso dos materiais. No ANGLE/D3D11, consultar
// os uniformes logo após linkProgram pode parar o quadro por mais de um segundo.
// compileAsync usa KHR_parallel_shader_compile quando disponível. A cena só começa
// depois da preparação, em paralelo ao carregamento das texturas e personagens.
import * as THREE from 'three';
import { materialDaAgua } from './agua3d';
import { materialDaAura } from './aura-da-arma3d';
import { malhaDoChao } from './chao-elemental3d';
import { materialExtraordinario } from './malha-extraordinaria';
import { materialDosPenhascos } from './penhascos3d';
import { materialDoVeu } from './veu-do-espelho3d';
import { materialDaLuz, materialDoCorpo, novosUniformesTecno } from './artifice/tinta';

// O ANGLE também pode finalizar o código nativo somente no primeiro desenho.
// A cerca sinaliza a conclusão sem bloquear o JS com gl.finish ou leitura de pixels.
export function esperarGpu(gl: WebGL2RenderingContext): Promise<void> {
  const cerca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!cerca) return Promise.resolve();
  gl.flush();
  const inicio = performance.now();
  return new Promise(resolve => {
    const verificar = () => {
      if (!gl.isContextLost() && performance.now() - inicio < 15000 && gl.clientWaitSync(cerca, 0, 0) === gl.TIMEOUT_EXPIRED) {
        setTimeout(verificar, 16);
        return;
      }
      gl.deleteSync(cerca);
      resolve();
    };
    setTimeout(verificar, 0);
  });
}

export function prepararProgramas3d(renderer: THREE.WebGLRenderer, cena: THREE.Scene, camera: THREE.Camera) {
  // Geometrias mínimas com os mesmos atributos e materiais do desenho real.
  const grupo = new THREE.Group();
  const geometria = new THREE.PlaneGeometry();
  geometria.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  const map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  map.needsUpdate = true;
  const materiais: THREE.Material[] = [];
  const incluir = (m: THREE.Material, tipo: 'comum' | 'lote' | 'flora' = 'comum'): THREE.Mesh => {
    materiais.push(m);
    let malha: THREE.Mesh;
    if (tipo === 'lote' || tipo === 'flora') {
      const lote = new THREE.InstancedMesh(geometria, m, 1);
      if (tipo === 'flora') lote.setColorAt(0, new THREE.Color());
      malha = lote;
    } else malha = new THREE.Mesh(geometria, m);
    grupo.add(malha);
    return malha;
  };
  /** A sombra tem um programa só dela, que nem `compileAsync` prepara: nasce quando o sol desenha a peça. */
  const projetar = (malha: THREE.Mesh) => {
    malha.castShadow = true;
    malha.frustumCulled = false;
    (malha.material as THREE.Material).shadowSide = THREE.DoubleSide;
  };
  const lado = THREE.DoubleSide;
  // Piso antes e depois de receber a textura, penhascos, paredes e placas de monstros.
  incluir(new THREE.MeshLambertMaterial());
  incluir(new THREE.MeshLambertMaterial({ map }));
  projetar(incluir(new THREE.MeshLambertMaterial({ map, side: lado })));
  projetar(incluir(new THREE.MeshLambertMaterial({ side: lado })));
  incluir(materialDosPenhascos());
  incluir(new THREE.MeshLambertMaterial({ map, side: lado, alphaTest: 0.5 }));
  // A placa do monstro que some ou fica translúcido (placas3d.ts): a primeira morte parava o quadro.
  incluir(new THREE.MeshLambertMaterial({ map, side: lado, alphaTest: 0.05, transparent: true, forceSinglePass: true }));
  // Telhados translúcidos são desenhados por dentro e por fora.
  for (const side of [THREE.BackSide, THREE.FrontSide] as const) {
    incluir(new THREE.MeshLambertMaterial({ map, side, transparent: true }));
  }
  projetar(incluir(new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, vertexColors: true }), 'flora'));
  incluir(new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true }), 'lote');
  incluir(new THREE.MeshLambertMaterial({ vertexColors: true }), 'flora');
  incluir(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 'flora');
  // 26/12/2026 (D-251): a aura das armas do Arqueiro. Qualquer pessoa pode encontrar um.
  incluir(materialDaAura(), 'flora');
  incluir(materialDoVeu()); // D-253: o véu da Linha do Espelho.
  // As técnicas extraordinárias compartilham uma malha com transparência por vértice.
  const magia = geometria.clone();
  magia.setAttribute('color', new THREE.Uint8BufferAttribute(new Uint8Array(16).fill(255), 4, true));
  const extraordinario = materialExtraordinario();
  materiais.push(extraordinario);
  grupo.add(new THREE.Mesh(magia, extraordinario));
  const onda = geometria.clone().deleteAttribute('normal');
  const agua = materialDaAgua().clone();
  materiais.push(agua);
  grupo.add(new THREE.Mesh(onda, agua));
  // A superfície só nasce no primeiro impacto. Todos os elementos usam o mesmo
  // programa, com cores e tipo nos uniformes. Mantê-lo mesmo entre duas áreas.
  const piso = malhaDoChao({ chave: 'preparo', materia: 'fogo', semente: 1, raio: 1,
    quadrada: false, x: -0.5, y: -0.5, faltaMs: Infinity }, () => 0);
  piso.rotation.x = Math.PI / 2; // A câmera do recorte olha ao longo de Z.
  materiais.push(piso.material);
  grupo.add(piso);
  // As placas do cenário (opacas) e as dos enfeites.
  for (const transparent of [false, true]) {
    const placa = new THREE.SpriteMaterial({ map, alphaTest: 0.4, transparent });
    materiais.push(placa);
    grupo.add(new THREE.Sprite(placa));
  }
  // O elenco já prepara o esqueleto. A arma, o metal e as duas versões do que se desenha por cima do corpo
  // só apareciam depois, quando o personagem equipava algo ou apanhava.
  incluir(new THREE.MeshStandardMaterial());
  incluir(new THREE.MeshStandardMaterial({ vertexColors: true }));
  incluir(new THREE.MeshStandardMaterial({ map, roughnessMap: map }));
  incluir(new THREE.MeshBasicMaterial({ transparent: true }));
  const porCima = new THREE.MeshBasicMaterial({ transparent: true });
  materiais.push(porCima);
  const pele = geometria.clone();
  pele.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(16), 4));
  pele.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  pele.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(16).fill(1), 4));
  const corpo = new THREE.SkinnedMesh(pele, porCima);
  const osso = new THREE.Bone();
  corpo.add(osso);
  corpo.bind(new THREE.Skeleton([osso]));
  grupo.add(corpo);
  // Os GLBs combinam cores RGBA nos vértices e mapas de metal/rugosidade.
  // Mesmo com o programa pronto, o driver especializa o primeiro desenho de cada variante.
  const vestir = (o: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(o);
    materiais.push(m);
    const parte = new THREE.SkinnedMesh(pele, m);
    parte.bind(corpo.skeleton);
    grupo.add(parte);
  };
  for (const vertexColors of [false, true]) {
    for (const metal of [false, true]) {
      vestir({ map, vertexColors, side: lado, metalnessMap: metal ? map : null, roughnessMap: metal ? map : null });
    }
  }
  // 24/12/2026 (D-239): a roupa sombria presa ao corpo (vivos/sombrio-base.ts): o metal gasto, a cor lisa, a parte acesa e
  // o painel com luz própria. Apareciam um a um no meio da luta, com quem entrava na tela.
  vestir({ map, roughnessMap: map, side: lado });
  vestir({ side: lado });
  vestir({});
  vestir({ map, emissiveMap: map });
  // Marco 63 (23/12/2026, D-239): os dois programas da tecnomagia. Qualquer pessoa pode encontrar um Artífice, então todos
  // os preparam: sem isto, o primeiro construto visto parava o quadro.
  const tecno = pele.clone(), uniformes = novosUniformesTecno();
  tecno.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  tecno.setAttribute('tecMat', new THREE.Float32BufferAttribute(new Float32Array(16).fill(0.5), 4));
  for (const m of [materialDoCorpo(uniformes), materialDaLuz(uniformes)]) {
    materiais.push(m);
    const parte = new THREE.SkinnedMesh(tecno, m);
    parte.bind(corpo.skeleton);
    grupo.add(parte);
  }
  const local = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4);
  local.position.z = 2;

  // Guardar as referências até o fim da cena impede a liberação do programa
  // quando sai o último bloco visível de um tipo de material.
  let destruido = false;
  const encerrado = () => destruido;
  const aquecer = async () => {
    // O terceiro argumento fornece as luzes, mas não compila os objetos da cena.
    // A fumaça da Ira e as partículas do chão já estão nela, mesmo com contagem zero.
    await Promise.all([renderer.compileAsync(grupo, camera, cena), renderer.compileAsync(cena, camera)]);
    if (destruido) return;
    const gl = renderer.getContext();
    if ('fenceSync' in gl) await esperarGpu(gl);
    // Um recorte mínimo no framebuffer normal preserva a conversão de cor e o
    // tone mapping. Lotes pequenos deixam a GPU apresentar a tela de preparação
    // entre os primeiros desenhos, sem enfileirar todos os materiais de uma vez.
    const porLote = 4;
    const recorte = new THREE.Vector4();
    const tamanho = new THREE.Vector2();
    const sois: THREE.DirectionalLight[] = [];
    cena.traverse((o) => { if (o instanceof THREE.DirectionalLight && o.castShadow) sois.push(o); });
    const refazerSombra = () => { for (const s of sois) s.shadow.needsUpdate = true; };
    for (let inicio = 0; inicio < grupo.children.length; inicio += porLote) {
      if (encerrado() || gl.isContextLost()) return;
      grupo.children.forEach((filho, i) => { filho.visible = i >= inicio && i < inicio + porLote; });
      renderer.getScissor(recorte);
      const recortando = renderer.getScissorTest();
      cena.add(grupo);
      const projeta = grupo.children.some((o) => o.visible && o.castShadow);
      if (projeta) refazerSombra();
      try {
        renderer.setScissorTest(true);
        renderer.getSize(tamanho);
        renderer.setScissor(Math.floor(tamanho.x / 2), Math.floor(tamanho.y / 2), 2, 2);
        renderer.render(cena, local);
      } finally {
        cena.remove(grupo);
        renderer.setScissor(recorte);
        renderer.setScissorTest(recortando);
        if (projeta) refazerSombra(); // A do lote de preparo não fica no mapa.
      }
      if ('fenceSync' in gl) await esperarGpu(gl);
    }
  };
  const pronto = aquecer().catch((erro: unknown) => {
    console.warn('O WebGL vai preparar os materiais no primeiro uso.', erro);
  }).finally(() => {
    onda.dispose();
    magia.dispose();
    piso.geometry.dispose();
    for (const o of grupo.children) if (o instanceof THREE.InstancedMesh) o.dispose();
    corpo.skeleton.dispose();
    pele.dispose();
    grupo.clear();
    geometria.dispose();
    map.dispose();
  });
  return {
    pronto,
    destruir: () => {
      if (destruido) return;
      destruido = true;
      for (const m of materiais) m.dispose();
    },
  };
}
