// O contrato de um estilo de jogo (23/12/2026, D-237) e o que todos eles usam: escolher o alvo, a melhor skill de agora,
// a cura e o caminho até alguém.

import type { Comando } from '../../core/comandos';
import type { Entidade } from '../../entities/entidade';
import { ritualDoNecromante } from '../bot-duelo';
import type { SkillPronta, Visao } from './visao';

/** O que o robô faz neste tick. O que falta fica como estava. */
export interface Plano {
  alvo?: Entidade | undefined;
  /** O movimento de classe (ou os comandos da retorta, que dividem os mesmos botões). */
  movimento?: Comando | null;
  /** Uma skill ou a ultimate. */
  acao?: Comando | null;
  /** Andar no rumo, ir a uma célula ou parar. */
  passo?: Comando | null;
  /** O básico automático (padrão ligado); o Arqueiro escondido segura o tiro. */
  basico?: boolean;
}

export interface Estilo {
  decidir(v: Visao): Plano;
  /** O que ele ainda faz sem ninguém por perto (o Druida segura a forma). */
  segurar?(v: Visao): Comando | null;
}

/** Abaixo desta fração da vida, a skill de suporte da barra vale a vez. */
const VIDA_PARA_CURA = 0.6;

/** Fica no alvo de agora enquanto ele está ao alcance; senão, o mais perto (empate: o mais ferido). */
export function escolherAlvo(v: Visao, alcance: number): Entidade | undefined {
  const objetivo = v.alvos.find(e => (e.criatura?.vinculo || e.arquetipo === 'boss') && v.celulas(e) <= alcance);
  if (objetivo && (v.placas || v.hostis.length > v.alvos.length)) return objetivo;
  const atual = v.alvos.find((e) => e.id === v.eu.alvoSelecionado);
  if (v.preferir) {
    const preferido = v.alvos.find(e => v.celulas(e) <= alcance && v.preferir?.(e));
    if (preferido && (!atual || !v.preferir(atual) || v.celulas(atual) > alcance)) return preferido;
  }
  if (atual && v.celulas(atual) <= alcance) return atual;
  const perto = v.perto;
  return v.alvos.filter((e) => v.celulas(e) <= Math.max(perto, alcance)).sort((a, b) => a.hp - b.hp)[0] ?? v.alvos[0];
}

/** Das prontas que pegam alguém, a que pega mais gente (empate: a ordem da barra). */
export function melhorSkill(lista: readonly SkillPronta[]): SkillPronta | undefined {
  let melhor: SkillPronta | undefined;
  for (const s of lista) if (s.mira && s.mira.acertos > (melhor?.mira?.acertos ?? 0)) melhor = s;
  return melhor;
}

/** A cura (ou o escudo) da barra com a vida baixa, e os rituais do Necromante quando valem. */
export function suporte(v: Visao): Comando | null {
  const distancia = v.perto;
  for (const id of v.eu.habilidades) {
    const s = v.pronta(id);
    if (!s || v.ofensiva(s.h) || v.ctx.conteudo.druida.porSkill.has(id)) continue;
    const ritual = ritualDoNecromante(v.estado, v.ctx, v.eu, s.h.efeitos.map((e) => e.tipo), distancia);
    if (ritual ?? v.vida() < VIDA_PARA_CURA) return v.usar(s, v.eu.id);
  }
  return null;
}

/** O caminho até a célula de alguém (o robô só o refaz de tempos em tempos). */
export const irAte = (e: Entidade): Comando => ({ t: 'irPara', x: e.x, y: e.y });
