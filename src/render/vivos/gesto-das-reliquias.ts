import { Quaternion, Vector3, type Object3D, type Skeleton } from 'three';
import { habilidadesDosInstrumentos, type VarianteDeInstrumento } from '../../data/instrumentos';
import type { PedidoVivo } from './palco-vivo';

/** Leva o bocal à boca mantendo a mão presa ao braço inclusive nas skins de outras proporções. */
export function tocarTrompa(esqueleto: Skeleton, raiz: Object3D, pedido: PedidoVivo) {
  const golpe = pedido.golpe;
  if (pedido.desenhos?.arma_secundaria !== 'fixo-trompa_da_alvorada' ||
      golpe?.habilidade !== habilidadesDosInstrumentos.trompa_da_alvorada) return;
  const peso = golpe.desdeMs === null ? Math.min(1,(golpe.preparo ?? 0)*1.8)
    : Math.min(1,Math.max(0,(430-golpe.desdeMs)/190));
  if (peso <= 0) return;
  const cabeca = esqueleto.getBoneByName('Head'), mao = esqueleto.getBoneByName('hand_l');
  const cotovelo = esqueleto.getBoneByName('lowerarm_l'), ombro = esqueleto.getBoneByName('upperarm_l');
  if (!cabeca || !mao || !cotovelo || !ombro) return;
  const boca = new Vector3(0,0.054,0.089).applyQuaternion(raiz.getWorldQuaternion(new Quaternion()))
    .add(cabeca.getWorldPosition(new Vector3()));
  const destino = mao.getWorldPosition(new Vector3()).lerp(boca,peso);
  const eixo = new Vector3(), ateMao = new Vector3(), ateBoca = new Vector3();
  const giro = new Quaternion(), mundo = new Quaternion();
  for (let passo = 0; passo < 4; passo++) {
    for (const junta of [cotovelo, ombro]) {
      junta.getWorldPosition(eixo);
      mao.getWorldPosition(ateMao).sub(eixo).normalize();
      ateBoca.copy(destino).sub(eixo).normalize();
      giro.setFromUnitVectors(ateMao,ateBoca);
      junta.getWorldQuaternion(mundo).premultiply(giro);
      if (junta.parent) junta.quaternion.copy(junta.parent.getWorldQuaternion(giro).invert().multiply(mundo));
    }
  }
}

export function animarFlechaDaAljava(g: Object3D, pedido: PedidoVivo, ativo: boolean, especial = false) {
  const seta = g.getObjectByName('flecha-pronta');
  if (!seta) return;
  const golpe = pedido.golpe;
  const sacar = ativo && (especial || pedido.estado === 'golpeDisparo' ||
    golpe?.habilidade === 'flecha_perfurante' || golpe?.habilidade === 'tiro_em_leque');
  const tempo = golpe?.desdeMs;
  const soltura = golpe?.comPreparo ? 0 : 120;
  const preparo = tempo == null ? golpe?.preparo ?? pedido.fracao : Math.min(1, tempo / 120);
  seta.position.y = Number(seta.userData.repousoY) + (sacar && (tempo == null || tempo < soltura) ? preparo * 0.13 : 0);
  seta.visible = !(sacar && tempo != null && tempo >= soltura && tempo < soltura + 185);
}

export function animarReliquia(g: Object3D, id: VarianteDeInstrumento, pedido: PedidoVivo, ativo: boolean) {
  const golpe=pedido.golpe, tempo=pedido.tempoMs/1000;
  const age=golpe?.desdeMs;
  const aciona=ativo && golpe?.habilidade===habilidadesDosInstrumentos[id];
  const forca=aciona ? age == null ? Math.min(1,(golpe.preparo ?? pedido.fracao)*1.5) : Math.max(0,1-age/450) : 0;
  switch (id) {
    case 'broquel_da_contramare': {
      for (let i = 0; i < 7; i++) {
        const valva = g.getObjectByName('valva'+String(i));
        if (valva) {
          valva.rotation.x = forca*0.52;
          valva.rotation.z = i*Math.PI*2/7 + forca*0.24;
        }
      }
      break;
    }
    case 'paves_do_campanario': {
      for (const lado of [-1,1]) {
        const ala = g.getObjectByName('postigo'+String(lado));
        if (ala) ala.rotation.y = lado*(0.78 - 1.02*forca);
      }
      const sino = g.getObjectByName('sino');
      if (sino) sino.rotation.z = Math.sin(tempo*26)*0.62*forca;
      break;
    }
    case 'aljava_da_urze':
    case 'aljava_do_eclipse': {
      animarFlechaDaAljava(g, pedido, ativo, aciona);
      const carrossel = g.getObjectByName('carrossel');
      if (carrossel) carrossel.rotation.y = forca*1.05;
      const ponteiro = g.getObjectByName('ponteiro-solar');
      if (ponteiro) ponteiro.rotation.z = forca*Math.PI;
      break;
    }
    case 'diapasao_de_geada': {
      for (const lado of [-1,1]) {
        const haste=g.getObjectByName('haste'+String(lado));
        if (haste) haste.rotation.z=lado*forca*(0.11+0.07*Math.sin(tempo*40));
      }
      const cristal=g.getObjectByName('ressonador');
      if (cristal) { cristal.rotation.y=tempo*(1.2+forca); cristal.position.y=0.13+0.04*forca; }
      break;
    }
    case 'ampulheta_da_imobilidade': {
      const relogio=g.getObjectByName('relogio');
      if (relogio) relogio.rotation.z=Math.PI*forca;
      break;
    }
    case 'turibulo_de_cicuta': {
      const vaso=g.getObjectByName('pendulo');
      if (vaso) vaso.rotation.z=0.1*Math.sin(tempo*3.5)+forca*0.64;
      for(let i=0;i<3;i++){
        const f=g.getObjectByName('fumaca'+String(i));
        if (f) { f.visible=forca>0.02; f.scale.setScalar(0.6+forca); f.rotation.y=tempo*3+i; f.position.y=-0.11+forca*0.042*i; }
      }
      break;
    }
    case 'regente_do_ossuario': {
      const boneco=g.getObjectByName('marionete');
      if (boneco) { boneco.rotation.z=0.09*Math.sin(tempo*3)+forca*0.35; boneco.scale.y=1-forca*0.26; boneco.rotation.x=-forca*0.45; }
      break;
    }
    case 'laco_das_tres_luas': {
      for(let i=0;i<3;i++){
        const fio=g.getObjectByName('ramal'+String(i));
        if (fio) { fio.rotation.z=(i-1)*forca*0.85+0.06*Math.sin(tempo*3+i); fio.rotation.x=(i===1?-0.65:0.26)*forca; }
      }
      break;
    }
    case 'trompa_da_alvorada': {
      for(let i=0;i<3;i++){
        const onda=g.getObjectByName('som'+String(i));
        if (!onda) continue;
        onda.visible=aciona && age!=null && age>=i*45 && age<i*45+270;
        const distancia=Math.max(0,((age ?? 0)-i*45)/270);
        onda.position.y=distancia*0.105;
        onda.scale.setScalar(1+distancia*0.72);
      }
      break;
    }
  }
}
