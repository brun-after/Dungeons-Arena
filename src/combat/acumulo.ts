// Interações entre efeitos (D-057, D-059). Marco 14 (14/10/2026). Tudo vem de src/data/interacoes.json:
// - acúmulo por tipo: `mais_forte` (o padrão da D-048: maior duração e maior valor), `renova` (recomeça com o
//   novo), `soma` (conta acúmulos e soma o valor) e `ignora` (quem já tem fica como está); marco 48 (20/11/2026,
//   D-193): `camadas` soma o valor até `balance.elementosFerem.camadasMax` camadas e renova a duração (o veneno);
// - transformações: N acúmulos viram outro efeito (resfriado ×3 -> congelado);
// - oposições: aplicar um efeito tira os opostos (queimando tira o frio, e o frio tira o fogo);
// - teto de efeitos por entidade: passando dele, sai o que acaba primeiro;
// - imunidades por preset: o efeito nem entra.
// O dispatcher único (efeitos.ts) chama `registrarEfeitoAtivo` para todo efeito com duração.

import type { ContextoSimulacao } from '../core/contexto';
import { ticksDe } from '../core/tempo';
import { Leitor } from '../core/validar';
import type { EfeitoAtivo, Entidade } from '../entities/entidade';
import type { Sinergia } from './elementos';
import { imunePelaNatureza } from './naturezas';
import { PONTAS_DE_REACAO, type PontaElemental } from '../progression/vinculo';
import { normalizarEfeito, normalizarEfeitos } from './normalizar-efeito';
import { ehTipoEfeito, REGISTRO_EFEITOS, TIPOS_EFEITO, type EfeitoCanonico, type TipoEfeito } from './registro-efeitos';

export const REGRAS_ACUMULO = ['mais_forte', 'renova', 'soma', 'ignora', 'camadas'] as const;
export type RegraAcumulo = (typeof REGRAS_ACUMULO)[number];

export interface Transformacao {
  de: TipoEfeito;
  acumulos: number;
  vira: EfeitoCanonico;
}

export interface Interacoes {
  tetoEfeitos: number;
  acumulo: Readonly<Partial<Record<TipoEfeito, RegraAcumulo>>>;
  transformacoes: readonly Transformacao[];
  oposicoes: readonly { efeito: TipoEfeito; remove: readonly TipoEfeito[] }[];
  sinergias: readonly Sinergia[];
}

export const INTERACOES_VAZIAS: Interacoes = { tetoEfeitos: 99, acumulo: {}, transformacoes: [], oposicoes: [], sinergias: [] };

function tiposDe(l: Leitor, o: Record<string, unknown>, campo: string): TipoEfeito[] {
  return l.listaDeTextos(o, campo).filter((t): t is TipoEfeito => {
    if (ehTipoEfeito(t)) return true;
    l.erro(`${campo}: tipo de efeito desconhecido "${t}"`);
    return false;
  });
}

