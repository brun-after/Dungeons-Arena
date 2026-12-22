import { raioDoPolo, RAIO_IMPLOSAO, RAIO_IMPLOSAO_CACO } from './alcance';
import { aplicarEfeito } from '../efeitos';
import { construirEfeito } from '../registro-efeitos';
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { tiroLivre } from '../linha-de-tiro';
import { capturar, compactar, elo } from './marcos';
import { deslocar, distancia, explosao, ferir, ponto, presa, propriedade, proximos, puxarPeloEter } from './impactos';
import { caminhoFormula } from './oficio';
import { contem, expirarCapturas, idFormula, LIMITE, livre, MAX_CAPTURAS_VISUAIS, par, registrarCaptura,
  type Bomba, type Formula, type Residuo } from './tipos';
import { reagiuDaVia } from './vias';
import { registrarReacao, registrarRumo } from './sequencias';

export function deixarResiduo(s: EstadoJogo, e: Entidade, c: Celula, a: Formula, b?: Formula): Residuo {
  const todos = s.residuos ??= [];
  const local = ponto(c);
  const eter = a === 'eter' || b === 'eter';
  const anterior = todos.find(r => r.donoId === e.id && r.ateTick > s.tick && r.a === a && r.b === b && !r.presa && distancia(local, r) <= 0.5);
  if (anterior) return anterior;
  const r: Residuo = { ...local, donoId: e.id, id: novoId(s), a, ...(b && { b }), desdeTick: s.tick,
    raio: eter ? raioDoPolo({a,...(b && {b})}) : 1.65,
    ateTick: s.tick + ticksDe(eter ? 2250 : 4200) };
  const mesmo = todos.filter(o => o.donoId === e.id && !!o.b === !!b);
  if (a === 'oleo' && !b && caminhoFormula(e, idFormula('oleo'), 2)) {
    const faixa = caminhoFormula(e, idFormula('oleo'), 3);
    if (faixa === 'a') r.raio = 1.25;
    const trecho = mesmo.findLast(o => o.a === a && o.ateTick > s.tick && distancia(local, o) <= o.raio + r.raio);
    if (trecho) {
      r.oleoAnterior = trecho.id;
      trecho.ateTick = r.ateTick;
      r.rumoX = r.x - trecho.x;
      r.rumoY = r.y - trecho.y;
    }
  }
  if (mesmo.length >= (b ? LIMITE.campos : LIMITE.gotas)) {
    if (b) return r;
    if (mesmo[0]) todos.splice(todos.indexOf(mesmo[0]), 1);
  }
  todos.push(r);
  return r;
}

export function ligarOleo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, inicio: Residuo) {
  const refluxo = caminhoFormula(e, idFormula('oleo'), 5) === 'b';
  let trecho = inicio;
  for (let i = 0; i < LIMITE.gotas; i++) {
    if (trecho.inflamou || trecho.ateTick <= s.tick) break;
    trecho.inflamou = true;
    const proximo: Residuo | undefined = s.residuos?.find(r => r.donoId === e.id && !r.b && r.a === 'oleo'
      && (refluxo ? r.id === trecho.oleoAnterior : r.oleoAnterior === trecho.id));
    if (!proximo || !tiroLivre(s, ctx, trecho, proximo)) break;
    trecho = proximo;
  }
}

function deslizar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo) {
  const seguir = caminhoFormula(e, idFormula('oleo'), 4);
  for (const b of s.bombas ?? []) {
    if (b.donoId !== e.id || !livre(b) || (b.controleAte ?? 0) > s.tick || b.faixa === r.id || contem(b, 'oleo')
        || distancia(b, r) > r.raio || !tiroLivre(s, ctx, ponto(b), r)) continue;
    const v = Math.hypot(b.vx, b.vy);
    if (!v) continue;
    const x = r.rumoX ?? 0, y = r.rumoY ?? 0, n = Math.hypot(x, y);
    if (seguir && n && Math.abs(x * b.vx + y * b.vy) < 0.8 * n * v) {
      b.vx = v * x / n;
      b.vy = v * y / n;
    }
    b.chegada = Math.max(b.chegada, s.tick + 12);
    b.faixa = r.id;
  }
}

