// O que a tela do Mundo ganhou em 06/12/2026 (D-218), num lugar só para o mundo-tela.ts não passar do limite: os
// botões « Acampamentos » (no lugar de « Acampar ») e « Loot » (com a engrenagem) do cabeçalho, o resumo dos acampamentos que a sala
// manda e, com a cena montada, a lista de loots próximos e o nome do loot sob o cursor.

import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { fragmentosNaMochila } from '../mundo/painel-acampamentos';
import type { Reino } from '../mundo/reino';
import type { Cena } from './cena';
import { criarConfiguracaoDeLoot } from './configurar-loot';
import { criarLootProximo } from './loot-proximo';
import { criarPainelDeAcampamentos } from './painel-acampamentos';
import './loot-acampamentos.css';

export interface OpcoesAcampamentosELoot {
  ctx: ContextoSimulacao;
  reino: Reino;
  enviar: (a: AcaoDoMundo) => void;
  emitir: (c: Comando) => void;
  euAgora: () => Entidade | undefined;
  lugarAgora: () => string;
  camada: HTMLElement;
}

export interface AcampamentosELoot {
  botoes: HTMLElement[];
  receber: (a: Extract<AvisoDoMundo, { tipo: 'acampamentos' }>) => void;
  ligar: (c: Cena, estado: () => EstadoJogo, idLocal: string) => void;
  destruir: () => void;
}

export function criarAcampamentosELoot(o: OpcoesAcampamentosELoot): AcampamentosELoot {
  const ui = () => o.camada.querySelector<HTMLElement>('.camada-ui') ?? o.camada;
  const painel = criarPainelDeAcampamentos({
    enviar: o.enviar,
    nomeDaRegiao: (id) => o.reino.regioes.find((r) => r.id === id)?.nome ?? id,
    fragmentos: () => { const e = o.euAgora(); return e ? fragmentosNaMochila(e) : 0; },
    custo: o.ctx.balance.mundo.portalTemporario.fragmentosAcampamento,
    regiaoAqui: () => { const l = o.lugarAgora(); return l.startsWith('regiao:') ? l.slice('regiao:'.length) : null; },
    podeAcampar: () => !!o.ctx.fase.exterior && o.lugarAgora().startsWith('regiao:'),
  });
  const config = criarConfiguracaoDeLoot({
    personagem: () => o.euAgora()?.bolsa?.personagemId || 'local',
    regras: o.ctx.balance.coletaLoot,
    emitir: o.emitir,
    raiz: ui,
  });
  let lista: { destruir: () => void } | null = null;
  return {
    botoes: [painel.botao, config.botao],
    receber: painel.receber,
    ligar: (c, estado, idLocal) => {
      lista?.destruir();
      lista = criarLootProximo({ ctx: o.ctx, estado, idLocal, emitir: o.emitir, celulaDoCursor: c.celulaDoCursor, raiz: ui(), config });
    },
    destruir: () => {
      lista?.destruir();
      lista = null;
    },
  };
}
