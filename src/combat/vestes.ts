import { memoria } from './memoria-obra';
import { avancar } from '../progression/desafios-oficios';
import { passosGravados, anelReage, aoRecuar } from './passivas-utilitarias';
import { reagirDefesa } from './passivas-defesa';
import { disparoDaObra, registrarAlma } from './vigia-forja';
import { curaDeApoio, passoGuardiao, repouso, sofrerNaArmadura } from './guardioes';
import { ritmoDaArma } from './obras-cargas';
import { agendar, sinal } from './pulsos-forja';
import { SLOTS_DE_EQUIPAMENTO } from '../modos/modo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { emCombate } from '../progression/buffs';
import { grauDoSelo, obraVestida } from '../progression/vestes';
import { aplicarEfeito, anotarDeslocamento } from './efeitos';
import { empurrar } from './efeitos-instantaneos';
import { construirEfeito, REGISTRO_EFEITOS } from './registro-efeitos';
import { tiroLivre } from './linha-de-tiro';

const distancia = (a: Entidade, b: Entidade) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
function naFrente(j: Entidade, alvo: Entidade) {
  const dir = j.olhando ?? 'S';
  const x = Number(dir.includes('E')) - Number(dir.includes('O'));
  const y = Number(dir.includes('S')) - Number(dir.includes('N'));
  return (alvo.x - j.x) * x + (alvo.y - j.y) * y > 0;
}
function pronto(j: Entidade, id: string, tick: number, ms: number) {
  if ((j.recargasItens?.[id] ?? 0) > tick) return false;
  (j.recargasItens ??= {})[id] = tick + ticksDe(ms);
  return true;
}
function reduzir(j: Entidade, tick: number, tipo: string, ms: number) {
  for (const e of j.efeitos) if (e.tipo === tipo && e.ateTick > tick) e.ateTick = Math.max(tick, e.ateTick - ticksDe(ms));
}

function impacto(s: EstadoJogo, ctx: ContextoSimulacao, ev: Extract<EventoSimulacao,{t:'impacto'}>, out: EventoSimulacao[]) {
  const j = buscarEntidade(s, ev.alvoId);
  const a = buscarEntidade(s, ev.fonteId);
  if (a?.bolsa && j && a !== j && podeFerir(a,j,ctx.modo)) disparoDaObra({s,ctx,out},a,j,ev);
  if (ev.dano>0 && a && (a.guardia?.reserva || j?.guardia?.reserva) && j && a!==j && podeFerir(a,j,ctx.modo)) {
    const dano = ev.danoEfetivo ?? ev.dano;
    for (const e of [a,j]) {
      const m = e.guardia;
      const r = m?.reserva;
      if (!m || !r || r.ate<=s.tick || m.vida!==e.geracao) continue;
      if (e===a ? (r.id===2 || r.id===24) && r.alvo===j.id : r.id===29) {
        m.reserva={...r,valor:Math.min(12,r.valor+Math.ceil(dano/5))};
      }
    }
  }
  if (!j || !vivo(j)) return;
  if (j.bolsa) {
    if (ev.cura>0) curado(j,s.tick);
    if (ev.cura>0 || ev.absorvidoEscudo) curaDeApoio({s,ctx,out},j,ev.cura,!!a?.bolsa && a !== j);
    if (ev.dano>0) sofrerNaArmadura({s,ctx,out},j,ev.danoEfetivo ?? ev.dano);
  }
  if (!a || a === j || !vivo(a) || (!j.bolsa && !a.bolsa) || !podeFerir(a, j, ctx.modo)) return;
  if (ev.dano <= 0 && !ev.absorvidoEscudo) return;
  if (ev.critico && a.bolsa?.equipamento.anel?.itemId.includes('sig_')) anelReage({s,ctx,out},a,j,false);
  const marca = grauDoSelo(a.bolsa?.equipamento.maos?.itemId, 8);
  if (marca && ev.dano > 0) {
    const pct = marca > 1 && distancia(a, j) > 2 ? 7 : 3;
    aplicarEfeito(s, ctx, j, construirEfeito('marcado', { pct, duracaoMs: 2000 }), a, null, out);
  }
  const eq = j.bolsa?.equipamento;
  if (!eq) return;
  if (j.guardia?.couraca || eq.corpo?.itemId.includes('sig_') || eq.arma_secundaria?.itemId.includes('sig_')) reagirDefesa({s,ctx,out},j,a,ev);
  if (ev.absorvidoEscudo && obraVestida(ctx,eq.amuleto)==='F58' && avancar(j,'F58')) {
    const vizinho=s.entidades.find(e=>e!==j && vivo(e) && distancia(j,e)===1 && podeAjudar(j,e,ctx.modo));
    if (vizinho) aplicarEfeito(s,ctx,vizinho,construirEfeito('escudo',{valor:4,duracaoMs:1800}),j,null,out);
  }
  if (ev.absorvidoEscudo && obraVestida(ctx, eq.corpo) === 'F40'
    && !j.efeitos.some(f => f.ateTick > s.tick && REGISTRO_EFEITOS[f.tipo].escudo)
    && pronto(j, 'costura', s.tick, 8000)) {
    sinal(s,out,j,40,[j]);
    if (avancar(j,'F40') && tiroLivre(s,ctx,j,a)) aplicarEfeito(s,ctx,a,construirEfeito('resfriado',{pct:14,duracaoMs:1800}),j,null,out);
    aplicarEfeito(s, ctx, j, construirEfeito('escudo', { valor: Math.max(1, Math.floor(ev.absorvidoEscudo / 2)), duracaoMs: 2000 }), j, null, out);
  }
  const mao = eq.arma_secundaria;
  if (!mao) return;
  if (grauDoSelo(mao.itemId, 1) && !ctx.conteudo.itens.get(mao.itemId)?.arma && pronto(j, 'caco', s.tick, 3000)) {
    aplicarEfeito(s, ctx, a, construirEfeito('resfriado', { pct: 12, duracaoMs: 1100 }), j, null, out);
  }
  if (obraVestida(ctx, mao) === 'F33' && !ev.costas && distancia(j, a) === 1 && naFrente(j, a) && pronto(j, 'moinho', s.tick, 8000)) {
    const { x, y } = a;
    if (empurrar(s, ctx, a, j, 1)) {
      anotarDeslocamento(out, s.tick, a, x, y, j, 'empurrao', ctx);
      sinal(s,out,j,33,[a]);
      if (avancar(j,'F33')) memoria(j).anteparo={f:4,pontos:[{x,y}],ate:s.tick+ticksDe(1000),cargas:1,lenta:false};
    }
  }
}