function interferir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo, b: Bomba, out: EventoSimulacao[]) {
  const perto = proximos(s,ctx,e,r,r.raio);
  switch (b.a) {
    case 'fulminato':
      for (const o of perto) deslocar(s,ctx,o,r,4);
      break;
    case 'mercurio':
    case 'oleo': {
      const hospedeiro = r.presa && buscarEntidade(s,r.presa);
      if (hospedeiro) deslocar(s,ctx,hospedeiro,e,4);
      for (const o of perto) if (o !== hospedeiro) deslocar(s,ctx,o,hospedeiro || r,-3);
      break;
    }
    case 'enxofre':
    case 'cristal':
      for (const o of proximos(s,ctx,e,r,7).slice(0,8)) ferir(s,ctx,e,o,b.a,0.36,out,b,1);
      break;
  }
  r.ateTick = s.tick;
}

export function atingirCampo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, out: EventoSimulacao[]) {
  if (!b.b && b.a === 'resina' && b.ressoou && !b.combo) return;
  const vizinho = s.residuos?.find(r => r.donoId === e.id && r.ateTick > s.tick && par(r,'eter','resina') && distancia(r,b) <= 1.8 && tiroLivre(s,ctx,ponto(b),r));
  if (vizinho && !b.b && !contem(vizinho,b.a)) {
    interferir(s,ctx,e,vizinho,b,out);
    reagiuDaVia(s,ctx,e,out);
    return;
  }
  const primeira = b.combo === 'massa_compacta' ? 'eter' : b.combo === 'nucleo_gravitacional' ? 'resina' :
    b.combo === 'chuva_de_piche' ? 'fulminato' : undefined;
  const antes = s.residuos?.find(r => r.donoId === e.id && r.ateTick > s.tick && !r.b && r.a !== b.a &&
    (primeira ? r.a === primeira && r.id === b.reagente : r.a === 'oleo' && !r.inflamou && r.acendeEm === undefined &&
      contem(b,'fulminato') && distancia(r,b) <= r.raio && tiroLivre(s,ctx,ponto(b),r)));
  const f = antes?.a;
  const a = !b.b && f && (b.combo || f === 'oleo') ? f : b.a;
  const segunda = b.b ?? (a !== b.a ? b.a : undefined);
  // A carga grudada já tem uma gota na vítima. Reaproveite-a para que
  // outro frasco detonado no mesmo passo encontre uma única origem.
  const gota = a === 'resina' && !segunda ? s.residuos?.find(o => o.frascoId === b.id && o.ateTick > s.tick) : undefined;
  const r = gota ?? deixarResiduo(s,e,b,a,segunda);
  if (!s.residuos?.includes(r)) return;
  if (b.fragmento && contem(r,'eter')) {
    r.caco=true;
    r.raio=1.85;
    r.ateTick=Math.min(r.ateTick,s.tick+ticksDe(1100));
  }
  registrarRumo(s,ctx,e,b,r);
  if (b.combo) r.combo = b.combo;
  if (antes && (b.combo || (contem(b,'fulminato') && antes.a === 'oleo'))) {
    if (antes.a === 'oleo' && contem(b,'fulminato')) {
      ligarOleo(s,ctx,e,antes);
    }
    else s.residuos = s.residuos.filter(resto => resto.id !== antes.id);
    if (primeira && b.combo) registrarReacao(s,ctx,e,b.combo,out);
    else if (!b.ressoou) reagiuDaVia(s,ctx,e,out);
  }
  if (r.combo === 'chuva_de_piche') r.raio = 3;
  if (par(r,'oleo','resina')) r.endureceEm ??= s.tick+ticksDe(800);
  if (par(r,'resina','eter')) {
    const host = proximos(s,ctx,e,b,1.6)[0];
    const presa = antes?.presa ?? host?.id;
    if (presa) r.presa = presa;
    if (antes?.detritos) {
      r.detritos = antes.detritos;
      if (antes.choquesDePedra) r.choquesDePedra = antes.choquesDePedra.slice();
    }
    if (r.combo === 'massa_compacta') r.corpos = proximos(s,ctx,e,b,r.raio).slice(0,6).map(o=>o.id);
  }
  if (contem(r,'eter')) capturar(s,ctx,e,r,b,out);
  if (contem(r,'resina') && caminhoFormula(e,idFormula('resina'),5)==='b') {
    const casulo = deixarResiduo(s,e,b,'resina');
    casulo.raio = 2.6;
    casulo.ateTick = s.tick + ticksDe(4200);
  }
  if (!b.fragmento && contem(r,'oleo') && !contem(r,'fulminato')) {
    const faixa = caminhoFormula(e,idFormula('oleo'),3);
    const n = Math.hypot(b.vx,b.vy) || 1;
    const x = b.vx/n, y = b.vy/n;
    if (faixa) for (const i of [1,2]) {
      const d = faixa === 'a' ? i*2 : 1;
      const lado = faixa === 'a' ? 0 : i === 1 ? -1.5 : 1.5;
      const p = ponto({x:r.x+d*x-lado*y,y:r.y+d*y+lado*x});
      if (!tiroLivre(s,ctx,r,p)) continue;
      const trecho = deixarResiduo(s,e,p,'oleo');
      trecho.rumoX = x*d-y*lado; trecho.rumoY = y*d+x*lado;
    }
  }
}
function atrair(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo) {
  // Guardar o ID enquanto o desvio continuar impede que o mesmo tiro reinicie
  // o rastro depois de os 33 ticks da animação passarem.
  let desviados: number[] | undefined;
  function acompanhar(p: Celula & {id:number}, tipo: 'bomba' | 'tiro') {
    if ((desviados?.length ?? 0) >= MAX_CAPTURAS_VISUAIS) return;
    const chave = p.id * 2 + (tipo === 'tiro' ? 1 : 0);
    (desviados ??= []).push(chave);
    if (!r.desviosVisuais?.includes(chave)) registrarCaptura(r,p,s.tick,tipo,p.id);
  }
  for (const b of s.bombas ?? []) {
    if (b.polo !== undefined || b.combo === 'orbita_de_prata' && b.ressoou || (b.controleAte ?? 0) > s.tick) continue;
    if (b.donoId !== e.id || !livre(b) || distancia(b,r)>r.raio || !tiroLivre(s,ctx,ponto(b),r)) continue;
    // Uma carga na borda conserva o prazo de chegada. Renovar o prazo a cada
    // pulso mantinha a Resina eternamente a caminho do centro.
    const d = distancia(b,r);
    const passos = Math.max(1,Math.ceil(d/(.22+.12*(1-d/r.raio))));
    if (b.x !== r.x || b.y !== r.y) acompanhar(b,'bomba');
    b.vx = (r.x-b.x)/passos; b.vy = (r.y-b.y)/passos;
    b.chegada = Math.min(b.chegada,s.tick+passos);
    b.manipulada=true;
  }
  for (const p of s.projeteis) {
    if (p.donoId === e.id || !podeFerir(e,{id:p.donoId,equipe:p.equipeDono},ctx.modo)) continue;
    const d = distancia(p,r);
    if (d<0.5 || d>r.raio || p.habilidadeId.startsWith('ult_') ||
        ctx.conteudo.definicoes.get(p.habilidadeId)?.base.tags.includes('ultimate') ||
        !tiroLivre(s,ctx,ponto(r),ponto(p))) continue;
    const orbita = caminhoFormula(e,idFormula('eter'),4) && d < 2;
    acompanhar(p,'tiro');
    p.dirX = (orbita ? r.y-p.y : r.x-p.x)/d;
    p.dirY = (orbita ? p.x-r.x : r.y-p.y)/d;
  }
  if (desviados) r.desviosVisuais = desviados;
  else delete r.desviosVisuais;
}
function fim(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo, out: EventoSimulacao[]) {
  if (!contem(r,'eter')) return;
  const centro = ponto(r);
  const potencia=r.caco ? .21 : .74 + Math.min(5,r.detritos??0)*.075;
  explosao(s,ctx,e,centro,r,r.caco?RAIO_IMPLOSAO_CACO:RAIO_IMPLOSAO,potencia,out);
  compactar(s,ctx,e,r);
}
// O contato repetido com cola não acumula camadas de gelo nem congela a vítima.
function desacelerar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: Entidade, r: Residuo, out: EventoSimulacao[]) {
  if (o.efeitos.some(f=>f.ateTick>s.tick && (f.tipo==='atolado' || f.tipo==='resfriado' || f.tipo==='sem_movimento'))) return;
  aplicarEfeito(s,ctx,o,construirEfeito('atolado',{duracaoMs:650,pct:30}),{id:e.id,...ponto(r)},null,out);
}

