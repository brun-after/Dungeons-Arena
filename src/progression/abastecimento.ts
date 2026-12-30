import { aleatorio, escolher, criarRng, hashTexto, inteiro } from '../core/rng';
import type { Conteudo } from '../core/conteudo';
import { FAMILIAS_DE_ARMA } from './armas';
import { equipamentoDe } from './origens-loot';
import { raridadePorPeso, type PerfilDeSorteio } from './sorteio-pecas';

export function perfilLoja(n:number, dungeon:boolean): PerfilDeSorteio {
  const [comum=0,incomum=0,raro=0,epico=0] = dungeon
    ? n<=10 ? [30,50,18,2] : n<=30 ? [15,43,36,6] : n<=60 ? [5,35,48,12] : [0,25,55,20]
    : n<=10 ? [70,27,3,0] : n<=30 ? [45,40,14,1] : [25,48,24,3];
  return { quantidade:dungeon?5:12, folgaNivel:dungeon?[-1,3]:[-2,1], crescePorNivel:false,
    pesoRaridade:{ comum,incomum,raro,epico,lendario:0,ultima:0 } };
}

export function chanceLendaria(n:number, tipo:'dungeon'|'vila'|'errante') {
  if(tipo==='errante') return n>=31?0.03:0;
  if(tipo==='vila'||n<=10) return 0;
  return n<=30?0.03:n<=60?0.07:0.12;
}

// O sorteio único da banca promove uma das armas. Não há segunda rolagem na vitrine.
export function mostruario(conteudo:Conteudo, chave:string, nivel:number, tipo:'dungeon'|'vila'|'errante') {
  const rng = criarRng(hashTexto(chave+'/armas'));
  const pesos = perfilLoja(nivel,tipo==='dungeon').pesoRaridade;
  const especial = aleatorio(rng)<chanceLendaria(nivel,tipo);
  const familias = [...FAMILIAS_DE_ARMA];
  const itens:string[] = [];
  for(let i=0;i<(tipo==='errante'?1:4);i++){
    const familia = i<2 ? escolher(rng,familias) : undefined;
    if(familia) familias.splice(familias.indexOf(familia),1);
    const q = especial && i===0 ? 'lendario' : raridadePorPeso(rng,pesos);
    const n = nivel + inteiro(rng,tipo==='dungeon'?-1:-2,i===0?0:tipo==='dungeon'?3:1);
    const id = equipamentoDe({conteudo},rng,n,q,familia);
    if(id) itens.push(id);
  }
  return itens;
}
