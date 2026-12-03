import { iniciarAcao } from '../../../src/combat/acao';
import { habilidadeDoAtor } from '../../../src/combat/perfil';
import type { ContextoSimulacao } from '../../../src/core/contexto';
import type { EstadoJogo } from '../../../src/core/estado';
import type { EventoSimulacao } from '../../../src/core/eventos-simulacao';
import { ATRIBUTOS_NEUTROS, posicionar, type Entidade } from '../../../src/entities/entidade';
import { criarInimigo } from '../../../src/entities/fabrica';

export const SEGUNDO_LEQUE = 440;
const ID = 'tiro_em_leque';

function prepararFicha(ctx: ContextoSimulacao, ator: Entidade, linha: boolean): void {
  if (!ator.bolsa) throw Error('A demonstração precisa do Arqueiro com bolsa.');
  const atributos = { ...ATRIBUTOS_NEUTROS, vontade: linha ? 90 : 10 };
  ator.bolsa.atributosBase = { ...atributos };
  ator.atributos = { ...atributos };
  const forma = habilidadeDoAtor(ctx, ator, ID)?.tipoArea;
  if (forma !== (linha ? 'linha' : 'cone')) throw Error('Geometria inesperada do arco: ' + String(forma));
}

export function prepararLeque(ctx: ContextoSimulacao, estado: EstadoJogo, ator: Entidade, alvo: Entidade): void {
  prepararFicha(ctx, ator, false);
  posicionar(alvo, ator.x + 2, ator.y);
  const preset = ctx.conteudo.presets.get('boneco');
  if (!preset) throw Error('Falta o boneco lateral do leque.');
  for (const lado of [-1, 1]) {
    const foraDoEixo = criarInimigo(preset, 'lateral-' + String(lado), ator.x + 2, ator.y + lado, ctx.balance);
    foraDoEixo.hpMax = foraDoEixo.hp = 2000;
    foraDoEixo.emDialogo = true;
    foraDoEixo.autoAtaque = false;
    estado.entidades.push(foraDoEixo);
  }
}

export function segundoLeque(ctx: ContextoSimulacao, estado: EstadoJogo, ator: Entidade, alvo: Entidade, eventos: EventoSimulacao[]): void {
  prepararFicha(ctx, ator, true);
  if (!iniciarAcao(estado, ctx, ator, ID, alvo.id, eventos)) throw Error('Segundo disparo recusado nesta ficha.');
}
