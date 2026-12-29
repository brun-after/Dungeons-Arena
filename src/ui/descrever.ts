import { fatorMaestria } from '../progression/maestria-classe';
import { MISTURAR } from './flechas';
import { CIRCULO_RUNICO, ecoRunico, USO_DO_CIRCULO } from '../combat/circulo-runico';
import { TELECINESE, RAIO_DESTROCOS, VORTICE_MS } from '../combat/telecinese-catalogo';
import { TATICAS } from '../combat/taticas-comuns';
import { formulaDe } from '../combat/alquimista/tipos';
import { raioDeRuptura, raioDoPolo, singularidadeNoNivel } from '../combat/alquimista/alcance';
import { buracoNegro } from '../combat/alquimista/ultimates-tipos';
import { DONS } from '../combat/fusao/dons';
import { ritmoDoCanal } from '../combat/entrega/cadencias';
import { BALANCE_PADRAO } from '../core/contexto';
import { historiaDoFenomeno } from '../combat/fusao/fenomenos';
// Descrições geradas a partir das peças (D-057, D-059). Marco 14 (14/10/2026).
// Habilidades, efeitos, caminhos, passivas e livros se descrevem sozinhos pelo que são — forma, alcance, dano,
// elemento, efeitos com os números, custo e tempo —, então uma habilidade nova (escrita, gerada ou evoluída)
// já chega com texto. Os textos vêm do dicionário; aqui só a montagem.

import { codigoDaGerada, ehGerada } from '../combat/chave-habilidade';
import type { Caminho } from '../combat/compilar-habilidade';
import { faixaDaFormula } from '../combat/dados';
import type { Elemento } from '../combat/elementos';
import type { Habilidade, Passiva } from '../combat/habilidades';
import type { EfeitoCanonico, TipoEfeito } from '../combat/registro-efeitos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { escalaDaHabilidade } from '../progression/escala-habilidade';
import { descreverPassivaGeral } from './descrever-passivas';

/** Segundos com vírgula, sem casas inúteis: 1500 -> "1,5"; 3000 -> "3". */
export function segundos(ms: number): string {
  const s = Math.round(ms / 100) / 10;
  return String(s).replace('.', ',');
}

const numero = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

export function nomeDoEfeito(tipo: TipoEfeito): string {
  return t(`efeito.${tipo}` as ChaveTexto);
}

export function nomeDoElemento(e: Elemento): string {
  return t(`elemento.${e}` as ChaveTexto);
}

type EfeitoDescrito = Pick<EfeitoCanonico, 'tipo' | 'duracaoMs' | 'valor' | 'pct' | 'interno'> & { em?: EfeitoCanonico['em'] };

/** O que o efeito faz, com os números. */
export function descreverEfeito(ef: EfeitoDescrito): string {
  // Cura e mana: valor fixo e/ou % do máximo.
  const quanto = [ef.valor > 0 ? numero(ef.valor) : '', ef.pct > 0 ? `${numero(ef.pct)}%` : ''].filter((x) => x !== '').join(' + ') || '0';
  const texto = t(`desc.efeito.${ef.tipo}` as ChaveTexto, {
    valor: numero(ef.valor),
    pct: numero(ef.pct),
    s: segundos(ef.duracaoMs),
    quanto,
    interno: ef.interno ? descreverEfeito(ef.interno) : '',
  });
  return ef.em === 'conjurador' ? t('desc.emVoce', { texto }) : texto;
}

const media = (formula: string) => {
  const f = faixaDaFormula(formula);
  return (f.min + f.max) / 2;
};

