// As ações manuais só são consumidas pelo próximo uso compatível. O preparo, por si só,
// nunca ativa uma variante. Os identificadores internos são os das antigas vias dos saves.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../../entities/entidade';
import { marcoDe } from '../../progression/dominio';
import { subclasseDe, type Especializacao, type Poder } from '../../progression/subclasses';
import type { EstadoTecnica } from '../../progression/tecnicas';
import { atravessavelPorTiro } from '../../world/fase';
import { ehBasico } from '../basico';
import { linhaAte } from '../efeitos-instantaneos';
import { deSuporte } from '../formas';
import { chebyshev } from '../geometria';
import type { Habilidade } from '../habilidades';
import { habilidadeDoAtor } from '../perfil';
import { quebravelEm } from '../quebraveis';
import { aplicar, carregar, escudo, type Uso } from '../subclasses';
import { muralhaEm } from '../tatica';
import { criarBomba } from './bombas';
import { deixarResiduo } from './campos';
import { aplicarMutacao, beber, imbuir } from './corpo';
import { aplicarFormula, ferir } from './impactos';
import { formulaDe, idFormula, livre, retorta, type Bomba, type Formula, type Uso as UsoDaFormula } from './tipos';
import { adiante, amigos, empurrarDaVia, estilhacos, fenda, hostis, miraMovel, ponto, presa, processarCampoDaVia,
  proteger, saltar, vapor, visivel } from './vias-campo';
import { consumirDupla, dados, dupla, memoriaDaVia, type EstadoDaVia } from './vias-estado';

function uso(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[], acaoId = novoId(estado)): Uso {
  return { estado, ctx, e, saida, acaoId };
}

function residuo(u: Uso, centro: Celula, raio: number, mover = false) {
  return u.estado.residuos?.filter(r => r.donoId === u.e.id && r.ateTick > u.estado.tick &&
    (!mover || !r.movido) && chebyshev(r, centro) <= raio && visivel(u, centro, r))
    .sort((a, b) => chebyshev(a, centro) - chebyshev(b, centro) || a.id - b.id)[0];
}

function consumirGota(u: Uso, r: { id: number }) {
  u.estado.residuos = u.estado.residuos?.filter(g => g.id !== r.id) ?? [];
}

function cura(u: Uso, alvo: Entidade) {
  const pct = marcoDe(u.ctx, u.e, 'curaPerdidaPct');
  const valor = Math.ceil((alvo.hpMax - alvo.hp) * pct / 100);
  if (valor > 0) aplicar(u, alvo, 'cura', 0, 0, valor);
}

function descarga(u: Uso, t: EstadoTecnica, poderes: Poder[], mira: Celula) {
  const { e, estado, ctx } = u;
  const v = dados(t);
  const tem = (p: Poder) => poderes.includes(p);
  const alvo = amigos(u, mira, 0)[0] ?? e;
  if (tem('fenda')) {
    const fim = v.ultimaColisao ? adiante(e, v.ultimaColisao, 5) : mira;
    const n = Math.ceil(chebyshev(e, fim) * (1 + marcoDe(ctx,e,'passagemPct') / 100));
    const longe = adiante(e, fim, n + (v.cascalho ?? 0));
    fenda(u, e, longe, tem('detritos'));
    delete v.cascalho;
    if (tem('retorno')) fenda(u, longe, e);
  }
  if (tem('casca')) {
    proteger(u, v, e, { onda: tem('protecao') });
    if (tem('chamariz')) {
      const a = hostis(u,e,4).find(o => o.controlador === 'ia' && o.arquetipo !== 'boss');
      if (a) empurrarDaVia(u,e,a,true);
    }
  }
  if (tem('protetor')) {
    escudo(u, alvo, 8, 4000);
    if (tem('guarda')) proteger(u,v,alvo,{ acompanhar: alvo.id, devolver: tem('contraAtaque') });
  }
  if (tem('concentrar')) {
    const r = residuo(u,mira,6) ?? residuo(u,e,6);
    const a = r?.a ?? v.ultimo ?? formulaDe(e.habilidades[0] ?? '');
    if (a) {
      if (r) consumirGota(u, r);
      const gota = deixarResiduo(estado, e, ponto(mira), a, r?.b);
      gota.ateTick += Math.round((gota.ateTick - estado.tick) * marcoDe(ctx,e,'liberarPct') / 100);
      const o = hostis(u,mira,1)[0];
      if (tem('recuperar')) {
        v.carga = { ...ponto(mira), a, ...(r?.b && { b:r.b }), ate: gota.ateTick, alvo: o?.id ?? '', saida: tem('evaporar') };
      }
    }
  }
  if (tem('corredor')) vapor(u,t,e,chebyshev(e,mira) ? mira : miraMovel(e),{ desvia: tem('desviar'), repele: tem('sopro') });
}

