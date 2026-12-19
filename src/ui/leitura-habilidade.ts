import { TATICAS } from '../combat/taticas-comuns';
import { tempoDePreparo } from '../combat/preparo';
import { perfilPara } from '../combat/perfil';
import { custoDaHabilidade } from '../combat/acao';
import type { Habilidade } from '../combat/habilidades';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { acao, elemento, LEITURAS } from './menu-acessivel';
import { descreverEfeito, descreverHabilidade, linhaDaForma, linhasDeEscala, nomeDoElemento, segundos } from './descrever';
import type { EstadoAbaHabilidades } from './mochila-habilidades';

/** A carta e a comparação mostram os mesmos custos e tempos para o personagem atual. */
export function linhasAvancadas(ctx: ContextoSimulacao, j: Entidade, h: Habilidade) {
  const linhas = descreverHabilidade(h, {
    mana: custoDaHabilidade(ctx, j, h).custoMana,
    preparoMs: tempoDePreparo(ctx, j, h),
    rankMax: ctx.balance.habilidades.rankMax,
    perfilDanoPct: perfilPara(ctx, j, h).danoPct,
  });
  if (!h.passiva && (h.formulaDano !== null || h.formulaCura !== null)) linhas.push(...linhasDeEscala(ctx, j, h));
  return linhas;
}

export function leituraHabilidade(pai: HTMLElement, h: Habilidade, j: Entidade, ctx: ContextoSimulacao, ui: EstadoAbaHabilidades, aberta: boolean, redesenhar: () => void) {
  const nivel = aberta ? ui.niveis?.get(h.id) ?? ui.padrao ?? 0 : 0;
  pai.dataset.nivel = String(nivel);
  const controles = elemento('div','niveis-leitura');
  if (aberta) {
    controles.setAttribute('role','group');
    controles.setAttribute('aria-label','Nível de informação');
    LEITURAS.forEach((nome,i) => { controles.append(acao(nome, 'nivel-' + h.id + '-' + String(i), () => {
      (ui.niveis ??= new Map()).set(h.id,i);
      redesenhar();
    },nivel === i)); });
    pai.append(controles);
  }
  conteudoDaLeitura(pai,h,j,ctx,nivel);
  if (!h.passiva && aberta && ui.ver) {
    const ver = acao('Ver em ação', 'simular-' + h.id, () => ui.ver?.({ id:h.id, jogador:j }));
    ver.classList.add('ver-golpe');
    ver.setAttribute('aria-label','Ver em ação · ' + h.nome);
    pai.append(ver);
  }
}

export function conteudoDaLeitura(pai: HTMLElement, h: Habilidade, j: Entidade, ctx: ContextoSimulacao, nivel:number) {
  if (h.passiva) {
    pai.append(elemento('p','frase-skill','Passiva · funciona sem ocupar uma tecla.'));
    return;
  }
  const custo = custoDaHabilidade(ctx,j,h);
  const recursos = [custo.custoMana ? String(custo.custoMana) + ' de mana' : '', custo.custoVida ? String(custo.custoVida) + ' de vida' : ''].filter(Boolean);
  const rotulo = h.formulaCura ? 'Recupera vida' : h.formulaDano ? 'Causa dano' + (h.elemento ? ' de ' + nomeDoElemento(h.elemento).toLocaleLowerCase('pt-BR') : '') : '';
  const forma = linhaDaForma(h);
  if (nivel === 0) {
    const efeito = h.efeitos.find(e => e.tipo !== 'efeito_atrasado');
    const resumo = TATICAS.get(h.id)?.uso ?? ([rotulo, efeito ? descreverEfeito(efeito) : forma].filter(Boolean).join(' · '));
    pai.append(elemento('p','frase-skill',resumo));
  }
  if (nivel <= 1) pai.append(elemento('p','custo-skill', (recursos.join(' + ') || 'Sem custo') + ' · ' + (h.recargaMs ? segundos(h.recargaMs) + ' s de recarga' : 'Sem recarga')));
  if (nivel === 1) {
    const area = elemento('section','forma-skill');
    const linhas = elemento('div','');
    const preparo = tempoDePreparo(ctx, j, h);
    linhas.append(elemento('strong','',forma), elemento('p','',preparo ? 'Lançamento em ' + segundos(preparo) + ' s' : 'Lançamento imediato'));
    for (const e of h.efeitos) linhas.append(elemento('p','',descreverEfeito(e)));
    area.append(linhas);
    pai.append(area);
  }
}
