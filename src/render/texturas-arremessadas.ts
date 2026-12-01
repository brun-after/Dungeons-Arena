import { Assets, Texture } from 'pixi.js';
import { formaDoDesenho } from '../data/formas-visuais';

const urls=import.meta.glob<string>('../assets/inventario/formas/arma-{chakram,adaga,machadinha,shuriken,duplo,arpeu,falcoeiro,serrilhado}~*.webp',{eager:true,query:'?url',import:'default'});
const texturas=new Map<string, Texture | null>();
export function imagemDoArremesso(desenho: string | undefined, estilo: string | undefined) {
  if(!desenho) return;
  const {id}=formaDoDesenho(desenho);
  const forma=desenho.split('~')[1] ?? 'comum';
  return urls[`../assets/inventario/formas/${id}~${forma}~${estilo ?? 'medieval'}.webp`];
}
export function texturaDoArremesso(url: string | undefined) {
  if(!url) return null;
  if(!texturas.has(url)) {
    texturas.set(url,null);
    void Assets.load<Texture>(url).then(t=>texturas.set(url,t),()=>texturas.delete(url));
  }
  return texturas.get(url);
}
