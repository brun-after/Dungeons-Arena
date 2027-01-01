import * as THREE from 'three';
import { aro, aroDaLente, cil, curvo, em, fio, garra, junto, luz, M, malha, Q, TAU, tubo, V, vidro } from './materiais';
import { Montador, type Modelo } from './pose';
import type { Modo } from './pecas';

// O relevo, os frisos e as pedras são geometria do molde. Cada cópia continua
// com uma só malha de metal e uma de luz, inclusive no modo plantado.
export function cristal(r: number) {
  const pedra = malha(() => new THREE.OctahedronGeometry(r), luz);
  pedra.scale.set(.76,1.22,.65);
  return junto(aro(r*1.12,r*.18,M.latao),pedra);
}

export function couracaDoCano(s: number) {
  const g = junto(
    tubo([[.125,-.155],[.164,-.11],[.165,.01],[.135,.045],[.135,.36],[.143,.4]],M.aco),
    em(aro(.163,.017,M.latao),0,0,-.106), em(aro(.137,.012,M.latao),0,0,.355));
  for (const l of [-1,1]) {
    g.add(em(cristal(.073),l*.164,0,-.048,0,l*Q),
      curvo([[l*.142,0,.045],[l*.142,0,.14],[l*.137,.038,.18],[l*.137,.038,.35]],.012,luz),
      curvo([[l*.104,-.09,.04],[l*.104,-.09,.19],[l*.125,-.065,.26],[l*.125,-.065,.36]],.01,M.latao));
  }
  g.scale.setScalar(s);
  return g;
}

// A lente telescópica acompanha o olho em vez de flutuar à frente do peito.
export function luneta(): Modelo {
  const m = new Montador(), corpo = m.peca(0,0,0,
    tubo([[.024,0],[.034,.025],[.034,.079],[.043,.085],[.043,.13]],M.cobre),
    em(aro(.036,.009,M.latao),0,0,.055),em(aro(.044,.01,M.latao),0,0,.104),
    curvo([[-.038,0,-.068],[-.048,.022,.025],[-.04,0,.105]],.008,M.latao));
  const ponta = m.peca(0,0,.14,aroDaLente(.063),em(aro(.059,.012,M.latao),0,0,-.02),em(aro(.061,.006,fio),0,0,.012));
  return m.fim('olho',V(0,0,.18),m.selo(0,.18,0,.21),({tranco})=>{
    corpo.scale.z = 1 + tranco*.18;
    ponta.position.z = .14*corpo.scale.z;
  });
}

export function acabamentos(modelo: Modelo, chave: string, modo: Modo): Modelo {
  const vestido = modo === 'vestido';
  const m = new Montador();
  // Os suportes novos seguem a peça que já anima a sanfona, o disco ou a garra.
  if (chave === 'bobina' || chave === 'fole') {
    if (vestido) {
      for (const l of [-1,1]) {
        m.peca(0,0,0,curvo([[0,-.21,0],[l*.095,-.09,0],[l*.15,.025,0],[l*.16,.04,.115]],.026,M.aco));
      }
      for (let i=0;i<6;i++) m.peca(0,-.245+i*.047,-.088,cil(.023,.024,.04,M.latao,8));
    } else {
      m.peca(0,.113,.281,cristal(.058));
    }
  }
  if (chave === 'lente' && !vestido) {
    m.peca(0,.78,0,aro(.49,.033,M.latao),aro(.408,.01,luz));
  }
  if (chave === 'canhao' && !vestido) {
    for (let i=0;i<3;i++) {
      m.peca(0,0,0,garra(.46,.265,M.aco,.088),garra(.48,.225,M.latao,.06)).rotation.y = i*TAU/3 + Math.PI;
    }
  }
  if (chave === 'braco' && !vestido) m.peca(0,.122,.294,cristal(.079));
  if (chave === 'barreira') {
    const z = vestido ? .56 : .07;
    m.peca(0,.59,z+.065,cristal(.082));
    for (const l of [-1,1]) m.peca(l*(vestido ? .169 : .264),.54,z,cil(.024,.024,.39,M.latao,8));
  }
  if (chave === 'fole' && !vestido) {
    for (const l of [-1,1]) m.peca(0,0,0,curvo([[l*.09,.67,0],[l*.29,.72,0],[l*.34,.46,0],[l*.21,.29,0]],.038,M.cobre));
  }
  if (chave === 'bobina' && !vestido) m.peca(0,.46,0,cil(.088,.056,.675,M.aco,10));
  if (chave === 'canhao+braco' || chave === 'barreira+bobina' || chave === 'serra+lente') {
    const selo = modelo.raiz.getObjectByName('selo');
    if (selo) selo.add(aro(.155,.012,M.latao),aro(.172,.008,vidro));
  }
  modelo.raiz.add(m.raiz);
  modelo.raiz.traverse(o=>{
    if (o instanceof THREE.Mesh) {
      if (o.material === M.chapa || o.material === M.bruto || o.material === M.aco) o.material = M.espelho;
      else if (o.material === M.madeira || o.material === M.couro) o.material = M.cobre;
    }
  });
  return modelo;
}
