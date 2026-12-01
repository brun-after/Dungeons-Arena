import * as THREE from 'three';
import { AcervoEquipado, temDesenho } from './acervo-equipado';
import { Corpo, grupoEm, pano, metal, chifre, type Ossos, type PecaSombria } from './sombrio-base';
import { coroa, ombreira, saia } from './pecas-sombrias';
import { elmoDeEstilo, marcar } from './enfeites-de-peca';
import { construirVeste } from './cortes-de-veste';
import { lerChaveDaVeste } from './vestes-vivas';
import { formaDoDesenho } from '../../data/formas-visuais';
import { construirForma } from './construcao-da-forma';
type Casco = 'cabeca' | 'corpo' | 'capa' | 'pernas' | 'pes' | 'maos';
interface Medida {
  largura: number;
  altura: number;
  fundo: number;
}
function superficie(id: string, parte: Casco, estilo: string, medida: Medida, lado: number, indice = -1): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 36, 22), pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
  const solto = new Float32Array(pos.count);
  const coroa = id.includes('coroa'), aberta = parte === 'cabeca' && !coroa && (id.includes('capuz') || (!id.includes('medieval') && !id.includes('arcana')));
  const frente = new Float32Array(pos.count), alturas = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = uv.getY(i), t = 1 - v;
    const a = (u - 0.5) * (parte === 'capa' ? 3.05 : 2 * Math.PI);
    const face = Math.cos(a);
    const dobra = parte === 'capa' ? Math.cos(a * (estilo === 'arcana' ? 9 : 6)) * 0.046 * t : 0;
    let raio = 1;
    if (parte === 'cabeca' && !coroa)
      raio = 0.14 + 0.86 * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.48) / 0.52) ** 2));
    if (parte === 'corpo')
      raio = 0.76 + 0.24 * Math.sin(Math.PI * t);
    if (parte==='corpo' && indice>=0)
      raio *= indice===0 ? 1+0.21*t*t : indice===1 ? 1+0.23*v*v-0.12*t : 0.92+0.28*Math.abs(Math.sin(2*a))*t;
    if (parte === 'capa')
      raio = 0.56 + 0.48 * t + dobra;
    const escama = estilo === 'arcana' && parte !== 'capa' ? 1 - 0.045 * Math.abs(Math.sin(4 * a)) : 1;
    let corte = parte === 'capa' && indice >= 0 ? (indice===0 ? 0.26*(1-u) : indice===1 ? 0.36*Math.pow(Math.cos(2*a),8) : 0.24*Math.abs(Math.sin(4*a)))*t**3 : 0;
    if(parte==='corpo' && indice>=0)
      corte += (indice===0?-0.18*Math.abs(Math.cos(a)):indice===1?0.15*Math.abs(Math.sin(a)):0.21*Math.sin(a))*t**3;
    const x = Math.sin(a) * medida.largura * raio * escama * (parte==='capa' ? 1 + 0.12*(indice+1)*t : 1);
    const z = (parte === 'capa' ? -1 : 1) * face * medida.fundo * raio * escama;
    const barra = parte !== 'capa' ? 0 : estilo === 'colorida' ? 0.19 * Math.max(0, Math.sin(2 * a)) :
      estilo === 'medieval' ? 0.16 * Math.abs(Math.sin(3 * a)) : 0.12 * (1 + Math.sin(5 * a + 0.6));
    pos.setXYZ(i, x, (v - 0.5 + barra * t * t * t + corte) * medida.altura, z);
    // Frente e costas se encontram nas laterais. A capa exibe a arte ao longo da barra.
    let fotoX = parte === 'capa' ? u : 0.5 + 0.49 * Math.sin(a);
    if (parte === 'pernas')
      fotoX = (lado > 0 ? 0.48 : 0.04) + fotoX * 0.47;
    if (parte === 'maos' && id.startsWith('fixo-') && id.includes('trovao'))
      fotoX = 0.5 + fotoX * 0.48;
    uv.setXY(i, fotoX, 0.03 + v * 0.94);
    solto[i] = t * t;
    frente[i] = face;
    alturas[i] = v;
  }
  const index = geo.getIndex();
  if (aberta && index) {
    const indices = index.array, mantidos: number[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] ?? 0, b = indices[i + 1] ?? 0, c = indices[i + 2] ?? 0;
      const v = ((alturas[a] ?? 0) + (alturas[b] ?? 0) + (alturas[c] ?? 0)) / 3, f = ((frente[a] ?? 0) + (frente[b] ?? 0) + (frente[c] ?? 0)) / 3;
      if (v < 0.69 && f > 0.49 + 0.12 * v)
        continue;
      mantidos.push(a, b, c);
    }
    geo.setIndex(mantidos);
  }
  if (parte === 'capa')
    geo.setAttribute('solto', new THREE.BufferAttribute(solto, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
export function pecaIlustrada(acervo: AcervoEquipado, ossos: Ossos, chave: string, encaixe?: THREE.Matrix4 | null): PecaSombria | null {
  const [parte, codigo, desenho] = chave.split('|');
  const {id, motivo, indice} = formaDoDesenho(desenho);
  if (!temDesenho(id))
    return null;
  const c = new Corpo(ossos), saida: PecaSombria = { extras: [] };
  const v = lerChaveDaVeste(chave);
  const familia = id.split('-').at(-1);
  const estilo = familia && ['colorida', 'medieval', 'arcana'].includes(familia) ? familia : v?.estilo ?? 'medieval';
  const prender = (osso: string, obj: THREE.Object3D, x: number, y: number, z: number) => {
    const g = grupoEm(c, c.p(osso));
    obj.position.set(x, y, z);
    g.add(obj);
    c.prender(osso, g, saida.extras);
  };
  const aplicar = (osso: string, x: number, y: number, z: number, escala: number, giro = 0) => {
    if (!motivo) return;
    const detalhe = construirForma(motivo,estilo,indice+3);
    detalhe.scale.setScalar(escala);
    detalhe.rotateZ(giro);
    prender(osso,detalhe,x,y,z);
  };
  if (parte === 'anel' || parte === 'amuleto' || parte === 'aljava') {
    const m = acervo.relevo(id, parte === 'anel' ? 0.17 : 0.06);
    m.scale.setScalar(parte === 'anel' ? 0.045 : parte === 'amuleto' ? 0.125 : 0.48);
    if (parte === 'aljava') {
      aplicar('spine_03',0.14,0.07,-0.22,0.11,-0.34);
      m.rotation.z = -0.34;
      m.rotation.y = Math.PI;
      prender('spine_03', m, 0.09, -0.10, -0.21);
    }
    else if (parte === 'amuleto') {
      aplicar('spine_03',0,-0.068,0.195,0.054);
      prender('spine_03', m, 0, -0.045, 0.186);
    } else {
      const dedo = ossos.get('ring_01_l') ? 'ring_01_l' : 'hand_l';
      aplicar(dedo,0.003,0.014,0.018,0.024);
      prender(dedo, m, 0.003, 0, 0.014);
    }
    return saida;
  }
  if (!codigo || !['cabeca', 'corpo', 'capa', 'pernas', 'pes', 'maos'].includes(parte ?? ''))
    return null;
  const slot = parte as Casco;
  const adicionar = (osso: string, w: number, h: number, d: number, y: number, z: number, lado = 0) => {
    const geo = superficie(id, slot, estilo, { largura: w, altura: h, fundo: d }, lado, indice);
    const mat = acervo.material(id);
    // Só a cópia do tecido recebe os uniformes de vento do ator.
    if (slot === 'capa')
      mat.userData.vento = true;
    prender(osso, new THREE.Mesh(geo, mat), 0, y, z);
  };
  if (slot === 'cabeca') {
    aplicar('Head',0,0.228,0.065,0.075);
    const real = id.includes('coroa'), tecido = id.includes('capuz');
    if (real) {
      coroa(c, metal('#926d4c', 71), estilo === 'medieval' ? 8 : 5, 0.072, saida.extras);
      adicionar('Head', 0.129, 0.105, 0.144, 0.207, 0.009);
    }
    else if (tecido) {
      const forro=pano(estilo==='colorida'?'#253e62':estilo==='arcana'?'#8a8274':'#302b35',72);
      const forma=superficie(id,'cabeca',estilo,{largura:0.124,altura:0.256,fundo:0.14},0);
      const interior=new THREE.Mesh(forma,forro);
      prender('Head',interior,0,0.125,-0.012);
      adicionar('Head', 0.133, 0.27, 0.15, 0.125, -0.01);
    }
    else {
      const desenho = id === 'fixo-elmo_ferro' ? 'medieval' : estilo === 'simples' ? 'medieval' : estilo;
      if (id.startsWith('fixo-')) {
        adicionar('Head', 0.128, 0.296, 0.148, 0.125, 0.011);
        const domo = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), metal('#685f54', 103));
        domo.scale.set(0.112, 0.137, 0.13);
        prender('Head', domo, 0, 0.124, 0.002);
      }
      else
        saida.extras.push(...elmoDeEstilo(c, desenho).extras);
      if (id.includes('chifrudo') || id.includes('presas')) {
        for (const lado of [-1, 1]) {
          const presa = id.includes('presas'), ch = chifre(presa ? 0.117 : 0.154, 0.028, 0.83, pano('#9d896f', 73), 8);
          ch.rotation.z = lado * (presa ? 2.72 : 0.76);
          prender('Head', ch, lado * 0.106, presa ? 0.087 : 0.184, presa ? 0.081 : 0.004);
        }
      }
    }
    if (encaixe)
      for (const extra of saida.extras) {
        if (!extra.parent)
          continue;
        const m = extra.parent.matrixWorld;
        extra.applyMatrix4(m.clone().invert().multiply(encaixe).multiply(m));
      }
    saida.esconder = real ? 'Hood' : 'Hood|Hair';
  }
  else if (slot === 'corpo') {
    aplicar('spine_03',0,-0.035,0.17,0.15);
    const manto = id.includes('manto'), liga = metal(estilo === 'colorida' ? '#8a754b' : estilo === 'arcana' ? '#504e4a' : '#605d65', 74);
    const bacia=c.p('pelvis'), pescoco=c.p('neck_01'), espinha=c.p('spine_02');
    const alto=(pescoco.y-bacia.y)/c.u;
    const topo=(pescoco.y-espinha.y)/c.u;
    const altura=alto*(manto?1.33:1.04);
    adicionar('spine_02',0.218,altura,0.18,topo-altura/2,0.009);
    if (manto)
      saida.extras.push(...saia(c, estilo === 'colorida' ? 0.55 : 0.68, pano(estilo === 'colorida' ? '#6a3028' : estilo === 'arcana' ? '#586969' : '#34303a', 75), 1.04, false));
    for (const lado of ['l', 'r'] as const) {
      if (estilo === 'arcana' && lado === 'r')
        continue;
      ombreira(c, lado, manto ? 'couro' : estilo === 'arcana' ? 'osso' : 'placa', liga, null, saida.extras, estilo === 'medieval' ? 3 : 1);
    }
    if(motivo) {
      const sinal=indice===2?-1:1;
      if(indice===0) {
        for(const s of [-1,1]) aplicar('pelvis',s*0.166,0.016,0.029,0.105,s*2.67);
      } else if(indice===1) {
        for(const s of [-1,1]) aplicar('upperarm_'+(s>0?'l':'r'),s*0.07,0.055,0.018,0.125,s*-0.53);
      } else {
        aplicar('upperarm_r',-0.08,0.064,0.015,0.175,sinal*0.68);
        aplicar('pelvis',0.165,0.03,0.034,0.12,2.56);
      }
    }
    saida.esconder = 'Pauldron';
  }
  else if (slot === 'capa') {
    aplicar('spine_03',0,0.038,-0.154,0.13);
    adicionar('spine_03', 0.335, 1.06, 0.24, -0.43, -0.034);
  }
  else
    for (const lado of [-1, 1]) {
      const s = lado > 0 ? 'l' : 'r';
      const osso = (slot==='maos'?'hand_':slot==='pernas'?'calf_':'foot_') + s;
      aplicar(osso,lado*(slot==='maos'?0.045:0.058),slot==='pernas'?-0.08:0.03,slot==='pes'?0.085:0.04,slot==='pernas'?0.093:0.058,lado*-0.22);
      if (slot === 'maos')
        adicionar('hand_' + s, 0.061, 0.17, 0.06, -0.018, 0.009, lado);
      if (slot === 'pernas')
        adicionar('calf_' + s, 0.084, 0.38, 0.083, -0.131, 0.004, lado);
      if (slot === 'pes')
        adicionar('foot_' + s, 0.074, 0.17, 0.135, 0.035, 0.055, lado);
    }
  if (slot === 'maos' || slot === 'pernas' || slot === 'pes')
    construirVeste(c, slot, estilo, v?.grau ?? 0, saida);
  if (v)
    saida.extras.push(...marcar(c, slot, v.marca, v.grau, null));
  return saida;
}
