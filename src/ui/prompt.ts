// Prompt de interação contextual (§2.15). Marco 12 (14/10/2026). Só lê o estado, a cada 200 ms: o baú ou a
// loja ao alcance (a mesma escolha de `interagir`, world/interacao.ts) e a saída trancada sob os pés.
// Ajuste de 16/10/2026 (D-067): o lembrete do descanso saiu com o descanso.

import { horaDoMundo } from '../mundo/ciclo';
import { agoraDoMundo } from './hora-do-mundo';
import { lojaFechadaANoite } from '../mundo/vila-noite';
import { apagadaDeAcampamento } from '../mundo/acampamento';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { t, type ChaveTexto } from '../i18n';
import { TIPOS_DO_MUNDO } from '../mundo/objetos-mundo';
import { armadilhaParaDesarmar } from '../world/armadilhas-ocultas';
import { alvoDeInteracao, podeConverterArmadilha, recargaLojaRestante } from '../world/interacao';
import { acabouDeSoltar } from '../world/objetos';
import { destinoDaPorta, esperaNaPorta, naSaidaAberta } from '../world/portas';
import { textoDoChefe } from './chefe-da-fase';
import { textoMontaria } from './montaria-druida';
import { textoTecnomagia } from './tecnomagia';
import { icone } from './icones';
import { niveisDoPortal } from './niveis-portal';

const INTERVALO_MS = 200;

export interface Prompt {
  elemento: HTMLElement;
  atualizar: (estado: EstadoJogo, agoraMs: number) => void;
}

