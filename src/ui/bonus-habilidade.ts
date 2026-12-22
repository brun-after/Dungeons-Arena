import { lerIdDaFusao, materiaisDaReceita } from '../combat/fusao/receita';
import { fatorRecargaDosMateriais } from '../combat/fusao/fundir';
import { EXTRAORDINARIAS, type Extraordinaria } from '../combat/fusao/extraordinarias';
import { descricaoRitual } from './descricao-ritual';
import type { MaterialNaMagia } from '../combat/fusao/catalogo';
import type { Entrega } from '../combat/entrega/tipos';
import type { Habilidade } from '../combat/habilidades';
import type { ContextoSimulacao } from '../core/contexto';
import type { Bolsa } from '../entities/entidade';
import { familiasDeEssencia } from '../progression/itens-progressao';
import { iconeDoItem } from './icones';
import { gravura } from './gravuras/icone';
import { elemento } from './menu-acessivel';
import './bonus-habilidade.css';

export interface BonusExibido {
  fonte: 'essencia' | 'material' | 'extraordinaria';
  titulo: string;
  detalhe: string;
  itemId?: string;
}

const numero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 3 });

function vantagem(ctx: ContextoSimulacao, tipo: Extraordinaria): string {
  const { floresta, supernova, retorno, pacto, fortaleza, coroa } = ctx.balance.alquimia.extraordinarias;
  const segundos = (ms: number) => numero(ms / 1000) + ' s';
  switch (tipo) {
    case 'floresta': return `Cada pulso causa ${floresta.danoPct}% do dano a até ${floresta.alvos} outros inimigos a ${floresta.raio} células da presa. Só a presa fica enraizada e fornece cura.`;
    case 'supernova': return `O primeiro impacto explode após ${segundos(supernova.avisoMs)}. Até ${supernova.alvos} inimigos a ${supernova.raio} células recebem ${supernova.danoPct}% do dano direto.`;
    case 'retorno': return `Use a mesma tecla em até ${segundos(retorno.janelaMs)} para voltar à origem pelo caminho livre. A volta é gratuita, mantém a recarga e não repete o Clarão.`;
    case 'pacto': return `Ao curar um aliado, liga-o à vítima por ${segundos(pacto.duracaoMs)}. Ele recupera ${pacto.curaPct}% do seu dano direto à vítima, até ${pacto.tetoPct}% da vida máxima dele. O elo exige visão livre e até ${pacto.alcance} células.`;
    case 'fortaleza': return `Ao fincar a muralha, ${fortaleza.placas} placas protegem os ${fortaleza.anguloGraus} graus à frente por ${segundos(fortaleza.duracaoMs)}. Cada uma intercepta um projétil. Juntas absorvem até ${fortaleza.vidaPct}% da sua vida máxima. O excesso atravessa.`;
    case 'coroa': return `A última borda dura ${segundos(coroa.duracaoMs)}. Cada inimigo que a cruzar sofre ${coroa.lentidaoPct}% de lentidão por ${segundos(coroa.lentidaoMs)}, uma única vez. O centro fica livre.`;
  }
}

/** Um uso já registrado e uma previsão de uso têm o mesmo formato. O histórico nunca reaplica bônus. */
export function efeitoDaEssencia(ctx: ContextoSimulacao, h: Habilidade, rank: number, compreensao: number): string {
  const antes = ctx.balance.habilidades.ranks[rank - 2];
  const depois = ctx.balance.habilidades.ranks[rank - 1];
  const partes = ['Rank ' + String(rank - 1) + ' para ' + String(rank)];
  const escala = (nome: string, a: number, b: number) => {
    if (a !== b) partes.push(nome + ' do rank de +' + numero(a) + '% para +' + numero(b) + '%');
  };
  if (antes && depois) {
    if (h.formulaDano || h.formulaCura) escala(h.formulaDano && h.formulaCura ? 'Dano e cura' : h.formulaCura ? 'Cura' : 'Dano', antes.danoPct, depois.danoPct);
    if (h.efeitos.some(e => e.valor > 0)) escala('Efeitos', antes.efeitoPct, depois.efeitoPct);
  }
  if (compreensao > 0) partes.push('+' + numero(compreensao) + ' p.p. de compreensão');
  return partes.join(' · ');
}