export function linhaDaForma(h: Habilidade, nivel?:number): string {
  if (buracoNegro(h.id)) {
    const base = `Buraco negro · alcance da mira ${h.alcanceCelulas}`;
    if (nivel===undefined) return base+' · cresce até o nível 100 · atração mais forte a cada 10 níveis';
    const {raio,raioDano,atracaoPct} = singularidadeNoNivel(nivel);
    const formatar=(r:number)=>String(Math.round(r*1000)/1000).replace('.',',');
    return `${base} · raio de atração ${formatar(raio)} · raio do colapso ${formatar(raioDano)} · frequência de atração ${atracaoPct}%`;
  }
  const formula = formulaDe(h.id);
  if (formula) {
    const raio = raioDeRuptura({ a: formula, ajusteRaio: h.raioArea - 2 });
    const atracao = formula === 'eter' ? ` · atração ${String(raioDoPolo({ a: formula })).replace('.', ',')}` : '';
    return `Frasco · alcance ${h.alcanceCelulas} · raio do impacto ${String(raio).replace('.', ',')}${atracao} · arremesse, beba ou lance em um aliado`;
  }
  if (h.id === 'fragmentos_fogo') return `Ponto fixo · alcance ${h.alcanceCelulas} · três quedas em área de 3×3`;
  const lado = h.efeitos.find(f => f.tipo === 'armadilha')?.lado;
  if (lado && h.id.startsWith('armadilha_')) return `Gatilho ${lado}×${lado} · alcance ${h.alcanceCelulas}`;
  if (h.papel && h.politicaImpacto === 'contato' && h.politicaAlvo === 'hostil' && h.alcanceCelulas > 1) return `Inimigo selecionado · alcance ${h.alcanceCelulas}`;
  if (h.politicaAlvo === 'aliado') return t('desc.forma.aliado', { alcance: h.alcanceCelulas });
  if (h.politicaAlvo === 'aliados') return t('desc.forma.aliados', { raio: h.raioArea });
  if (h.politicaAlvo === 'celula' && h.politicaImpacto === 'proprio') return t('desc.forma.celula', { alcance: h.alcanceCelulas });
  if (h.politicaImpacto === 'proprio') return t('desc.forma.proprio');
  // 26/12/2026 (D-251): a mira do Arqueiro, o feixe que estoura e a arma que ele dispara.
  if (h.precisao) return t('desc.forma.precisao', { alcance: h.alcanceCelulas });
  if (h.arremesso) return t(`desc.forma.${h.arremesso.voo}`, { alcance: h.alcanceCelulas });
  if (h.estouro && h.raioArea > 0) return t('desc.forma.estouro', { alcance: h.alcanceCelulas, lado: 2 * h.raioArea + 1 });
  if (h.politicaImpacto === 'area' && h.tipoArea !== 'nenhuma') {
    return t(`desc.forma.${h.tipoArea}` as ChaveTexto, { alcance: h.alcanceCelulas, raio: h.raioArea, lado: 2 * h.raioArea + 1 });
  }
  return t(`desc.forma.${h.politicaImpacto === 'projetil' ? 'projetil' : 'contato'}`, { alcance: h.alcanceCelulas });
}

/** Bônus de passiva, afinidade ou caminho, um por linha. */
export function descreverBonus(b: Partial<Passiva> & { duracaoPct?: number; raio?: number }): string[] {
  const linhas: string[] = [];
  const campos = ['danoPct', 'curaPct', 'alcance', 'custoPct', 'recargaPct', 'duracaoPct', 'raio', 'hpMaxPct', 'manaMaxPct', 'defesa', 'tenacidadePct', 'fluxoEscudoPct'] as const;
  for (const c of campos) {
    const v = b[c];
    if (v === undefined || v === 0) continue;
    const bonus = t(`desc.bonus.${c}` as ChaveTexto, { sinal: v > 0 ? '+' : '−', v: numero(Math.abs(v)) });
    const comTag = b.tag && c !== 'hpMaxPct' && c !== 'manaMaxPct' && c !== 'defesa';
    linhas.push(comTag ? t('desc.bonus.comTag', { bonus, tag: t(`tag.${b.tag ?? ''}` as ChaveTexto) }) : bonus);
  }
  linhas.push(...descreverPassivaGeral(b, descreverEfeito));
  return linhas;
}

export interface OpcoesDescricao {
  mana?: number;
  preparoMs?: number;
  rankMax?: number;
  /** Dano e cura já com o perfil (afinidade e passivas), em % extra. */
  perfilDanoPct?: number;
  flecha?: string | undefined;
}