export function lerInteracoes(json: unknown): { interacoes: Interacoes; erros: string[] } {
  const l = new Leitor('interacoes.json');
  const o = l.objeto(json, 'raiz');
  const acumuloObj = l.objeto(o.acumulo, 'acumulo');
  const acumulo: Partial<Record<TipoEfeito, RegraAcumulo>> = {};
  for (const tipo of Object.keys(acumuloObj)) {
    if (!ehTipoEfeito(tipo)) l.erro(`acumulo: tipo desconhecido "${tipo}"`);
    else acumulo[tipo] = l.opcao(acumuloObj, tipo, REGRAS_ACUMULO);
  }
  const transformacoes = l.lista(o, 'transformacoes').flatMap((t): Transformacao[] => {
    const tt = l.objeto(t, 'transformacao');
    const de = l.texto(tt, 'de');
    const [vira] = normalizarEfeito(tt.vira, l);
    if (!ehTipoEfeito(de) || !vira) {
      l.erro(`transformação inválida ("${de}")`);
      return [];
    }
    return [{ de, acumulos: l.numero(tt, 'acumulos', { min: 2, max: 20, inteiro: true }), vira }];
  });
  const oposicoes = l.lista(o, 'oposicoes').flatMap((x) => {
    const oo = l.objeto(x, 'oposicao');
    const efeito = l.texto(oo, 'efeito');
    if (!ehTipoEfeito(efeito)) {
      l.erro(`oposição: tipo desconhecido "${efeito}"`);
      return [];
    }
    return [{ efeito, remove: tiposDe(l, oo, 'remove') }];
  });
  const sinergias = l.lista(o, 'sinergias').flatMap((x): Sinergia[] => {
    const so = l.objeto(x, 'sinergia');
    const elemento = so.elemento;
    if (typeof elemento !== 'string' || !(PONTAS_DE_REACAO as readonly string[]).includes(elemento)) {
      l.erro(`sinergia: elemento desconhecido "${String(elemento)}"`);
      return [];
    }
    const estado = (k: string) => (so[k] === undefined || so[k] === null ? null : (tiposDe(l, { x: [so[k]] }, 'x')[0] ?? null));
    return [
      {
        id: l.texto(so, 'id'),
        elemento: elemento as PontaElemental,
        sobre: tiposDe(l, so, 'sobre'),
        remove: tiposDe(l, so, 'remove'),
        danoExtraPct: l.numero(so, 'danoExtraPct', { min: 0, max: 500 }),
        aplicar: normalizarEfeitos(l.lista(so, 'aplicar'), l),
        raio: so.raio === undefined ? 0 : l.numero(so, 'raio', { min: 0, max: 6, inteiro: true }),
        soComEstado: estado('soComEstado'),
        curarFonte: so.curarFonte === undefined ? 0 : l.numero(so, 'curarFonte', { min: 0, max: 100, inteiro: true }),
        // Marco 40 (13/11/2026, D-162): os campos das reações da matriz.
        d20Minimo: so.d20Minimo === undefined ? 0 : l.numero(so, 'd20Minimo', { min: 0, max: 20, inteiro: true }),
        roubarPct: so.roubarPct === undefined ? 0 : l.numero(so, 'roubarPct', { min: 0, max: 100 }),
        aliados: so.aliados === undefined ? [] : normalizarEfeitos(l.lista(so, 'aliados'), l),
        soAliados: so.soAliados === undefined ? false : l.booleano(so, 'soAliados'),
        soVizinhos: so.soVizinhos === undefined ? false : l.booleano(so, 'soVizinhos'),
        maxOutros: so.maxOutros === undefined ? 0 : l.numero(so, 'maxOutros', { min: 0, max: 10, inteiro: true }),
        ticar: estado('ticar'),
      },
    ];
  });
  const interacoes: Interacoes = { tetoEfeitos: l.numero(o, 'tetoEfeitos', { min: 1, max: 40, inteiro: true }), acumulo, transformacoes, oposicoes, sinergias };
  return { interacoes, erros: l.erros };
}

export function regraDe(interacoes: Interacoes, tipo: TipoEfeito): RegraAcumulo {
  return interacoes.acumulo[tipo] ?? 'mais_forte';
}

/** O preset da entidade é imune a este tipo de efeito? */
export function imuneAoEfeito(ctx: ContextoSimulacao, alvo: Entidade, tipo: TipoEfeito): boolean {
  // Marco 48 (20/11/2026, D-193): e as imunidades da natureza (o constructo não sangra, o voador não se enraíza).
  return (ctx.conteudo.presets.get(alvo.preset)?.imunidades.includes(tipo) ?? false) || imunePelaNatureza(ctx, alvo, tipo);
}

/**
 * Guarda um efeito com duração na entidade, pelas regras de interação. Devolve o efeito que ficou ativo (ou
 * null quando foi ignorado). `transformar` recebe o efeito em que N acúmulos viram (aplicado pelo dispatcher).
 */