/** Na prévia só há a receita. Na ficha, há também os usos efetivos de essência. */
export function bonusDaHabilidade(ctx: ContextoSimulacao, h: Habilidade, bolsa?: Bolsa | null): BonusExibido[] {
  const saida: BonusExibido[] = [];
  if (h.extraordinaria) saida.push({ fonte: 'extraordinaria', titulo: EXTRAORDINARIAS[h.extraordinaria].nome, detalhe: vantagem(ctx, h.extraordinaria) });
  if (h.ritual) saida.push({ fonte: 'extraordinaria', titulo: h.ritual.nome, detalhe: descricaoRitual(ctx, h, h.ritual) });
  const receita = lerIdDaFusao(h.id);
  const materiais = receita ? materiaisDaReceita(receita) : [];
  const redutores: MaterialNaMagia[] = [];
  for (const id of materiais) {
    const m = ctx.conteudo.alquimia.materiais.get(id);
    const item = ctx.conteudo.itens.get(id);
    if (!m || !item) continue;
    const efeitos = [m.encaixes ? 'Este material não altera os encaixes desta fórmula.' : m.texto];
    if (m.entrega && Object.entries(m.entrega).some(([campo, valor]) => h.entrega?.[campo as keyof Entrega] !== valor)) {
      efeitos.push('A forma de lançamento deste material não prevaleceu na combinação.');
    }
    if (m.danoPct && h.formulaDano && !m.texto.includes('dano')) efeitos.push((m.danoPct > 0 ? '+' : '') + String(m.danoPct) + '% de dano');
    if (m.custoPct && !m.texto.includes('mana')) efeitos.push((m.custoPct > 0 ? '+' : '') + String(m.custoPct) + '% de mana');
    if (m.duracaoPct && !m.texto.includes('duram')) efeitos.push((m.duracaoPct > 0 ? '+' : '') + String(m.duracaoPct) + '% de duração dos estados');
    if (m.custoVidaPct) efeitos.push(String(m.custoVidaPct) + '% da vida ao lançar');
    if (m.recargaPct) redutores.push(m);
    saida.push({ fonte: 'material', itemId: id, titulo: item.nome, detalhe: efeitos.join(' · ') });
  }
  if (redutores.length) {
    const reducao = 100 * (1 - fatorRecargaDosMateriais(redutores));
    saida.push({ fonte: 'material', titulo: 'Recarga final', detalhe: numero(h.recargaMs / 1000) + ' s · Redução combinada de ' + numero(reducao) + '%' });
  }
  const conhecida = bolsa?.conhecidas.find(c => c.id === h.id);
  for (const uso of conhecida?.essencias ?? []) {
    const item = ctx.conteudo.itens.get(uso.itemId);
    if (!item) continue;
    saida.push({ fonte: 'essencia', itemId: item.id, titulo: item.nome, detalhe: efeitoDaEssencia(ctx, h, uso.rank, uso.compreensao) });
  }
  if (bolsa?.compreensaoAcelerada?.includes(h.id) && !conhecida?.essencias?.some(e => e.compreensao > 0)) {
    saida.push({ fonte: 'essencia', titulo: 'Essência aplicada', detalhe: 'A compreensão já recebeu o impulso único.' });
  }
  if (receita && h.rank < ctx.balance.habilidades.rankMax) {
    const nomes = familiasDeEssencia(ctx, h.id).map(f => ctx.conteudo.itens.get('essencia_' + f)?.nome).filter(Boolean);
    if (nomes.length) saida.push({ fonte: 'essencia', titulo: 'Aceita', detalhe: nomes.join(' ou ') });
  }
  return saida;
}

export function blocoDeBonus(ctx: ContextoSimulacao, h: Habilidade, bolsa?: Bolsa | null): HTMLElement | null {
  const bonus = bonusDaHabilidade(ctx, h, bolsa);
  if (!bonus.length) return null;
  const bloco = elemento('div', 'bonus-habilidade');
  for (const fonte of ['extraordinaria', 'material', 'essencia'] as const) {
    const itens = bonus.filter(b => b.fonte === fonte);
    if (!itens.length) continue;
    const grupo = elemento('section', 'bonus-' + fonte);
    grupo.append(elemento('strong', 'bonus-titulo', fonte === 'extraordinaria' ? 'Propriedade extraordinária' : fonte === 'material' ? 'Materiais' : 'Essências'));
    for (const b of itens) {
      const linha = elemento('div', 'bonus-linha');
      const item = b.itemId && ctx.conteudo.itens.get(b.itemId);
      if (item) linha.append(fonte === 'material' ? gravura(item) : iconeDoItem(item.icone, item));
      const texto = elemento('span', '');
      texto.append(elemento('b', '', b.titulo), ' · ' + b.detalhe);
      linha.append(texto);
      grupo.append(linha);
    }
    bloco.append(grupo);
  }
  return bloco;
}
