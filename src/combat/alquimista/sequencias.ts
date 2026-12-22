// As assinaturas entre fórmulas só se materializam onde houver contato real.
// Decantação cria o primeiro componente no impacto e usa estas mesmas rotas.
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { atravessavelPorTiro } from '../../world/fase';
import { tiroLivre } from '../linha-de-tiro';
import { muralhaEm } from '../tatica';
import { deixarResiduo } from './campos';
import { distancia, explosao, ponto, presa, proximos } from './impactos';
import { livre, retorta, type Bomba, type Formula, type Residuo } from './tipos';
import { reagiuDaVia } from './vias';

const PARES: Record<string, [Formula, Formula]> = {
  nucleo_gravitacional: ['resina', 'eter'],
  massa_compacta: ['eter', 'resina'],
  barril_vivo: ['resina', 'fulminato'],
  chuva_de_piche: ['fulminato', 'resina'],
  estilhaco_de_retorno: ['mercurio', 'cristal'],
  bilhares_de_vidro: ['cristal', 'mercurio'],
  rastro_de_caca_alquimico: ['oleo', 'enxofre'],
  trilha_marcada: ['enxofre', 'oleo'],
  orbita_de_prata: ['eter', 'mercurio'],
  varredura: ['cristal', 'oleo'],
};

export function nomeDaSequencia(primeira: Formula, segunda: Formula) {
  return Object.keys(PARES).find(id=>PARES[id]?.[0]===primeira && PARES[id][1]===segunda);
}

/** A interface só confirma o encontro que alterou de fato uma carga ou um campo. */
export function registrarReacao(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, id: string, out: EventoSimulacao[]) {
  retorta(e).reacao = { id, tick:s.tick };
  reagiuDaVia(s,ctx,e,out);
}

function contato(s: EstadoJogo, ctx: ContextoSimulacao, b: Bomba, a: Formula) {
  let melhor: Residuo | undefined;
  let perto = Infinity;
  for (const r of s.residuos ?? []) {
    if (r.donoId !== b.donoId || r.b || r.a !== a || r.ateTick <= s.tick || r.frascoId === b.id) continue;
    // Bombas são simuladas antes dos campos. Neste passo a vítima pode já ter andado.
    const o = r.presa && buscarEntidade(s,r.presa);
    const foco = o && vivo(o) ? o : r;
    const d = distancia(foco,b);
    if (d > r.raio || d >= perto || !tiroLivre(s,ctx,ponto(b),ponto(foco))) continue;
    melhor = r;
    perto = d;
  }
  return melhor;
}

/** Cruza o centro da matéria antes da célula da mira. Só a passagem pela
 * borda de um campo não deve roubar a bomba que ia atingir outro alvo. */
export function atravessouReagente(s: EstadoJogo, ctx: ContextoSimulacao, b: Bomba) {
  if (b.b || b.fragmento || b.ressoou || b.oficio || (b.a !== 'eter' && b.a !== 'resina')) return false;
  if (b.a === 'eter' && s.bombas?.some(o => o.donoId === b.donoId && o.a === 'resina' && !o.b &&
      !o.fragmento && !o.transportada && !o.ressoou && !o.detonar && (o.presa || o.fixada) && distancia(o,b) < 0.6 &&
      tiroLivre(s,ctx,ponto(b),ponto(o)))) return true;
  const r = contato(s,ctx,b,b.a === 'eter' ? 'resina' : 'eter');
  if (!r) return false;
  const o = r.presa && buscarEntidade(s,r.presa);
  return distancia(o && vivo(o) ? o : r,b) < 0.6;
}

// A janela de combo de uma habilidade não determina quanto dura a matéria no chão.
// Só um segundo arremesso puro usa essa busca e não há novo lançamento de habilidade.
function combinarNoContato(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba) {
  if (b.a === 'eter' || b.a === 'fulminato') {
    const cola = s.bombas?.find(o => o.donoId === e.id && !o.b && o.a === 'resina' &&
      !o.fragmento && !o.transportada && !o.ressoou && !o.detonar && (o.presa || o.fixada) &&
      distancia(o,b) <= 1 && tiroLivre(s,ctx,ponto(b),ponto(o)));
    // Uma gota antiga pode ter cedido lugar a outra antes de a carga presa expirar.
    if (cola && !s.residuos?.some(r => r.frascoId === cola.id && r.ateTick > s.tick)) {
      const r = deixarResiduo(s,e,cola,'resina');
      r.frascoId = cola.id;
      if (cola.presa) r.presa = cola.presa;
    }
  }
  if (b.combo) return;
  for (const [id,[a,segunda]] of Object.entries(PARES)) {
    if (b.a !== segunda || a === 'cristal' || !contato(s,ctx,b,a)) continue;
    b.combo = id;
    return;
  }
  if (b.a === 'mercurio' || b.a === 'oleo') b.combo = b.a === 'mercurio' ? 'bilhares_de_vidro' : 'varredura';
}

