import * as THREE from 'three';
import { Kit } from './armas3d';
import type { PedidoVivo } from './palco-vivo';

import { ehVariante, type Instrumento } from '../../data/instrumentos';
import { construirReliquia } from './reliquias-de-classe';
import { aljavaDoBatedor } from './escudos-e-aljavas';
import { animarFlechaDaAljava, animarReliquia } from './gesto-das-reliquias';

export function construirInstrumento(id: Instrumento): THREE.Group {
  if (ehVariante(id)) return construirReliquia(id);
  if (id === 'aljava_do_batedor') return aljavaDoBatedor();
  const k = new Kit(1, 0xa38159);
  const latao = k.mat(0xb58a4a, { metalness: 0.65 }), ferro = k.aco();
  const volta = Math.PI * 2;
  if (id === 'astrolabio_de_palma') {
    k.cabo(-0.045, 0.035, 0.014);
    k.curva(0.091, volta, 0.009, latao, 0, 0.123, 0);
    const esfera = k.curva(0.073, volta, 0.006, ferro, 0, 0.123, 0);
    esfera.name = 'meridiano';
    for (let i = 0; i < 12; i++) {
      const a = i * volta / 12;
      k.bola(i % 3 ? 0.006 : 0.011, latao, Math.cos(a)*0.091, 0.123+Math.sin(a)*0.091);
    }
    k.bola(0.039, k.brilho(0x6ecfff, 1.1), 0, 0.123);
  } else if (id === 'lanterna_das_animas') {
    k.curva(0.043, Math.PI, 0.006, latao, 0, -0.035, 0);
    k.cil(0.064, -0.075, -0.038, ferro, 0, 0, 0.025);
    k.cil(0.033, -0.209, -0.18, latao, 0, 0, 0.061);
    for (let i=0; i<6; i++) {
      const a=i*volta/6;
      k.cil(0.006,-0.184,-0.07,ferro,Math.cos(a)*0.052,Math.sin(a)*0.052);
    }
    const flamme = k.bola(0.038, k.brilho(0x8af0b2, 1.4), 0, -0.13);
    flamme.name = 'chama';
    flamme.scale.y = 1.38;
  } else {
    const couro = k.mat(0x703f2c), fio = k.mat(0xd9b983);
    k.cil(0.042, -0.069, 0.038, couro, 0, 0, 0.05);
    for (const y of [-0.058, 0.025]) k.cil(0.052, y, y+0.009, latao);
    const tambor = new THREE.Group();
    tambor.name = 'tambor';
    tambor.position.set(0, -0.014, 0.055);
    for (let i=0; i<5; i++) {
      const rolo = k.curva(0.034, volta, 0.005, fio, 0, 0, 0);
      tambor.add(rolo);
      rolo.position.z = i*0.007;
    }
    const lingueta = k.caixa(0.044,0.012,0.009,ferro,0,0);
    tambor.add(lingueta);
    lingueta.position.set(0.012,0,0.039);
    k.g.add(tambor);
    for (const lado of [-1,1]) {
      const pena = k.perfil([[0,0],[0.008,-0.013],[0.005,-0.046],[-0.006,-0.035]],0.003,k.mat(lado < 0 ? 0xbba381 : 0x8b6047));
      pena.position.set(lado*0.024,-0.052,0.045);
      pena.rotation.z = lado*0.22;
    }
  }
  return k.g;
}

export function animarInstrumento(peca: THREE.Object3D, pedido: PedidoVivo, ativo: boolean): void {
  if (peca.userData.aljavaDoBatedor) {
    animarFlechaDaAljava(peca, pedido, ativo);
    return;
  }
  const variante = peca.userData.variante as string | undefined;
  if (variante && ehVariante(variante)) {
    animarReliquia(peca,variante,pedido,ativo);
    return;
  }
  const t = pedido.tempoMs / 1000;
  const uso = ativo ? pedido.golpe?.desdeMs != null ? Math.max(0, 1-pedido.golpe.desdeMs/350) : pedido.golpe?.preparo ?? pedido.fracao : 0;
  const parte = peca.userData.movel as THREE.Object3D | undefined;
  if (!parte) return;
  if (parte.name === 'meridiano') parte.rotation.y = 0.65 + t*0.8 + uso*2.4;
  if (parte.name === 'chama') parte.scale.setScalar(1+0.075*Math.sin(7*t)+uso*0.4).y *= 1.38;
  if (parte.name === 'tambor') parte.rotation.z = (pedido.golpe?.habilidade === 'mergulho' ? 8 : 3)*uso + (pedido.estado.startsWith('andar') ? 0.15*Math.sin(7*t) : 0);
}