function curado(j: Entidade, tick: number) {
  const amuleto = j.bolsa?.equipamento.amuleto?.itemId;
  if (grauDoSelo(amuleto, 3)) reduzir(j, tick, 'envenenado', 900);
  if (grauDoSelo(amuleto, 1)) reduzir(j, tick, 'queimando', 750);
}

function passo(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, out: EventoSimulacao[]) {
  const eq = j.bolsa?.equipamento;
  if (!eq) return;
  if (grauDoSelo(eq.pernas?.itemId, 9)) reduzir(j, s.tick, 'sangrando', 300);
  if (obraVestida(ctx,eq.capa)==='F52' && (j.recargasItens?.correio??0)>s.tick && (j.guardia?.chegada??0)<=s.tick) {
    const aliado=s.entidades.find(e=>e!==j && vivo(e) && e.hp<e.hpMax && distancia(j,e)<=1 && podeAjudar(j,e,ctx.modo));
    if (aliado) {
      memoria(j).chegada=s.tick+ticksDe(4000);
      if (avancar(j,'F52')) aplicarEfeito(s,ctx,aliado,construirEfeito('acelerado',{pct:20,duracaoMs:1300}),j,null,out);
    }
  }
  const correio = obraVestida(ctx, eq.capa) === 'F52' && (j.recargasItens?.correio ?? 0) <= s.tick;
  if (correio && s.entidades.some(a => a !== j && !!a.bolsa && vivo(a) && a.hp < a.hpMax && distancia(j, a) <= 4
    && (a.x - j.x) * j.rumoX + (a.y - j.y) * j.rumoY > 0 && podeAjudar(j, a, ctx.modo))) {
    pronto(j, 'correio', s.tick, 500);
    aplicarEfeito(s, ctx, j, construirEfeito('acelerado', { pct: 20, duracaoMs: 1200 }), j, null, out);
  } else if (grauDoSelo(eq.pes?.itemId, 5) && pronto(j, 'corrida', s.tick, 500) && !emCombate(s, ctx, j)) {
    aplicarEfeito(s, ctx, j, construirEfeito('acelerado', { pct: 8, duracaoMs: 750 }), j, null, out, false);
  }
}

function usaForja(e: Entidade) {
  if (!e.bolsa) return false;
  for (const slot of SLOTS_DE_EQUIPAMENTO) {
    const id = e.bolsa.equipamento[slot]?.itemId;
    if (id && (id.includes('sig_') || id.includes('obra_'))) return true;
  }
  return false;
}

