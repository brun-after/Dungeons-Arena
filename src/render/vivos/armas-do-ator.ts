import * as THREE from 'three';
import { desenhoDeAljava, ehVariante, instrumentoDoDesenho, tomoDeApoio } from '../../data/instrumentos';
import { municaoDaAljava } from './escudos-e-aljavas';
import { construirInstrumento } from './instrumentos-de-classe';
import { montarBainha, type Bainha } from './saque-secundario';
import type { AcervoEquipado } from './acervo-equipado';
import { armaIlustrada } from './arma-ilustrada';
import { ehOmbreira } from './ombreira-no-braco';
import { ehNucleo, TOMOS } from '../equipamento-3d';
import { prenderNucleo } from './nucleos-do-artifice';
import { ARMAS_3D, ESCALA_DO_GRAU, Kit } from './armas3d';
import type { PedidoVivo } from './palco-vivo';
import { imagemDoArremesso, texturaDoArremesso } from '../texturas-arremessadas';
/** As armas longas que ficam em pé (o cajado, a lança, o arco): seguem o corpo, não o eixo da mão. */
const EM_PE = new Set(['cajado', 'praga', 'cova', 'cetro', 'sanguineo', 'espectro', 'gadanha', 'gadanha_ceifador', 'cajado_retorcido', 'cajado_orango', 'palco_do_magico', 'pulso_kingmachina', 'lanca', 'foice',
  'arco', 'arco_longo', 'composto', 'arcocurto', 'elfico', 'chifre', 'arcoguerra', 'arcocaca', 'arco_glacial']);
