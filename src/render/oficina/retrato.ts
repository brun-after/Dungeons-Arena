import * as T from 'three';
import type { Entidade } from '../../entities/entidade';
import type { Oficio } from '../../progression/bancadas';
import { palco } from '../../ui/retrato-ilustrado';
import { chaveDaSkin } from '../vivos/classes-vivas';
import { pedidoVivo } from '../vivos/pedido-vivo';
import { dobrar, empunhar } from '../vivos/manejo/golpe-com-a-arma';
import { equipamento3d } from '../adornos';
import { existeArma3d, existeAtlas } from '../personagens-3d';
import { montarMesa } from './mesa';
import { textura, type Encaixes } from './gravuras';
import type { Ator } from '../vivos/elenco-vivo';

const V = T.Vector3;
const mundo = (o: T.Object3D) => o.getWorldPosition(new V());

function gesto(a: Ator, m: ReturnType<typeof montarMesa>, oficio: Oficio, ms: number) {
  const t = ms/1000;
  const osso = (nome:string) => a.esqueleto.getBoneByName(nome);
  const cabeca = osso('head') ?? osso('Head'), peito = osso('spine_03');
  const pensar = T.MathUtils.smoothstep(Math.cos(t*1.45),-.45,.69);
  const bater = Math.pow(.5+.5*Math.cos(t*4.3),1.5);
  const misturar = .5+.5*Math.sin(t*2.4);
  const trabalho = oficio === 'Magias' ? 1-pensar : oficio === 'Forja' ? 1-bater : misturar;
  a.raiz.updateMatrixWorld(true);
  for (const [b,angulo] of [[peito,.12+.13*trabalho],[cabeca,.22+.25*trabalho]] as const) {
    if (!b?.parent) continue;
    const volta = new T.Quaternion().setFromEuler(new T.Euler(angulo,.14*Math.sin(t*1.7),0));
    const q = b.getWorldQuaternion(new T.Quaternion()).premultiply(volta);
    b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
    b.updateMatrixWorld(true);
  }

  function braco(lado: 'r' | 'l', alvo: T.Vector3, giro: number, inclinacao: number) {
    const b = osso('upperarm_'+lado), c = osso('lowerarm_'+lado), mao = osso('hand_'+lado);
    if (!b || !c || !mao) return;
    const sinal = lado === 'r' ? -1 : 1;
    const ferramenta = lado === 'r' ? m.mao : m.apoio;
    ferramenta.rotation.set(giro,0,inclinacao);
    const eixo = new V(0,1,0).applyQuaternion(ferramenta.quaternion);
    const polo = new V(sinal*.8,-1,-.4);
    let dedos = new V();
    for (let i=0; i<2; i++) {
      dobrar(b,c,mao,alvo.clone().addScaledVector(dedos,-.036),polo);
      dedos = empunhar(mao,mundo(mao).sub(mundo(c)).normalize(),eixo,new V(-sinal,0,0));
    }
    ferramenta.position.copy(mundo(mao)).addScaledVector(dedos,.036);
  }
  if (oficio === 'Magias') {
    const queixo = cabeca ? mundo(cabeca).add(new V(-.048,-.023,.115)) : new V(-.06,.91,-.19);
    braco('r',new V(-.18,.614,-.14).lerp(queixo,pensar),.24,.15);
    braco('l',new V(.097+.056*Math.sin(t*1.77),.608+.018* pensar,-.076+.053*Math.cos(t*1.77)),-.56,-.53);
  } else if (oficio === 'Poções') {
    braco('r',new V(-.133+.054*misturar,.83+.107*misturar,-.12),.18,-.12-1.84*misturar);
    braco('l',new V(.061,.745+.023*Math.cos(t*3),-.11),.12,.23);
  } else {
    braco('r',new V(-.074-.041*bater,.793+.17*bater,-.13-.104*bater),1.59-1.72*bater,.06);
    braco('l',new V(.143,.77,-.14),.13,0);
  }
}