export function decantar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, out: EventoSimulacao[],
  dividir: (s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba) => boolean) {
  if (!b.sequencia || !b.b) return;
  const { a, b: segunda } = b;
  const primeira = { ...b };
  delete primeira.b;
  delete primeira.sequencia;
  const assinatura = Object.keys(PARES).find(id => PARES[id]?.[0] === a && PARES[id][1] === segunda);
  const cacos = a === 'cristal' && dividir(s,ctx,e,primeira);
  if (!cacos) {
    const r = deixarResiduo(s,e,b,a);
    registrarRumo(s,ctx,e,primeira,r);
    if (!assinatura) explosao(s,ctx,e,b,primeira,2,1,out,primeira);
  }
  if (assinatura) b.combo = assinatura;
  b.a = segunda;
  delete b.b;
  delete b.sequencia;
}

export function registrarRumo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, r: Residuo) {
  if (b.a === 'enxofre') {
    const alvo = proximos(s,ctx,e,b,2)[0];
    if (alvo) r.rastreado = alvo.id;
  }
  if (b.a === 'mercurio' || b.a === 'oleo') {
    r.rumoX = b.vx;
    r.rumoY = b.vy;
  }
}

function direcionar(b: Bomba, dx: number, dy: number, vel: number) {
  const n = Math.hypot(dx,dy);
  b.vx = n ? vel*dx/n : vel;
  b.vy = n ? vel*dy/n : 0;
}

// Cada grupo de cacos é reaproveitado uma vez. A trajetória nunca cria uma nova geração.
function recolherCacos(s: EstadoJogo, ctx: ContextoSimulacao, b: Bomba) {
  const cacos = s.bombas?.filter(c => c.donoId === b.donoId && c.fragmento && livre(c) && !c.ressoou &&
    distancia(c,b) <= 4 && tiroLivre(s,ctx,ponto(b),ponto(c))) ?? [];
  for (const c of cacos) {
    c.b = b.a;
    c.ressoou = true;
    c.chegada = s.tick + 25;
    if (b.a === 'oleo') direcionar(c,b.vx,b.vy,0.34);
    else direcionar(c,c.vx || b.vx,c.vy || b.vy,0.25);
  }
  return cacos.length > 0;
}

function avancarOrbita(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, r: Residuo) {
  const passos = 24;
  const alvo = presa(s,ctx,e,r);
  const eixo = alvo ? Math.atan2(alvo.y-r.y, alvo.x-r.x) : Math.atan2(b.vy,b.vx);
  const angulo = eixo - Math.PI/2 + (b.orbita ?? 0) * 2 * Math.PI/passos;
  const x = r.x + Math.cos(angulo) * 1.5, y = r.y + Math.sin(angulo) * 1.5;
  const p = ponto({x,y});
  if ((b.orbita ?? 0) < passos && atravessavelPorTiro(ctx.fase,p.x,p.y) && !muralhaEm(s,p.x,p.y) && tiroLivre(s,ctx,ponto(b),p)) {
    b.x = x; b.y = y;
    b.orbita = (b.orbita ?? 0) + 1;
    return true;
  }
  direcionar(b,Math.cos(eixo),Math.sin(eixo),0.36);
  b.chegada = s.tick + 22;
  delete b.orbita;
  delete b.polo;
  b.manipulada = true;
  return false;
}

