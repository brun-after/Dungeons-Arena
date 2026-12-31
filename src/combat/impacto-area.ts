import { confirmarEsquiva } from './perfuracao-placas';
import { vizinhosDe } from '../entities/vizinhanca';
import { moldarTerra } from './relevo-temporario';
import { areaVoa } from './entrega/tipos';
// O impacto em área de uma skill (antes dentro de `lancar`, em acao.ts). Marco 49 (21/11/2026, D-194): fica à parte
// para a entrega usá-lo quando a magia chega (o céu que cai e o círculo sob o alvo que sobe), com a mesma regra.

import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { posicaoNoPasso, type Entidade } from '../entities/entidade';
import { raioAreaDaEncarnacao } from './encarnacao-efeitos';
import { alvosDaForma, celulasDaForma, deSuporte, deslocaQuemConjura } from './formas';
import { chebyshev, celulaOcupada } from './geometria';
import { aplicarImpacto, type Impacto } from './golpe';
import type { Habilidade } from './habilidades';
import { espalharEscombros } from './alquimista/escombros';
import { elementoDoCenario, quebrarEm, quebraQuem, restaurarEm } from './quebraveis';
import { saltar } from './saltos';
import { muralhaEm } from './tatica';

/** Fere (ou cura) os alvos da forma da skill a partir de `partida`, mirada em `mira`; devolve os atingidos. `fora` já levou o golpe direto. */
export function impactoEmArea(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, base: Omit<Impacto, 'indice'>, partida: Celula, mira: Celula, saida: EventoSimulacao[], fora?: Entidade): Entidade[] {
  // Marco 24 (D-095): o Mago encarnado em terra alcança +1 de raio nas magias de área.
  // D-125: a investida acerta a trajetória toda, a partir de onde saiu, passando pelas paredes como o dash.
  const atravessa = ctx.balance.movimento.dashAtravessaParedes && deslocaQuemConjura(hab);
  const barreira = atravessa ? (c: Celula) => c.x < 0 || c.y < 0 || c.x >= ctx.fase.largura || c.y >= ctx.fase.altura || !!muralhaEm(estado, c.x, c.y) : undefined;
  const area = raioAreaDaEncarnacao(ctx, ator, hab, estado.tick);
  const celulas = celulasDaForma(area, partida, mira, ctx.fase, barreira);
  const disparoDeArea = !!(hab.estouro ?? hab.precisao);
  // A posição no início da ação não é a origem do disparo. Preserve as
  // células exatas mesmo se o cliente receber vários ticks no mesmo quadro.
  const centradaNoAtor = hab.tipoArea === 'linha' || hab.tipoArea === 'cone' || hab.tipoArea === 'ao_redor';
  const direta = centradaNoAtor && (!hab.entrega || !areaVoa(hab.entrega)) &&
    !/^(armadilha_|campo_|invocar_|forma_|postura_|investida_|recuo_)/.test(hab.id);
  if (direta || disparoDeArea || hab.tags.includes('gerada') || hab.id === 'prisao_terra' || ctx.conteudo.definicoes.get(hab.id)?.interna || hab.tags.includes('ultimate') || hab.id === 'inspirar_fornalha' || hab.id === 'soprar_fornalha' || hab.id === 'salto_do_duende' || hab.id === 'chuva_de_flechas' || hab.id === 'sobrecarga_arcana') {
    // A fração do passo só serve para desenhar. Colisão, mira e dano usam
    // as células inteiras. Uma fase de outra origem conserva seu próprio ponto.
    const visual = direta && ator.x === partida.x && ator.y === partida.y && !ctx.conteudo.definicoes.get(hab.id)?.interna
      ? posicaoNoPasso(ator) : partida;
    saida.push({
      t: 'faseLancada', tick: estado.tick, acaoId: base.acaoId, fonteId: ator.id,
      habilidadeId: hab.id, chave: hab.chave, origem: partida, mira, celulas,
      ...((visual.x !== partida.x || visual.y !== partida.y) && { origemVisual: visual }),
      ...(hab.tags.includes('ultimate') && deslocaQuemConjura(hab) && { destinoConjurador: celulaOcupada(ator) }),
    });
  }
  let atingidos = alvosDaForma(estado, ctx, ator, hab, celulas).filter(e => e !== fora);
  if (hab.formulaDano && ator.controlador === 'ia') {
    for (const e of vizinhosDe(estado, mira.x, mira.y, area.raioArea + 12)) {
      if (e.movimentoClasse?.recuoTick === undefined || atingidos.includes(e) || e === fora) continue;
      confirmarEsquiva(estado, ctx, ator, e, p => celulas.some(c => c.x === p.x && c.y === p.y));
    }
  }
  if (hab.daHorda) {
    atingidos = atingidos.sort((a, b) => chebyshev(celulaOcupada(a), mira) - chebyshev(celulaOcupada(b), mira))
      .slice(0, ctx.balance.necromancia.caster.alvosMax);
  }
  // Marco 26 (D-113): a área quebra os quebráveis que pega.
  const elemento = elementoDoCenario(ctx, hab);
  if (!deSuporte(hab)) quebrarEm(estado, ctx, celulas, ator, saida, elemento);
  else if (elemento === 'sagrado') for (const c of celulas) restaurarEm(estado, c.x, c.y);
  if (elemento === 'terra' && !hab.efeitos.some(ef => ef.tipo === 'muralha_pedra')) {
    moldarTerra(estado, ctx, ator, hab.id, base.acaoId, hab.tipoArea === 'ao_redor' ? partida : mira, hab.raioArea);
  }
  const principal = [...atingidos].sort((a, b) => chebyshev(celulaOcupada(a), mira) - chebyshev(celulaOcupada(b), mira) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];
  atingidos.forEach((e, indice) => {
    aplicarImpacto(estado, ctx, e, { ...base, hab, indice, secundario: e !== principal }, saida);
  });
  if (hab.id === 'explosao' && quebraQuem(estado,ator)) {
    espalharEscombros(estado,ctx,ator,mira,celulas,saida,hab.id);
  }
  // Marco 40 (13/11/2026, D-161): a área que salta (as leituras de estilo) pula do alvo principal para os de fora.
  if (principal && hab.saltos) saltar(estado, ctx, ator, hab, principal, hab.saltos.quantidade, { ...base, hab }, atingidos.map((e) => e.id), saida);
  return atingidos;
}
