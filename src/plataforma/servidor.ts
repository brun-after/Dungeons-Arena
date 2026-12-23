// Endereço do servidor da arena (marco 5), compartilhado pela arena online e pela pesquisa (marco 7A).
// Ordem: `?servidor=` na URL -> o servidor escolhido neste aparelho (marco 20, preferência) -> VITE_ARENA_URL do
// build -> ws://localhost:2567 quando o cliente está em localhost -> null (sem servidor configurado). Nenhum segredo:
// é só um endereço público.
// 23/12/2026 (D-231): o endereço da URL só vale na rede de quem abriu a página (o mesmo computador, ou o celular que
// abriu o PC pelo IP). O jogo manda o token da conta ao servidor: um link para o site de verdade com `?servidor=` de
// outra pessoa entregava a conta de quem clicasse.

import { ehAppNativo } from './nativo';
import { enderecoDeServidorValido, lerPreferencias } from './preferencias';

const DESTE_APARELHO: ReadonlySet<string> = new Set(['localhost', '127.0.0.1']);

/** A página e o servidor do link estão no mesmo computador? Quem escreve o link não escolhe de onde a página vem. */
function daMesmaMaquina(servidor: string): boolean {
  const host = new URL(servidor).hostname;
  return host === location.hostname || (DESTE_APARELHO.has(host) && DESTE_APARELHO.has(location.hostname));
}

export function enderecoDoServidor(): string | null {
  const escolhido = lerPreferencias().servidor;
  const doBuild = import.meta.env.VITE_ARENA_URL as string | undefined;
  const daUrl = new URLSearchParams(location.search).get('servidor');
  if (daUrl && enderecoDeServidorValido(daUrl) && (daUrl === escolhido || daUrl === doBuild || daMesmaMaquina(daUrl))) return daUrl;
  if (escolhido) return escolhido;
  if (doBuild) return doBuild;
  // No app Android a página também é servida em localhost, mas lá não há servidor.
  if (ehAppNativo()) return null;
  return DESTE_APARELHO.has(location.hostname) ? 'ws://localhost:2567' : null;
}

/** ws(s):// -> http(s):// para as rotas HTTP do mesmo servidor. */
export function enderecoHttp(servidor: string): string {
  return servidor.replace(/^ws/, 'http');
}
