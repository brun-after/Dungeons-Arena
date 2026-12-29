import limites from '../data/desafios-oficios.json';
import type { Bolsa, Entidade } from '../entities/entidade';
import { ehObjeto } from '../core/validar';

const metas:Readonly<Record<string,number>>=limites;
export function desafio(b:Bolsa|null|undefined,id:string) {
  const atual=b?.desafiosForja?.[id]??0;
  const meta=metas[id]??0;
  return {atual,meta,concluido:meta>0 && atual>=meta};
}
export function avancar(j:Entidade,id:string,n=1) {
  const b=j.bolsa;
  const d=desafio(b,id);
  if (!b || !d.meta || j.morto || d.concluido || !Number.isSafeInteger(n) || n<1) return d.concluido;
  (b.desafiosForja??={})[id]=Math.min(d.meta,d.atual+n);
  return b.desafiosForja[id]===d.meta;
}
export function alternarResultado(j:Entidade,id:'F19'|'F28',primeiro:boolean) {
  const d=desafio(j.bolsa,id);
  const b=j.bolsa;
  if (!b || d.concluido || j.morto) return;
  const lado=b.desafiosForja?.[id+'a']??0;
  if ((primeiro?lado:d.atual-lado)>=d.meta/2) return;
  if (primeiro) (b.desafiosForja??={})[id+'a']=lado+1;
  avancar(j,id);
}
export function lerDesafios(b:Bolsa,v:unknown) {
  if (!ehObjeto(v)) return;
  for (const [id,limite] of Object.entries(limites)) {
    const n=v[id];
    if (typeof n==='number' && Number.isSafeInteger(n) && n>0) (b.desafiosForja??={})[id]=Math.min(n,limite);
  }
  for (const id of ['F19a','F28a']) {
    const n=v[id];
    if (typeof n==='number' && Number.isSafeInteger(n) && n>0 && b.desafiosForja) b.desafiosForja[id]=Math.min(n,10,b.desafiosForja[id.slice(0,3)]??0);
  }
}
