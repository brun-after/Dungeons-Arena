import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FilaDeProgramas, PACOTE, type Pacote, type Quem, type Renderizador } from '../../src/render/cena3d/fila-de-programas';
import { ESPERA_MAXIMA_MS, PASSO_LENTO_MS, RitmoDoQuadro } from '../../src/render/cena3d/ritmo-do-quadro';
import { PERFIS_PREPARO } from '../../src/render/cena3d/preparo-adaptativo';

// 24/12/2026 (D-244): a fila única do preparo. Cada material é um programa, que termina quando o teste manda.
function mesa() {
  const prontos = new Set<string>();
  const programas = new Map<THREE.Material, Map<string, { id: number; isReady: () => boolean }>>();
  const pedidos: string[] = [];
  const renderer = {
    compile: (raiz: THREE.Object3D) => {
      raiz.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material;
        pedidos.push(m.name);
        programas.set(m, new Map([['p', { id: pedidos.length, isReady: () => prontos.has(m.name) }]]));
      });
    },
    properties: { get: (m: THREE.Material) => ({ programs: programas.get(m) }) },
  } as unknown as Renderizador;
  const cena = new THREE.Scene();
  const fila = new FilaDeProgramas(renderer, new THREE.Camera(), cena);
  let agora = 0;
  const quadros = (n: number, ms = 16) => { for (let i = 0; i < n; i++) fila.quadro(agora += ms); };
  const alguem = (distancia: number): Quem & { raiz: THREE.Object3D } => {
    const raiz = new THREE.Group();
    cena.add(raiz);
    return { raiz, distancia };
  };
  const pedir = (quem: Quem, nome: string, pacote: Pacote) => {
    const m = new THREE.MeshBasicMaterial({ name: nome });
    const malha = new THREE.Mesh(new THREE.PlaneGeometry(), m);
    fila.pedir(quem, malha, m, pacote);
    return { malha, m, pronto: () => fila.pronto(malha, m) };
  };
  return { fila, renderer, pedidos, quadros, alguem, pedir, acabar: (...nomes: string[]) => { for (const n of nomes) prontos.add(n); } };
}

describe('a fila única do preparo', () => {
  it('reúne as variantes na abertura e conserva os materiais e os vínculos da malha', async () => {
    const { fila, renderer, pedidos, acabar } = mesa();
    const compilar = vi.spyOn(renderer, 'compile');
    const quem = { raiz: null, distancia: 0 };
    const couro = new THREE.MeshBasicMaterial({ name: 'couro' });
    const pano = new THREE.MeshBasicMaterial({ name: 'pano' });
    const materiais = [couro, pano];
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(), materiais);
    const corpo = new THREE.SkinnedMesh(placa.geometry, couro);
    const grupo = new THREE.Group().add(placa, corpo);
    acabar('couro', 'pano');
    await fila.aquecer(quem, [placa, placa, corpo]);
    expect(compilar).toHaveBeenCalledTimes(1);
    expect(pedidos).toEqual(['couro', 'pano', 'couro']);
    expect(placa.material).toBe(materiais);
    expect(placa.parent).toBe(grupo);
    await fila.aquecer(quem, [placa, corpo]);
    expect(compilar).toHaveBeenCalledTimes(1);
    pano.needsUpdate = true;
    await fila.aquecer(quem, [placa, corpo]);
    expect(pedidos.slice(3)).toEqual(['pano']);
  });

  it('depois da abertura o modelo espera as vagas normais da fila', async () => {
    const { fila, pedidos, quadros, acabar } = mesa();
    quadros(1);
    const malhas = ['a', 'b', 'c'].map(name => new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ name })));
    const pronto = fila.aquecer({ raiz: null, distancia: 0 }, malhas);
    expect(pedidos).toHaveLength(0);
    quadros(3);
    expect(pedidos).toHaveLength(2);
    acabar('a', 'b', 'c');
    quadros(3);
    await pronto;
    expect(pedidos).toHaveLength(3);
  });

  it('compila dois por vez, o corpo de todos antes da roupa, e quem está perto primeiro', () => {
    const { fila, pedidos, quadros, alguem, pedir, acabar } = mesa();
    quadros(4);
    const longe = alguem(12), perto = alguem(3);
    pedir(longe, 'brilho de longe', PACOTE.detalhe);
    pedir(longe, 'roupa de longe', PACOTE.roupa);
    pedir(longe, 'corpo de longe', PACOTE.corpo);
    pedir(perto, 'roupa de perto', PACOTE.roupa);
    pedir(perto, 'corpo de perto', PACOTE.corpo);
    const cabelo = pedir(perto, 'cabelo de perto', PACOTE.corpo);
    quadros(5);
    expect(pedidos).toEqual(['corpo de perto', 'cabelo de perto']);
    expect(cabelo.pronto()).toBe(false);
    acabar('corpo de perto');
    quadros(2);
    expect(pedidos.slice(2)).toEqual(['corpo de longe']);
    // Há vaga, mas o pacote do corpo ainda compila: a roupa espera ele acabar.
    acabar('corpo de longe');
    quadros(3);
    expect(pedidos).toHaveLength(3);
    acabar('cabelo de perto');
    quadros(2);
    expect(cabelo.pronto()).toBe(true);
    expect(pedidos.slice(3)).toEqual(['roupa de perto', 'roupa de longe']);
    acabar('roupa de perto', 'roupa de longe');
    quadros(2);
    expect(pedidos.at(-1)).toBe('brilho de longe');
    expect(fila.contagem()).toBe(1);
  });

  it('divide o orçamento entre as câmeras e adapta as vagas sem descartar pedidos', () => {
    const { fila, pedidos, quadros, alguem, pedir, acabar } = mesa();
    quadros(4);
    fila.preparo = PERFIS_PREPARO.baixo;
    for (const nome of ['a', 'b', 'c']) pedir(alguem(2), nome, PACOTE.corpo);
    fila.quadro(80, 1);
    expect(pedidos).toEqual(['a']);
    acabar('a');
    fila.quadro(82, 1);
    expect(pedidos).toEqual(['a']);
    fila.preparo = PERFIS_PREPARO.alto;
    fila.quadro(96, 2);
    fila.quadro(112, 3);
    expect(pedidos).toEqual(['a', 'b', 'c']);
  });

  it('não anda no meio de um travamento, e volta a andar quando o jogo flui', () => {
    const { pedidos, quadros, alguem, pedir } = mesa();
    quadros(6);
    quadros(1, 120);
    pedir(alguem(1), 'corpo', PACOTE.corpo);
    quadros(3, 120);
    expect(pedidos).toEqual([]);
    quadros(1);
    expect(pedidos).toEqual([]);
    quadros(1);
    expect(pedidos).toEqual(['corpo']);
  });

  it('num aparelho que só trava, um por vez ainda passa: ninguém fica vulto para sempre', () => {
    const { pedidos, quadros, alguem, pedir, acabar } = mesa();
    quadros(6);
    const quem = alguem(1);
    for (const n of ['a', 'b', 'c']) pedir(quem, n, PACOTE.corpo);
    const travado = (ms: number) => { for (let t = 0; t < ms; t += 250) { quadros(1, 200); quadros(1, 50); } };
    travado(ESPERA_MAXIMA_MS - 250);
    expect(pedidos).toEqual([]);
    travado(500);
    expect(pedidos).toEqual(['a']);
    acabar('a', 'b', 'c');
    travado(500);
    expect(pedidos).toEqual(['a', 'b', 'c']);
  });

  it('quem saiu da cena perde a vez', () => {
    const { pedidos, quadros, alguem, pedir } = mesa();
    quadros(4);
    const quem = alguem(1);
    pedir(quem, 'corpo', PACOTE.corpo);
    quem.raiz.removeFromParent();
    quadros(4);
    expect(pedidos).toEqual([]);
  });

  it('no carregamento pede tudo na hora e avisa sem esperar quadros', async () => {
    const { fila, pedidos, alguem, pedir, acabar } = mesa();
    const { malha } = pedir(alguem(1), 'corpo', PACOTE.corpo);
    expect(pedidos).toEqual(['corpo']);
    acabar('corpo');
    await fila.aquecer({ raiz: null, distancia: 0 }, [malha]);
    expect(fila.pronto(malha, malha.material)).toBe(true);
    fila.destruir();
  });

  it('a cena que acaba não deixa ninguém esperando', async () => {
    const { fila, quadros, alguem, pedir } = mesa();
    quadros(4);
    const { malha } = pedir(alguem(1), 'corpo', PACOTE.corpo);
    const espera = [fila.aquecer({ raiz: null, distancia: 0 }, [malha])];
    quadros(1, 300);
    espera.push(fila.calma());
    fila.destruir();
    await Promise.all(espera);
    await fila.calma();
  });
});