function cobertura(u: Uso, p: Celula) {
  return !atravessavelPorTiro(u.ctx.fase,p.x,p.y) || !!muralhaEm(u.estado,p.x,p.y) || !!quebravelEm(u.estado,p.x,p.y);
}

function marcar(v: EstadoDaVia, p: Celula) {
  const marcas = v.marcas ??= [];
  if (marcas.length < 8 && !marcas.some(m => !chebyshev(m,p))) marcas.push(ponto(p));
}

function solvente(u: Uso, mira: Celula) {
  const gota = residuo(u,mira,3,true) ?? residuo(u,u.e,2,true);
  if (!gota) return;
  Object.assign(gota,ponto(mira));
  delete gota.presa;
  gota.movido = true;
}

function varianteDaVia(u: Uso, t: EstadoTecnica, h: Habilidade, mira: Celula, variante: string) {
  const { e } = u;
  const v = dados(t);
  switch (variante) {
    case 'prismatico':
      if (deSuporte(h) || !h.formulaDano && !formulaDe(h.id)) estilhacos(u,e,mira);
      else if (formulaDe(h.id)) v.dorsal = -1;
      break;
    case 'hermetico': proteger(u,v,e); break;
    case 'artifice': {
      const alvo = amigos(u,mira,0)[0] ?? e;
      proteger(u,v,alvo,{ acompanhar: alvo.id });
      break;
    }
    case 'condensador': solvente(u,mira); break;
    case 'andarilho_de_prata': vapor(u,t,e,chebyshev(e,mira) ? mira : miraMovel(e), { desvia: true }); break;
  }
}

export function lancamentoDaVia(u: Uso, t: EstadoTecnica, h: Habilidade, poderes: Poder[], mira: Celula, variante?: string) {
  const { e, estado } = u;
  const v = dados(t);
  if (poderes.length) descarga(u,t,poderes,mira);
  if (variante) varianteDaVia(u,t,h,mira,variante);
  if (t.id === 'prismatico' && cobertura(u, mira)) v.cascalho = 1;
  if (ehBasico(e,h.id)) {
    if (dupla(t,estado.tick,'Sapador')) sapador(u,t,mira);
    return;
  }
  if (formulaDe(h.id) || h.tags.includes('ultimate')) return;
  if (dupla(t,estado.tick,'Fratura Dirigida')) marcar(v,mira);
  if (t.id === 'condensador') {
    const r = residuo(u,mira,1);
    const o = hostis(u,mira,1)[0];
    if (r && o) {
      consumirGota(u,r);
      aplicarFormula(estado,u.ctx,e,o,r.a,r.b,u.saida);
      reagiuDaVia(estado,u.ctx,e,u.saida);
    }
  }
}

