import { ehBasico } from '../combat/basico';
import { modificadorDoArqueiro, PREPARO_S } from '../combat/flechas';
import type { Habilidade } from '../combat/habilidades';
import type { Entidade } from '../entities/entidade';
import { duracaoNaBarra } from './duracao-skill';

export function usoDaFlecha(j: Entidade, h: Habilidade) {
  if (!modificadorDoArqueiro(j, h.id)) return;
  const inicio = 'Próximo básico em até ' + String(PREPARO_S) + ' s · ';
  switch (h.id) {
    case 'flecha_perfurante': return inicio + 'atravessa a fila. A ponta causa 65% do dano até 3 células e 100% a partir da quarta.';
    case 'tiro_em_leque': return inicio + (h.tipoArea === 'linha' ? 'dispara em linha' : 'abre um leque') + '. Atire andando ou na corda para alcançar mais 1 célula.';
    case 'olho_de_aguia': return inicio + 'acelera os próximos ataques. Ative durante a puxada para garantir um crítico neste disparo.';
    case 'flecha_explosiva': return inicio + 'silencia e desacelera no primeiro impacto. Acerte durante um ataque ou canalização para ampliar a área em 1 célula.';
    case 'marca_do_cacador': return inicio + 'marca a primeira presa atingida. Trave a mira nela antes de disparar para prolongar a marca em 2 s.';
    default: return;
  }
}

export function botaoDaFlecha(j: Entidade, h: Habilidade, tick: number, livre: boolean) {
  const f = j.flechaPronta;
  if (f?.id === h.id && f.ateTick > tick) {
    return { ligada: true, ...duracaoNaBarra(f.desdeTick, f.ateTick, tick, 'Próximo básico · ' + h.nome) };
  }
  if (livre && h.id === 'olho_de_aguia' && !f && j.acao && ehBasico(j, j.acao.habilidadeId) && modificadorDoArqueiro(j, h.id)) {
    return { ligada: true, ...duracaoNaBarra(j.acao.inicioTick, j.acao.lancamentoTick, tick, 'Ative agora para um crítico') };
  }
  const dica = usoDaFlecha(j, h);
  return dica ? { dica } : {};
}