describe('o ritmo do quadro', () => {
  function aparelho() {
    const ritmo = new RitmoDoQuadro();
    let t = 0;
    return { ritmo, agora: () => t, quadros: (n: number, ms: number) => { for (let i = 0; i < n; i++) ritmo.quadro(t += ms); } };
  }

  it('flui a 30 quadros num aparelho de 30, e não num de 60 que caiu para 20', () => {
    const lento = aparelho(), rapido = aparelho();
    lento.quadros(120, 33.4);
    expect(lento.ritmo.fluindo).toBe(true);
    rapido.quadros(120, 16.7);
    expect(rapido.ritmo.fluindo).toBe(true);
    rapido.quadros(1, 50);
    expect(rapido.ritmo.fluindo).toBe(false);
    rapido.quadros(2, 16.7);
    expect(rapido.ritmo.fluindo).toBe(true);
  });

  it('espera um travamento passar, e não o aparelho que nunca flui', () => {
    const { ritmo, quadros, agora } = aparelho();
    quadros(60, 16.7);
    quadros(1, 300);
    const travou = agora();
    expect(ritmo.pronto(agora(), 0)).toBe(false);
    while (agora() - travou < ESPERA_MAXIMA_MS) quadros(1, 125);
    expect(ritmo.pronto(agora(), 0)).toBe(true);
    // Daí em diante, um passo por vez, sem esperar tudo de novo.
    expect(ritmo.pronto(agora(), agora() - PASSO_LENTO_MS / 2)).toBe(false);
    expect(ritmo.pronto(agora(), agora() - PASSO_LENTO_MS)).toBe(true);
    // O jogo fluiu e travou outra vez: a espera recomeça.
    quadros(3, 16.7);
    quadros(1, 300);
    expect(ritmo.pronto(agora(), 0)).toBe(false);
  });

  it('a aba escondida não vira o ritmo normal', () => {
    const { ritmo, quadros } = aparelho();
    quadros(60, 16.7);
    quadros(1, 60_000);
    expect(ritmo.fluindo).toBe(false);
    quadros(2, 80);
    expect(ritmo.fluindo).toBe(false);
  });
});
