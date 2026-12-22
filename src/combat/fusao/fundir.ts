// 22/12/2026. O id conserva as partes, as runas, os materiais e a raridade. Cada par ou trio
// compila um fenômeno. A infusão em uma única skill conserva a habilidade original.

import type { ContextoSimulacao } from '../../core/contexto';
import { idDoIconeDeMagia } from '../../data/icones';
import { Leitor } from '../../core/validar';
import type { Elemento } from '../elementos';
import { ENTREGA_PADRAO, lerEntrega, type Entrega } from '../entrega/tipos';
import { GRAUS, type DefinicaoHabilidade, type Grau, type Habilidade } from '../habilidades';
import { encontroDosIngredientes } from './encontros';
import { candidataExtraordinaria, EXTRAORDINARIAS } from './extraordinarias';
import { comporRitual } from './rituais';
import { familiaDaParte, type Fenomeno } from './fenomenos';
import { doacoesDoPar, fenomenoDoPar } from './doacoes';
import { domDe, DONS } from './dons';
import { TATICAS } from '../taticas-comuns';
import { construirEfeito, type EfeitoCanonico } from '../registro-efeitos';
import { chaveDoPar, type Assinatura, type MaterialNaMagia, type TipoPar } from './catalogo';
import { lerIdDaFusao, materiaisDaReceita, type Receita } from './receita';
import { bonusDaRaridade } from './regras';

type Ctx = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;
type Resolver = (id: string) => DefinicaoHabilidade | null;

/** O retrato da mistura: o que a bancada mostra antes de transmutar e o que a definição usa. */
export interface Mistura {
  receita: Receita;
  elementos: Elemento[];
  pares: { chave: string; tipo: TipoPar }[];
  ressonante: boolean;
  instaveis: number;
  /** O orçamento total (%) e a fatia de cada função. */
  orcamentoPct: number;
  fatiaPct: number;
  custoMult: number;
  recargaMult: number;
  assinatura: Assinatura | null;
}

/** Mesmo multiconjunto de núcleos (a assinatura não depende da ordem). */
const mesmosNucleos = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && [...a].sort().join() === [...b].sort().join();

function assinaturaPara(lista: readonly Assinatura[], nucleos: string[]): Assinatura | null {
  const candidatas = lista.filter(a => mesmosNucleos(a.nucleos, nucleos));
  return candidatas.find(a => a.nucleos.every((n, i) => n === nucleos[i])) ?? candidatas[0] ?? null;
}

export function misturar(ctx: Ctx, receita: Receita, defs: readonly DefinicaoHabilidade[]): Mistura {
  const r = ctx.balance.alquimia;
  const cat = ctx.conteudo.alquimia;
  const elementos: Elemento[] = [];
  for (const d of defs) if (d.base.elemento && !elementos.includes(d.base.elemento) && elementos.length < 3) elementos.push(d.base.elemento);
  const pares: Mistura['pares'] = [];
  for (let i = 0; i < elementos.length; i++) {
    for (let j = i + 1; j < elementos.length; j++) {
      const a = elementos[i];
      const b = elementos[j];
      if (!a || !b) continue;
      const chave = chaveDoPar(a, b);
      pares.push({ chave, tipo: cat.pares.get(chave)?.tipo ?? 'neutro' });
    }
  }
  const trio = receita.partes.length === 3;
  const regra = receita.partes.length === 1 ? { orcamentoPct: 100, custo: 1, recarga: 1 } : trio ? r.trio : r.par;
  const ressonante = pares.length > 0 && pares.every((p) => p.tipo === 'harmonico');
  const instaveis = pares.filter((p) => p.tipo === 'instavel').length;
  const nucleos = defs.map((d) => d.nucleo ?? '');
  const especial = defs.length === 2 && defs[0] && defs[1] && encontroDosIngredientes(defs[0], defs[1]);
  const assinatura = especial ? null : assinaturaPara(cat.assinaturas, nucleos);
  const orcamentoPct = regra.orcamentoPct + (ressonante ? r.ressonanciaPct : 0) + (assinatura?.danoPct ?? 0);
  const custoMult = regra.custo + (instaveis * (trio ? r.instavel.custoTrioPct : r.instavel.custoParPct)) / 100;
  const recargaMult = regra.recarga * (instaveis > 0 ? 1 + r.instavel.recargaPct / 100 : 1);
  return { receita, elementos, pares, ressonante, instaveis, orcamentoPct, fatiaPct: orcamentoPct / receita.partes.length, custoMult, recargaMult, assinatura };
}