/** As linhas da descrição de uma habilidade compilada. */
export function descreverHabilidade(h: Habilidade, o: OpcoesDescricao = {}): string[] {
  const linhas: string[] = [];
  if (h.passiva) {
    linhas.push(t('desc.passiva'), ...descreverBonus(h.passiva));
    if (o.rankMax !== undefined) linhas.push(t('desc.rank', { rank: h.rank, max: o.rankMax }));
    return linhas;
  }
  if (["forja_de_auras","lanca_errante","olho_do_ciclone","prisma_de_eco","moncao_arcana","elo_dos_astros"].includes(h.id)) linhas.push(t((`narrativa.skill.${h.id}`) as ChaveTexto));
  const tele = TELECINESE.get(h.id);
  if (tele) linhas.push('Telecinese · ' + tele.descricao, `Requer uma peça a até ${RAIO_DESTROCOS} células. Sem alvo, os destroços seguem você por até ${VORTICE_MS / 1000} s e atacam quando um inimigo entra no seu alcance. Se ninguém aparecer, caem aos seus pés e podem ser reutilizados.`);
  const tatica = TATICAS.get(h.id);
  if (tatica) linhas.push(tatica.uso);
  if (tele && h.alcanceCelulas) linhas.push(`Alcance da mira · ${h.alcanceCelulas} células`);
  if (o.flecha) linhas.push(o.flecha, MISTURAR);
  else if (!tele) linhas.push(h.fenomeno ? historiaDoFenomeno(h.fenomeno) : linhaDaForma(h));
  const mult = h.multDano * (1 + (o.perfilDanoPct ?? 0) / 100);
  if (h.id === CIRCULO_RUNICO) linhas.push(USO_DO_CIRCULO);
  if (h.formulaDano !== null) linhas.push(t('desc.dano', { formula: h.formulaDano, media: numero(media(h.formulaDano) * mult) }));
  if (h.formulaCura !== null) linhas.push(t('desc.cura', { formula: h.formulaCura, media: numero(media(h.formulaCura) * h.multCura) }));
  if (h.elemento) linhas.push(t('desc.elemento', { nome: nomeDoElemento(h.elemento) }));
  for (const ef of h.efeitos) {
    if (o.flecha && ef.tipo === 'critico_garantido') continue;
    if (h.id === CIRCULO_RUNICO && ecoRunico(ef) > 0) continue;
    if (ef.tipo === 'campo_veneno' && ef.interno) {
      const onde = h.id === 'muro_fogo' ? 'Na entrada em cada trecho' : 'A cada segundo em um raio de 1 célula';
      linhas.push(`${onde} durante ${segundos(ef.duracaoMs)} s · ${descreverEfeito(ef.interno)}`);
    } else if (ef.tipo === 'muralha_pedra' && h.id === 'muro_terra') {
      linhas.push(`Ergue até quatro segmentos de pedra por ${segundos(ef.duracaoMs)} s onde há espaço`);
    } else if (ef.tipo === 'muralha_pedra' && (h.id === 'muro_gelo' || h.id === 'muro_sagrado')) {
      const material = h.id === 'muro_gelo' ? 'gelo' : 'luz';
      linhas.push(`Ergue até três segmentos de ${material} por ${segundos(ef.duracaoMs)} s onde há espaço`);
    } else linhas.push(descreverEfeito(ef));
  }
  if (h.perfura) linhas.push(t('desc.perfura'));
  if (h.saltos) linhas.push(t('desc.saltos', { n: h.saltos.quantidade, pct: h.saltos.pct }));
  const mana = o.mana ?? h.custoRecurso;
  const custos = [mana > 0 ? t('desc.custo', { mana }) : '', h.custoVida > 0 ? t('desc.custoVida', { vida: h.custoVida }) : ''].filter((x) => x !== '');
  linhas.push(custos.length > 0 ? custos.join(' · ') : t('desc.semCusto'));
  const ritmo = !h.fenomeno && ritmoDoCanal(h, BALANCE_PADRAO.entrega);
  if (ritmo) {
    const total = mana + (ritmo.quantidade - 1) * ritmo.custo;
    linhas.push(`${ritmo.quantidade} pulsos em ${segundos(h.entrega?.duracaoMs ?? 0)} s · +${ritmo.custo} de mana base por pulso após o primeiro · ${total} antes de ajustar os pulsos pela compreensão.`);
    if (ritmo.partes) linhas.push('Parcelas da rolagem base em % · ' + ritmo.partes.join(' / '));
  }
  if (tatica) linhas.push('Quando doa em uma fusão comum — ' + DONS[tatica.dom].texto);
  if (!o.flecha) linhas.push(t(`desc.mobilidade.${h.mobilidade}`));
  const conj = String(Math.round((o.preparoMs ?? h.conjuracaoMs) / 10) / 100).replace('.', ',');
  if (o.flecha) linhas.push('Preparo imediato · recarga de ' + segundos(h.recargaMs) + ' s');
  else linhas.push(h.recargaMs > 0 ? t('desc.tempo', { conj, recarga: segundos(h.recargaMs) }) : t('desc.tempoSemRecarga', { conj }));
  // 07/11/2026 (D-136): cargas, o círculo no ar e a lança dos mortos.
  if (h.cargas) linhas.push(t('desc.cargas', { n: h.cargas }));
  if (h.disparoMs) linhas.push(t('desc.disparo', { s: segundos(h.disparoMs) }));
  if (h.lanca) linhas.push(t('desc.lanca', { n: h.lanca.alem }), ...(h.lanca.lados ? [t('desc.lancaLados')] : []));
  if (o.rankMax !== undefined) linhas.push(t('desc.rank', { rank: h.rank, max: o.rankMax }));
  const codigo = ehGerada(h.id) ? codigoDaGerada(h.id) : null;
  if (codigo) linhas.push(t('desc.codigo', { codigo }));
  return linhas;
}

