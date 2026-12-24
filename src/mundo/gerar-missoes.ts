import { BALANCE_PADRAO } from '../core/contexto';
import { criarRng, escolher, hashTexto, inteiro } from '../core/rng';
import { xpParaProximo } from '../progression/curva-xp';
import { curvaDoMundo } from './curva-do-mundo';
import type { Conteudo } from '../core/conteudo';
import type { MissaoDoMundo, AlvoDeMissao } from './missoes-mundo';
import { territorioDoLugar, type RegiaoDoMundo, type Reino } from './reino';

export type PapelDeEncontro = 'viajante' | 'refugiado' | 'emissario' | 'pacto';
export interface ContextoDaOferta {
  reino: Reino;
  regiao: RegiaoDoMundo;
  conteudo: Conteudo;
  fonte: string;
  janela: number;
  nivel: number;
  papel?: PapelDeEncontro;
  protegido?: string;
}
interface Pedido { nome: string; texto: string; alvo: AlvoDeMissao; destinoSugerido?: string }

/** Sorteia intenções que têm alvo, destino e recompensa disponíveis no catálogo atual. */
export function gerarContratos(c: ContextoDaOferta, quantidade: number): MissaoDoMundo[] {
  const { regiao, reino, conteudo } = c;
  const chave = [c.fonte, regiao.id, c.janela].join('/');
  const rng = criarRng(hashTexto(chave));
  const qtd = inteiro(rng, 2, 6);
  const pedidos: Pedido[] = [];
  const foragidos = regiao.inimigos.filter(id => conteudo.presets.has(id));
  if (foragidos.length) {
    const preset = escolher(rng, foragidos);
    const nome = conteudo.presets.get(preset)?.nome ?? preset;
    pedidos.push({ nome: 'Estrada interrompida', texto: `A última caravana voltou pela metade. Derrote ${qtd} criaturas do tipo ${nome} em ${regiao.nome}.`, alvo: { tipo: 'cacar', preset, qtd, regiao: regiao.id } });
  }
  const entradas = regiao.estruturas.map(e => e.destino);
  const interiores = entradas.flatMap(e => (e.tipo === 'covil' ? reino.covis : reino.masmorras).filter(d => d.id === e.id));
  if (interiores.length && c.papel !== 'pacto') {
    const d = escolher(rng, interiores);
    const destino = entradas.find(e => e.id === d.id);
    pedidos.push({ nome: d.nome, texto: `Ninguém da primeira expedição voltou. Conclua ${d.nome} em ${regiao.nome}.`, alvo: destino?.tipo === 'covil' ? { tipo: 'covil', covil: d.id } : { tipo: 'masmorra', masmorra: d.id } });
    const guardiao = conteudo.presets.get(d.boss);
    const nome = guardiao?.general?.nome ?? guardiao?.nome ?? d.boss;
    const destinoSugerido = (destino?.tipo ?? 'masmorra') + ':' + d.id;
    pedidos.push({ nome: 'A cabeça do guardião', destinoSugerido, texto: `Procure ${nome}, visto em ${d.nome}. Derrote um chefe dessa espécie para receber a recompensa.`, alvo: { tipo: 'cacar', preset: d.boss, regiao: null, qtd: 1, somenteChefe: true } });
    if (d.dimensao) pedidos.push({ nome: 'Além da fenda', destinoSugerido, texto: `Derrote ${qtd} criaturas de ${conteudo.dimensoes.get(d.dimensao)?.nome ?? d.dimensao}. A entrada de ${d.nome} é um bom lugar para procurar.`, alvo: { tipo: 'dimensao', dimensao: d.dimensao, qtd } });
  }
  if (!pedidos.some(p => p.alvo.tipo === 'dimensao')) {
    const dimensoes = foragidos.flatMap(id => {
      const dimensao = conteudo.presets.get(id)?.dimensao;
      return dimensao ? [dimensao] : [];
    });
    if (dimensoes.length) {
      const dimensao = escolher(rng, dimensoes);
      pedidos.push({ nome: 'Rastros de outro mundo', destinoSugerido: 'regiao:' + regiao.id, texto: `Siga os rastros em ${regiao.nome} e derrote ${qtd} criaturas de ${conteudo.dimensoes.get(dimensao)?.nome ?? dimensao}.`, alvo: { tipo: 'dimensao', dimensao, qtd } });
    }
  }
  const territorio = territorioDoLugar(reino, regiao.id);
  const materiais = [...new Set([...regiao.coleta.map(m => m.itemId), ...foragidos.flatMap(p => (territorio.materiais[p] ?? []).map(m => m.itemId))])].filter(id => conteudo.itens.get(id)?.tipo === 'material');
  if (materiais.length) {
    const itemId = escolher(rng, materiais), nome = conteudo.itens.get(itemId)?.nome ?? itemId;
    pedidos.push({ nome: 'Reposição de suprimentos', texto: `A reserva acabou antes da próxima remessa. Traga ${qtd} unidades de ${nome}.`, alvo: { tipo: 'entregar', itemId, qtd } });
  }
  const mercadorias = [...new Set([...materiais, ...interiores.flatMap(d => 'recompensa' in d ? d.recompensa : [d.dropExclusivo])])].filter(id => conteudo.itens.has(id));
  if (mercadorias.length) {
    const itemId = escolher(rng, mercadorias);
    const item = conteudo.itens.get(itemId);
    const unidades = item?.tipo === 'material' ? qtd : 1;
    const compradores = reino.regioes.flatMap(r => [
      ...(r.vila?.npcs.includes('missoes') ? [{ id: r.id, nome: `a balconista de ${r.vila.nome}` }] : []),
      ...(r.andarilhos ?? []).map(a => ({ id: 'npc:' + a.id, nome: `${a.nome}, em ${r.nome}` })),
    ]);
    if (compradores.length) {
      const alvo = escolher(rng, compradores);
      pedidos.push({ nome: 'Compra por encomenda', texto: `Tenho uma encomenda de ${item?.nome ?? itemId} (×${unidades}). Feche a venda com ${alvo.nome} pelo ouro combinado.`, alvo: { tipo: 'entregar', itemId, qtd: unidades, comprador: alvo.id } });
    }
  }
  const protegidos = [...conteudo.presets.values()].filter(p => p.invocacao?.comportamento === 'escoltado' && (!c.protegido || p.id === c.protegido));
  if (protegidos.length && regiao.estruturas.length && c.papel !== 'pacto') {
    const visiveis = regiao.estruturas.filter(e => !e.escondida);
    const destino = escolher(rng, visiveis.length ? visiveis : regiao.estruturas);
    const p = escolher(rng, protegidos);
    const resgate = c.papel === 'refugiado';
    pedidos.push({ nome: resgate ? 'Tire-me daqui' : 'Passagem sob guarda', texto: resgate ? `Eles ainda estão atrás de mim! Fique comigo até a entrada de ${destino.nome}.` : `O caminho até ${destino.nome} ficou perigoso. Leve ${p.nome} até a entrada com vida.`, alvo: { tipo: 'escoltar', protegido: p.id, estrutura: destino.id } });
  }
  const resultado: MissaoDoMundo[] = [];
  while (pedidos.length && resultado.length < quantidade) {
    const indice = c.papel === 'refugiado' && !resultado.length && pedidos.some(p => p.alvo.tipo === 'escoltar') ? pedidos.findIndex(p => p.alvo.tipo === 'escoltar') : inteiro(rng, 0, pedidos.length - 1);
    const pedido = pedidos.splice(indice, 1)[0];
    if (!pedido) break;
    const experiencia = escolher(rng, ['fixa', 'nivel', 'desempenho'] as const);
    const dificuldade = Math.ceil((regiao.nivel[0] + regiao.nivel[1]) / 2);
    // 23/12/2026 (D-235): mais uma parte do nível da região, para o contrato não encolher diante da curva nova.
    const doNivel = Math.round((xpParaProximo(dificuldade, curvaDoMundo(conteudo)) * BALANCE_PADRAO.xp.contratoPctDoNivel) / 100);
    const xp = 40 + dificuldade * 12 + (experiencia === 'nivel' ? c.nivel * 16 : 0) + doNivel;
    const premios = escolher(rng, [materiais, interiores.flatMap(d => 'recompensa' in d ? d.recompensa : [d.dropExclusivo]), [...conteudo.moldes.keys()].map(id => 'receita_' + id)]);
    const validos = premios.filter(id => conteudo.itens.has(id));
    // Uma expedição também pode pedir prova material, exigida junto com o objetivo principal.
    const amostra = materiais.length && pedido.alvo.tipo !== 'entregar' && pedido.alvo.tipo !== 'escoltar' && inteiro(rng, 1, 4) === 1
      ? { itemId: escolher(rng, materiais), qtd: inteiro(rng, 1, 3) } : undefined;
    if (amostra) pedido.texto += ` Na volta, traga ${amostra.qtd} de ${conteudo.itens.get(amostra.itemId)?.nome ?? amostra.itemId}.`;
    resultado.push({ ...pedido, ...(amostra && { amostra }), id: `contrato_${hashTexto(chave).toString(36)}_${resultado.length}`, vilas: [c.fonte], experiencia, recompensa: { xp, ouro: 15 + dificuldade * 5, itens: validos.length ? [escolher(rng, validos)] : [] } });
  }
  return resultado;
}
