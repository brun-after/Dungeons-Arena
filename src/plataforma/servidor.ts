// Endereço do servidor da arena (marco 5), compartilhado pela arena online e pela pesquisa (marco 7A).
// O endereço do build é fixo. A URL só pode apontar para o próprio PC sem nuvem.
// 23/12/2026 (D-231): o endereço da URL só vale na rede de quem abriu a página (o mesmo computador, ou o celular que
// abriu o PC pelo IP). O jogo manda o token da conta ao servidor: um link para o site de verdade com `?servidor=` de
// outra pessoa entregava a conta de quem clicasse.

import { ehAppNativo } from './nativo';
import { enderecoDeServidorValido } from './preferencias';

const DESTE_APARELHO: ReadonlySet<string> = new Set(['localhost', '127.0.0.1']);

/** A página e o servidor do link estão no mesmo computador? Quem escreve o link não escolhe de onde a página vem. */
function daMesmaMaquina(servidor: string): boolean {
  const host = new URL(servidor).hostname;
  return host === location.hostname || (DESTE_APARELHO.has(host) && DESTE_APARELHO.has(location.hostname));
}

export function enderecoDoServidor(): string | null {
  const doBuild = import.meta.env.VITE_ARENA_URL as string | undefined;
  if (doBuild) return doBuild;
  if (import.meta.env.VITE_SUPABASE_URL || ehAppNativo()) return null;
  const daUrl = new URLSearchParams(location.search).get('servidor');
  if (daUrl && enderecoDeServidorValido(daUrl) && daMesmaMaquina(daUrl)) return daUrl;
  return DESTE_APARELHO.has(location.hostname) ? 'ws://localhost:2567' : null;
}

/** ws(s):// -> http(s):// para as rotas HTTP do mesmo servidor. */
export function enderecoHttp(servidor: string): string {
  return servidor.replace(/^ws/, 'http');
}
