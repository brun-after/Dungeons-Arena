// Estas telas só entram no build do Playwright. Exercitam o servidor, a simulação de rede
// e o combate em fases criadas sob medida, sem oferecer esses modos no jogo publicado.
import { iniciarJogo } from './jogo';

export function rotearTeste(raiz: HTMLElement, params: URLSearchParams): boolean {
  const arena = params.get('arena');
  if (params.has('teste-rolagem')) {
    void import('../tests/apoio/rolagem').then(m => { m.montar(raiz, params.get('teste-rolagem') === 'morte'); });
  } else if (arena === 'loopback') {
    void import('./arena-tela').then((m) => m.iniciarArenaLoopback(raiz));
  } else if (arena === 'online') {
    void import('./arena-tela').then((m) => { m.iniciarArenaOnline(raiz); });
  } else if (params.has('editor')) {
    const indice = Number(params.get('fase') ?? 0);
    void import('./editor/editor').then((m) => m.iniciarEditor(raiz, params.get('editor') || null, Number.isInteger(indice) ? indice : 0));
  } else if (params.get('jogo') === 'teste' && params.get('fase')) {
    const indice = Number(params.get('indice') ?? 0);
    void iniciarJogo(raiz, {
      slot: null,
      teste: params.get('fase') ?? '',
      testeIndice: Number.isInteger(indice) && indice >= 0 && indice < 12 ? indice : 0,
      testeSeguir: params.get('seguir') === '1',
    });
  } else {
    return false;
  }
  return true;
}
