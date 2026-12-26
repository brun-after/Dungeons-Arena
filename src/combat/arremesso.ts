// "Tudo vira flecha na mão do Arqueiro" (26/12/2026, D-251). Qualquer arma dele ataca de longe: a lâmina, as garras e o
// cajado seguem empunhados e disparam a aura deles, de ponta para o alvo; o tomo dispara o projétil dele em forma de
// flecha. O que já atacava de longe (o arco, a arma de arremesso, o frasco e o núcleo) fica como é. Cada golpe é derivado do golpe da própria arma ao montar o
// conteúdo (`armas.json › arremesso`), com o mesmo dano, os mesmos efeitos e a mesma variação:
// - o golpe em linha (a lança, a maça, o feixe) atravessa quem está no caminho;
// - o golpe em leque (o machado, a onda) se abre em volta de quem ele acerta;
// - o giro do Montante e das garras de osso acontece em volta do alvo, e não de quem atacou;
// - o solo do cajado (e a runa do tomo) se abre onde a aura se crava.
// Os ganchos daqui são chamados pelos projéteis. Puro.

import { buscarEntidade, type EstadoJogo, type Projetil } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Leitor, Objeto } from '../core/validar';
import { celulaOcupada } from './geometria';
import type { DefinicaoHabilidade, Habilidade } from './habilidades';
import { fonteDoProjetil } from './projeteis-variacoes';
import { lancarSolo } from './solos';

/** O que sai da arma: a aura dela, de ponta (a original fica na mão), ou uma flecha (o tomo). */
export const VOOS_DE_ARMA = ['aura', 'flecha'] as const;
export type VooDaArma = (typeof VOOS_DE_ARMA)[number];

/** O que o golpe arremessado guarda da arma de onde veio. */
export interface Arremesso {
  /** O golpe da arma nas mãos das outras classes: o texto, a gravura e o desenho são os dele. */
  de: string;
  voo: VooDaArma;
  /** Esta é a vez do giro (decidido no lançamento). */
  gira?: boolean;
}

interface RegraDeArma { nome: string | null; voo: VooDaArma | null; velocidade: number | null }
export interface RegrasDeArremesso {
  /** A classe em cujas mãos tudo vira flecha. */
  classe: string;
  alcance: number;
  velocidade: number;
  familias: ReadonlyMap<string, RegraDeArma>;
  armas: ReadonlyMap<string, RegraDeArma>;
  /** Preenchido ao montar o conteúdo: o golpe da arma -> o golpe arremessado. */
  porGolpe: Map<string, string>;
}

function lerRegra(l: Leitor, v: unknown, onde: string): RegraDeArma {
  const o: Objeto = l.objeto(v, onde);
  for (const k of Object.keys(o)) if (!['nome', 'voo', 'velocidade'].includes(k)) l.erro(`${onde}: campo desconhecido "${k}"`);
  return {
    nome: o.nome === undefined ? null : l.texto(o, 'nome'),
    voo: o.voo === undefined ? null : l.opcao(o, 'voo', VOOS_DE_ARMA),
    velocidade: o.velocidade === undefined ? null : l.numero(o, 'velocidade', { min: 4, max: 40 }),
  };
}

export function lerArremesso(l: Leitor, v: unknown): RegrasDeArremesso {
  const o = l.objeto(v, 'arremesso');
  const mapa = (campo: string) => new Map(Object.entries(l.objeto(o[campo], `arremesso.${campo}`)).map(([k, x]) => [k, lerRegra(l, x, `arremesso.${campo}.${k}`)] as const));
  return {
    classe: l.texto(o, 'classe'),
    alcance: l.numero(o, 'alcance', { min: 3, max: 12 }),
    velocidade: l.numero(o, 'velocidade', { min: 4, max: 40 }),
    familias: mapa('familias'),
    armas: mapa('armas'),
    porGolpe: new Map(),
  };
}

const doAlvo = (h: Habilidade) => h.efeitos.filter((f) => f.em !== 'conjurador');

