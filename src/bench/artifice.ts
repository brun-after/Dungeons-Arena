// A página de conferência da tecnomagia (marco 63, 23/12/2026, D-237):
//   ?bench=artifice[&so=pecas|vestidas|maquinas|<id>][&k=0.5][&golpe=0|1|2][&giro=0.5][&lado=200][&vida=1][&monta=0.6][&anda=0.7][&runa=fogo]
// Mostra cada modelo assado do Artífice (os construtos vestidos e plantados, os encaixes fundidos e as 21 máquinas) com a
// câmera e a luz do jogo, e quantos ossos e triângulos tem. Só leitura: nada de simulação.

import * as THREE from 'three';
import { PECAS } from '../combat/artifice/dados';
import { conteudoOficial } from '../core/conteudo';
import { Copia } from '../render/cena3d/artifice/copia';
import { forno, idDaFundida, idDaPeca } from '../render/cena3d/artifice/forno';
import { obrasComModelo, parDaObra } from '../render/cena3d/artifice/obras';
import { casaDaRuna } from '../render/cena3d/artifice/tinta';

function lista(so: string): string[] {
  const fundidas = PECAS.flatMap((a, i) => PECAS.slice(i + 1).map((b) => [a, b] as const));
  const pecas = (modo: 'vestido' | 'plantado') => [...PECAS.map((p) => idDaPeca(p, modo)), ...fundidas.flatMap(([a, b]) => idDaFundida(a, b, modo) ?? [])];
  if (so === 'pecas') return pecas('plantado');
  if (so === 'vestidas') return pecas('vestido');
  if (so === 'maquinas') return [...obrasComModelo()];
  return so ? so.split(',') : [...pecas('plantado'), ...pecas('vestido'), ...obrasComModelo()];
}

const corDoElemento = (id: string): number => (id === 'psiquico' ? 0xe07adf : Number.parseInt((conteudoOficial().elementos.get(id as never)?.cor ?? '#ffffff').slice(1), 16));

export async function iniciarBenchArtifice(raiz: HTMLElement, params: URLSearchParams): Promise<void> {
  const num = (n: string, d: number) => { const v = Number(params.get(n) ?? Number.NaN); return Number.isFinite(v) ? v : d; };
  const lado = Math.min(700, Math.max(80, num('lado', 200))), giro = num('giro', 0.5), alto = num('alto', 0);
  raiz.textContent = '';
  raiz.style.cssText = 'background:#2a2830;color:#ddd;font:11px monospace;padding:8px;overflow:auto;height:100vh;box-sizing:border-box;display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start';
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  renderer.setSize(lado, lado);
  const cena = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  cena.add(new THREE.AmbientLight(0xbfc4d8, 1.5));
  const sol = new THREE.DirectionalLight(0xffe8c8, 2.2);
  sol.position.set(-3, 6, 4);
  cena.add(sol);
  const chao = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), new THREE.MeshLambertMaterial({ color: 0x4a4640 }));
  chao.rotation.x = -Math.PI / 2;
  cena.add(chao);
  camera.position.set(0, 8, 8);
  camera.lookAt(0, 0, 0);
  for (const id of lista(params.get('so') ?? '')) {
    const inicio = performance.now();
    await forno.adiantar([id]);
    const assado = forno.pegar(id);
    if (!assado) continue;
    const ms = performance.now() - inicio, c = new Copia(id, assado, cena), h = alto || Math.max(1.5, assado.modelo.alto + 0.5), meio = h * 0.42;
    const [zx, zy] = [h * 0.62, h * 0.62];
    Object.assign(camera, { left: -zx, right: zx, top: meio * Math.SQRT1_2 + zy * 0.82, bottom: meio * Math.SQRT1_2 - zy * 1.02 });
    camera.updateProjectionMatrix();
    c.por(0, 0, 0, giro, 0);
    c.pose.golpe = Math.min(2, Math.max(0, Math.round(num('golpe', 1)))) as 0 | 1 | 2;
    c.pose.k = num('k', 1);
    c.pose.anda = num('anda', 0);
    c.pose.vel = c.pose.anda ? 1 : 0;
    c.pose.longe = num('longe', 3);
    c.raiz.visible = true;
    const cor = corDoElemento(params.get('runa') ?? 'psiquico'), par = id.startsWith('ult_') ? parDaObra(id) : id.split(':')[0]?.split('+') ?? [];
    c.u.corA.value.setHex(cor);
    c.u.corB.value.setHex(params.has('runa2') ? corDoElemento(params.get('runa2') ?? '') : cor);
    c.u.vida.value = num('vida', 1);
    c.u.runas.value.set(casaDaRuna((par[0] ?? 'canhao') as never), casaDaRuna((par[1] ?? par[0] ?? 'canhao') as never));
    c.posar(num('t', 1.3) * 1000, camera);
    c.escrever(params.has('monta') ? num('monta', 1) : undefined, 0);
    renderer.render(cena, camera);
    const celula = document.createElement('figure'), copia = document.createElement('canvas'), rotulo = document.createElement('figcaption');
    celula.style.cssText = 'margin:0;text-align:center';
    copia.width = copia.height = lado;
    copia.getContext('2d')?.drawImage(renderer.domElement, 0, 0);
    rotulo.textContent = `${id} · ${String(assado.molde.nos.length)} ossos · ${String(assado.molde.triangulos)} tri · ${ms.toFixed(0)} ms`;
    celula.append(copia, rotulo);
    raiz.append(celula);
    c.destruir();
  }
  renderer.dispose();
  document.body.dataset.bench = 'pronto';
}