const ARCOS = /^arco|composto|elfico|chifre/;
interface Portador {
  bainha: Bainha | null;
  esqueleto: THREE.Skeleton;
  raiz: THREE.Object3D;
  extras: THREE.Object3D[];
  folios: THREE.Group[];
  emPe: {
    g: THREE.Object3D;
    giro: THREE.Quaternion;
  }[];
}
export function armarAtor(acervo: AcervoEquipado, a: Portador, p: PedidoVivo, daClasse: PedidoVivo['arma'], aljava: boolean): void {
  const instrumento = instrumentoDoDesenho(p.desenhos?.arma_secundaria);
  const esquerda = a.esqueleto.getBoneByName('hand_l');
  const nasCostas = desenhoDeAljava(p.desenhos?.arma_secundaria);
  const suporte = nasCostas ? a.esqueleto.getBoneByName('spine_03') : esquerda;
  if ((instrumento || nasCostas) && suporte) {
    const g = instrumento ? acervo.instanciar(instrumento, () => construirInstrumento(instrumento))
      : acervo.instanciar('municao-da-aljava', municaoDaAljava);
    g.name = instrumento ? 'instrumento-de-classe' : 'municao-da-aljava';
    if (instrumento) g.userData.movel = g.getObjectByName('meridiano') ?? g.getObjectByName('chama') ?? g.getObjectByName('tambor');
    if (nasCostas) {
      const inverso = a.esqueleto.boneInverses[a.esqueleto.bones.indexOf(suporte)];
      if (inverso) {
        const ponto = new THREE.Vector3().setFromMatrixPosition(inverso.clone().invert());
        ponto.add(instrumento ? new THREE.Vector3(0.093,-0.075,-0.135) : new THREE.Vector3(0.09,-0.10,-0.21));
        const giro = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.07,Math.PI,-0.34));
        const repouso = new THREE.Matrix4().compose(ponto,giro,new THREE.Vector3(1,1,1));
        inverso.clone().multiply(repouso).decompose(g.position,g.quaternion,g.scale);
      }
    } else {
      g.scale.setScalar(1 / suporte.getWorldScale(new THREE.Vector3()).x);
    }
    if (instrumento === 'carretel_de_travessia') g.rotation.z = -Math.PI/2;
    suporte.add(g);
    a.extras.push(g);
    if (instrumento && !nasCostas && (instrumento === 'lanterna_das_animas' || ehVariante(instrumento))) {
      const inclinacao = instrumento === 'trompa_da_alvorada' ? new THREE.Euler(0,-1.08,-0.79)
        : new THREE.Euler(0,p.secundaria?.modelo === 'escudo' ? 0.55 : 0,0);
      a.emPe.push({g, giro:new THREE.Quaternion().setFromEuler(inclinacao)});
    }
  }
  const apoio = tomoDeApoio(p.desenhos?.arma_secundaria, p.secundaria?.modelo);
  const secundaria = apoio ? { modelo: 'tomo', grau: p.grauDoApoio ?? 0 } : p.secundaria;
  for (const [lado, arma] of [['r', p.arma ?? daClasse], ['l', secundaria]] as const) {
    if (!arma?.modelo)
      continue;
    if (lado === 'l' && (aljava || instrumento))
      continue;
    if (ehOmbreira(arma.modelo)) continue; // 05/12/2026 (D-215): vestida no braço (ombreira-no-braco.ts)
    const fechado = TOMOS.has(arma.modelo);
    if (fechado && p.modelo === 'skin:mago-guia') continue;
    const construtor = ARMAS_3D[arma.modelo];
    const osso = a.raiz.getObjectByName(`hand_${lado}`);
    if (!construtor || !osso)
      continue;
    const k = new Kit(arma.grau, 0x888888, fechado);
    const id = p.desenhos?.[lado === 'r' ? 'arma_principal' : 'arma_secundaria'];
    const familia = p.desenhos?.corpo?.split('~')[0]?.split('-').at(-1);
    const estilo = familia && ['colorida', 'medieval', 'arcana'].includes(familia) ? familia : p.pecas.corpo?.split('.')[1] ?? 'medieval';
    const selecao = p.acabamentos?.[lado === 'r' ? 'arma_principal' : 'arma_secundaria'] ?? estilo;
    texturaDoArremesso(imagemDoArremesso(id,selecao));
    const modelo = armaIlustrada(acervo, id, selecao === 'simples' ? 'medieval' : selecao === 'meme' ? 'colorida' : selecao, arma.grau, true, arma.modelo);
    if (modelo) {
      modelo.name = id ?? arma.modelo;
      if (['falcoeiro','arpeu','chakram','duplo','shuriken','serrilhado','bumerangue'].includes(arma.modelo)) modelo.rotateY(0.96);
      k.g.add(modelo);
      if (modelo.userData.folio) {
        modelo.userData.apoio = apoio && lado === 'l';
        a.folios.push(modelo);
      }
    }
    else
      construtor(k);
    if (ehNucleo(arma.modelo)) { a.extras.push(prenderNucleo(a.raiz, k.g, lado)); continue; } // Marco 63 (D-239): flutua
    const g = new THREE.Group();
    g.name='arma-equipada-'+lado;
    g.userData.desenho=[id ?? arma.modelo,selecao,arma.grau].join('~');
    g.userData.corda=modelo?.getObjectByName('corda-armada');
    g.add(k.g);
    k.g.scale.setScalar(ESCALA_DO_GRAU[arma.grau] ?? 1);
    // O cabo na palma e a arma ao longo do eixo da mão (+x no osso da mão da UAL: a lâmina para cima na guarda).
    const ajuste = import.meta.env.DEV ? (globalThis as {
      eixoArma?: [
        number,
        number,
        number
      ];
    }).eixoArma : undefined;
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...(ajuste ?? [1, 0, 0])).normalize());
    g.scale.setScalar(1 / (osso.getWorldScale(new THREE.Vector3()).x || 1));
    if (lado === 'l' && !apoio && arma.modelo !== 'escudo') {
      const indice = a.esqueleto.bones.findIndex(b => b.name === 'spine_03');
      const espinha = a.esqueleto.bones[indice], repouso = a.esqueleto.boneInverses[indice];
      if (espinha && repouso) {
        const centro = new THREE.Box3().setFromObject(k.g).getCenter(new THREE.Vector3());
        a.bainha = montarBainha(g, espinha, repouso, centro, centro.y > 0.10 && !ARCOS.test(arma.modelo));
        a.extras.push(a.bainha.suporte);
      }
    }
    osso.add(g);
    a.extras.push(g);
    if (arma.modelo === 'escudo' && lado === 'l') {
      a.emPe.push({g, giro:new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02,0.46,-0.10))});
    }
    if (EM_PE.has(arma.modelo)) {
      // Inclinada um pouco para a frente e virada para a câmera (o arco de perfil viraria um risco a 48 px).
      // 05/11/2026: o arco meio giro em pé, a madeira para o alvo e a corda para quem atira (estava ao contrário).
      // 06/11/2026: o cajado da Sombra Rubra vai na diagonal, à frente do manto, e a gadanha tomba para fora (a arte).
      // 15/11/2026 (D-179): a lâmina da gadanha aponta para a frente do Ceifador (antes, fazia o arco sobre o capuz).
      const giro = new THREE.Quaternion().setFromEuler(arma.modelo === 'cajado_retorcido' ? new THREE.Euler(0.42, 0.4, 0.3)
        : arma.modelo === 'gadanha_ceifador' ? new THREE.Euler(0.12, -Math.PI / 2, 0.16) : new THREE.Euler(0.18, ARCOS.test(arma.modelo) ? 0.35 + Math.PI : 0.4, 0));
      a.emPe.push({ g, giro });
    }
  }
}