// Cada contato herda apenas a cola e o prazo da gota original. Não cria novos
// campos, frascos, explosões ou polos. O primeiro vínculo de cada alvo prevalece.
function espalharResina(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo, out: EventoSimulacao[]) {
  const vistos = new Set<string>();
  const fontes: Entidade[] = [];
  const aderidos: NonNullable<Residuo['aderidos']> = [];
  function incluir(o: Entidade, de?: string) {
    if (vistos.has(o.id) || !vivo(o) || !podeFerir(e,o,ctx.modo) ||
        o.efeitos.some(f=>f.tipo==='imune_dano' && f.ateTick>s.tick)) return;
    vistos.add(o.id);
    fontes.push(o);
    desacelerar(s,ctx,e,o,r,out);
    if (o.id === r.presa) return;
    aderidos.push({id:o.id,...(de && {de})});
  }
  const host = r.presa && buscarEntidade(s,r.presa);
  if (host) incluir(host);
  for (const a of r.aderidos??[]) {
    const o = buscarEntidade(s,a.id);
    if (o) incluir(o,a.de);
  }
  if (r.escorreAte && !r.presa) for (const o of proximos(s,ctx,e,r,r.raio)) incluir(o);
  // A fila cresce durante a visita, inclusive se toda a fileira já estiver em contato.
  for (const o of fontes) {
    for (const vizinho of proximos(s,ctx,e,o,1.65)) incluir(vizinho,o.id);
  }
  if (aderidos.length) r.aderidos = aderidos;
  else delete r.aderidos;
  for (const a of aderidos) {
    if (!a.de) continue;
    const de = buscarEntidade(s,a.de), alvo = buscarEntidade(s,a.id);
    if (!de || !alvo || !vistos.has(a.de) || distancia(de,alvo)>3 || !tiroLivre(s,ctx,de,alvo)) {
      delete a.de;
    } else if (distancia(de,alvo)>1.65 && (alvo.tracao?.fim??0)<=s.tick) {
      deslocar(s,ctx,alvo,de,-1);
    }
  }
}