export function conduzir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, out: EventoSimulacao[]) {
  if (b.polo !== undefined) {
    const r = s.residuos?.find(o => o.id === b.polo && o.ateTick > s.tick);
    if (r) return avancarOrbita(s,ctx,e,b,r);
    delete b.orbita; delete b.polo;
  }
  if (b.ressoou || b.b || b.fragmento) return false;
  if (b.combo === 'orbita_de_prata') {
    const r = contato(s,ctx,b,'eter');
    if (!r) return false;
    b.polo = r.id;
    b.ressoou = true;
    const entrou = avancarOrbita(s,ctx,e,b,r);
    if (entrou) registrarReacao(s,ctx,e,b.combo,out);
    return entrou;
  }
  if (b.combo !== 'rastro_de_caca_alquimico') return false;
  const r = contato(s,ctx,b,'oleo');
  if (!r) return false;
  const proxima = s.residuos?.find(o => o.donoId === e.id && o.a === 'oleo' && o.id > (b.trilha ?? r.id)
    && o.ateTick > s.tick && distancia(b,o)<=3 && tiroLivre(s,ctx,ponto(b),ponto(o)));
  if (proxima) {
    if (b.trilha === undefined) registrarReacao(s,ctx,e,b.combo,out);
    b.trilha ??= r.id;
    if (distancia(b,proxima) < 0.6) b.trilha = proxima.id;
    direcionar(b,proxima.x-b.x,proxima.y-b.y,0.3);
    b.chegada = s.tick+15;
    return false;
  }
  const alvo = presa(s,ctx,e,b);
  if (alvo) {
    b.alvo = alvo.id;
    direcionar(b,alvo.x-b.x,alvo.y-b.y,0.26);
    b.ressoou = true;
    if (b.trilha === undefined) registrarReacao(s,ctx,e,b.combo,out);
  }
  return false;
}

/** true mantém o frasco em campo, por exemplo aderido à vítima ou em órbita. */
export function reagir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, out: EventoSimulacao[]) {
  if (b.b || b.fragmento || b.ressoou || b.oficio) return false;
  combinarNoContato(s,ctx,e,b);
  if (!b.combo) return false;
  const par = PARES[b.combo];
  if (!par) return false;
  if (par[0] === 'cristal') {
    if (recolherCacos(s,ctx,b)) {
      b.ressoou = true;
      registrarReacao(s,ctx,e,b.combo,out);
    } else delete b.combo;
    return false;
  }
  const r = contato(s,ctx,b,par[0]);
  if (!r) {
    delete b.combo;
    return false;
  }
  if (!b.detonar && conduzir(s,ctx,e,b,out)) return true;
  if (b.combo === 'rastro_de_caca_alquimico') return false;
  // O frasco ainda pode ser retirado da área. Só consuma a matéria que
  // estiver ao alcance no momento de abrir o campo.
  if (!b.detonar && (b.combo === 'nucleo_gravitacional' || b.combo === 'massa_compacta' || b.combo === 'chuva_de_piche')) return false;
  b.reagente = r.id;
  if (r.frascoId !== undefined) {
    const cola = s.bombas?.find(o => o.id === r.frascoId);
    if (cola) cola.ressoou = true;
  }
  b.ressoou = true;
  switch (b.combo) {
    case 'barril_vivo': {
      if (b.detonar) break;
      const alvo = (r.presa && buscarEntidade(s,r.presa)) || proximos(s,ctx,e,b,1)[0];
      if (!alvo || !vivo(alvo)) break;
      b.presa = alvo.id;
      b.vx = b.vy = 0;
      r.ateTick = s.tick;
      registrarReacao(s,ctx,e,b.combo,out);
      return true;
    }
    case 'trilha_marcada': {
      const o = r.rastreado && buscarEntidade(s,r.rastreado);
      if (!o || !vivo(o)) break;
      const dx = Math.sign(o.rumoX || o.x-r.x || b.vx), dy = Math.sign(o.rumoY || o.y-r.y || b.vy);
      for (let i = 0; i < 3; ++i) {
        const p = { x:o.x + i*dx, y:o.y + i*dy };
        if (!atravessavelPorTiro(ctx.fase,p.x,p.y) || !tiroLivre(s,ctx,o,p)) break;
        deixarResiduo(s,e,p,'oleo');
      }
      r.ateTick = s.tick;
      registrarReacao(s,ctx,e,b.combo,out);
      break;
    }
    case 'estilhaco_de_retorno':
      direcionar(b,r.rumoX ?? b.vx,r.rumoY ?? b.vy,0.26);
      r.ateTick = s.tick;
      registrarReacao(s,ctx,e,b.combo,out);
      break;
  }
  return false;
}
