import { locaisAcessiveis, type Hospedeiro } from './painel-acampamentos';
import type { Celula } from '../core/comandos';
import { acampamentoValido, renascerNoAcampamento } from './acampamento-sala';
import type { FichaDoMundo } from './ficha-mundo';

// 13/12/2026: `dungeon`, morto numa masmorra, renasce no começo do andar dela para tentar de novo (sala-mundo.ts).
export const LUGARES_DE_RENASCER = ['acampamento', 'save', 'dungeon'] as const;
export type LugarDeRenascer = `barraca:${string}` | (typeof LUGARES_DE_RENASCER)[number] | `acampamento:${string}`;

/** A região e o ponto de chegada (null: a entrada da região, como na viagem). */
export function ondeRenascer(ficha: FichaDoMundo, escolha: LugarDeRenascer | undefined, agoraMs: number, host?: Hospedeiro): { regiao: string; chegada: Celula | null } {
  // A dungeon só vale dentro dela (a sala resolve); fora, é o padrão.
  if (escolha === 'dungeon') escolha = undefined;
  const acamp = escolha?.startsWith('acampamento:') ? acampamentoValido(ficha, agoraMs, escolha.slice(12)) : escolha === undefined || escolha === 'acampamento' ? renascerNoAcampamento(ficha, agoraMs) : null;
  if (acamp) return { regiao: acamp.regiao, chegada: { x: acamp.x, y: acamp.y } };
  const b = ficha.barraca;
  const destino = escolha?.startsWith('barraca:') ? escolha :
    b && (!escolha || escolha === 'acampamento') ? 'barraca:' + b.dono + ':' + b.regiao : null;
  if (host && destino) {
    const local = locaisAcessiveis(ficha, agoraMs, host).find(o => o.info.destino === destino)?.a;
    if (local) return { regiao: local.regiao, chegada: { x: local.x, y: local.y } };
  }
  return { regiao: ficha.vilaSalva, chegada: null };
}
