import { Assets, Texture, type Sprite } from 'pixi.js';
import { desenhoDeAljava, instrumentoDoDesenho } from '../data/instrumentos';
const imagens = import.meta.glob<string>('../assets/inventario/aljava-*.webp',{eager:true,query:'?url',import:'default'});
const reservas = import.meta.glob<string>('../assets/inventario/{arma-*,fixo-*}.webp',{eager:true,query:'?url',import:'default'});
export const imagemDaReserva = (id: string) => reservas['../assets/inventario/'+(id.split('~')[0] ?? id)+'.webp'];
export function imagemDoAcessorio(desenho?: string): string | undefined {
  const id = desenho?.split('~')[0];
  if (id && (instrumentoDoDesenho(id) || (id.startsWith('fixo-') && desenhoDeAljava(id)))) return imagemDaReserva(id);
  return id ? imagens['../assets/inventario/'+id+'.webp'] : undefined;
}
const cache = new Map<string,Texture | null>();
export function texturaDoAcessorio(url: string): Texture | null {
  if (!cache.has(url)) {
    cache.set(url,null);
    void Assets.load<Texture>(url).then(t=>cache.set(url,t),()=>cache.delete(url));
  }
  return cache.get(url) ?? null;
}

// Mesma rotação isométrica do atlas: o torso oculta o objeto quando o jogador olha para a câmera.
export function guardarNoAtlas(s: Sprite, direcao: number, altura: number, uso: number): boolean {
  const rumo = direcao * Math.PI/4 - Math.PI/4;
  const costas = Math.cos(rumo) < 0;
  const x = Math.sin(rumo)*altura*0.095, y = -altura*0.49;
  s.x = x + uso*(s.x-x);
  s.y = y + uso*(s.y-y) - Math.sin(Math.PI*uso)*altura*0.10;
  s.rotation = (1-uso)*(Math.PI-0.48*Math.cos(rumo)) + uso*s.rotation;
  return costas;
}