/** O estado na fatia: a duração e a força escalam, sem cair abaixo de meio segundo. */
function naFatia(e: EfeitoCanonico, f: number): EfeitoCanonico {
  return { ...e, duracaoMs: e.duracaoMs > 0 ? Math.max(500, Math.round(e.duracaoMs * f)) : 0, valor: e.valor > 0 ? Math.max(1, Math.round(e.valor * f)) : 0 };
}

/** Uma forma de emissão acertada para valer: as combinações que o motor não aceita se resolvem pela ordem. */
function formaValida(bruto: Record<string, unknown>): Entrega | undefined {
  // O feixe anda em reta e sem corpo; o céu e o círculo sob o alvo não andam de lado; quem volta ou invoca sai da mão.
  if (bruto.cadencia === 'feixe') {
    bruto.trajetoria = 'reta';
    delete bruto.corpo;
    if (bruto.permanencia === 'gira') delete bruto.permanencia;
  }
  if (bruto.origem === 'ceu' || bruto.origem === 'sob_alvo') delete bruto.trajetoria;
  if (bruto.sentido !== undefined && bruto.sentido !== 'ida') bruto.origem = 'mao';
  if (bruto.origem !== 'circulos_atras' && bruto.origem !== 'circulos_frente') delete bruto.circulos;
  if (bruto.cadencia !== 'salva') delete bruto.quantidade;
  if (bruto.cadencia !== 'rajada' && bruto.cadencia !== 'feixe') delete bruto.duracaoMs;
  const l = new Leitor('fusao');
  const e = lerEntrega(l, bruto);
  return l.erros.length > 0 || !e ? undefined : e;
}

const grauMaior = (gs: readonly Grau[]): Grau => GRAUS[Math.max(...gs.map((g) => GRAUS.indexOf(g)))] ?? 'B';

/** A recarga de cada encaixe se aplica ao tempo que restou, sem arredondar entre encaixes. */
export function fatorRecargaDosMateriais(materiais: readonly Pick<MaterialNaMagia, 'recargaPct'>[]): number {
  return materiais.reduce((total, m) => total * (1 + m.recargaPct / 100), 1);
}

/** Os demais percentuais se somam. A entrega combina eixos distintos e, em conflito,
 * prevalece o último na ordem canônica da receita. */
function combinarMateriais(materiais: readonly MaterialNaMagia[]) {
  const fator = (campo: 'danoPct' | 'custoPct' | 'duracaoPct') =>
    1 + materiais.reduce((total, m) => total + m[campo], 0) / 100;
  let entrega: Record<string, unknown> | undefined;
  for (const m of materiais) if (m.entrega) entrega = { ...entrega, ...m.entrega };
  return {
    dano: fator('danoPct'), custo: fator('custoPct'), recarga: fatorRecargaDosMateriais(materiais), duracao: fator('duracaoPct'),
    custoVidaPct: materiais.reduce((n, m) => n + m.custoVidaPct, 0),
    saltos: materiais.reduce((n, m) => n + m.saltos, 0),
    perfura: materiais.some(m => m.perfura),
    efeitos: materiais.flatMap(m => m.efeitos),
    entrega,
  };
}

