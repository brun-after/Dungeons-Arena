import * as THREE from 'three';
import { AcervoEquipado, temDesenho } from './acervo-equipado';
import { folioEquipado } from './folio-equipado';
import { ARMAS_3D, Kit } from './armas3d';
import { formaDoDesenho, type Construcao } from '../../data/formas-visuais';
import { construirForma } from './construcao-da-forma';
import { montarCorda } from './corda-do-arco';
import { esculpirPerfil } from './perfil-da-forma';
type Tipo = 'lamina' | 'haste' | 'arco' | 'livro' | 'retorno' | 'escudo';
/** O tipo da peça e o tamanho dela em metros (a escala do acabamento). */
type Registro = [Tipo, number];
const registros: Record<string, Registro> = {};
function registrar(nomes: string, dados: Registro): void { for (const n of nomes.split(' '))
  registros[n] = dados; }
registrar('espada espada_curta montante sabre rapieira', ['lamina', 0.80]);
registrar('lanca', ['haste', 1.20]);
registrar('machado clava', ['lamina', 0.70]);
registrar('mangual', ['lamina', 0.66]);
registrar('arco arco_simples composto arcocurto chifre elfico arcoguerra arcocaca', ['arco', 0.79]);
registrar('besta', ['arco', 0.58]);
registrar('tomo codice mares estelar prisma espelhos orbital vazio tomo_aprendiz', ['livro', 0.32]);
registrar('cajado praga cova lamento sanguineo espectro cajado_aprendiz', ['haste', 0.98]);
registrar('colheita foice', ['haste', 1.06]);
registrar('chakram', ['retorno', 0.40]);
registrar('adaga', ['lamina', 0.32]);
registrar('machadinha', ['retorno', 0.45]);
registrar('shuriken', ['retorno', 0.32]);
registrar('duplo', ['retorno', 0.40]);
registrar('arpeu', ['retorno', 0.43]);
registrar('falcoeiro serrilhado', ['retorno', 0.42]);
registrar('bumerangue', ['retorno', 0.39]);
// Marco 60 (05/12/2026, D-215): as ombreiras (a placa desce da mão pelo braço) e os porta-frascos do Alquimista.
registrar('ombreira ombreiralatao ombreiracobre ombreiraprata ombreiraoricalco', ['retorno', 0.58]);
registrar('bandoleira', ['retorno', 0.50]);
registrar('cinturao', ['retorno', 0.41]);
registrar('alforje', ['retorno', 0.43]);
registrar('escudo', ['escudo', 0.54]);
registrar('fixo-machado_orc', ['lamina', 0.75]);
registrar('fixo-adaga', ['lamina', 0.40]);
registrar('fixo-escudo_madeira', ['escudo', 0.50]);
registrar('fixo-arco_de_madeira_antiga', ['arco', 0.85]);
// Ferragens posicionadas na raiz do objeto. Cada construção acompanha a função da arma.
function acabamento(k: Kit, tipo: Tipo, estilo: string, escala: number): void {
  const m = k.mat(estilo === 'arcana' ? 0x455c57 : estilo === 'medieval' ? 0x69636b : 0xab8c57, { metalness: 0.55, roughness: 0.5 });
  if (tipo === 'lamina' || tipo === 'haste') {
    const y = tipo === 'haste' ? 0.24 : 0.045;
    if (estilo === 'colorida')
      for (const s of [-1, 1])
        k.perfil([[0, y], [s * 0.085, y + 0.018], [s * 0.125, y + 0.071], [s * 0.071, y + 0.042]], 0.012, m);
    else if (estilo === 'medieval')
      for (const s of [-1, 1])
        k.curva(0.045, Math.PI * 1.35, 0.007, m, s * 0.036, y + 0.012, s * 1.28);
    else
      for (const s of [-1, 1])
        k.perfil([[0, y], [s * 0.044, y - 0.02], [s * 0.084, y + 0.092], [s * 0.04, y + 0.064]], 0.019, m);
  }
  else {
    const raio = tipo === 'arco' ? 0.025 : 0.034;
    if (estilo === 'medieval') {
      // Nervuras ogivais formando uma armação vazada.
      for(const s of [-1,1]) {
        const ogiva=k.curva(raio*1.9,Math.PI*1.67,0.006,m,s*raio*1.14,0.042,s*0.64);
        ogiva.scale.set(0.78,1.62,1);
      }
    } else if (estilo === 'arcana') {
      // Duas lascas em níveis diferentes encaixadas de um lado da peça.
      for(const s of [-1,1]) {
        const lasca=k.bola(raio,m,s*raio,0.012+s*raio*1.7,0.014,0);
        lasca.scale.set(0.68,2.4,0.72);lasca.rotation.z=-0.54;
      }
    } else
      for (const s of [-1, 1])
        k.perfil([[0, 0], [s * raio * 1.5, 0.018], [s * raio * 3.1, 0.084], [s * raio, 0.048],[s*raio,0.071]], 0.009, m);
  }
  k.g.scale.setScalar(escala);
}
export function armaIlustrada(acervo: AcervoEquipado, id: string | undefined, estilo: string, grau: number, equipada = false, modelo?: string): THREE.Group | null {
  const forma = formaDoDesenho(id);
  if (!temDesenho(forma.id))
    return null;
  const nome = forma.id.replace(/^arma-/, '');
  const reg = registros[nome] ?? (forma.base === 'escudo' ? registros.escudo : undefined);
  if (!reg || (reg[0] !== 'livro' && !ARMAS_3D[nome] && !(modelo && ARMAS_3D[modelo])))
    return null;
  return acervo.instanciar([id,modelo,estilo,grau,equipada].join('|'), () => {
    const objeto = construir(acervo, forma.id, nome, modelo, estilo, grau, reg);
    if (forma.motivo) {
      esculpirPerfil(objeto,reg[0],nome,forma.indice,estilo);
      montarForma(objeto, nome, reg[0], forma.motivo, estilo, grau, forma.indice);
    }
    if (equipada && reg[0]==='arco') montarCorda(objeto,nome==='besta');
    return objeto;
  });
}
function montarForma(objeto: THREE.Group, nome: string, tipo: Tipo, motivo: Construcao, estilo: string, grau: number, indice: number) {
  const suporte = objeto.getObjectByName('pasta-frontal') ?? objeto;
  const caixa = new THREE.Box3().setFromObject(objeto);
  const tamanho = caixa.getSize(new THREE.Vector3()), centro = caixa.getCenter(new THREE.Vector3());
  const montar = (x: number, y: number, z: number, escala: number, giro = 0) => {
    const forma = construirForma(motivo, estilo, grau);
    forma.position.set(x,y,z);
    forma.scale.multiplyScalar(escala);
    forma.rotateZ(giro);
    suporte.add(forma);
  };
  if (tipo === 'livro') montar(0.108, indice===0?-0.033:0.12,0.025,0.105);
  else if (tipo==='arco' && nome!=='besta') {
    for (const lado of [-1,1]) montar(centro.x, centro.y + lado*tamanho.y*0.36,0,0.082,lado===1?0:Math.PI);
  } else if(tipo==='escudo') montar(centro.x,centro.y+tamanho.y*0.31,caixa.max.z,0.15);
  else if(tipo==='retorno') {
    const raio=Math.max(tamanho.x,tamanho.y);
    if(nome==='chakram' || nome==='shuriken') {
      for(let i=0;i<3;i++) {
        const a=i*Math.PI*2/3;
        montar(centro.x+Math.sin(a)*tamanho.x*0.33,centro.y+Math.cos(a)*tamanho.y*0.33,0,raio*0.17,-a);
      }
    } else montar(centro.x+tamanho.x*0.16,centro.y+tamanho.y*0.24,0,raio*0.29);
  }
  else if(nome==='lanca') montar(0,0.83,0.006,0.068+0.009*indice);
  else if(tipo==='haste' || ['machado','clava','mangual','besta','machadinha'].includes(nome))
    montar(centro.x,caixa.max.y-tamanho.y*(indice===0?0.28:0.15),0,Math.min(0.17,tamanho.y*0.28));
  else montar(0,Math.max(0.045,tamanho.y*(indice===2?0.26:0.12)),0,Math.min(0.15,tamanho.y*0.24));
}
// 14/12/2026: a arma na mão é o modelo 3D (armas3d.ts), não mais o recorte da ilustração do inventário, que de
// perto virava uma chapa de 1 a 3 cm com a pintura colada. O desenho escolhe o modelo pelo nome; quando o desenho não
// tem construção própria (espada curta, colheita, lamento, os fixos), vale o modelo do item equipado. A forma, o
// acabamento do estilo e a corda continuam por cima.
function construir(acervo: AcervoEquipado, id: string, nome: string, modelo: string | undefined, estilo: string, grau: number, reg: Registro): THREE.Group {
  const [tipo, tamanho] = reg;
  const k = new Kit(grau, 0x99887a);
  if (tipo === 'livro')
    return folioEquipado(acervo, id, estilo, k);
  const g = new THREE.Group();
  const construtor = ARMAS_3D[nome] ?? (modelo ? ARMAS_3D[modelo] : undefined);
  if (construtor) {
    const original = new Kit(grau, 0x99887a);
    construtor(original);
    g.add(original.g);
  }
  acabamento(k, tipo, estilo, Math.min(1, tamanho / 0.48));
  g.add(k.g);
  return g;
}
