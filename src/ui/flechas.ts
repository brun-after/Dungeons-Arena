import type { Habilidade } from '../combat/habilidades';
import { temMira } from '../combat/mira';
import type { FormaDePrecisao } from '../combat/precisao';
import type { Entidade } from '../entities/entidade';

/** 26/12/2026 (D-251): o que o tiro mirado faz e o que ele deixa na corda para os básicos, pela forma da skill. */
const TEXTOS: Readonly<Record<FormaDePrecisao, readonly [tiro: string, basicos: string]>> = {
  arremesso: ['joga o corpo atingido 4 células para trás e derruba quem ele encontrar. Com a corda toda puxada, 6 células. Chefes percorrem metade.',
    'arremessam o corpo do mesmo jeito. A ponta causa 65% do dano de perto e 100% a partir da 4ª célula.'],
  leque: ['abre-se em leque a partir do primeiro atingido. Com a corda toda puxada, o leque vai mais longe.',
    'abrem o mesmo leque no alvo. Andar ou balançar rende +1 célula. Mira cheia dá mais 1.'],
  olho: ['voa devagar, solta ondas do elemento dele a cada 2 células e estoura numa onda maior onde para.',
    'soltam uma onda do elemento (1d8 e o efeito dele) a 2 células do alvo, ou 3 com Mira cheia.'],
  pavio: ['gruda na presa e explode em 1,6 s, empurrando todos para longe de você. Mude de lado para mudar o empurrão.',
    'também grudam e explodem. Ganhe +1 de área se acertar durante um ataque inimigo. Mira cheia empurra 2 células em vez de 1.'],
  corrente: ['marca e prende a presa e puxa a corrente até 2 vizinhos dela, com 60% do efeito. Com a corda toda puxada, 3 vizinhos.',
    'marcam e prendem por 1,1 s, ou 1,8 s com Mira cheia. Trave no alvo antes de disparar para prolongar a marca em 2 s.'],
  heranca: ['atravessa todos na linha com o elemento da sua última skill elemental, se você a usou há até 8 s. Sem ela, vale a runa desta skill.',
    'atravessam os alvos e aplicam o mesmo elemento em todos no caminho.'],
};

export const COMO_MIRAR = 'Segure para mirar: a linha segue o alvo, o direcional a move e você continua andando. Solte para atirar. Um toque rápido atira na hora.';

export function usoDaFlecha(j: Entidade, h: Habilidade) {
  if (!temMira(j) || !h.precisao) return;
  const { cargas: n, forma } = h.precisao, [tiro, basicos] = TEXTOS[forma];
  return `${COMO_MIRAR} O tiro ${tiro} Depois dele, os próximos básicos (${String(n)}) ${basicos} ${ESPERA}`;
}

/** D-253 (26/12/2026): quando a recarga começa. */
export const ESPERA = 'A recarga só começa depois do último básico modificado. Se eles não forem usados no dobro do tempo dela, o efeito some e a skill volta pronta.';

export const MISTURAR = 'Combine preparos antes de disparar. Cada básico gasta uma carga de cada habilidade, e outra skill de classe também as absorve no próprio tiro. Com Mira cheia, a mistura atravessa a fileira.';

export function botaoDaFlecha(j: Entidade, h: Habilidade) {
  const f = j.flechasProntas?.find(p => p.id === h.id);
  if (f) {
    const mistura = (j.flechasProntas?.length ?? 0) > 1 ? 'Mistura · ' : '';
    // D-253: a recarga ainda não começou, então o botão mostra só os disparos que faltam.
    return { ligada: true, recarga: 0, cargas: f.restantes, duracao: f.restantes / (h.precisao?.cargas ?? 1),
      dica: mistura + h.nome + ' · ' + String(f.restantes) + (f.restantes === 1 ? ' disparo restante · ' : ' disparos restantes · ') + ESPERA + ' ' + MISTURAR };
  }
  const dica = usoDaFlecha(j, h);
  return dica ? { dica } : {};
}