export function registrarEfeitoAtivo(
  ctx: ContextoSimulacao,
  alvo: Entidade,
  ef: EfeitoCanonico,
  origemId: string,
  tick: number,
  transformar: (vira: EfeitoCanonico) => void,
  marcaRunica?: EfeitoAtivo['marcaRunica'],
): EfeitoAtivo | null {
  if (imuneAoEfeito(ctx, alvo, ef.tipo)) return null;
  const interacoes = ctx.conteudo.interacoes;
  const def = REGISTRO_EFEITOS[ef.tipo];
  const ateTick = tick + ticksDe(ef.duracaoMs);
  // Oposições: o novo efeito tira os opostos antes de entrar.
  for (const op of interacoes.oposicoes) {
    if (op.efeito === ef.tipo) alvo.efeitos = alvo.efeitos.filter((f) => !op.remove.includes(f.tipo));
  }
  // Cada círculo tem seu próprio saldo. Ele não renova o dano periódico comum
  // nem transforma outra invocação em um acúmulo com o mesmo autor.
  let ativo = marcaRunica ? null : alvo.efeitos.find((f) => f.tipo === ef.tipo && !f.marcaRunica && f.ateTick > tick
    && (ef.tipo !== 'bonus_dano' || f.ref === ef.ref)) ?? null;
  if (ativo) {
    switch (regraDe(interacoes, ef.tipo)) {
      case 'ignora':
        return null;
      case 'renova':
        ativo.ateTick = ateTick;
        ativo.valor = ef.valor;
        ativo.pct = ef.pct;
        ativo.inicioTick = tick;
        break;
      case 'soma':
        ativo.acumulos += 1;
        ativo.valor += ef.valor;
        ativo.pct = Math.max(ativo.pct, ef.pct);
        if (ateTick > ativo.ateTick) {
          ativo.ateTick = ateTick;
          ativo.inicioTick = tick;
        }
        break;
      case 'camadas': {
        // Cada camada soma o valor dela (a média das camadas, para a mais forte não se perder) até o teto.
        const max = Math.max(1, ctx.balance.elementosFerem.camadasMax[ef.tipo] ?? 1);
        const porCamada = Math.max(ef.valor, Math.round(ativo.valor / Math.max(1, ativo.acumulos)));
        ativo.acumulos = Math.min(max, ativo.acumulos + 1);
        ativo.valor = porCamada * ativo.acumulos;
        ativo.pct = Math.max(ativo.pct, ef.pct);
        ativo.ateTick = Math.max(ativo.ateTick, ateTick);
        break;
      }
      case 'mais_forte':
        if (ateTick > ativo.ateTick) {
          ativo.ateTick = ateTick;
          ativo.inicioTick = tick;
        }
        ativo.valor = Math.max(ativo.valor, ef.valor);
        ativo.pct = Math.max(ativo.pct, ef.pct);
        break;
    }
    if (ef.tipo === 'tocha') {
      if (ef.ref) {
        ativo.ref = ef.ref;
        ativo.magiaTochaAteTick = ateTick;
      }
      ativo.inicioTick = tick;
      ativo.ateTick = ateTick;
    }
    ativo.origemId = origemId;
    if (ef.interno) ativo.interno = { ...ef.interno };
  } else {
    // Expirado e ainda não limpo: sai antes de entrar o novo (uma entrada por tipo).
    alvo.efeitos = alvo.efeitos.filter((f) => f.tipo !== ef.tipo || f.ateTick > tick);
    const intervalo = ticksDe(ctx.balance.efeitos.intervaloPeriodicoMs);
    ativo = {
      ...(marcaRunica && { marcaRunica }),
      tipo: ef.tipo,
      ateTick,
      origemId,
      valor: ef.valor,
      pct: ef.pct,
      proximoTick: def.periodico ? tick + intervalo : 0,
      interno: ef.interno ? { ...ef.interno } : null,
      ref: ef.ref,
      ...(ef.tipo === 'tocha' && ef.ref && { magiaTochaAteTick: ateTick }),
      inicioTick: tick,
      acumulos: 1,
    };
    alvo.efeitos.push(ativo);
    // Teto: passando dele, sai o que acaba primeiro (empate: a ordem do registro, depois o mais antigo).
    const vivos = alvo.efeitos.filter((f) => f.ateTick > tick);
    if (vivos.length > interacoes.tetoEfeitos) {
      const ordem = (t: TipoEfeito) => TIPOS_EFEITO.indexOf(t);
      const sai = vivos
        .filter((f) => f !== ativo)
        .sort((a, b) => a.ateTick - b.ateTick || ordem(a.tipo) - ordem(b.tipo))[0];
      if (sai) alvo.efeitos = alvo.efeitos.filter((f) => f !== sai);
    }
  }
  // Transformações: N acúmulos viram outro efeito (o acumulado sai).
  for (const t of interacoes.transformacoes) {
    if (t.de === ef.tipo && ativo.acumulos >= t.acumulos) {
      alvo.efeitos = alvo.efeitos.filter((f) => f !== ativo);
      transformar(t.vira);
      return null;
    }
  }
  return ativo;
}
