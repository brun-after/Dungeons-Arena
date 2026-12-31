import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { poderDoEquipamento, poderesEquipamento, type PoderEquipamento } from '../progression/poderes-equipamento';
import { aplicarEfeito, imuneADano } from './efeitos';
import { chebyshev } from './geometria';
import { tiroLivre } from './linha-de-tiro';
import { sinal } from './pulsos-forja';
import { construirEfeito } from './registro-efeitos';

function ativar(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, alvo: Entidade, poder: PoderEquipamento, nivel: number, out: EventoSimulacao[]) {
  const familia = poderesEquipamento[poder].familia;
  if (poder === 'amparo' || poder === 'fonte') {
    let escolhido = j;
    for (const e of s.entidades) {
      if (!e.bolsa || !vivo(e) || e.hp * escolhido.hpMax >= escolhido.hp * e.hpMax || chebyshev(j, e) > 4) continue;
      if (podeAjudar(j, e, ctx.modo) && !podeFerir(j, e, ctx.modo) && tiroLivre(s, ctx, j, e)) escolhido = e;
    }
    if (poder === 'fonte' && escolhido.hp === escolhido.hpMax) return;
    const efeito = poder === 'fonte' ? construirEfeito('cura', { valor: 2 + Math.ceil(nivel / 5) })
      : construirEfeito('escudo', { valor: 4 + Math.ceil(nivel / 3), duracaoMs: 3000 });
    aplicarEfeito(s, ctx, escolhido, efeito, j, null, out);
    sinal(s, out, j, familia, [escolhido]);
    return;
  }

  const gelo = poder === 'geada';
  const atingidos: Entidade[] = [];
  let origem = alvo;
  if (gelo && vivo(alvo) && !imuneADano(alvo, s.tick)) atingidos.push(alvo);
  while (atingidos.length < 3) {
    let proximo: Entidade | undefined;
    let distancia = gelo ? 3 : 2;
    for (const e of s.entidades) {
      if (e === alvo || e === j || !vivo(e) || atingidos.includes(e)) continue;
      const d = chebyshev(origem, e);
      if (d > distancia || (d === distancia && proximo && e.id >= proximo.id)) continue;
      if (!podeFerir(j, e, ctx.modo) || imuneADano(e, s.tick) || !tiroLivre(s, ctx, origem, e, j)) continue;
      distancia = d;
      proximo = e;
    }
    if (!proximo) break;
    atingidos.push(proximo);
    if (gelo) origem = proximo;
  }
  for (const e of atingidos) {
    const efeito = gelo ? construirEfeito('congelado', { duracaoMs: 800 })
      : construirEfeito('dano_direto', { valor: 3 + Math.ceil(nivel / 4) });
    aplicarEfeito(s, ctx, e, efeito, j, null, out);
  }
  sinal(s, out, j, familia, gelo ? atingidos : [alvo, ...atingidos]);
}

/** Um básico com vários alvos ou projéteis só conta uma vez por peça. */
export function acertoDoEquipamento(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, alvo: Entidade, golpe: string, acaoId: number, out: EventoSimulacao[]) {
  const eq = j.bolsa?.equipamento;
  if (!eq) return;
  const mao = golpe !== j.ataqueBasico && golpe === j.armas?.secundario ? 'arma_secundaria' : 'arma_principal';
  for (const slot of [mao, 'corpo', 'amuleto'] as const) {
    const entrada = eq[slot];
    const item = entrada && ctx.conteudo.itens.get(entrada.itemId);
    if (!entrada || !item) continue;
    const poder = poderDoEquipamento(item);
    if (!poder) continue;
    const armas = j.armas ??= { contador: 0, golpes: 0 };
    const poderes = armas.poderes ??= {};
    let carga = poderes[slot];
    if (carga?.invId !== entrada.invId) carga = poderes[slot] = { invId: entrada.invId, acertos: 0, acoes: [] };
    if (carga.acoes.includes(acaoId)) continue;
    carga.acoes.push(acaoId);
    if (carga.acoes.length > 12) carga.acoes.shift();
    if (++carga.acertos < 3) continue;
    carga.acertos = 0;
    ativar(s, ctx, j, alvo, poder, item.nivelMinimo, out);
  }
}