/** Só reage a eventos desta etapa do tick. Os efeitos produzidos aqui não podem reativar a própria peça. */
export function reacoesDasVestes(s: EstadoJogo, ctx: ContextoSimulacao, out: EventoSimulacao[], inicio: number) {
  const fim = out.length;
  if ((inicio === fim && s.tick%ticksDe(500)) || !s.entidades.some(usaForja)) return;
  const c = {s,ctx,out};
  repouso(c);
  for (let i = inicio; i < fim; i++) {
    const ev = out[i];
    if (!ev) continue;
    if (ev.t === 'impacto') impacto(s, ctx, ev, out);
    else if (ev.t === 'efeitoResultado' && ev.cura > 0) {
      const j = buscarEntidade(s, ev.alvoId);
      if (j?.bolsa) {
        curado(j,s.tick);
        curaDeApoio(c,j,ev.cura,j.id !== ev.origemId && !!buscarEntidade(s,ev.origemId)?.bolsa);
      }
    } else if (ev.t === 'efeitoAplicado' && ev.tipo === 'enraizado') {
      const a = buscarEntidade(s,ev.alvoId);
      if (a && obraVestida(ctx,a.bolsa?.equipamento.maos) === 'F43') (a.guardia ??= {vida:a.geracao}).raiz = true;
    } else if (ev.t === 'moveu' || ev.t === 'usouItem' || ev.t === 'deslocado') {
      const j = buscarEntidade(s, ev.id);
      if (!j?.bolsa || !vivo(j)) continue;
      if (ev.t === 'moveu') { passosGravados(c,j); passoGuardiao(c,j); ritmoDaArma(j,ctx,1,false); passo(s, ctx, j, out); }
      if (ev.t === 'usouItem' && ev.hp > 0) { curado(j,s.tick); curaDeApoio(c,j,ev.hp,true); }
      if (ev.t !== 'deslocado' || ev.causa !== 'recuo') continue;
      ritmoDaArma(j,ctx,Math.max(Math.abs(ev.paraX-ev.deX),Math.abs(ev.paraY-ev.deY)),true);
      aoRecuar(c,j,{x:ev.deX,y:ev.deY});
      const gelo = grauDoSelo(j.bolsa.equipamento.capa?.itemId, 1);
      if (!gelo || !pronto(j, 'nevasca', s.tick, 3000)) continue;
      out.push({ t: 'poderItem', tick: s.tick, id: j.id, familia: 1, x: j.x, y: j.y, pontos: [{ x: ev.deX, y: ev.deY }] });
      if (gelo > 1) {
        for (const a of s.entidades) {
          if (a === j || Math.max(Math.abs(a.x - ev.deX), Math.abs(a.y - ev.deY)) > 1 || !vivo(a) || !podeFerir(j, a, ctx.modo) || !tiroLivre(s, ctx, j, a)) continue;
          aplicarEfeito(s, ctx, a, construirEfeito('resfriado', { pct: 15, duracaoMs: 1500 }), j, null, out);
        }
      }
    } else if (ev.t === 'morreu' && ev.porId) {
      const j = buscarEntidade(s, ev.porId);
      if (j?.bolsa) registrarAlma(c,j,false);
      if (j?.guardia?.luz?.id===ev.id && obraVestida(ctx,j.bolsa?.equipamento.arma_principal)==='F09' && (j.bolsa?.desafiosForja?.F09??0)>=20) {
        const e=s.entidades.find(a=>a.ia && vivo(a) && a.invisivelAteTick<=s.tick && distancia(j,a)<=5 && podeFerir(j,a,ctx.modo) && tiroLivre(s,ctx,j,a));
        if (e) j.guardia.luz={id:e.id,ate:s.tick+ticksDe(3000)};
      }
      if (j?.bolsa?.equipamento.anel?.itemId.includes('sig_') && vivo(j)) {
        const morto=buscarEntidade(s,ev.id);
        if (morto) anelReage(c,j,morto,true);
      }
      if (j?.bolsa && vivo(j) && ev.x !== undefined && ev.y !== undefined) {
        const obra = obraVestida(ctx, j.bolsa.equipamento.arma_principal);
        if ((obra === 'F13' || obra === 'F29') && pronto(j, obra, s.tick, 8000)) {
          const local = { x: ev.x, y: ev.y };
          const familia = obra === 'F13' ? 6 : 14;
          sinal(s, out, j, obra==='F13'?113:29, [local]);
          agendar(s, j, 0, familia, local, obra === 'F13' ? 1 : 0, 0, { tipo: 'reliquia',obra });
        }
      }
      const grau = grauDoSelo(j?.bolsa?.equipamento.anel?.itemId, 4);
      if (!j || !grau || !vivo(j)) continue;
      out.push({ t: 'poderItem', tick: s.tick, id: j.id, familia: 4, x: ev.x ?? j.x, y: ev.y ?? j.y, pontos: [{ x: j.x, y: j.y }] });
      if (grau > 1) aplicarEfeito(s, ctx, j, construirEfeito('escudo', { valor: 4, duracaoMs: 2500 }), j, null, out);
    }
  }
}
