// 27/12/2026 (D-257): os atalhos de desempenho respondem o mesmo que a conta inteira.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CanalPrivado, armadilhasVisiveis, mesmosDados } from '../../src/arena/canal-privado';
import { estadoPublico } from '../../src/arena/estado-publico';
import { chebyshev } from '../../src/combat/geometria';
import { modoPorId } from '../../src/core/conteudo';
import type { Armadilha, ObjetoNoMundo } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { iluminado } from '../../src/entities/ia-mundo';
import { haFogoPerto } from '../../src/entities/luzes-do-lugar';
import { escadariaSob } from '../../src/mundo/escadas';
import { lerLugar, montarLugar } from '../../src/mundo/lugares';
import { MODO_MUNDO } from '../../src/mundo/sala-mundo';
import { assinaturaDaSombra, parar } from '../../src/render/cena3d/parados';
import { dividirEsqueletos } from '../../src/render/vivos/esqueletos';
import { celulasDaEscadaria } from '../../src/world/escadaria';
import { fogoAceso } from '../../src/world/fogo-aceso';
import { CONTEUDO } from '../apoio/fases';

function lugar(id: string) {
  const reino = CONTEUDO.reinos.get('reino_central');
  const l = reino && lerLugar(reino, id);
  if (!l) throw new Error('lugar');
  const { ctx, estado } = montarLugar(CONTEUDO, reino, l, modoPorId(CONTEUDO, MODO_MUNDO));
  const classe = CONTEUDO.classes.get('guerreiro');
  if (!classe) throw new Error('classe');
  estado.entidades = [];
  const jogador = (nome: string, x: number, y: number) => {
    const e = criarJogador(classe, nome, x, y, ctx.balance);
    estado.entidades.push(e);
    return e;
  };
  return { ctx, estado, jogador };
}

const poste = (id: string, x: number, y: number, mais: Partial<ObjetoNoMundo> = {}): ObjetoNoMundo =>
  ({ id, tipo: 'poste_tocha', x, y, itens: [], ouro: 0, valor: 0, ref: null, ...mais }) as unknown as ObjetoNoMundo;

const armadilha = (id: number, mais: Partial<Armadilha>): Armadilha =>
  ({ id, x: 1, y: 1, donoId: 'outro', equipeDono: 'monstros', habilidadeId: 'espinhos', reveladaPara: [], ...mais }) as unknown as Armadilha;

describe('os fogos por lugar', () => {
  it('acham o mesmo que olhar um por um, também nas bordas dos quadrados', () => {
    const { estado } = lugar('regiao:campos_do_oeste');
    estado.objetos = Array.from({ length: 60 }, (_, i) => poste(`p${i}`, (i * 37) % 120, (i * 53) % 110));
    let perto = 0;
    for (let y = 0; y < 110; y++) for (let x = 0; x < 120; x++) {
      const devagar = estado.objetos.some((o) => fogoAceso(o, estado.tick) && chebyshev(o, { x, y }) <= 4);
      expect(haFogoPerto(estado, { x, y }, 4)).toBe(devagar);
      if (devagar) perto++;
    }
    expect(perto).toBeGreaterThan(0);
  });

  it('a fogueira que acende, apaga ou aparece vale no mesmo tique', () => {
    const { ctx, estado, jogador } = lugar('regiao:campos_do_oeste');
    const e = jogador('p1', 50, 50);
    const f = poste('f', 51, 50, { tipo: 'fogueira', ref: 'acampamento:p1', valor: 0 });
    estado.objetos = [];
    expect(iluminado(estado, ctx, e)).toBe(false);
    estado.objetos.push(f);
    expect(iluminado(estado, ctx, e)).toBe(false);
    f.valor = estado.tick + 100;
    expect(iluminado(estado, ctx, e)).toBe(true);
    f.valor = 0;
    expect(iluminado(estado, ctx, e)).toBe(false);
  });
});

describe('as escadarias por célula', () => {
  it('respondem como a volta em todas', () => {
    const { ctx: { fase } } = lugar('regiao:campos_do_oeste');
    const escadarias = fase.escadarias ?? [];
    expect(escadarias.length).toBeGreaterThan(0);
    for (const e of escadarias) for (const c of celulasDaEscadaria(e)) {
      const devagar = escadarias.find((o) => o.papel !== 'interna' && celulasDaEscadaria(o).some((q) => q.x === c.x && q.y === c.y && q.passo === o.comprimento - 1));
      expect(escadariaSob(fase, c)).toBe(devagar ?? null);
    }
  });
});

