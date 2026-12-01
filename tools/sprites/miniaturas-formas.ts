import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import catalogo from '../../src/data/itens-formas.json';
import { AcervoEquipado } from '../../src/render/vivos/acervo-equipado';
import { EstampasDeCapa } from '../../src/render/vivos/estampas-de-capa';
import { armaIlustrada } from '../../src/render/vivos/arma-ilustrada';
import { pecaIlustrada } from '../../src/render/vivos/peca-ilustrada';
import { encaixeDaCabeca } from '../../src/render/vivos/vestes-vivas';

/** Fotografa a mesma malha usada em combate, sem o corpo que encobriria a peça. */
export async function fotografo() {
  const rig=(await new GLTFLoader().loadAsync('/src/assets/modelos/guerreiro.glb')).scene;
  rig.updateMatrixWorld(true);
  const ossos = {get:(nome: string)=>rig.getObjectByName(nome) as THREE.Bone | undefined};
  const encaixe=encaixeDaCabeca(ossos,rig);
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(320,320,false);
  renderer.setClearColor(0,0);
  const estampas=new EstampasDeCapa(renderer.capabilities.getMaxAnisotropy());
  const acervo=new AcervoEquipado(id=>estampas.ilustracao(id)?.textura);
  const cena=new THREE.Scene();
  const sala=new RoomEnvironment(), pmrem=new THREE.PMREMGenerator(renderer);
  cena.environment=pmrem.fromScene(sala,0.04).texture;
  sala.dispose();
  pmrem.dispose();
  cena.add(new THREE.HemisphereLight(0xfff3db,0x797386,2));
  for(const [x,y,z,intensidade] of [[-3,5,6,2.3],[4,3,-3,2.1],[4,0,4,0.9]] as const) {
    const luz=new THREE.DirectionalLight(0xffefda,intensidade);
    luz.position.set(x,y,z);
    cena.add(luz);
  }
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,0.001,1000);
  const inverso: Record<string,string> = {manopla:'luvas',grevas:'calca'};
  return async (base: string,estilo: string) => {
    const b=catalogo.bases.find(b=>b.base===base);
    if(!b) throw Error(base);
    const arma='arma' in b && b.arma;
    const id=arma?'arma-'+arma:(inverso[b.icone]??b.icone)+'-'+estilo;
    await estampas.ilustracao(id)?.pronta;
    const imagens: {nome:string;webp:string}[]=[];
    for(const [i,forma] of ['comum','epica','lendaria','ultima'].entries()) {
      const chave=id+'~'+forma, grau=i===0?0:i+2;
      let objeto=armaIlustrada(acervo,chave,estilo,grau);
      if(!objeto) {
        const slot=base==='aljava'?'aljava':b.slot;
        const peca=pecaIlustrada(acervo,ossos,slot+'|baluarte.'+estilo+'.placas.'+String(grau)+'|'+chave,encaixe);
        if(!peca?.extras.length) throw Error(chave+' sem malha');
        objeto=new THREE.Group();
        for(const extra of peca.extras) objeto.attach(extra);
      }
      const grupo=new THREE.Group();
      grupo.add(objeto);
      const verso=base==='capa'||base==='aljava';
      grupo.rotation.set(-0.09,verso?Math.PI+0.3:0.30,arma?0.35:0);
      cena.add(grupo);
      const caixa=new THREE.Box3().setFromObject(grupo);
      const centro=caixa.getCenter(new THREE.Vector3()), tam=caixa.getSize(new THREE.Vector3());
      const raio=Math.max(tam.x,tam.y)*0.55;
      camera.left=camera.bottom=-raio; camera.right=camera.top=raio;
      camera.position.copy(centro); camera.position.z+=Math.max(2,tam.z*2);
      camera.updateProjectionMatrix();
      renderer.render(cena,camera);
      imagens.push({nome:chave+(arma?'~'+estilo:''),webp:renderer.domElement.toDataURL('image/webp',0.91)});
      grupo.removeFromParent();
    }
    return imagens;
  };
}