export function impactoDaVia(u: Uso, alvo: Entidade, h: Habilidade, variante?: string) {
  const t = u.e.tecnica;
  if (!t) return;
  const v = dados(t);
  if (t.id === 'artifice' && ehBasico(u.e,h.id)) v.alvo = alvo.id;
  if (t.id === 'andarilho_de_prata' && (v.movimento || u.e.direcao !== 'parado')) {
    const s = subclasseDe(u.ctx,u.e);
    if (s?.estilo.id === t.id) carregar(u,s);
    delete v.movimento;
  }
  if (h.tags.includes('reacao_retorta')) return;
  if (variante === 'prismatico' && v.acaoDorsal !== u.acaoId) {
    v.acaoDorsal = u.acaoId;
    estilhacos(u,u.e,alvo);
  }
  if (dupla(t,u.estado.tick,'Fratura Dirigida') && !ehBasico(u.e,h.id) && !formulaDe(h.id) && !h.tags.includes('ultimate')) marcar(v, alvo);
}

function assistido(u: Uso, alvo: Entidade, a: Formula, b?: Formula) {
  if (!visivel(u,u.e,alvo)) return;
  ferir(u.estado,u.ctx,u.e,alvo,a,1,u.saida);
  aplicarFormula(u.estado,u.ctx,u.e,alvo,a,b,u.saida);
  acertoImbuidoDaVia(u.estado,u.ctx,u.e,u.saida);
}

export function acertoImbuidoDaVia(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]) {
  const s = subclasseDe(ctx,e);
  if (s?.estilo.id === 'artifice') carregar(uso(estado,ctx,e,saida),s);
}

export function reagiuDaVia(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]) {
  const s = subclasseDe(ctx,e);
  if (s?.estilo.id === 'condensador') carregar(uso(estado,ctx,e,saida),s);
}

function criarMina(u: Uso, p: Celula) {
  const b = criarBomba(u.estado,u.ctx,u.e,'fulminato',undefined,p);
  if (!b) return;
  Object.assign(b,ponto(p));
  b.mina = true;
  b.fixada = true;
  b.vx = b.vy = 0;
  b.chegada = u.estado.tick;
  b.ateTick = u.estado.tick + ticksDe(8000);
}

function sapador(u: Uso, t: EstadoTecnica, mira: Celula) {
  const intercepta = linhaAte(ponto(u.e),ponto(mira)).find(p => cobertura(u,p));
  criarMina(u,intercepta ?? mira);
  consumirDupla(t);
}

export function armarHibrida(u: Uso, t: EstadoTecnica, nome: string) {
  const v = dados(t);
  delete v.opcao;
  delete v.marcas;
  delete v.antidoto;
  delete v.corpo;
  if (nome === 'Salto de Mina' && !u.estado.bombas?.some(b => b.donoId === u.e.id && !b.detonar)) criarMina(u, u.e);
  if (nome === 'Antídoto Reverso') {
    const ef = u.e.efeitos.find(f => f.ateTick > u.estado.tick && u.ctx.balance.tatica.removiveis.includes(f.tipo));
    if (ef) {
      aplicar(u,u.e,'purificar',0);
      v.antidoto = ef.tipo === 'queimando' ? 'fulminato' : ef.tipo === 'envenenado' ? 'enxofre' : 'resina';
    }
  }
}

function bebidaDaVia(u: Uso, s: Especializacao, t: EstadoTecnica, a: Formula, b?: Formula) {
  const { estado,ctx,e,saida } = u;
  const r = retorta(e);
  const v = dados(t);
  if (dupla(t,estado.tick,'Carne de Cerco')) v.corpo = true;
  if (dupla(t,estado.tick,'Simbiose')) {
    const amigo = amigos(u,e,6).find(o => o.id === e.alvoSelecionado) ?? e;
    escudo(u,amigo,8,4000);
    proteger(u,v,amigo,{ acompanhar: amigo.id });
    consumirDupla(t);
  }
  if (t.id !== 'hermetico') return false;
  if (!r.mutacoes?.some(m => m.ateTick > estado.tick)) {
    escudo(u,e,8,4000);
    cura(u,e);
    if (marcoDe(ctx,e,'veuAliados')) for (const aliado of amigos(u,e,2)) if (aliado !== e) cura(u,aliado);
  }
  carregar(u,s);
  if (t.ate <= estado.tick) return false;
  t.ate = estado.tick;
  const barra = e.bolsa?.barra.slice(0,2) ?? e.habilidades.slice(0,2);
  r.mutacoes = b ? [] : (r.mutacoes ?? []).filter(m => m.ateTick > estado.tick && !m.b && m.a !== a && barra.includes(idFormula(m.a))).slice(-1);
  beber(estado,ctx,e,a,undefined,saida);
  if (b) aplicarMutacao(estado,ctx,e,b,undefined,saida);
  return true;
}