function pulsar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo, out: EventoSimulacao[]) {
  const lista = proximos(s,ctx,e,r,r.raio).slice(0,r.caco?3:8);
  const eter=contem(r,'eter');
  // O rastro não pode empurrar a presa para fora do impacto antes de o frasco alcançá-la.
  const lancando=r.trilhaDe!==undefined && s.bombas?.some(b=>(b.origem??b.id)===r.trilhaDe && livre(b) && (b.vx||b.vy));
  for (const o of lista) {
    const duro=r.endureceEm!==undefined && s.tick>=r.endureceEm;
    const ancora=contem(r,'resina') && !contem(r,'oleo') && o.id!==r.presa &&
      caminhoFormula(e,idFormula('resina'),3)==='a' && !o.rumoX && !o.rumoY && !o.caminho.length;
    // Âncora e Verniz prendem uma vez por campo. Depois há uma janela para sair a pé.
    if (duro || ancora) {
      const presos=r.enraizados??=[];
      if (!presos.includes(o.id)) {
        presos.push(o.id);
        propriedade(s,ctx,e,o,{a:'resina',b:'oleo'},r,out);
      }
      if(duro) { desacelerar(s,ctx,e,o,r,out); continue; }
    }
    if (eter && o.id !== r.presa && (o.tracao?.fim??0)<=s.tick) {
      const movido = puxarPeloEter(s,ctx,o,r,r.raio);
      if (movido && r.presa && distancia(o,r)<1.6) {
        const host = buscarEntidade(s,r.presa);
        if (host) ferir(s,ctx,e,host,'eter',0.18,out,undefined,1);
      }
    }
    if (contem(r,'resina') && !contem(r,'oleo') && o.id !== r.presa) {
      desacelerar(s,ctx,e,o,r,out);
      if (!eter && (o.tracao?.fim??0)<=s.tick && (r.presa || r.corpos?.includes(o.id) || r.elo === o.id)) deslocar(s,ctx,o,r,-1);
    }
    if (contem(r,'oleo') && !eter && r.endureceEm===undefined && !r.inflamou && o.arquetipo !== 'boss') {
      const borda = caminhoFormula(e,idFormula('oleo'),5)==='a' && distancia(o,r)>r.raio-0.7;
      const deslizou=r.deslizaram?.includes(o.id) || r.trilhaDe!==undefined &&
        s.residuos?.some(c=>c.trilhaDe===r.trilhaDe && c.deslizaram?.includes(o.id));
      if (!lancando && !borda && !deslizou && deslocar(s,ctx,o,r,1)) (r.deslizaram??=[]).push(o.id);
    }
    // Só o impacto empurra. O fogo remanescente mantém a queimadura.
    if ((r.inflamou || contem(r,'fulminato') && (contem(r,'resina') || contem(r,'oleo'))) &&
        !o.efeitos.some(f=>f.tipo==='queimando' && f.ateTick>s.tick+18)) {
      aplicarEfeito(s,ctx,o,construirEfeito('queimando',{duracaoMs:1500,valor:3}),{id:e.id,...ponto(r)},null,out);
    }
  }
}
export function processarCampos(s: EstadoJogo, ctx: ContextoSimulacao, out: EventoSimulacao[]) {
  if (!s.residuos) return;
  for (const r of [...s.residuos]) {
    const e = buscarEntidade(s,r.donoId);
    if (!e || !vivo(e)) { r.ateTick=s.tick; continue; }
    if (r.ateTick <= s.tick) { fim(s,ctx,e,r,out); continue; }
    expirarCapturas(r,s.tick);
    if (r.presa) {
      const hospedeiro = buscarEntidade(s,r.presa);
      if (hospedeiro && vivo(hospedeiro)) {
        elo(s,ctx,e,r,hospedeiro);
        if (r.combo === 'massa_compacta' && distancia(hospedeiro,r) >= 1) {
          for (const id of r.corpos ?? []) {
            const outro = buscarEntidade(s,id);
            if (outro && outro !== hospedeiro && distancia(outro,hospedeiro) <= r.raio+1 &&
                podeFerir(e,outro,ctx.modo) && tiroLivre(s,ctx,outro,hospedeiro)) deslocar(s,ctx,outro,hospedeiro,-1);
          }
        }
        r.x=hospedeiro.x; r.y=hospedeiro.y;
      }
      else delete r.presa;
    }
    const idade = s.tick - r.desdeTick;
    if (r.acendeEm !== undefined && s.tick>=r.acendeEm) {
      delete r.acendeEm;
      r.inflamou=true;
    }
    if (contem(r,'oleo') && idade%3===0 && (r.endureceEm===undefined || s.tick<r.endureceEm)) deslizar(s,ctx,e,r);
    if (contem(r,'eter') && idade%3===0) {
      if (contem(r,'enxofre') && idade>0 && idade<=36 && idade%12===0) {
        const alvo = presa(s,ctx,e,r);
        if (alvo) {
          const passo={x:r.x+Math.sign(alvo.x-r.x),y:r.y+Math.sign(alvo.y-r.y)};
          if (tiroLivre(s,ctx,r,passo)) { r.x=passo.x; r.y=passo.y; }
        }
      }
      // A explosão inicial pode ter acabado de quebrar objetos. Recolhe também o que entra depois.
      if (idade % 12 === 0) capturar(s,ctx,e,r,undefined,out);
      atrair(s,ctx,e,r);
    }
    if (idade%6===0 && contem(r,'resina') && !contem(r,'oleo') && (r.presa || r.aderidos || r.escorreAte)) {
      espalharResina(s,ctx,e,r,out);
    }
    if (idade%18===0) pulsar(s,ctx,e,r,out);
  }
  s.residuos = s.residuos.filter(r => r.ateTick>s.tick);
  if (!s.residuos.length) delete s.residuos;
}