describe('o canal privado', () => {
  it('compara campo a campo', () => {
    expect(mesmosDados({ a: [1, { b: 2 }], c: null }, { c: null, a: [1, { b: 2 }] })).toBe(true);
    for (const outro of [{ a: [1, { b: 3 }], c: null }, { a: [1], c: null }, { a: [1, { b: 2 }] }, { a: [1, { b: 2 }], c: undefined }, null, []]) {
      expect(mesmosDados({ a: [1, { b: 2 }], c: null }, outro)).toBe(false);
    }
  });

  it('manda na primeira vez e quando algo muda por dentro da mochila', () => {
    const { bolsa } = lugar('regiao:campos_do_oeste').jogador('p1', 5, 5);
    if (!bolsa) throw new Error('bolsa');
    const canal = new CanalPrivado();
    expect(canal.mudou('s', bolsa, [], {})).toContain('"t":"privado"');
    expect(canal.mudou('s', bolsa, [], {})).toBeNull();
    bolsa.ouro++;
    expect(canal.mudou('s', bolsa, [], {})).not.toBeNull();
    expect(canal.mudou('s', bolsa, [], {})).toBeNull();
    expect(canal.mudou('outra', bolsa, [], {})).not.toBeNull();
    canal.esquecer('s');
    expect(canal.mudou('s', bolsa, [], {})).not.toBeNull();
  });

  it('cada um vê as próprias, as da equipe, as descobertas e as runas, na ordem do estado', () => {
    const { ctx, estado, jogador } = lugar('regiao:campos_do_oeste');
    const a = jogador('a', 5, 5), b = jogador('b', 6, 5);
    b.equipe = 'rivais';
    estado.armadilhas = [armadilha(1, {}), armadilha(2, { donoId: b.id, equipeDono: 'rivais' }), armadilha(3, { reveladaPara: [a.id] }), armadilha(4, { habilidadeId: 'runa_do_medroso' }), armadilha(5, { equipeDono: a.equipe })];
    const ve = armadilhasVisiveis(estado, ctx, [a, b]);
    expect(ve(a).map((t) => t.id)).toEqual([3, 4, 5]);
    expect(ve(b).map((t) => t.id)).toEqual([2, 4]);
  });

  it('o estado público segue sem mochila e sem armadilhas, e o do servidor não muda', () => {
    const { estado, jogador } = lugar('regiao:campos_do_oeste');
    const e = jogador('p1', 5, 5);
    estado.armadilhas = [armadilha(1, {})];
    const publico = estadoPublico(estado);
    expect(publico.entidades[0]?.bolsa).toBeFalsy();
    expect(publico.armadilhas).toEqual([]);
    expect(e.bolsa).toBeTruthy();
    expect(estado.armadilhas).toHaveLength(1);
    e.efeitos.push({} as never);
    expect(publico.entidades[0]?.efeitos).toHaveLength(0);
  });
});

describe('a cena 3D parada', () => {
  it('o que está parado acha o lugar no mundo quando entra, mesmo com a raiz parada', () => {
    const cena = parar(new THREE.Scene());
    cena.updateMatrixWorld();
    const regiao = new THREE.Group();
    regiao.position.set(100, 0, 40);
    cena.add(parar(regiao));
    cena.updateMatrixWorld();
    const pedra = new THREE.Mesh();
    pedra.position.set(3, 1, 2);
    regiao.add(parar(pedra));
    const anda = new THREE.Object3D();
    regiao.add(anda);
    cena.updateMatrixWorld();
    expect(new THREE.Vector3().setFromMatrixPosition(pedra.matrixWorld).toArray()).toEqual([103, 1, 42]);
    anda.position.x = 7;
    cena.updateMatrixWorld();
    expect(new THREE.Vector3().setFromMatrixPosition(anda.matrixWorld).toArray()).toEqual([107, 0, 40]);
  });

  it('a assinatura da sombra muda com quem a projeta, e só com quem a projeta', () => {
    const cena = new THREE.Scene();
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const mato = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
    const semSombra = new THREE.Mesh();
    caixa.castShadow = mato.castShadow = true;
    cena.add(caixa, mato, semSombra);
    const agora = () => { cena.updateMatrixWorld(); return assinaturaDaSombra(cena); };
    let antes = agora();
    semSombra.position.x = 5;
    expect(agora()).toBe(antes);
    for (const mudar of [
      () => { caixa.position.x += 0.01; }, () => { caixa.visible = false; }, () => { mato.instanceMatrix.needsUpdate = true; },
      () => { mato.count = 1; }, () => { cena.remove(mato); },
    ]) {
      mudar();
      const depois = agora();
      expect(depois).not.toBe(antes);
      antes = depois;
    }
    const pele = new THREE.SkinnedMesh();
    pele.castShadow = true;
    cena.add(pele);
    expect(agora()).toBeNull();
  });

  it('só dividem esqueleto as malhas de mesmos ossos e mesmo repouso', () => {
    const raiz = new THREE.Group(), osso = new THREE.Bone(), outro = new THREE.Bone();
    raiz.add(osso, outro);
    const malha = (ossos: THREE.Bone[], y = 0) => {
      const m = new THREE.SkinnedMesh();
      m.bind(new THREE.Skeleton(ossos, ossos.map(() => new THREE.Matrix4().makeTranslation(0, y, 0))), new THREE.Matrix4());
      raiz.add(m);
      return m;
    };
    const a = malha([osso]), b = malha([osso]), c = malha([osso], 1), d = malha([outro]);
    expect(dividirEsqueletos(raiz)).toHaveLength(3);
    expect(b.skeleton).toBe(a.skeleton);
    expect(c.skeleton).not.toBe(a.skeleton);
    expect(d.skeleton).not.toBe(a.skeleton);
  });
});
