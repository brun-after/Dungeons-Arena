import * as THREE from 'three';
import { Kit } from './armas3d';
import type { AcervoEquipado } from './acervo-equipado';
// As duas pastas e o miolo giram em torno da lombada; o verso permanece na palma.
export function folioEquipado(acervo: AcervoEquipado, id: string, estilo: string, k: Kit): THREE.Group {
  const livro = new THREE.Group(), frente = new THREE.Group(), pagina = new THREE.Group();
  const capa = acervo.relevo(id, 0.025);
  capa.scale.setScalar(0.30);
  capa.position.set(0.112, 0.038, 0.008);
  frente.add(capa);
  const papel = k.mat(0xd2be9f, { roughness: 0.93 }), couro = k.mat(0x49352f, { roughness: 0.75 });
  const folha = new THREE.BoxGeometry(0.193, 0.234, 0.008);
  const miolo = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.239, 0.026), papel);
  miolo.position.set(0.102, 0.035, -0.016);
  const verso = new THREE.Mesh(new THREE.BoxGeometry(0.213, 0.25, 0.014), couro);
  verso.position.set(0.104, 0.035, -0.037);
  livro.add(verso, miolo);
  const lombada = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.25, 10), couro);
  lombada.position.set(-0.001, 0.035, -0.013);
  livro.add(lombada);
  const dupla = new THREE.Mesh(folha, papel);
  dupla.position.set(0.101, 0.035, 0);
  pagina.add(dupla);
  const tinta = k.mat(0x725441, { roughness: 0.96 });
  for (let i = 0; i < 7; i++) {
    const largura = 0.12 + (i % 3) * 0.011;
    const linha = new THREE.Mesh(new THREE.BoxGeometry(largura, 0.003, 0.002), tinta);
    linha.position.set(0.1, 0.107 - i * 0.021, 0.005);
    pagina.add(linha);
  }
  const selo = k.mat(estilo === 'arcana' ? 0x66a7ae : estilo === 'medieval' ? 0x795754 : 0xc49642, { metalness: 0.35 });
  if (estilo === 'arcana') {
    for (const y of [-0.068, 0.143]) {
      const canto = new THREE.Mesh(new THREE.OctahedronGeometry(0.029), selo);
      canto.scale.set(0.66, 1.28, 0.55);
      canto.position.set(0.19, y, 0.017);
      frente.add(canto);
    }
  }
  else if (estilo === 'medieval') {
    const fecho = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 5, 17, Math.PI * 1.65), selo);
    fecho.position.set(0.196, 0.036, 0.018);
    frente.add(fecho);
  }
  else {
    const fita = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.095, 0.006), selo);
    fita.rotation.z = -0.14;
    fita.position.set(0.054, -0.111, 0);
    livro.add(fita);
  }
  frente.name = 'pasta-frontal';
  pagina.name = 'pagina-movel';
  livro.add(frente, pagina);
  livro.userData.folio = true;
  livro.position.set(-0.105, 0.015, 0.01);
  livro.rotation.y = -0.25;
  return livro;
}
export function abrirFolio(livro: THREE.Group, abertura: number): void {
  const frente = livro.getObjectByName('pasta-frontal'), pagina = livro.getObjectByName('pagina-movel');
  if (frente && pagina) {
    frente.rotation.y = -2.46 * abertura;
    pagina.rotation.y = -1.18 * abertura;
  }
}
