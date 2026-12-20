// As assinaturas entre fórmulas só se materializam onde houver contato real.
// Decantação cria o primeiro componente no impacto e usa estas mesmas rotas.
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { atravessavelPorTiro } from '../../world/fase';
import { tiroLivre } from '../linha-de-tiro';
import { muralhaEm } from '../tatica';
import { deixarResiduo } from './campos';
import { distancia, explosao, ponto, presa, proximos } from './impactos';
import { livre, type Bomba, type Formula, type Residuo } from './tipos';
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

function contato(s: EstadoJogo, ctx: ContextoSimulacao, b: Bomba, a: Formula) {
  return s.residuos?.find(r => r.donoId === b.donoId && !r.b && r.a === a && r.ateTick > s.tick &&
    distancia(r,b) <= r.raio && tiroLivre(s,ctx,ponto(b),ponto(r)));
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
    reagiuDaVia(s,ctx,e,out);
    return avancarOrbita(s,ctx,e,b,r);
  }
  if (b.combo !== 'rastro_de_caca_alquimico') return false;
  const r = contato(s,ctx,b,'oleo');
  if (!r) return false;
  const proxima = s.residuos?.find(o => o.donoId === e.id && o.a === 'oleo' && o.id > (b.trilha ?? r.id)
    && o.ateTick > s.tick && distancia(b,o)<=3 && tiroLivre(s,ctx,ponto(b),ponto(o)));
  if (proxima) {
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
    reagiuDaVia(s,ctx,e,out);
  }
  return false;
}

/** true mantém o frasco em campo, por exemplo aderido à vítima ou em órbita. */
export function reagir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, out: EventoSimulacao[]) {
  if (b.b || b.fragmento || b.ressoou || !b.combo) return false;
  const par = PARES[b.combo];
  if (!par) return false;
  if (par[0] === 'cristal') {
    if (recolherCacos(s,ctx,b)) {
      b.ressoou = true;
      reagiuDaVia(s,ctx,e,out);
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
  b.ressoou = true;
  reagiuDaVia(s,ctx,e,out);
  switch (b.combo) {
    case 'barril_vivo': {
      if (b.detonar) break;
      const alvo = (r.presa && buscarEntidade(s,r.presa)) || proximos(s,ctx,e,b,1)[0];
      if (!alvo || !vivo(alvo)) break;
      b.presa = alvo.id;
      b.vx = b.vy = 0;
      b.ateTick = Math.min(b.ateTick,s.tick+ticksDe(2600));
      r.ateTick = s.tick;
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
      break;
    }
    case 'estilhaco_de_retorno':
      direcionar(b,r.rumoX ?? b.vx,r.rumoY ?? b.vy,0.26);
      r.ateTick = s.tick;
      break;
  }
  return false;
}
