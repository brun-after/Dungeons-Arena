import type { ContextoSimulacao } from '../core/contexto';
import type { Habilidade } from '../combat/habilidades';
import type { Familia } from '../combat/fusao/fenomenos';
import { descricaoDaRaiz } from '../combat/fusao/raiz-ritual';
import { ampara, parametrosDoRitual, type Ritual } from '../combat/fusao/rituais';

const tempo = (ms: number) => (ms / 1000).toLocaleString('pt-BR') + ' s';

export function descricaoRitual(ctx: ContextoSimulacao, h: Habilidade, ritual: Ritual): string {
  const { familia, runa, doacao } = ritual;
  const r = ctx.balance.alquimia.rituais;
  const pedra = ctx.conteudo.itens.get('runa_' + runa)?.nome ?? runa;
  if (ritual.raiz) return pedra + ' · ' + descricaoDaRaiz(ctx, runa);
  const { alvos, raio, aliados, arco, avisoMs, linha } = parametrosDoRitual(r, ritual, ampara(h));
  const formas: Record<Familia, string> = {
    passo: 'O rastro da passagem se acende',
    dardo: 'Uma lança se crava na mira',
    onda: 'Uma onda se abre na mira',
    fio: 'Um fio se fecha entre você e a mira',
    selo: 'Um selo se rompe na mira',
    terreno: 'O chão se abre na mira',
    guarda: 'Um brasão se abre em sua posição',
    espirito: 'Um espectro busca os mais feridos na mira',
  };
  const duracao = (ms: number) => tempo(Math.round(ms * (doacao === 'selo' ? 1 + r.doacao.duracaoPct / 100 : 1)));
  const dano = (pct: number) => String(pct) + '% da potência';
  const escalaComPotencia = !aliados || !['vento', 'raio', 'trevas', 'psiquico'].includes(runa);
  const recarga = h.recargaMs >= r.recargaPlenaMs || !escalaComPotencia ? '' : ' Recarga curta reduz a potência deste pulso.';
  const alcance = linha ? (raio > 1 ? ' e alcança as células vizinhas' : '')
    : ' num raio de ' + String(raio) + (raio === 1 ? ' célula' : ' células');
  const alvo = aliados ? (alvos > 1 ? 'aliados' : 'aliado') : (alvos > 1 ? 'inimigos' : 'inimigo');
  const efeitos = {
    fogo: aliados ? `O ataque básico ganha ${dano(r.venenoPct)} em dano por ${duracao(r.amparoMs)}.`
      : `Causa ${dano(r.fogoPct)} em dano. Contra quem já queima, causa ${r.brasaPct}%.`,
    raio: aliados ? `Acelera a recarga do ataque básico em ${r.pressaPct}% por ${duracao(r.amparoMs)}.`
      : `O primeiro raio causa ${dano(r.raioPct)} e os arcos seguintes, ${r.arcoPct}%.`,
    veneno: (aliados ? 'Restaura ' : 'Causa dano de ') + dano(r.venenoPct) + '. Em alvos envenenados ou sangrando, o valor sobe para ' + String(r.toxinaPct) + '%.',
    trevas: aliados ? `Aumenta o dano causado em ${r.vigorPct}% por ${duracao(r.amparoMs)}.`
      : `Causa ${dano(r.trevasPct)} e devolve ${r.drenoPct}% do dano efetivo como vida.`,
    gelo: aliados ? `Uma armadura de gelo absorve ${dano(r.terraPct)} por ${tempo(r.terraMs)}.`
      : `Reduz a velocidade em ${r.geloPct}% por ${duracao(r.geloMs)}. Uma lentidão igual ou maior faz o gelo estilhaçar por ${dano(r.trevasPct)}.`,
    psiquico: aliados ? `Estende o alcance do ataque básico em ${r.miraExtra} por ${duracao(r.amparoMs)}.`
      : `Marca por ${duracao(r.psiquicoMs)}. O próximo golpe recebe +${r.psiquicoPct}% de dano. Uma marca existente provoca um estalo de ${dano(r.raioPct)}.`,
    terra: `Ergue escudos de ${dano(r.terraPct)} por ${tempo(r.terraMs)}.`,
    sagrado: `Cura ${dano(r.sagradoPct)}. Quem já está com vida cheia recebe um escudo por ${tempo(r.terraMs)}.`,
    vento: `Acelera os passos em ${r.ventoPct}% por ${duracao(r.ventoMs)}.`,
  };
  const detalhes = [
    pedra + '.', formas[familia] + alcance + ' após ' + tempo(avisoMs) + '.', 'Até ' + String(alvos) + ' ' + alvo + '.',
    efeitos[runa], arco && 'Salta entre alvos a até ' + String(r.salto) + ' células.',
    doacao === 'selo' && 'Prioriza quem tem menos vida.',
    doacao === 'guarda' && 'Ao atingir alguém, protege você com um escudo.',
    doacao === 'espirito' && 'Ao atingir alguém, devolve vida a você.',
    doacao === 'dardo' && escalaComPotencia && `O primeiro alvo recebe +${r.doacao.focoPct}% de potência.`,
    !aliados && `Dano extra limitado a ${r.maxVidaPct}% da vida máxima do alvo (${r.maxPvPPct}% em PvP).`,
    aliados && 'Sem aliado no local, o efeito volta para você.',
  ];
  return detalhes.filter(Boolean).join(' ') + recarga;
}