// true significa que a técnica substituiu a entrega normal da fórmula.
export function usoDaVia(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: Formula, b: Formula | undefined,
  mira: Celula, aliado: Entidade | undefined, bebida: boolean, saida: EventoSimulacao[], limite?: UsoDaFormula['limiteBombas']) {
  const s = subclasseDe(ctx,e);
  if (!s) return false;
  const t = memoriaDaVia(e,s.estilo.id);
  const u = uso(estado,ctx,e,saida);
  const v = dados(t);
  // A primeira fórmula já passou pelo lançamento comum. A segunda pode ser a única
  // que recebeu a variante, mas duas variantes iguais continuam sendo uma entrega.
  const variantes = e.bolsa?.variantes;
  if (b && s.grau >= 65 && variantes?.[idFormula(b)] === t.id && variantes[idFormula(a)] !== t.id) {
    const h = habilidadeDoAtor(ctx,e,idFormula(b),estado.tick);
    if (h) varianteDaVia(u,t,h,mira,t.id);
  }
  if (v.dorsal === -1 && (aliado || bebida)) {
    estilhacos(u,e,aliado ?? e);
    delete v.dorsal;
  }
  if (bebida) return bebidaDaVia(u,s,t,a,b);
  const alvo = presa(u,mira,aliado?.alvoSelecionado ?? v.alvo ?? e.alvoSelecionado);
  v.ultimo = b ?? a;
  if (b && dupla(t,estado.tick,'Ampola Bipartida')) {
    if (aliado) imbuir(estado,ctx,e,aliado,a,undefined);
    else if (alvo) assistido(u,alvo,a);
    if (alvo || !aliado) criarBomba(estado,ctx,e,b,undefined,alvo ?? mira,limite);
    consumirDupla(t);
    return true;
  }
  if (t.id === 'artifice' && t.ate > estado.tick) {
    t.ate = estado.tick;
    if (aliado) {
      const outro = amigos(u,aliado,4 + Math.floor(marcoDe(ctx,e,'aliadosNoCirculoPct') / 10)).find(o => o !== e && o !== aliado);
      if (outro) imbuir(estado,ctx,e,outro,a,b);
    } else if (alvo) assistido(u,alvo,a,b);
  }
  if (aliado) return false;
  if (dupla(t,estado.tick,'Antídoto Reverso')) {
    const f = v.antidoto ?? e.retorta?.mutacoes?.find(m => m.ateTick > estado.tick)?.a ?? a;
    if (alvo) aplicarFormula(estado,ctx,e,alvo,f,undefined,saida);
    else deixarResiduo(estado,e,mira,f);
    consumirDupla(t);
  }
  return false;
}

export function armarBombaDaVia(e: Entidade, b: Bomba) {
  const t = e.tecnica;
  if (!t?.retorta) return;
  const v = t.retorta;
  if (v.dorsal === -1) v.dorsal = b.id;
  if (t.id === 'condensador' && t.ate > b.desdeTick && b.b) {
    b.sequencia = true;
    t.ate = b.desdeTick;
  }
  if (t.id === 'prismatico' && t.ate > b.desdeTick) {
    v.armou = b.id;
    t.ate = b.desdeTick;
  }
  if (dupla(t,b.desdeTick,'Fratura Dirigida')) {
    v.fratura = b.id;
    consumirDupla(t);
  }
}

