// As armas na mão (marco 32, 31/10/2026, D-131): cada desenho (armas3d.ts) sai num atlas com os 6 graus de raridade
// lado a lado, de frente e um pouco girado (mostra o volume), com a mesma luz e o mesmo acabamento dos personagens. O
// jogo prende o punho (a origem do modelo) na mão medida em cada quadro e gira a arma para o eixo dela.

import { ehOmbreira } from '../../src/render/ombreira-camada';
import * as THREE from 'three';
import { AcervoEquipado, temDesenho } from '../../src/render/vivos/acervo-equipado';
import { armaIlustrada } from '../../src/render/vivos/arma-ilustrada';
import { abrirFolio } from '../../src/render/vivos/folio-equipado';
import { TOMOS } from '../../src/render/equipamento-3d';
import { ARMAS_3D, ESCALA_DO_GRAU, Kit, TOMOS_FECHADOS } from '../../src/render/vivos/armas3d';
import { posProcessar } from './pos';

/** A cor de destaque de cada grau: a da raridade (objetos.ts COR_RARIDADE). */
const ACENTOS = [0x888888, 0x2ecc71, 0x3498db, 0x9b59b6, 0xf39c12, 0xff4d6d] as const;


export interface SaidaArma {
  nome: string;
  png: string;
  /** O quadro de cada grau (px) e o punho dentro dele. */
  celL: number;
  celA: number;
  pegaX: number;
  pegaY: number;
}

function arteDaArma(nome: string): string {
  const modelo = TOMOS_FECHADOS.get(nome) ?? nome;
  const aliases: Record<string,string> = { arco_longo:'arco', arco:'arco_simples', cetro:'lamento', gadanha:'colheita' };
  return modelo==='escudo'?'escudo-medieval':'arma-'+(aliases[modelo] ?? modelo);
}

function montar(nome: string, grau: number, acervo: AcervoEquipado): THREE.Group {
  const aberto = TOMOS_FECHADOS.get(nome);
  const k = new Kit(grau, ACENTOS[grau] ?? 0x888888, aberto !== undefined);
  const id=arteDaArma(nome);
  const forma=['epica','lendaria','ultima'][grau-3];
  // 06/12/2026 (D-215): a ombreira sai do modelo 3D (o braço armado); a ilustração do inventário é feita a partir dele.
  const ilustrada=ehOmbreira(nome)?null:armaIlustrada(acervo,forma?id+'~'+forma:id,'medieval',grau);
  if(ilustrada) {
    if(TOMOS.has(nome)) abrirFolio(ilustrada,0.85);
    k.g.add(ilustrada);
  } else ARMAS_3D[aberto ?? nome]?.(k);
  const g = k.g;
  g.scale.setScalar(ESCALA_DO_GRAU[grau] ?? 1);
  // Um pouco de lado e de cima: o volume aparece sem perder a silhueta.
  g.rotation.set(-0.22, 0.38, 0);
  const pai = new THREE.Group();
  pai.add(g);
  pai.updateMatrixWorld(true);
  return pai;
}

export async function renderizarArmas(nomes: string[], pxCelula: number, exposicao: number): Promise<SaidaArma[]> {
  const texturas=new Map<string,THREE.Texture>();
  await Promise.all([...new Set(nomes.map(arteDaArma).filter(temDesenho))].map(async id=>{
    const textura=await new THREE.TextureLoader().loadAsync('/inventario/'+id+'.webp');
    textura.colorSpace=THREE.SRGBColorSpace;
    texturas.set(id,textura);
  }));
  const acervo=new AcervoEquipado(id=>texturas.get(id));
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposicao;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const saidas: SaidaArma[] = [];
  const folga = Math.ceil(pxCelula / 24);
  for (const nome of nomes) {
    const graus = ESCALA_DO_GRAU.map((_, i) => montar(nome, i, acervo));
    // A caixa de todos os graus (o maior manda), com o punho na mesma posição em todos.
    const caixa = new THREE.Box3();
    for (const g of graus) caixa.union(new THREE.Box3().setFromObject(g));
    const celL = Math.ceil((caixa.max.x - caixa.min.x) * pxCelula) + folga * 2;
    const celA = Math.ceil((caixa.max.y - caixa.min.y) * pxCelula) + folga * 2;
    const esq = caixa.min.x - folga / pxCelula;
    const topo = caixa.max.y + folga / pxCelula;
    const camera = new THREE.OrthographicCamera(esq, esq + celL / pxCelula, topo, topo - celA / pxCelula, -10, 10);
    camera.position.set(0, 0, 5);
    renderer.setSize(celL, celA, false);
    const atlas = document.createElement('canvas');
    atlas.width = celL * graus.length;
    atlas.height = celA;
    const g2 = atlas.getContext('2d');
    if (!g2) throw new Error('sem canvas 2d');
    graus.forEach((g, i) => {
      const cena = new THREE.Scene();
      cena.add(g);
      cena.add(new THREE.HemisphereLight(0x9aa6c0, 0x2a2018, 0.9));
      const principal = new THREE.DirectionalLight(0xffdfbc, 3.1);
      principal.position.set(-5, 7, 5);
      const recorte = new THREE.DirectionalLight(0xa4bdf0, 2.1);
      recorte.position.set(6, 5, -7);
      const enchimento = new THREE.DirectionalLight(0xffffff, 0.24);
      enchimento.position.set(5, 2, 6);
      cena.add(principal, recorte, enchimento);
      renderer.render(cena, camera);
      g2.drawImage(renderer.domElement, i * celL, 0);
    });
    posProcessar(g2, atlas.width, atlas.height);
    saidas.push({ nome, png: atlas.toDataURL('image/png'), celL, celA, pegaX: Math.round(-esq * pxCelula), pegaY: Math.round(topo * pxCelula) });
  }
  renderer.dispose();
  acervo.destruir();
  for(const textura of texturas.values()) textura.dispose();
  return saidas;
}
