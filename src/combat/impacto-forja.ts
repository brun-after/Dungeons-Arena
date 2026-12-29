import { sinal } from './pulsos-forja';
import { memoria } from './memoria-obra';
import { ticksDe } from '../core/tempo';
import { avancar } from '../progression/desafios-oficios';
import { luvasNoBasico } from './passivas-utilitarias';
import { basicoEspecial } from './especiais-forja';
import { golpeDeApoio } from './guardioes';
import { obraNoImpacto } from './obras-cargas';
import { ressoar } from './ressonancias-forja';
import { marcaNoBasico } from './selos-arma';
import { tiroLivre } from './linha-de-tiro';
import type { Entidade } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { podeFerir } from '../modos/relacao';
import { aplicarEfeito, anotarDeslocamento } from './efeitos';
import { empurrar } from './efeitos-instantaneos';
import { construirEfeito } from './registro-efeitos';
import { vivo } from '../entities/entidade';

/** Executado só nos básicos que ferem. A contagem das mãos segue o básico selecionado em basicoDaVez. */
export function impactoDaForja(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, alvo: Entidade, golpe: string, saida: EventoSimulacao[], dano = 0) {
  const equip = j.bolsa?.equipamento;
  if (!equip) return;
  if (j.guardia?.punhos || equip.maos?.itemId.includes('sig_')) luvasNoBasico({s,ctx,out:saida},j,alvo);
  if (equip.maos?.itemId.includes('obra_') || equip.anel?.itemId.includes('obra_') || equip.amuleto?.itemId.includes('obra_')) golpeDeApoio({s,ctx,out:saida},j,alvo);
  const secundaria = golpe !== j.ataqueBasico && golpe === j.armas?.secundario;
  const inv = secundaria ? equip.arma_secundaria : equip.arma_principal;
  if (!inv || (!inv.itemId.includes('obra_') && !inv.itemId.includes('sig_'))) return;
  const p = ctx.conteudo.itens.get(inv.itemId);
  if (!p?.arma) return;
  const a = j.armas ??= { contador: 0, golpes: 0 };
  const chave = secundaria ? 'marcaSecundaria' : 'marcaPrincipal';
  const anterior = a[chave];
  const mesma = anterior?.item === inv.invId && anterior.peca === inv.itemId;
  const acertos = mesma ? anterior.acertos + 1 : 1;
  a[chave] = { item: inv.invId, peca: inv.itemId, alvo: alvo.id, acertos, x: alvo.x, y: alvo.y };
  if (p.obra === 'F01' && mesma && anterior.alvo !== alvo.id) {
    const outro = buscarEntidade(s, anterior.alvo);
    if (outro && vivo(outro) && podeFerir(j, outro, ctx.modo) && Math.max(Math.abs(j.x - outro.x), Math.abs(j.y - outro.y)) <= 3) {
      const { x, y } = outro;
      const evoluida=avancar(j,'F01');
      sinal(s,saida,j,101,[outro]);
      if (evoluida) memoria(j).anteparo={f:5,pontos:[{x,y},{x:j.x,y:j.y}],ate:s.tick+ticksDe(550),cargas:1,lenta:false};
      if (empurrar(s, ctx, outro, j, 1)) anotarDeslocamento(saida, s.tick, outro, x, y, j, 'empurrao', ctx);
    }
  }
  if (p.obra && p.obra !== 'F01' && p.obra >= 'F21' && p.obra !== 'F22' && p.obra !== 'F26') basicoEspecial({s,ctx,out:saida},j,alvo,p.obra,dano);
  else if (p.obra && p.obra !== 'F01') obraNoImpacto({ s, ctx, j, out: saida }, p.obra, alvo, a[chave], mesma ? anterior : undefined);
  if (!p.inscricoes) return;
  for (const { familia, grau } of p.inscricoes) {
    if (familia >= 4 && familia !== 9) {
      marcaNoBasico(s, ctx, j, alvo, mesma ? anterior : undefined, acertos, { familia, grau }, saida);
      continue;
    }
    const segundo = grau >= 2;
    const efeito = familia === 0 && acertos % 3 === 0 ? construirEfeito('queimando', { valor: segundo ? 3 : 1, duracaoMs: 2500 })
      : familia === 1 ? construirEfeito('resfriado', { pct: 10, duracaoMs: segundo && acertos % 2 === 0 ? 1800 : 900 })
      : familia === 2 ? construirEfeito('eletrizado', { duracaoMs: segundo ? 2500 : 1250 })
      : familia === 3 ? construirEfeito('envenenado', { valor: 1, pct: 10, duracaoMs: segundo ? 3500 : 2000 })
      : familia === 9 ? construirEfeito('sangrando', { valor: segundo && mesma && anterior.alvo === alvo.id && (anterior.x !== alvo.x || anterior.y !== alvo.y) ? 2 : 1, duracaoMs: 2000 })
      : null;
    if (efeito && vivo(alvo)) aplicarEfeito(s, ctx, alvo, efeito, j, null, saida);
    if (grau < 3) continue;
    const terceiro = acertos % 3 === 0;
    if (familia === 9 && terceiro) {
      aplicarEfeito(s, ctx, j, construirEfeito('cura', { valor: grau >= 4 ? 3 : 1 }), j, null, saida);
      continue;
    }
    const onda = familia === 0 && grau >= 4 && acertos % 5 === 0;
    const veneno = familia === 3 && !vivo(alvo);
    if (!onda && !veneno && (!terceiro || familia > 2)) continue;
    const raio = onda ? 3 : 2;
    let limite = onda ? 4 : grau >= 4 && familia === 2 ? 2 : 1;
    for (const e of s.entidades) {
      if (e === alvo || e === j || !vivo(e) || !podeFerir(j, e, ctx.modo)) continue;
      if (Math.max(Math.abs(e.x - alvo.x), Math.abs(e.y - alvo.y)) > raio || !tiroLivre(s, ctx, alvo, e)) continue;
      if (efeito) aplicarEfeito(s, ctx, e, efeito, j, null, saida);
      if (onda) aplicarEfeito(s, ctx, e, construirEfeito('queimando', { duracaoMs: 1600, valor: 2 }), j, null, saida);
      if (familia === 2 || familia === 1) aplicarEfeito(s, ctx, e, construirEfeito('dano_direto', { valor: grau >= 4 ? 4 : 2 }), j, null, saida);
      if (--limite <= 0) break;
    }
  }
  ressoar({s,ctx,out:saida}, j, alvo, p.inscricoes, dano);
}
