import { defesaExtra } from '../combat/penetracao-defesa';
import type { ContextoSimulacao } from '../core/contexto';
import type { RegrasDano } from '../combat/dano';
import { t } from '../i18n';

/** D-260. A porcentagem da curva incide sobre o saldo, não sobre o golpe inteiro. */
export function textoDefesa(defesa: number, regras: Pick<RegrasDano, 'defesaParaMetade'>): string {
  const numero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return t('ficha.defesaImpacto', {
    pontos: numero(defesa),
    pct: numero(100 * defesa / (defesa + regras.defesaParaMetade)),
  });
}

/** Também serve ao registro de generais da espécie. O nível avistado determina o bônus. */
export function defesaDaCriatura(ctx: ContextoSimulacao, base: number, nivel: number, chefe: boolean): string {
  const r = ctx.balance.veteranos.penetracao;
  const extra = defesaExtra(nivel,chefe,r);
  if (extra<=0) return textoDefesa(base,ctx.balance.combate);
  const valor = (v: number) => v.toLocaleString('pt-BR',{maximumFractionDigits:2});
  const pct = 100*(base+extra)/(ctx.balance.combate.defesaParaMetade+base+extra);
  return 'Defesa no nv. '+String(nivel)+' · '+valor(base+extra)+' ('+valor(base)+' base + '+valor(extra)+' de nível). '+
    'Reduz até '+valor(base+extra)+' pontos e depois '+valor(pct)+'% do saldo. A parcela fixa de nível desconta no máximo '+valor(r.limiteFixoPct)+'% após a base.';
}

export function dicaPenetracao(ctx: ContextoSimulacao, classe?: string) {
  const r = ctx.balance.veteranos.penetracao;
  const dica: Record<string,string> = {
    guerreiro:'Combata de perto com a postura ativa. Para o bônus maior, use um golpe marcial com salto ou pelo menos 4 de impulso, ou contra-ataque quem você aparou.',
    mago:'Alterne elementos contra o mesmo alvo em até '+String(r.encadearMs/1000)+' s. Libere a sobrecarga no ar ou pela Mana Zone para o bônus maior.',
    arqueiro:'Acerte sua presa marcada ou combine duas pontas. Use mira cheia ou acerte com a cópia da Linha do Espelho para o bônus maior.',
    necromante:'Foque o alvo ou ordene proteção. Durante a ordem, combine seus golpes com os da horda. Com cerco ou 75 de Domínio o bônus aumenta. Atacar durante a posse também dá o bônus maior.',
    alquimista:'Misture fórmulas ou mova uma poção com atração ou repulsão. Faça as duas coisas na mesma poção para o bônus maior.',
    aventureiro:'Ataque nos primeiros '+String(r.formaMs/1000)+' s da transformação ou feche a rotação das duas quimeras. Entrar em quimera dá o bônus maior. Detonar a marca da travessia com outra transformação dá a penetração máxima.',
    tecnoartifice:'Concentre o construto no seu alvo ou lute com o alvo a até 2 células de uma peça plantada. Para o bônus maior, ataque na desmontagem, cerque o alvo com uma peça a até 4 células, lute na sua zona ou pilote a máquina.',
  };
  const segundos = (ctx.balance.veteranos.leitura.memoriaMs / 1000).toLocaleString('pt-BR');
  return 'Penetração de Defesa · Ignore ' + String(r.aberturaPct) + '% ao contornar a guarda, cumprir o objetivo que expõe o chefe, ' +
    'ou acertar de novo pelas costas após mudar de lado em até ' + segundos + ' s. Também vale usar outra técnica após o seu controle. ' +
    'Um preparo de classe dá ' + String(r.parcialPct) + '% ou ' + String(r.completoPct) + '%. Combine com costas, brecha, exposição ' +
    'ou controle para somar a abertura, até ' + String(r.maxPct) + '% por golpe. A sigla PEN no dano indica penetração. ' +
    (dica[classe ?? ''] ?? '');
}
