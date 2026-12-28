import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { PECAS, type Peca } from '../../src/combat/artifice/dados';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { forno, idDaFundida, idDaPeca } from '../../src/render/cena3d/artifice/forno';
import { Tecnomagia3d } from '../../src/render/cena3d/artifice/tecnomagia3d';
import type { Ator } from '../../src/render/vivos/elenco-vivo';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

afterEach(() => vi.unstubAllGlobals());

const modelos = PECAS.flatMap((a, i) => {
  const casos: { id: string; pecas: Peca[] }[] = [{ id: idDaPeca(a, 'vestido'), pecas: [a] }];
  for (const b of PECAS.slice(i + 1)) {
    const id = idDaFundida(a, b, 'vestido');
    if (id) casos.push({ id, pecas: [a, b] });
  }
  return casos;
});

it.each(modelos)('$id mantém a orientação do portador em quadros consecutivos e ao virar', async ({ id, pecas }) => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 7, faseId: ctx.fase.id });
  const classe = CONTEUDO.classes.get('tecnoartifice');
  if (!classe) throw new Error('Artífice ausente');
  const barra = pecas.map((p) => `construto_${p}`);
  const e = comKit(criarJogador(classe, 'j', 5, 6, ctx.balance), barra);
  estado.entidades.push(e);
  for (const habilidade of barra) {
    simular(estado, ctx, [{ tick: estado.tick, entidadeId: e.id, cmd: { t: 'usarHabilidade', id: habilidade } }], [], DT_MS);
  }

  await forno.adiantar([id]);
  const cena = new Tecnomagia3d(new THREE.Scene(), new THREE.Camera(), () => 0);
  // Antebraço apontado para a frente, inclusive para os modelos presos à mão.
  const raiz = new THREE.Object3D(), cotovelo = new THREE.Bone(), mao = new THREE.Bone();
  raiz.position.set(5.5, 0, 6.5);
  cotovelo.name = 'lowerarm_r';
  mao.name = 'hand_r';
  mao.position.z = 0.3;
  raiz.add(cotovelo, mao);
  const ator = { raiz, esqueleto: new THREE.Skeleton([cotovelo, mao]) } as Ator;
  try {
    let quadro = 0;
    for (const giro of [Math.PI, 0, -3 * Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4]) {
      raiz.rotation.y = giro;
      for (let i = 0; i < 3; i++) {
        cena.pedir(e, { x: e.px, y: e.py, angulo: Math.PI / 2 - giro, escala: 1, alturaPx: 0,
          visivel: true, local: true, tick: 100, agoraMs: 2000 + quadro++ * 16, ctx, cor: () => 0xffffff }, ator);
        cena.quadro(estado);
        const [peca] = cena.vestidas(e.id);
        if (!peca) throw new Error(`Modelo ausente: ${id}`);
        expect(peca.quaternion.angleTo(raiz.quaternion)).toBeCloseTo(0, 6);
      }
    }
  } finally {
    cena.destruir();
  }
});