/** O golpe da arma, agora arremessado. */
function arremessar(def: DefinicaoHabilidade, id: string, r: RegrasDeArremesso, da: RegraDeArma, voo: VooDaArma): DefinicaoHabilidade {
  const b = def.base;
  // O golpe em volta de quem ataca e o leque viram um estouro em volta de quem levou; ele não leva duas vezes.
  const abre = b.politicaImpacto === 'area' && b.tipoArea !== 'linha';
  const base: Habilidade = {
    ...b,
    id,
    nome: da.nome ?? b.nome,
    politicaImpacto: 'projetil',
    tipoArea: 'nenhuma',
    raioArea: abre ? 1 : 0,
    alcanceCelulas: Math.max(b.alcanceCelulas, r.alcance),
    velocidadeProjetil: da.velocidade ?? (b.velocidadeProjetil > 0 ? b.velocidadeProjetil : r.velocidade),
    perfura: b.perfura || (b.politicaImpacto === 'area' && b.tipoArea === 'linha'),
    arremesso: { de: b.id, voo },
    ...(abre && b.formulaDano && { estouro: { formulaDano: b.formulaDano, efeitos: doAlvo(b), poupaOPrimeiro: true } }),
  };
  return { ...def, base };
}

interface ArmasDoArremesso { armas: ReadonlyMap<string, { familia: string; basico: string }>; familiaDoBasico: Map<string, string>; arremesso: RegrasDeArremesso }

/** Põe no catálogo o golpe arremessado de cada arma que o Arqueiro muda. Devolve os erros. */
export function derivarArremessos(definicoes: Map<string, DefinicaoHabilidade>, { armas, familiaDoBasico, arremesso: r }: ArmasDoArremesso): string[] {
  const erros: string[] = [];
  for (const id of r.armas.keys()) if (!armas.has(id)) erros.push(`armas.json: arremesso de uma arma desconhecida "${id}"`);
  for (const [desenho, arma] of armas) {
    const daFamilia = r.familias.get(arma.familia);
    const daArma = r.armas.get(desenho);
    if (!daFamilia && !daArma) continue;
    const def = definicoes.get(arma.basico);
    if (!def) continue;
    const voo = daArma?.voo ?? daFamilia?.voo;
    if (!voo) { erros.push(`armas.json: falta o voo do arremesso de "${desenho}"`); continue; }
    const id = `arremesso_${arma.basico}`;
    if (definicoes.has(id)) erros.push(`armas.json: "${id}" já existe`);
    definicoes.set(id, arremessar(def, id, r, { nome: daArma?.nome ?? null, voo, velocidade: daArma?.velocidade ?? daFamilia?.velocidade ?? null }, voo));
    r.porGolpe.set(arma.basico, id);
    familiaDoBasico.set(id, arma.familia);
  }
  return erros;
}

/** O golpe desta arma nas mãos desta classe. */
export const golpeNasMaosDe = (r: RegrasDeArremesso, classeId: string | undefined, golpe: string): string =>
  classeId === r.classe ? (r.porGolpe.get(golpe) ?? golpe) : golpe;

/** Marca o projétil com o que ele leva além do dano: o solo que se abre onde parar e a vez do giro. */
export function marcarArremesso(hab: Habilidade, p: Projetil): void {
  if (!hab.arremesso) return;
  if (hab.variacao?.solo) p.planta = true;
  if (hab.arremesso.gira) p.gira = true;
}

/** A arma que gira fere também em volta de quem ela acerta. */
export function habDoArremesso(h: Habilidade | undefined, p: Projetil): Habilidade | undefined {
  if (!p.gira || !h?.formulaDano) return h;
  return { ...h, raioArea: Math.max(1, h.raioArea), estouro: { formulaDano: h.formulaDano, efeitos: doAlvo(h), poupaOPrimeiro: true } };
}

/** A aura do cajado se crava onde parou (no último que acertou ou no fim do voo), e o solo dele se abre ali. */
export function plantarSolo(estado: EstadoJogo, p: Projetil, hab: Habilidade, saida: EventoSimulacao[]): void {
  const dono = buscarEntidade(estado, p.donoId);
  if (!dono) return;
  const ultimo = p.atingidos.at(-1);
  const alvo = ultimo === undefined ? undefined : buscarEntidade(estado, ultimo);
  const onde = alvo ? celulaOcupada(alvo) : { x: Math.round(p.x - p.dirX * 0.5), y: Math.round(p.y - p.dirY * 0.5) };
  lancarSolo(estado, dono, hab, p.acaoId, fonteDoProjetil(estado, p), alvo ?? null, onde, saida);
}

/** O golpe arremessado gira agora? (a cada n golpes, como o giro das outras classes) */
export const comGiroNoAlvo = (h: Habilidade): Habilidade => (h.arremesso ? { ...h, arremesso: { ...h.arremesso, gira: true } } : h);

