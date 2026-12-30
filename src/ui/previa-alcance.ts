import { Graphics, type Container } from 'pixi.js';
import { ultimateDe } from '../combat/carga-ultimate';
import { retornoDisponivel } from '../combat/fusao/retorno';
import { habilidadeDoAtor } from '../combat/perfil';
import type { ContextoSimulacao } from '../core/contexto';
import { vivo, type Entidade } from '../entities/entidade';
import { CELULA_PX } from '../render/camera-calculo';
import { centroNoChao, type Projecao } from '../render/projecao';
import type { MovimentoToque } from './movimento-toque';
import { alcanceDaPrevia } from './resumo-habilidade';

/** Apenas leitura. O ponteiro continua livre para clicar, segurar a skill ou trocar a tecla. */
export function criarPreviaDeAlcance(ui: HTMLElement, marcas: Container, ctx: ContextoSimulacao,
  projecao: () => Projecao, movimento: MovimentoToque, bloqueado: () => boolean) {
  const disco = marcas.addChildAt(new Graphics(), 0);
  let ultimoRaio = 0;
  let botao: HTMLButtonElement | null = null;
  ui.addEventListener('pointerover', ev => {
    if (ev.pointerType !== 'mouse' || !(ev.target instanceof Element)) return;
    botao = ev.target.closest<HTMLButtonElement>('button.botao-habilidade, button.botao-ultimate, button.botao-auto-ataque, button.movimento-classe');
  });
  const limpar = () => { botao = null; };
  ui.addEventListener('pointerout', limpar);
  ui.addEventListener('pointercancel', limpar);

  function raio(b: HTMLButtonElement, j: Entidade, tick: number) {
    if (b.classList.contains('movimento-classe')) return movimento.alcanceDoBotao(b);
    const id = b.classList.contains('botao-auto-ataque') ? j.ataqueBasico
      : b.classList.contains('botao-ultimate') && !b.classList.contains('em-campo') ? ultimateDe(ctx, j)?.id : b.dataset.skill;
    if (!id || retornoDisponivel(j, id, tick)) return 0;
    const h = habilidadeDoAtor(ctx, j, id, tick);
    return h ? alcanceDaPrevia(ctx, j, h, tick) : 0;
  }

  return (j: Entidade | undefined, posicao: { x: number; y: number } | null, tick: number) => {
    const r = botao?.isConnected && j && vivo(j) && !bloqueado() ? raio(botao, j, tick) : 0;
    disco.visible = r > 0 && !!posicao;
    if (!disco.visible || !posicao) return;
    if (ultimoRaio !== r) {
      disco.clear().circle(0, 0, r * CELULA_PX)
        .fill({ color: 0xffffff, alpha: 0.09 })
        .stroke({ color: 0xffffff, alpha: 0.42, width: 1.5 });
      ultimoRaio = r;
    }
    const p = centroNoChao(projecao(), posicao.x, posicao.y);
    disco.position.set(p.x, p.y);
  };
}