function fraturar(u: Uso, v: EstadoDaVia, p: Celula) {
  const marcas = v.marcas ?? [];
  const atingidos = new Set<string>();
  let ultimo = ponto(p);
  if (!marcas.length) fenda(u,u.e,p);
  while (marcas.length) {
    const prox = marcas.sort((a,b) => chebyshev(a,ultimo) - chebyshev(b,ultimo)).shift();
    if (!prox || !visivel(u,ultimo,prox)) break;
    fenda(u,ultimo,prox,false,atingidos);
    ultimo = prox;
  }
  delete v.fratura;
  delete v.marcas;
}

export function colisaoDaVia(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, saida: EventoSimulacao[]) {
  const s = subclasseDe(ctx,e);
  if (!s || b.donoId !== e.id) return;
  const u = uso(estado,ctx,e,saida,b.id);
  const v = dados(memoriaDaVia(e,s.estilo.id));
  const local = ponto(b);
  if (s.estilo.id === 'prismatico') {
    v.ultimaColisao = local;
    carregar(u,s);
  }
  if (v.armou === b.id) {
    delete v.armou;
    estilhacos(u,e,local);
  }
  if (v.dorsal === b.id) {
    delete v.dorsal;
    estilhacos(u,e,local);
  }
  if (v.fratura === b.id) fraturar(u,v,local);
  if (s.estilo.id === 'condensador' && !b.fragmento) {
    const gotas = v.gotas ??= [];
    if (gotas.includes(b.id)) return;
    gotas.push(b.id);
    if (gotas.length > 8) gotas.shift();
    deixarResiduo(estado,e,local,b.a,b.b);
  }
}

export function direcaoDaVia(e: Entidade, tick: number): 1 | -1 {
  return e.tecnica?.id === 'andarilho_de_prata' && e.tecnica.ate > tick ? -1 : 1;
}

export function propulsaoDaVia(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, origem: Celula, saida: EventoSimulacao[]) {
  const s = subclasseDe(ctx,e);
  if (!s) return;
  const t = memoriaDaVia(e,s.estilo.id);
  const u = uso(estado,ctx,e,saida);
  const v = dados(t);
  // A Propulsão inicia agora. A esteira acompanha a passagem real do corpo nos passos seguintes.
  const m = e.movimentoClasse?.modo;
  const destino = m?.tipo === 'tirolesa' ? { x:origem.x+(m.rumoX ?? 0), y:origem.y+(m.rumoY ?? 0) } : e;
  const jato = adiante(destino,origem,chebyshev(destino,origem)+4);
  const noJato = (p: Celula) => {
    const x = p.x-origem.x, y = p.y-origem.y;
    return chebyshev(origem,p) <= 4 && x*(jato.x-origem.x)+y*(jato.y-origem.y) >= Math.hypot(x,y)*Math.hypot(jato.x-origem.x,jato.y-origem.y)*0.7;
  };
  if (t.id === 'andarilho_de_prata') {
    v.movimento = true;
    vapor(u,t,origem,e);
    if (t.ate > estado.tick) {
      t.ate = estado.tick;
      for (const a of hostis(u,origem,4).filter(noJato)) empurrarDaVia(u,origem,a);
      for (const b of estado.bombas ?? []) if (b.donoId === e.id && livre(b) && noJato(b)) {
        const n = Math.hypot(jato.x-origem.x,jato.y-origem.y) || 1;
        b.vx = 0.36 * (jato.x-origem.x) / n;
        b.vy = 0.36 * (jato.y-origem.y) / n;
        b.chegada = estado.tick + 26;
        b.manipulada = true;
      }
    }
  }
  if (dupla(t,estado.tick,'Turbina de Escolta')) {
    vapor(u,t,origem,e,{ escolta:true });
    consumirDupla(t);
  }
  if (dupla(t,estado.tick,'Exalação')) {
    const m = e.retorta?.mutacoes?.find(x => x.ateTick > estado.tick);
    if (m) {
      vapor(u,t,origem,e,{ formula:m.a,...(m.b && {outra:m.b}) });
      consumirDupla(t);
    }
  }
  if (dupla(t,estado.tick,'Destilação a Vapor')) {
    const r = estado.residuos?.find(g => g.donoId === e.id && g.ateTick > estado.tick && noJato(g) && visivel(u,origem,g));
    const f = r?.a ?? v.ultimo;
    if (r) consumirGota(u,r);
    for (const a of hostis(u,origem,4).filter(noJato).slice(0,6)) {
      if (f) aplicarFormula(estado,ctx,e,a,f,r?.b,saida);
      else empurrarDaVia(u,origem,a);
    }
    consumirDupla(t);
  }
}

