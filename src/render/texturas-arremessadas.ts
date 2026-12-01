import { Assets, Texture } from 'pixi.js';
import { ilustracaoEquipada } from './ilustracao-equipada';
import armas from '../data/armas.json';

const arremessos = new Set(Object.entries(armas.armas)
  .filter(([, arma]) => arma.familia === 'arremesso').map(([id]) => 'arma-' + id));
const texturas=new Map<string, Texture | null>();
export function imagemDoArremesso(desenho: string | undefined, estilo: string | undefined) {
  if (!desenho || (desenho !== 'fixo-adaga' && !arremessos.has(desenho.split('~')[0] ?? ''))) return;
  return ilustracaoEquipada(desenho, estilo, true);
}
export function texturaDoArremesso(url: string | undefined) {
  if(!url) return null;
  if(!texturas.has(url)) {
    texturas.set(url,null);
    void Assets.load<Texture>(url).then(t=>texturas.set(url,t),()=>texturas.delete(url));
  }
  return texturas.get(url);
}