/** O que o caminho de evolução muda. */
export function descreverCaminho(c: Caminho): string[] {
  const linhas = [...c.mods.map((m) => t(`mod.${m}` as ChaveTexto)), ...descreverBonus(c)];
  if (c.descricao) linhas.unshift(c.descricao);
  if (c.elemento) linhas.push(t('desc.bonus.elemento', { nome: nomeDoElemento(c.elemento) }));
  // 07/11/2026 (D-136)
  if (c.cargas) linhas.push(t('desc.bonus.cargas', { n: c.cargas }));
  if (c.disparoPct) linhas.push(t('desc.bonus.disparo', { v: c.disparoPct }));
  if (c.lancaAlem) linhas.push(t('desc.bonus.lancaAlem', { n: c.lancaAlem }));
  if (c.lancaLados) linhas.push(t('desc.bonus.lancaLados'));
  for (const ef of c.efeitos) linhas.push(descreverEfeito(ef));
  return linhas;
}

/** Marco 28 (30/10/2026, D-127): "Escala com" e o efeito atual, a partir de `escalaDaHabilidade`. */
export function linhasDeEscala(ctx: ContextoSimulacao, e: Entidade, h: Habilidade): string[] {
  const s = escalaDaHabilidade(ctx, e, h);
  // Marco 39 (D-148): o nível (poder base), os estilos e, nas de classe, a classe nos estilos (D-155).
  const nomes = [t('desc.escalaNivel'), t('desc.escalaEstilos')];
  const escalaClasse = fatorMaestria(ctx, e, h.id) > 1 ? t('desc.escalaComMaestria') : t('desc.escalaClasseNome');
  if (s.deClasse) nomes.push(escalaClasse);
  const sinal = (v: number) => `${v >= 0 ? '+' : ''}${String(v)}`;
  const partes = [t('desc.escalaRolagem', { v: sinal(s.rolagemPct) })];
  if (s.estilosPct !== 0) partes.push(t('desc.escalaDosEstilos', { v: sinal(s.estilosPct) }));
  if (s.deClasse) partes.push(t('desc.escalaClasse', { v: sinal(s.classePct), atributo: escalaClasse }));
  if (s.itensPct > 0) partes.push(t('desc.escalaItens', { v: sinal(s.itensPct) }));
  return [t('desc.escala', { atributos: nomes.join(' · ') }), t('desc.escalaAtual', { partes: partes.join(', ') })];
}
