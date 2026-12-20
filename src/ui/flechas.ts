import { ehBasico } from '../combat/basico';
import { modificadorDoArqueiro, CARGAS_FLECHA } from '../combat/flechas';
import type { Habilidade } from '../combat/habilidades';
import type { Entidade } from '../entities/entidade';
import { duracaoNaBarra } from './duracao-skill';

export function usoDaFlecha(j: Entidade, h: Habilidade) {
  if (!modificadorDoArqueiro(j, h.id)) return;
  const n = CARGAS_FLECHA.get(h.id) ?? 1;
  const inicio = n === 1 ? 'Próximo básico · ' : 'Próximos ' + String(n) + ' básicos · ';
  switch (h.id) {
    case 'flecha_perfurante': return inicio + 'a explosão arremessa o corpo por 4 células, mesmo no abate. Colisões ferem e empurram. A ponta causa 65% do dano de perto e 100% a partir da 4ª célula. Mira cheia arremessa por 6. Chefes percorrem metade da distância.';
    case 'tiro_em_leque': return inicio + (h.tipoArea === 'linha' ? 'dispara em linha' : 'abre um leque') + ' e espalha todos os efeitos preparados. Andar ou balançar rende +1 célula. Mira cheia dá mais 1.';
    case 'olho_de_aguia': return inicio + 'cada flecha emite uma onda da runa (1d8 e efeito elemental) a 2 células do alvo, ou 3 com Mira cheia. Ative durante a puxada para garantir o primeiro crítico.';
    case 'flecha_explosiva': return inicio + 'gruda na presa e explode em 1,6 s. Mude de lado para empurrar na direção oposta à sua posição. Ganhe +1 de área se acertar durante um ataque. Mira cheia empurra 2 células em vez de 1.';
    case 'marca_do_cacador': return inicio + 'marca e prende por 1,1 s ou 1,8 s com Mira cheia. Trave no alvo antes de disparar para prolongar a marca em 2 s.';
    default: return;
  }
}

export const MISTURAR = 'Combine preparos antes de disparar. Cada básico gasta uma carga de cada habilidade. Com Mira cheia, a mistura atravessa a fileira.';

export function botaoDaFlecha(j: Entidade, h: Habilidade, tick: number, livre: boolean) {
  const f = j.flechasProntas?.find(p => p.id === h.id);
  if (f) {
    const mistura = (j.flechasProntas?.length ?? 0) > 1 ? 'Mistura · ' : '';
    return { ligada: true, cargas: f.restantes, duracao: f.restantes / (CARGAS_FLECHA.get(f.id) ?? 1),
      dica: mistura + h.nome + ' · ' + String(f.restantes) + (f.restantes === 1 ? ' disparo restante · ' : ' disparos restantes · ') + MISTURAR };
  }
  if (livre && h.id === 'olho_de_aguia' && j.acao && ehBasico(j, j.acao.habilidadeId) && modificadorDoArqueiro(j, h.id)) {
    return { ligada: true, ...duracaoNaBarra(j.acao.inicioTick, j.acao.lancamentoTick, tick, 'Ative agora para um crítico') };
  }
  const dica = usoDaFlecha(j, h);
  return dica ? { dica } : {};
}