export function criarPrompt(ctx: ContextoSimulacao, idLocal: string, toque: boolean, letraInteragir: () => string,
  acoes: { estado: () => EstadoJogo; interagir: () => void }): Prompt {
  const el = document.createElement('div');
  el.className = 'prompt-interacao';
  el.setAttribute('role', 'status');
  el.hidden = true;
  let ultimo = -Infinity;
  // D-067: no toque, a palavra (o botão de interagir tem o ícone da mão).
  // Marco 26 (D-107): a letra de interagir muda com EWAS no isométrico (o D).
  const tecla = () => (toque ? t('prompt.toque') : letraInteragir());

  const texto = (estado: EstadoJogo): string => {
    const eu = estado.entidades.find((e) => e.id === idLocal);
    if (!eu || eu.morto || eu.interacao) return '';
    const montaria = textoMontaria(estado, ctx, eu, tecla()) || textoTecnomagia(estado, ctx, eu, tecla());
    if (montaria || !eu.bolsa) return montaria;
    // Marco 53 (22/11/2026, D-203): parado sobre o que acabou de soltar, o aviso de que ainda não se recolhe.
    if (estado.objetos.some((x) => x.x === eu.x && x.y === eu.y && acabouDeSoltar(x, eu.id, estado.tick))) return t('prompt.acabouDeSoltar');
    const o = alvoDeInteracao(estado, ctx, eu);
    if (o?.tipo === 'loja' && ctx.fase.exterior && lojaFechadaANoite(ctx, o, horaDoMundo(agoraDoMundo(), ctx.balance.mundo.ciclo).noite)) return t('prompt.lojaFechadaANoite');
    if (o?.tipo === 'loja') {
      return recargaLojaRestante(estado, o.objetoId, eu.id) > 0 ? t('prompt.lojaRecarga') : t('prompt.loja', { tecla: tecla() });
    }
    if (o?.tipo === 'santuario') return t('prompt.santuario', { tecla: tecla() });
    // Marco 29 (D-128): os objetos do Mundo.
    // Marco 30 (D-129): o NPC diz o que faz (o quadro, o banco, o mercado).
    // Marco 38 (D-142): o andarilho chama para conversar.
    const papel = o?.ref?.startsWith('andarilho:') ? 'andarilho' : (o?.ref ?? 'missoes');
    // Marco 44 (15/11/2026, D-178): a fogueira de acampamento apagada pede fogo.
    if (o?.tipo === 'fogueira' && o.protecao) return tecla() + ' · Fogueira e magias do fogo';
    if (o && apagadaDeAcampamento(o, estado.tick) && o.valor !== 0) return `${tecla()} · Recolher a fogueira da noite passada`;
    if (o && apagadaDeAcampamento(o, estado.tick)) return t('prompt.mundo.fogueiraApagada', { tecla: tecla(), qtd: ctx.balance.mundo.acampamento.lenhaPorNoite });
    if (o?.tipo === 'barraca_acampamento') return tecla() + (eu.sono ? ' · Acordar' : ' · Descansar na barraca de ' + (o.nomeInquilino || 'aventureiro'));
    if (o?.tipo === 'portal_temporario' && o.niveisDestino) return t('prompt.mundo.portal_temporario', { tecla: tecla() }) + ' · ' + niveisDoPortal(o.niveisDestino);
    if (o && TIPOS_DO_MUNDO.has(o.tipo)) return t((o.tipo === 'npc' ? `prompt.mundo.npc.${papel}` : `prompt.mundo.${o.tipo}`) as ChaveTexto, { tecla: tecla() });
    if (o?.tipo === 'bau') return t(o.chave ? 'prompt.bauTrancado' : 'prompt.bau', { tecla: tecla() });
    // Marco 18 (D-068): armadilha revelada ao alcance.
    if (!o && armadilhaParaDesarmar(estado, ctx, eu)) return t(podeConverterArmadilha(eu, estado.tick) ? 'prompt.converter' : 'prompt.desarmar', { tecla: tecla() });
    // Marco 24 (D-099): parado na porta de fase, a contagem até sair.
    const espera = esperaNaPorta(estado, ctx, eu);
    if (espera !== null && espera < 1) return t('prompt.esperaPorta', { s: Math.ceil((1 - espera) * (ctx.balance.portas.esperaMs / 1000)) });
    // 08/11/2026 (D-138): os portais pedem o E (o atalho, a saída aberta e a porta de retorno).
    if (destinoDaPorta(ctx.fase.portasInternas, eu.x, eu.y)) return t('prompt.portal', { tecla: tecla() });
    const volta = ctx.fase.portaRetorno;
    if (volta && Math.max(Math.abs(volta.x - eu.x), Math.abs(volta.y - eu.y)) <= 1) return t('prompt.retorno', { tecla: tecla() });
    // Marco 57 (28/11/2026, D-210): no subsolo do Mundo a saída é uma escadaria: anda-se até o fim dela, sem tecla.
    if (!ctx.fase.escadarias && naSaidaAberta(estado, ctx, eu)) return t('prompt.saida', { tecla: tecla() });
    const s = ctx.fase.portaSaida;
    if (s && s.x === eu.x && s.y === eu.y && s.tranca !== 'livre' && !estado.saidaAberta) {
      return s.tranca === 'chave' ? t('prompt.saidaChave') : (textoDoChefe(estado, ctx, 'prompt') || t('prompt.saidaBoss'));
    }
    const ambiente = ctx.fase.ambientes?.find((a) => (a.x - eu.x) ** 2 + (a.y - eu.y) ** 2 <= a.raio ** 2);
    return ambiente ? t(`prompt.${ambiente.tipo}`) : '';
  };

  return {
    elemento: el,
    atualizar: (estado, agoraMs) => {
      if (agoraMs - ultimo < INTERVALO_MS) return;
      ultimo = agoraMs;
      const novo = texto(estado);
      el.hidden = novo === '';
      if (el.dataset.texto === novo) return;
      el.dataset.texto = novo;
      // Marco 53 (22/11/2026, D-203): a tecla vira um selo destacado à esquerda do pergaminho (antes, só texto).
      const k = tecla();
      if (toque && (novo.startsWith(`${k}: `) || novo.startsWith(`${k} · `))) {
        // A mesma ação do botão da mão. Avisos sem ação deixam o toque passar para o mapa.
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.append(icone('interagir'), novo.slice(k.length + 2).trim());
        botao.addEventListener('click', () => {
          if (texto(acoes.estado()) === novo) acoes.interagir();
        });
        el.replaceChildren(botao);
      } else if (novo.startsWith(`${k}: `)) {
        const selo = document.createElement('kbd');
        selo.className = 'tecla-prompt';
        selo.textContent = k;
        const resto = document.createElement('span');
        resto.textContent = novo.slice(k.length + 2);
        el.replaceChildren(selo, resto);
      } else el.textContent = novo;
    },
  };
}
