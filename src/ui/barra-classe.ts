// Barra e chip de identidade da classe no HUD (marco 22, 23/10/2026, D-089): a fúria do Guerreiro (marco 21) e a Mira
// firme do Arqueiro usam a mesma barra; a encarnação elemental do Mago aparece como chip. Lido do núcleo a cada quadro.

import { encarnacaoDe, restanteEncarnacaoMs, type ElementoEncarnado } from '../combat/encarnacao';
import { sobrecargaDe } from '../combat/sobrecarga';
import { cargasAtivas, DESCARGAS, disparo, GATILHOS, subclasseDe } from '../progression/subclasses';
import { POSTURAS, impulso, emMarcha, posturaAcesa } from '../combat/guerreiro/estado';
import { temFuria, fracaoFuria } from '../combat/furia';
import { fracaoMira } from '../combat/mira';
import { msDe } from '../core/tempo';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import type { EstadoJogo } from '../core/estado';
import { contarInvocacoes, limiteDeInvocacoes } from '../combat/efeitos-fluxo';
import { vivo } from '../entities/entidade';
import { textoDaForma } from './nome-da-forma';
import { textoDaTecnomagia } from './tecnomagia';

export interface BarraClasse {
  tipo: 'furia' | 'mira' | 'sobrecarga' | 'pressao' | 'dominio';
  fracao: number;
  /** Marco 62 (D-225): o elemento que pinta a barra da sobrecarga. */
  elemento?: ElementoEncarnado;
}

function resumoDaPostura(j: Entidade, tick: number) {
  const nome = (a = 'fisico') => a === 'fisico' ? 'Físico' : a === 'psiquico' ? 'Psíquico' : a.charAt(0).toUpperCase() + a.slice(1);
  const g = j.guerreiro;
  const carga = impulso(j,tick);
  // D-254: o elemento e os segundos aparecem enquanto o efeito da postura dura.
  const aceso = posturaAcesa(j, tick) === null ? '' : ' ' + nome(g?.aura) + ' ' + String(Math.ceil(msDe((g?.efeitoAte ?? 0) - tick) / 1000)) + ' s';
  const partes = [(POSTURAS[g?.postura ?? 0]) + aceso, 'Próxima ' + nome(g?.proxima)];
  if (emMarcha(j)) partes.push('Marcha');
  if (carga > 0) partes.push('Impulso ' + String(Math.ceil(carga)) + '/8');
  return partes.join(' · ');
}

export interface IdentidadeClasse {
  estilo?: { texto: string; cheio: boolean; dica: string };
  barra: BarraClasse | null;
  encarnacao: ElementoEncarnado | null;
  /** Ajuste de 24/10/2026 (D-091): segundos que faltam da encarnação. */
  encarnacaoS?: number;
  /** 09/11/2026 (D-143): os mortos de pé do Necromante (os que contam no teto, o teto e os de fora dele). */
  invocacoes?: ContagemInvocacoes | null;
  /** Marco 61 (D-223): o nome da forma do Druida (o animal, a quimera ou a primordial); ausente em forma humana. */
  forma?: string | null;
}

export interface ContagemInvocacoes {
  posse?: string;
  vivas: number;
  limite: number;
  extras: number;
}

export function identidadeDaClasse(ctx: ContextoSimulacao, j: Entidade | undefined, tick: number): IdentidadeClasse {
  if (!j) return { barra: null, encarnacao: null };
  const furia = fracaoFuria(ctx, j, tick);
  const mira = furia === null ? fracaoMira(ctx, j, tick) : null;
  // Marco 62 (13/12/2026, D-225): o Mago encarnado mostra a sobrecarga na barra da classe.
  const el = encarnacaoDe(j);
  const sobre: BarraClasse | null = el ? { tipo: 'sobrecarga', fracao: sobrecargaDe(j) / 100, elemento: el } : null;
  const barra: BarraClasse | null = !j.invocacao && (j.bolsa?.classeId ?? j.classeId) === 'necromante'
    ? { tipo: 'dominio', fracao: (j.dominioMortos?.pontos ?? 50) / 100 }
    : (j.bolsa?.classeId ?? j.classeId) === 'alquimista'
    ? { tipo: 'pressao', fracao: (j.retorta?.pressao ?? 0) / 100 }
    : furia !== null ? { tipo: 'furia', fracao: furia } : mira !== null ? { tipo: 'mira', fracao: mira } : sobre;
  const s = subclasseDe(ctx, j);
  const n = s && vivo(j) ? cargasAtivas(j, s, tick) : 0;
  const estilo = s && s.grau >= 45 ? s.caminho.recurso + ' ' + String(n) + '/' + String(s.max) : '';
  return { barra, ...(estilo && s && { estilo: { texto: estilo, cheio: n === s.max,
    dica: s.estilo.nome + ' · ' + GATILHOS[s.caminho.gatilho] + ' · Descarga em ' + DESCARGAS[disparo(s.estilo.id)] } }), encarnacao: encarnacaoDe(j), encarnacaoS: Math.ceil(restanteEncarnacaoMs(j, tick) / 1000), forma: temFuria(j) ? resumoDaPostura(j, tick) : textoDaTecnomagia(ctx, j, tick) ?? textoDaForma(j, tick) };
}

/** 09/11/2026 (D-143): a contagem de invocações do Necromante, ao lado da vida (null nas outras classes). */
export function invocacoesDoNecromante(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade | undefined): ContagemInvocacoes | null {
  if (!j || j.invocacao || (j.bolsa?.classeId ?? j.classeId) !== 'necromante') return null;
  const vivas = contarInvocacoes(estado, j.id);
  const todas = estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === j.id && !e.invocacao.avatar && !e.invocacao.copiaPostoDe).length;
  const e = j.posseId && estado.entidades.find(x => x.id === j.posseId);
  return { vivas, limite: limiteDeInvocacoes(ctx, j), extras: Math.max(0, todas - vivas),
    ...(e && { posse: `Posse · ${e.nome} · ${e.hp}/${e.hpMax} PV` }) };
}
