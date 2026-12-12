// Marco 61 (12/12/2026, D-222): a troca de forma do Druida de skin Mágico. Em vez do anel de raízes sozinho, a troca
// estoura numa nuvem de palco com brilhos e solta pombos para cima (o número do mágico). Só visual: lê o início da ação
// de uma skill de forma (a tag `forma` da skill, nunca o id) e a skin de quem lança.

import type { Conteudo } from '../core/conteudo';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import type { EstadoJogo } from '../core/estado';
import type { Entidade, PontoVisual } from '../entities/entidade';
import type { SistemaParticulas } from './particulas';
import { comSkinMagico } from './vivos/druida/modelo-da-forma';

export function ligarTrocaDoMagico(
  bus: Barramento<EventosDaSimulacao>,
  estado: () => EstadoJogo,
  conteudo: Conteudo,
  particulas: SistemaParticulas,
  posicao: (e: Entidade) => PontoVisual,
): void {
  bus.on('acaoIniciada', (ev) => {
    if (!conteudo.habilidades.get(ev.habilidadeId)?.tags.includes('forma')) return;
    const e = estado().entidades.find((x) => x.id === ev.atorId);
    if (!e || !comSkinMagico(e)) return;
    const p = posicao(e);
    particulas.emitir('puff_magico', p.x, p.y, 0xffffff);
    particulas.emitir('pombos_magico', p.x, p.y, 0xf4f6f8);
  });
}
