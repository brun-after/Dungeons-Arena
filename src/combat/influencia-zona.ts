import type { Entidade } from '../entities/entidade';

// Uma máscara por corpo. Áreas sobrepostas do mesmo tipo não multiplicam seus bônus.
export const ZONA = {
  gelo: 1, raio: 2, rapida: 4, lenta: 8, absorve: 16, resiste: 32, maldita: 64, veneno: 128,
  abrigo: 256, brisa: 512, vento: 1024, rajada: 2048,
} as const;

export function sobZona(e: Entidade, efeito: number): boolean {
  return ((e.zonaControle ?? 0) & efeito) !== 0;
}

export function passoNaZona(e: Entidade): number {
  if (!e.zonaControle) return 1;
  const bonus = sobZona(e, ZONA.rapida | ZONA.rajada) ? 40 : sobZona(e, ZONA.raio) ? 30
    : sobZona(e, ZONA.vento) ? 25 : sobZona(e, ZONA.brisa) ? 10 : 0;
  const perda = sobZona(e, ZONA.lenta) ? 40 : sobZona(e, ZONA.gelo) ? 30 : 0;
  return (100 + bonus - perda) / 100;
}
