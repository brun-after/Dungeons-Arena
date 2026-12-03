import { companheiroDe, processarCompanheiros } from '../../../src/combat/companheiro';
import { trocarPara } from '../../../src/combat/feras';
import { petDe } from '../../../src/combat/pets';
import { ehMontaria, movimentosDosBotoes, movimentosLiberados, usarMovimento } from '../../../src/combat/movimento-classe';
import { processarServosNecromantes } from '../../../src/combat/necromancia';
import type { Celula } from '../../../src/core/comandos';
import type { ContextoSimulacao } from '../../../src/core/contexto';
import type { EstadoJogo } from '../../../src/core/estado';
import type { EventoSimulacao } from '../../../src/core/eventos-simulacao';
import { posicionar, type Entidade } from '../../../src/entities/entidade';
import { recalcularFicha } from '../../../src/progression/derivados';
import { idItemBase, type FormaItem } from '../../../src/progression/gerar-item-base';
import { planejarCaminho } from '../../../src/world/movimento';

export function classeDoPortador(ctx: ContextoSimulacao, id: string): string | undefined {
  const { classes, armas, movimentos } = ctx.conteudo;
  const familia = armas.familiaDoBasico.get(id);
  if (familia) return armas.porFamilia[familia].classe;
  for (const [classe, lista] of movimentos) if (lista.some(m => m.id === id)) return classe;
  return [...classes.values()].find(c => c.ataqueBasico === id || c.exclusivas.includes(id) || c.saidas.includes(id))?.id;
}

export function equiparBasico(ctx: ContextoSimulacao, ator: Entidade, id: string, forma: FormaItem = 'comum'): void {
  if (!ator.bolsa) return;
  const { armas, itensComFormas } = ctx.conteudo;
  const base = [...itensComFormas.bases.values()].find(b => b.arma && armas.armas.get(b.arma)?.basico === id);
  if (base) {
    ator.bolsa.equipamento.arma_principal = { invId: 'arma-prova', itemId: idItemBase(base.base, forma, null, 1, 7), qtd: 1, ref: null };
  }
  recalcularFicha(ator, ctx);
}

export function prepararMovimentoDaProva(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, id: string, alvo: Celula): void {
  const m = movimentosLiberados(ctx, ator).find(op => op.id === id);
  if (!m) throw Error('Movimento indisponível ao portador: ' + id);
  if (['marcha_de_guerra', 'voo_arcano', 'acelerar', 'disparada', 'arremesso'].includes(id)) {
    alvo.x = ator.x + 5;
    alvo.y = ator.y;
    const referencia = estado.entidades.find(e => e.id === 'hostil');
    if (referencia) posicionar(referencia, alvo.x - 1, alvo.y + 1);
  }
  if (id === 'salto_atras') {
    posicionar(ator, 6, 5);
    ator.olhando = 'O';
    alvo.x = 3; alvo.y = 5;
  }
  if (ator.bolsa?.classeId === 'necromante') {
    processarServosNecromantes(estado, ctx, []);
    const servo = estado.entidades.find(e => e.invocacao?.donoId === ator.id && e.invocacao.necromancia);
    if (servo && m.tipo === 'troca') {
      posicionar(servo, ator.x + 2, ator.y);
      ator.alvoSelecionado = servo.id;
    }
  }
  if (ator.bolsa?.classeId !== 'aventureiro') return;
  if ((m.pet === 'falcao' || m.pet === 'lobo' || m.pet === 'urso') && petDe(ator) !== m.pet) trocarPara(estado, ator, m.pet, []);
  processarCompanheiros(estado, ctx, []);
  const fera = companheiroDe(estado, ator);
  if (fera) posicionar(fera, ator.x + (m.tipo === 'chamado' ? 3 : 1), ator.y);
  if (['arremesso', 'disparada', 'contencao'].includes(m.tipo)) {
    const botao = movimentosDosBotoes(ctx, ator).findIndex(ehMontaria);
    usarMovimento(estado, ctx, ator, [], undefined, undefined, alvo, botao);
  }
}

export function usarMovimentoDaProva(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, id: string, alvo: Celula, eventos: EventoSimulacao[]): boolean {
  const botao = movimentosDosBotoes(ctx, ator).findIndex(m => m.id === id);
  if (botao < 0) return false;
  const antes = eventos.length;
  usarMovimento(estado, ctx, ator, eventos, undefined, undefined, alvo, botao);
  return eventos.slice(antes).some(ev => ev.t === 'movimentoClasse' && ev.mov === id && ev.fase === 'inicio');
}

export function continuarMovimentoDaProva(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, id: string, alvo: Celula, eventos: EventoSimulacao[], ticksDesdeUso: number): void {
  const modo = ator.movimentoClasse?.modo;
  if (ticksDesdeUso === 1 && (modo && ['voo', 'montado', 'marcha', 'nevoa', 'camuflado'].includes(modo.tipo) || id === 'ancora_runica' || id === 'acelerar')) {
    planejarCaminho(ator, alvo, ctx, estado.tick, eventos);
  }
  const termino = ['voo_arcano','marcha_de_guerra','disparada'].includes(id) ? 77 : 21;
  if (ticksDesdeUso === termino && (id === 'ancora_runica' || id === 'posto_dos_mortos' || id === 'disparada' || modo?.id === id && ['voo', 'montado', 'marcha', 'nevoa', 'camuflado'].includes(modo.tipo))) {
    usarMovimentoDaProva(estado, ctx, ator, id, alvo, eventos);
  }
}
