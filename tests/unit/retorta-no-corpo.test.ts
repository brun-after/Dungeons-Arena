import { describe, expect, it, vi } from 'vitest';
import { Bone, Group, Matrix4, OrthographicCamera, Skeleton, Vector3 } from 'three';
import { AcervoDaRetorta } from '../../src/render/vivos/materia-retorta';
import { SinaisDaRetorta } from '../../src/render/vivos/sinais-retorta';
import { FORMULAS, type Retorta } from '../../src/combat/alquimista/tipos';

function ator(acervo = new AcervoDaRetorta()) {
  const camera = new OrthographicCamera(-4, 4, 4, -4, 0.01, 100);
  camera.position.set(4, 6, 8);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const raiz = new Group();
  raiz.position.set(31, 0.75, 15);
  raiz.scale.set(0.61, 0.56, 0.61);
  raiz.rotation.y = 0.72;
  const ossos: Bone[] = [];
  function osso(nome: string, pai: Group | Bone, x: number, y: number) {
    const b = new Bone();
    b.position.set(x, y, 0);
    b.name = nome;
    pai.add(b);
    ossos.push(b);
    return b;
  }
  osso('spine_03', raiz, 0, 1.35);
  const cabeca = osso('Head', raiz, 0, 1.64);
  const ombro = osso('upperarm_l', raiz, 0.24, 1.4);
  const cotovelo = osso('lowerarm_l', ombro, 0, -0.38);
  const mao = osso('hand_l', cotovelo, 0, -0.32);
  const ombroD = osso('upperarm_r', raiz, -0.24, 1.4);
  const cotoveloD = osso('lowerarm_r', ombroD, 0, -0.38);
  const direita = osso('hand_r', cotoveloD, 0, -0.32);
  const arma = new Group();
  arma.name = 'arma-equipada-r';
  direita.add(arma);
  const efeito = new SinaisDaRetorta(acervo, raiz, new Skeleton(ossos), 0.56, 0.61 / 0.56);
  const quadro = (r?: Retorta, agoraMs = 0, reduzido = false) => {
    efeito.atualizar(r, { tick: 5, agoraMs, reduzido }, camera, [arma]);
  };
  return { acervo, efeito, quadro, cabeca, mao, direita, raiz, arma, camera, malhas: efeito.materia };
}