export function detonacaoDaVia(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]) {
  const t = e.tecnica;
  if (!t || !dupla(t,estado.tick,'Salto de Mina')) return;
  const u = uso(estado,ctx,e,saida);
  const alvo = presa(u,e,e.alvoSelecionado);
  saltar(u, alvo ? adiante(e,alvo,4) : miraMovel(e));
  consumirDupla(t);
}

export function processarVia(u: Uso, t: EstadoTecnica, s: Especializacao) {
  const v = dados(t);
  const { estado,ctx,e,saida } = u;
  processarCampoDaVia(u,v);
  if (v.carga) {
    const c = v.carga;
    const alvo = c.alvo ? buscarEntidade(estado,c.alvo) : hostis(u,c,1)[0];
    if (c.ate <= estado.tick) delete v.carga;
    else if (alvo && (chebyshev(alvo,c) > 1) === c.saida && hostis(u,c,6).includes(alvo)) {
      delete v.carga;
      aplicarFormula(estado,ctx,e,alvo,c.a,c.b,saida);
      const bonus = marcoDe(ctx,e,'escudoLiberarPct');
      if (bonus) escudo(u,e,8 * (1 + bonus/100),4000);
    }
  }
  if (t.id === 'andarilho_de_prata' && (!v.posicao || chebyshev(e,v.posicao))) {
    if (v.posicao) v.movimento = true;
    v.posicao = ponto(e);
  }
  if ((t.id === 'hermetico' || v.corpo) && e.retorta?.mutacoes?.some(m => m.ateTick > estado.tick)) {
    const a = hostis(u,e,1)[0];
    if (!a) { delete v.contato; return; }
    if (a.id !== v.contato && t.id === 'hermetico') carregar({ ...u, acaoId:novoId(estado) },s);
    v.contato = a.id;
    if (v.corpo && dupla(t,estado.tick,'Carne de Cerco')) {
      estilhacos(u,e,a);
      consumirDupla(t);
      delete v.corpo;
    }
  } else delete v.contato;
}

export function fimDaVia(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, mira: Celula, a: Formula, b: Formula, saida: EventoSimulacao[]) {
  const s = subclasseDe(ctx,e);
  if (!s || s.grau < 85) return;
  const t = memoriaDaVia(e,s.estilo.id);
  const v = dados(t);
  const u = uso(estado,ctx,e,saida);
  const borda = adiante(mira,e,4);
  switch (t.id) {
    case 'prismatico': fenda(u,e,mira,true); estilhacos(u,e,mira); break;
    case 'hermetico': proteger(u,v,e,{ acompanhar:e.id,onda:true }); break;
    case 'artifice': v.abrigo = { ...borda, ate: estado.tick + ticksDe(4000) }; break;
    case 'condensador':
      deixarResiduo(estado,e,{ x:Math.round(mira.x)-1, y:Math.round(mira.y) },a);
      deixarResiduo(estado,e,{ x:Math.round(mira.x)+1, y:Math.round(mira.y) },b);
      break;
    case 'andarilho_de_prata':
      vapor(u,t,e,adiante(mira,e,chebyshev(e,mira)+4),{ desvia:true });
      for (const o of hostis(u,e,2)) empurrarDaVia(u,e,o);
      break;
  }
}
