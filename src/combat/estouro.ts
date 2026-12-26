// O estouro no fim do voo (26/12/2026, D-251): a skill de projétil com o campo `estouro` fere em área onde ele para, em
// volta do primeiro atingido ou no fim do alcance. O raio é o `raioArea` da skill, com os marcos, os caminhos e o estilo
// dela; o acerto direto e o estouro têm fórmula e efeitos próprios. É a forma do Feixe polar (nucleos.json).

import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo, type Projetil } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Leitor, Objeto } from '../core/validar';
import { atravessavelPorTiro } from '../world/fase';
import { formulaValida } from './dados';
import type { FonteDeDano } from './dano';
import { celulaOcupada } from './geometria';
import type { Habilidade } from './habilidades';
import { impactoEmArea } from './impacto-area';
import { normalizarEfeitos } from './normalizar-efeito';
import type { EfeitoCanonico } from './registro-efeitos';

export interface Estouro {
  formulaDano: string;
  efeitos: EfeitoCanonico[];
  /** Quem levou o golpe direto fica fora do estouro (Feixe polar e armas arremessadas). */
  poupaOPrimeiro?: boolean;
}

export function lerEstouro(l: Leitor, v: unknown): Estouro | undefined {
  if (v === undefined) return undefined;
  const o: Objeto = l.objeto(v, 'estouro');
  const formulaDano = l.texto(o, 'formulaDano');
  if (!formulaValida(formulaDano)) l.erro(`estouro: fórmula inválida: ${formulaDano}`);
  for (const k of Object.keys(o)) if (k !== 'formulaDano' && k !== 'efeitos' && k !== 'poupaOPrimeiro') l.erro(`estouro: campo desconhecido "${k}"`);
  return { formulaDano, poupaOPrimeiro: o.poupaOPrimeiro === undefined ? false : l.booleano(o, 'poupaOPrimeiro'), efeitos: normalizarEfeitos(l.lista(o, 'efeitos'), l) };
}

export function estourarNoFim(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, hab: Habilidade, fonte: FonteDeDano, saida: EventoSimulacao[]): void {
  const dono = buscarEntidade(estado, p.donoId);
  if (!dono || !hab.estouro) return;
  const { formulaDano, efeitos, poupaOPrimeiro } = hab.estouro;
  const primeiro = p.atingidos[0] === undefined ? undefined : buscarEntidade(estado, p.atingidos[0]);
  const fim = { x: Math.round(p.x), y: Math.round(p.y) };
  // Na parede, o estouro acontece na célula livre logo antes dela.
  const onde = primeiro ? celulaOcupada(primeiro) : atravessavelPorTiro(ctx.fase, fim.x, fim.y) ? fim : { x: Math.round(p.x - p.dirX * 0.75), y: Math.round(p.y - p.dirY * 0.75) };
  const area: Habilidade = { ...hab, politicaImpacto: 'area', tipoArea: 'quadrado', formulaDano, efeitos, efeitosDoCombo: efeitos };
  impactoEmArea(estado, ctx, dono, area, { acaoId: p.acaoId, fonte, hab: area }, celulaOcupada(dono), onde, saida, poupaOPrimeiro ? primeiro : undefined);
}