/** A definição da fusão (null quando o id não é de fusão ou alguma parte não serve). */
export function definicaoDaFusao(ctx: Ctx, id: string, resolver: Resolver): DefinicaoHabilidade | null {
  const receita = lerIdDaFusao(id);
  if (!receita) return null;
  const defs = receita.partes.map(resolver);
  if (!defs.every((d): d is DefinicaoHabilidade => !!d && !d.basico && !d.interna && d.base.passiva === null)) return null;
  const idsMateriais = materiaisDaReceita(receita);
  const materiais = idsMateriais.map(id => ctx.conteudo.alquimia.materiais.get(id));
  if (!materiais.every((m): m is MaterialNaMagia => !!m)) return null;
  const material = combinarMateriais(materiais);
  const r = ctx.balance.alquimia;
  const m = misturar(ctx, receita, defs);
  const [dNucleo, dForma] = defs;
  if (!dNucleo) return null;
  const nucleo = dNucleo.base;
  const fatia = m.fatiaPct / 100;
  const eco = defs[2] ? familiaDaParte(defs[2]) : undefined;
  const autoral = dForma && encontroDosIngredientes(dNucleo, dForma);
  const assinatura = m.assinatura ?? (!autoral && dForma ? assinaturaPara(ctx.conteudo.alquimia.assinaturas, [dNucleo.nucleo ?? '', dForma.nucleo ?? '']) : null);
  // Marco 59 (06/12/2026, D-214): fora dos encontros autorais e das assinaturas, o par é uma doação (doacoes.ts): uma
  // parte conduz e a outra doa o que cabe no quadro dela (o corpo, o caminho, a chegada, o alvo, o retorno).
  const doado = dForma && !autoral && !assinatura?.fenomeno ? fenomenoDoPar(dNucleo, dForma) : undefined;
  const par = dForma && (autoral ?? assinatura?.fenomeno ?? doado?.fenomeno);
  const desenho = defs.length === 3 && m.assinatura ? m.assinatura.fenomeno : par;
  const corpoDoado = doado && desenho === doado.fenomeno ? doado.elementoDoCorpo : undefined;
  const elemento = corpoDoado && corpoDoado !== 'fisico' ? corpoDoado : nucleo.elemento ?? m.elementos[0] ?? null;
  const candidata = defs.length === 3 && m.assinatura ? undefined : candidataExtraordinaria(receita);
  const extraordinaria = candidata && receita.runas.includes(EXTRAORDINARIAS[candidata].runa) ? candidata : undefined;
  const ritual = comporRitual(receita, defs, materiais, extraordinaria, desenho?.operacao === 'enxerto');
  const nomeDoPar = ritual?.nome ?? desenho?.nome ?? [nucleo.nome, ...idsMateriais.map(id => ctx.conteudo.itens.get(id)?.nome ?? id)].join(' · ');
  const nome = eco && !m.assinatura ? nomeDoPar + " · " + (defs[2]?.base.nome ?? eco) : nomeDoPar;
  const fenomeno: Fenomeno | undefined = desenho && { ...desenho, nome, ...(eco && !m.assinatura && { eco }) };
  if (fenomeno && doado && dForma && !m.assinatura) {
    const idDoador = defs[2]?.base.id ?? doacoesDoPar(dNucleo, dForma).doador;
    const tatica = TATICAS.get(idDoador);
    if (tatica) {
      const doador = defs.find(d => d.base.id === idDoador);
      const soGuarda = defs.every(d => familiaDaParte(d) === 'guarda');
      const dom = domDe(tatica.dom);
      // Sem alvo hostil, converte o controle ofensivo de um grito em firmeza.
      const tipo = soGuarda && (dom?.efeito?.em === 'alvo' || tatica.dom === 'sulco') ? 'firmeza' : tatica.dom;
      fenomeno.dom = tipo;
      fenomeno.texto += ' ' + (doador?.base.nome ?? '') + ' — ' + DONS[tipo].texto;
    }
  }
  const entrega = fenomeno && !material.entrega ? undefined : formaValida(fenomeno ? { ...material.entrega } : { ...(nucleo.entrega ?? ctx.conteudo.alquimia.formas.get(dNucleo.nucleo ?? '')), ...material.entrega });
  const efeitos: EfeitoCanonico[] = fenomeno ? [] : nucleo.efeitos.map(e => naFatia(e, fatia));
  if (fenomeno?.efeito && fenomeno.efeito !== 'roubo_de_vida') {
    const efeito = construirEfeito(fenomeno.efeito);
    if (efeito.tipo === 'enraizado' && fenomeno.eco === 'selo') efeito.duracaoMs *= 2;
    efeitos.push(efeito);
  }
  if ((fenomeno?.eco === 'selo' || fenomeno?.traco === 'vinculo') && !efeitos.some(e => e.tipo === 'enraizado')) efeitos.push(construirEfeito('enraizado'));
  const camada = (el: Elemento, f: number) => {
    const estado = ctx.conteudo.elementos.get(el)?.estado;
    if (estado && !efeitos.some((e) => e.tipo === estado.tipo)) efeitos.push(naFatia(estado, f));
  };
  for (const el of m.elementos) if (fenomeno || el !== nucleo.elemento) camada(el, fatia);
  for (const runa of receita.runas) {
    const estado = ctx.conteudo.elementos.get(runa)?.estado;
    if (!estado) continue;
    const ja = efeitos.findIndex((e) => e.tipo === estado.tipo);
    const amp = 1 + r.runa.amplificaPct / 100;
    if (ja >= 0) {
      const e = efeitos[ja];
      if (e) efeitos[ja] = { ...e, duracaoMs: Math.round(e.duracaoMs * amp), valor: Math.round(e.valor * amp), pct: Math.round(e.pct * amp) };
    } else efeitos.push(naFatia(estado, r.runa.camadaPct / 100));
  }
  const duracaoMat = material.duracao;
  const finais = efeitos.map((e) => (duracaoMat !== 1 && e.duracaoMs > 0 ? { ...e, duracaoMs: Math.round(e.duracaoMs * duracaoMat) } : e));
  // O estado do material que a magia já tem reforça o dela (o maior de cada número); o novo entra inteiro.
  for (const m of material.efeitos) {
    const i = finais.findIndex((e) => e.tipo === m.tipo && e.em === m.em);
    const e = finais[i];
    if (e) finais[i] = { ...e, duracaoMs: Math.max(e.duracaoMs, m.duracaoMs), valor: Math.max(e.valor, m.valor), pct: Math.max(e.pct, m.pct) };
    else finais.push(m);
  }
  // O dano soma a fatia de cada parte que fere; a cura, a de cada parte que cura.
  const ferem = Math.max(1, defs.filter((d) => d.base.formulaDano !== null).length);
  const curam = Math.max(1, defs.filter((d) => d.base.formulaCura !== null).length);
  const soAmparo = !!fenomeno && defs.every(d => familiaDaParte(d) === 'guarda');
  const formulaDano = nucleo.formulaDano ?? defs.find((d) => d.base.formulaDano !== null)?.base.formulaDano ?? (fenomeno && !soAmparo ? r.fenomeno.danoBase : null);
  const formulaCura = nucleo.formulaCura ?? defs.find((d) => d.base.formulaCura !== null)?.base.formulaCura ?? null;
  const maior = (f: (h: Habilidade) => number) => Math.max(...defs.map((d) => f(d.base)));
  const custo = Math.round(maior((h) => h.custoRecurso) * m.custoMult * material.custo);
  const recarga = Math.round(maior((h) => h.recargaMs) * m.recargaMult * material.recarga);
  // D-198: a raridade multiplica o dano, a cura e a força dos estados.
  const raro = receita.raridade ?? 3;
  const mRaro = 1 + bonusDaRaridade(r, raro) / 100;
  const comRaridade = mRaro === 1 ? finais : finais.map((e) => ({ ...e, valor: e.valor > 0 ? Math.max(1, Math.round(e.valor * mRaro)) : 0 }));
  // D-206 (26/11/2026): todos os elementos da mistura, na ordem da receita (o vínculo e o visual da mescla).
  const elementosFusao: ('fisico' | Elemento)[] = [];
  for (const el of [...defs.map((d) => d.base.elemento ?? 'fisico'), ...receita.runas]) if (!elementosFusao.includes(el)) elementosFusao.push(el);
  const saltosBase = fenomeno ? null : nucleo.saltos;
  const saltosExtra = (fenomeno?.traco === 'salto' || fenomeno?.dom === 'salto' ? 1 : 0) + material.saltos + (assinatura?.saltos ?? 0);
  const simbolos = defs.map((d) => d.base.icone);
  for (const item of idsMateriais) {
    const icone = ctx.conteudo.itens.get(item)?.icone;
    if (icone) simbolos.push(icone);
  }
  const base: Habilidade = {
    ...nucleo,
    id,
    chave: id,
    icone: idDoIconeDeMagia(id, simbolos),
    nome: '',
    ...(ritual && (extraordinaria ? { extraordinaria, sinalRitual: ritual } : { ritual })),
    ...(fenomeno && {
      fenomeno, elemento,
      visual: { cor: elemento ? ctx.conteudo.elementos.get(elemento)?.cor ?? null : null, conjuracao: null, viagem: null, impacto: null, som: nucleo.visual?.som ?? null, camera: 'leve', projetil: null },
      politicaImpacto: 'area', tipoArea: 'quadrado',
      politicaAlvo: fenomeno.ancora === 'corpo' && fenomeno.eco !== 'passo' ? (formulaDano ? 'proprio' : 'aliados') : 'celula',
      alcanceCelulas: Math.max(r.fenomeno.alcanceMin, maior(h => h.alcanceCelulas)),
      raioArea: Math.min(r.fenomeno.raioMax, Math.max(r.fenomeno.raio, maior(h => h.raioArea))) + (fenomeno.eco === 'onda' ? 1 : 0),
      velocidadeProjetil: 0,
    }),
    perfura: material.perfura || (!fenomeno && nucleo.perfura),
    saltos: saltosBase ? { ...saltosBase, quantidade: saltosBase.quantidade + saltosExtra } : saltosExtra > 0 ? { quantidade: saltosExtra, raio: 3, pct: 75 } : null,
    formulaDano,
    formulaCura,
    multDano: nucleo.multDano * fatia * ferem * material.dano * mRaro,
    multCura: nucleo.multCura * fatia * curam * mRaro,
    custoRecurso: Math.max(10, custo),
    custoVida: nucleo.custoVida + material.custoVidaPct,
    recargaMs: Math.max(500, recarga),
    conjuracaoMs: maior((h) => h.conjuracaoMs),
    efeitos: comRaridade,
    tags: fenomeno ? ['fusao'] : [...nucleo.tags, 'fusao'],
    nivelMinimo: maior((h) => h.nivelMinimo),
    grau: receita.partes.length === 3 ? 'S' : grauMaior(defs.map((d) => d.base.grau)),
    ...(entrega ? { entrega } : {}),
    ...(raro !== 3 && { raridadeFusao: raro }),
    elementosFusao,
  };
  if ((!fenomeno && nucleo.politicaImpacto !== 'projetil' && nucleo.politicaImpacto !== 'area') || !entrega || Object.keys(ENTREGA_PADRAO).every(k => entrega[k as keyof Entrega] === ENTREGA_PADRAO[k as keyof Entrega])) delete base.entrega;
  if (fenomeno) {
    delete base.cargas;
    delete base.disparoMs;
    delete base.lanca;
    delete base.consome;
    delete base.variacao;
    delete base.formas;
  }
  base.nome = `${nome}${raro === 3 ? '' : (ctx.conteudo.alquimia.nomes.raridade[String(raro)] ?? '')}`;
  return {
    familiaEvolucao: 'fusao',
    base,
    basico: false,
    evolucoes: {},
    mods: fenomeno ? [] : dNucleo.mods,
    marcos: {},
    fusao: receita.partes,
    variantes: {},
    interna: false,
    ...(dNucleo.nucleo !== undefined && { nucleo: dNucleo.nucleo }),
    ...(dNucleo.eixos !== undefined && { eixos: dNucleo.eixos }),
  };
}

/** A assinatura em que a fusão caiu (null quando é uma mistura comum ou o id não fecha). */
export function assinaturaDaFusao(ctx: Ctx, id: string, resolver: Resolver): Assinatura | null {
  const receita = lerIdDaFusao(id);
  const defs = receita?.partes.map(resolver);
  if (!receita || !defs?.every((d): d is DefinicaoHabilidade => !!d)) return null;
  return misturar(ctx, receita, defs).assinatura;
}

/** A memória por catálogo: a mesma receita não se refaz a cada golpe. */
const MEMORIA = new WeakMap<object, Map<string, DefinicaoHabilidade | null>>();

export function definicaoDaFusaoMemo(ctx: Ctx, id: string, resolver: Resolver): DefinicaoHabilidade | null {
  let porId = MEMORIA.get(ctx.conteudo);
  if (!porId) MEMORIA.set(ctx.conteudo, (porId = new Map<string, DefinicaoHabilidade | null>()));
  const pronto = porId.get(id);
  if (pronto !== undefined) return pronto;
  const def = definicaoDaFusao(ctx, id, resolver);
  porId.set(id, def);
  return def;
}