describe('sinais 3D de Alquimia no personagem', () => {
  it('a manopla recolhe em Atrair e avança em Repelir sem deslocar a raiz', () => {
    const acervo = new AcervoDaRetorta();
    function alcance(tipo: 'atrair' | 'repelir', progresso: number, reduzido = false) {
      const { efeito, quadro, direita, raiz, camera, malhas } = ator(acervo);
      const origem = raiz.position.clone();
      efeito.atualizar({ pressao: 18 }, { tick: 5, agoraMs: 420*progresso, reduzido,
        controle: { tipo, progresso, angulo: 0 } }, camera, []);
      const mao = malhas.worldToLocal(direita.getWorldPosition(new Vector3()));
      expect(raiz.position).toEqual(origem);
      expect(malhas.luz.count).toBe(reduzido ? 1 : 7);
      quadro({ pressao: 18 });
      expect(malhas.visible).toBe(false);
      return mao.z;
    }
    expect(alcance('atrair', .2) - alcance('atrair', .62)).toBeGreaterThan(.15);
    const estendida = alcance('repelir', .62);
    expect(estendida - alcance('repelir', .2)).toBeGreaterThan(.15);
    expect(alcance('repelir', .62, true)).toBeLessThan(estendida);
  });

  it('as duas mãos erguem a ampola de Éter a 5× e o voo se solta do corpo até a mira', () => {
    const { efeito, quadro, mao, direita, raiz, camera, malhas } = ator();
    const r = { pressao: 0, preparo: { a:'enxofre' as const } };
    quadro(r);
    const vidro = malhas.ampola;
    if (!vidro) throw Error('Ampola ausente');
    const normal = vidro.scale.x;
    const conjurar = (progresso:number) => {
      efeito.atualizar(r,{tick:1, agoraMs:1100*progresso, reduzido:false,
        ultimate:{a:'eter', b:'resina', progresso, arremesso:{id:3, x:35, y:12, piso:1}}},camera,[]);
      return vidro.getWorldPosition(new Vector3());
    };
    const erguido = conjurar(.4);
    expect(vidro.scale.x).toBeCloseTo(5*normal);
    for (const m of [mao,direita]) {
      const p = m.getWorldPosition(new Vector3());
      expect(p.y).toBeGreaterThan(raiz.position.y+.94);
      expect(p.distanceTo(erguido)).toBeCloseTo(5*normal,1);
    }
    const meio = conjurar(.79);
    expect(meio.y).toBeGreaterThan(erguido.y);
    raiz.position.x += 2;
    expect(conjurar(.79).distanceTo(meio)).toBeCloseTo(0);
    const fim = conjurar(.9999);
    expect(fim.x).toBeCloseTo(35.5,2);
    expect(fim.z).toBeCloseTo(12.5,2);
    expect(fim.y).toBeCloseTo(1+5*normal,2);
    conjurar(1);
    expect(vidro.visible).toBe(false);
    quadro(r);
    expect(vidro.visible).toBe(true);
    expect(vidro.scale.x).toBeCloseTo(normal);
  });

  it('a ultimate faz as duas correntes subirem das mãos até o encontro acima do rosto', () => {
    const { efeito, camera, malhas } = ator();
    function conjurar(progresso: number) {
      efeito.atualizar(undefined, { agoraMs: 250, tick: 1, reduzido: false,
        ultimate: { a:'resina', b:'eter', progresso } }, camera, []);
      const matriz = new Matrix4();
      malhas.luz.getMatrixAt(malhas.luz.count - 1, matriz);
      return new Vector3().setFromMatrixPosition(matriz).y;
    }
    const inicio = conjurar(0);
    expect(conjurar(1)).toBeGreaterThan(inicio);
    expect(malhas.vapor.count).toBe(2);
  });

  it('mostra o segundo reagente e desloca o frasco com a raiz e a câmera em escala de combate', () => {
    const { quadro, raiz, malhas } = ator();
    quadro({ pressao: 12, preparo: { a: 'resina' } });
    const um = malhas.luz.count;
    const matriz = new Matrix4();
    malhas.luz.getMatrixAt(1, matriz);
    const p = new Vector3().setFromMatrixPosition(matriz);
    expect(p.length()).toBeLessThan(1.6);
    const origem = malhas.localToWorld(p.clone());
    raiz.position.x += 3;
    quadro({ pressao: 12, preparo: { a: 'resina', b: 'eter' } });
    expect(malhas.luz.count).toBeGreaterThan(um);
    expect(malhas.localToWorld(p).x - origem.x).toBeCloseTo(3);
    expect(malhas.children).toHaveLength(4);
    expect(malhas.ampola?.visible).toBe(true);
  });

  it('compartilha o molde do frasco e só repinta o vidro quando o conteúdo muda', () => {
    const { quadro, malhas, acervo, efeito } = ator();
    const outro = ator(acervo);
    const preparo = { a: 'resina', b: 'eter' } as const;
    expect(malhas.ampola).toBeUndefined();
    quadro({ pressao: 0, preparo });
    outro.quadro({ pressao: 0, preparo });
    const ampola = malhas.ampola;
    if (!ampola?.material.map) throw new Error('Vidro sem acabamento');
    const mapa = ampola.material.map;
    const versao = mapa.version;
    expect(ampola.geometry).toBe(outro.malhas.ampola?.geometry);
    expect(mapa).not.toBe(outro.malhas.ampola?.material.map);
    expect(ampola.geometry.getAttribute('color').count).toBeGreaterThan(500);
    quadro({ pressao: 33, preparo }, 100);
    expect(mapa.version).toBe(versao);
    quadro({ pressao: 33, preparo: { a: 'resina' } }, 150);
    expect(mapa.version).toBeGreaterThan(versao);
    quadro({ pressao: 33 }, 160);
    expect(ampola.visible).toBe(false);
    const liberar = vi.spyOn(mapa,'dispose');
    const molde = vi.spyOn(ampola.geometry,'dispose');
    const nevoa = vi.spyOn(acervo.fumaca,'dispose');
    efeito.destruir();
    expect(liberar).toHaveBeenCalledOnce();
    expect(molde).not.toHaveBeenCalled();
    outro.efeito.destruir();
    acervo.destruir();
    expect(molde).toHaveBeenCalledOnce();
    expect(nevoa).toHaveBeenCalledOnce();
  });

  it('a mão leva o frasco à boca, a mutação continua e termina junto com a dose', () => {
    const { quadro, cabeca, mao, malhas } = ator();
    const distancia = () => mao.getWorldPosition(new Vector3()).distanceTo(cabeca.getWorldPosition(new Vector3()));
    const antes = distancia();
    const r: Retorta = { pressao: 5, mutacoes: [{ a:'cristal', b:'mercurio', ateTick:500 }] };
    quadro(r);
    const versao = malhas.ampola?.material.map?.version ?? -1;
    quadro(r, 360);
    expect(malhas.ampola?.material.map?.version).toBeGreaterThan(versao);
    expect(distancia()).toBeLessThan(antes * 0.52);
    const durante = malhas.luz.count;
    quadro(r, 1300);
    expect(malhas.ampola?.visible).toBe(false);
    expect(malhas.luz.count).toBeLessThan(durante);
    expect(malhas.metal.count).toBeGreaterThan(0);
    quadro(undefined, 1500);
    expect(malhas.visible).toBe(false);
  });

  it('o revestimento segue a arma e acompanha as cargas já gastas', () => {
    const { quadro, arma, malhas } = ator();
    const dose = { a: 'enxofre', b:'oleo', cargas: 5, ateTick: 500, donoId:'aliado' } as const;
    quadro({ pressao: 0, imbuida: dose }, 0, true);
    const matriz = new Matrix4();
    malhas.luz.getMatrixAt(0, matriz);
    const antes = new Vector3().setFromMatrixPosition(matriz);
    const n = malhas.luz.count;
    arma.rotation.x = Math.PI / 2;
    quadro({ pressao: 0, imbuida: { ...dose, cargas: 2 } }, 100, true);
    malhas.luz.getMatrixAt(0, matriz);
    expect(new Vector3().setFromMatrixPosition(matriz).distanceTo(antes)).toBeGreaterThan(0.04);
    expect(malhas.luz.count).toBe(n - 3);
    quadro({ pressao: 0, imbuida: { ...dose, cargas: 0 } });
    expect(malhas.visible).toBe(false);
  });

  it('reduz a fumaça, mantém lotes finitos e compartilha somente geometria e material', () => {
    const { quadro, acervo, efeito, malhas } = ator();
    const outro = ator(acervo);
    expect(malhas.luz.geometry).toBe(outro.malhas.luz.geometry);
    expect(malhas.luz.material).toBe(outro.malhas.luz.material);
    expect(malhas.luz.instanceMatrix).not.toBe(outro.malhas.luz.instanceMatrix);
    for (const a of FORMULAS) {
      const r: Retorta = { pressao: 95, mutacoes: [{ a, ateTick: 500 }], preparo: { a } };
      quadro(r, 1600);
      const n = malhas.vapor.count;
      quadro(r, 1600, true);
      expect(malhas.vapor.count).toBeLessThan(n);
      for (const lote of [malhas.luz, malhas.metal, malhas.vapor]) {
        expect(lote.count).toBeLessThanOrEqual(lote.instanceMatrix.count);
        expect(lote.instanceMatrix.array.every(Number.isFinite)).toBe(true);
      }
    }
    const soltar = vi.spyOn(acervo.gota, 'dispose');
    efeito.destruir();
    expect(malhas.parent).toBeNull();
    expect(soltar).not.toHaveBeenCalled();
    outro.efeito.destruir();
    acervo.destruir();
    expect(soltar).toHaveBeenCalledOnce();
  });
});