export async function retratoOficina(tela: HTMLCanvasElement, oficio: Oficio, modelo: string, eq: Entidade['aparencia'], reduzido: () => boolean, desenho: () => Encaixes) {
  const p = await palco(true);
  const chave = chaveDaSkin(eq?.skin,modelo) ?? modelo;
  const pedido = pedidoVivo('oficina', chave, eq, equipamento3d(modelo,eq,existeArma3d,existeAtlas),'parado',0,0,Math.PI/2);
  pedido.arma = pedido.secundaria = null;
  if (pedido.desenhos) {
    delete pedido.desenhos.arma_principal;
    delete pedido.desenhos.arma_secundaria;
  }
  const retrato = await p?.atorDeOficina(pedido);
  const g = tela.getContext('2d');
  if (!retrato || !g) throw new Error('Retrato indisponível');
  const { renderer, ator } = retrato;
  const cena = new T.Scene();
  cena.environment = retrato.ambiente;
  cena.environmentIntensity = .4;
  const camera = new T.PerspectiveCamera(26,1,.1,12);
  const m = montarMesa(oficio);
  cena.add(ator.raiz,m.raiz,new T.HemisphereLight(0xa4deef,0x5e3d39,.68));
  for (const [cor,x,y,z,f] of [[0xffdaa0,-2,3,2,2.4],[0x5afffc,1,1,-2,4.7],[0xffa660,1,2,1,.62]] as const) {
    const luz = new T.DirectionalLight(cor,f);
    luz.position.set(x,y,z);
    cena.add(luz);
  }
  const brilho = new T.PointLight(oficio === 'Forja' ? 0xff5424 : 0x5affed,.23,1.6);
  brilho.position.set(-.19,.84,.05);
  cena.add(brilho);
  const penumbra = textura(128,128);
  const sombra = penumbra.image.getContext('2d');
  if (sombra) {
    const grad = sombra.createRadialGradient(64,64,7,64,64,64);
    grad.addColorStop(0,'#010304eb');
    grad.addColorStop(1,'#01030400');
    sombra.fillStyle = grad;
    sombra.fillRect(0,0,128,128);
  }
  const piso = new T.Mesh(new T.PlaneGeometry(1.61,1.48),new T.MeshBasicMaterial({map:penumbra,transparent:true,depthWrite:false}));
  piso.rotation.x = -Math.PI/2;
  piso.position.z = -.08;
  const corte = new T.Mesh(new T.PlaneGeometry(3,3),new T.MeshBasicMaterial({colorWrite:false}));
  corte.rotation.x = -Math.PI/2;
  corte.position.y = -.005;
  corte.renderOrder = -1;
  cena.add(piso,corte);
  const fagulhas = new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:oficio==='Forja'?0xffc465:0x74fffc}),18);
  fagulhas.frustumCulled = false;
  cena.add(fagulhas);
  const ponto = new T.Object3D();
  ator.raiz.position.z = -.32;
  for (const arma of ator.emPe) arma.g.visible = false;
  let inicio = performance.now();
  let frame = 0, ultimo = -Infinity;
  function quadro(agora: number) {
    frame = requestAnimationFrame(quadro);
    if (!tela.isConnected || agora - ultimo < 1000/30 || !g) return;
    ultimo = agora;
    const quieto = reduzido();
    const ms = quieto ? 2800 : agora-inicio;
    const largura = Math.min(900, Math.max(240, Math.round(tela.clientWidth*Math.min(2,devicePixelRatio))));
    const altura = Math.round(largura*tela.clientHeight/Math.max(1,tela.clientWidth));
    if (!altura) return;
    if (tela.width !== largura || tela.height !== altura) {
      tela.width = largura;
      tela.height = altura;
      camera.aspect = largura/altura;
      camera.updateProjectionMatrix();
    }
    const dist = Math.max(1.72,1.48/camera.aspect) / (2*Math.tan(13*Math.PI/180));
    const a = .23+.032*Math.cos(ms/3300);
    const h = oficio === 'Magias' ? .48 : .29;
    camera.position.set(Math.sin(a)*Math.cos(h)*dist,.59+Math.sin(h)*dist,Math.cos(a)*Math.cos(h)*dist-.12);
    camera.lookAt(0,.59,-.12);
    pedido.tempoMs = ms*.42;
    retrato?.posar();
    m.animar(ms,quieto);
    m.gravar(desenho());
    m.mao.visible = m.apoio.visible = ms > 985;
    gesto(ator,m,oficio,ms);
    brilho.intensity = .064+.03*Math.sin(ms/420);
    if (renderer.domElement.width !== largura || renderer.domElement.height !== altura) renderer.setSize(largura,altura,false);
    fagulhas.visible = ms > 1100 && !quieto && oficio !== 'Magias';
    if (fagulhas.visible) {
      const forja = oficio === 'Forja';
      for (let i = 0; i < fagulhas.count; i++) {
        const u = forja ? (ms*.0043/(2*Math.PI)+.5)%1 : (ms/1250+i*.162)%1;
        if (forja) ponto.position.set(-.08+Math.sin(i*14)*u*.72,.751+u*(1.65+.52*Math.sin(i*17)-5*u),.024+Math.cos(i*14)*u*.56);
        else ponto.position.set(-.17+.024*Math.cos(i+u*6),.61+u*.105,.12+.024*Math.sin(i));
        ponto.scale.setScalar(forja ? .007*Math.max(0,1-u*2.7) : .007*Math.sin(u*Math.PI));
        ponto.updateMatrix();
        fagulhas.setMatrixAt(i,ponto.matrix);
      }
      fagulhas.instanceMatrix.needsUpdate = true;
    }
    renderer.render(cena,camera);
    g.clearRect(0,0,largura,altura);
    g.drawImage(renderer.domElement,0,0);
  }
  quadro(inicio);
  inicio = performance.now();
  return () => {
    cancelAnimationFrame(frame);
    for (const mesh of [piso,corte,fagulhas]) { mesh.material.dispose(); mesh.geometry.dispose(); }
    fagulhas.dispose();
    penumbra.dispose();
    m.destruir();
    retrato.destruir();
  };
}
