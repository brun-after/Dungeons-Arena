import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import { ticksDe } from '../../core/tempo';
import { podeFerir } from '../../modos/relacao';
import { inicioDaVolta } from '../../world/reconstrucao';
import { quebrarNaDetonacao } from './cenario';
import { expirarCapturas, livre, registrarCaptura } from './tipos';
import { aberto, apontar, atingir, calor, deslizar, distancia, fio, inimigo, mover, ponto, proximos, quente, rumo, visivel, type Quadro } from './ultimates-impacto';
import { projetar, type UltimateAlquimica } from './ultimates-tipos';

export const LIMITE_CAPTURA = { inimigos: 8, detritos: 8, projeteis: 6, bombas: 4 } as const;
export const AVISO = ticksDe(320);

function trajetoria(q: Quadro, t: number): void {
  const { u } = q;
  if (u.tipo === 'horizonte') {
    const e = inimigo(q,u.hospedeiro);
    // Perdeu o hospedeiro? A última posição permanece uma âncora válida.
    if (e) apontar(u,ponto(e));
  } else if (u.tipo === 'eclipse') {
    const e = quente(q,u);
    if (e) {
      u.dir = rumo(u,e);
      u.alvo = e.id;
      deslizar(q, Math.min(0.45, distancia(u,e)));
    }
  } else if (u.tipo === 'errante') {
    if (!u.volta && t >= 0.52) {
      // Arco de retorno mesmo sem parede na rota.
      const a = Math.min(1,(t-0.52)/0.26) * Math.PI;
      u.dir = { x: u.rumo.x * Math.cos(a) - u.rumo.y * Math.sin(a), y: u.rumo.y * Math.cos(a) + u.rumo.x * Math.sin(a) };
    }
    deslizar(q,0.38,true);
  }
}

function engolirMateria(q: Quadro): void {
  const { estado, ctx, u, ator } = q;
  if (u.detritos < LIMITE_CAPTURA.detritos) {
    const pilhas = estado.objetos.filter(o => o.destrocos && o.abertoTick && estado.tick < inicioDaVolta(o)
      && distancia(u,o) <= u.raio && visivel(q,u,o)).sort((a,b) => distancia(u,a) - distancia(u,b) || a.y-b.y || a.x-b.x);
    for (const o of pilhas) {
      if (!o.destrocos || u.detritos >= LIMITE_CAPTURA.detritos) break;
      const n = Math.min(o.destrocos,LIMITE_CAPTURA.detritos-u.detritos);
      for (let i=0; i<n; i++) registrarCaptura(u,o,estado.tick,'pedra');
      o.destrocos -= n;
      u.detritos += n;
    }
  }
  if (u.tiros >= LIMITE_CAPTURA.projeteis) return;
  const tiros = estado.projeteis.filter(p => p.donoId !== ator.id && distancia(u,p) <= u.raio
    && !ctx.conteudo.definicoes.get(p.habilidadeId)?.base.tags.includes('ultimate')
    && !p.habilidadeId.startsWith('ult_') && visivel(q,u,p)
    && podeFerir(buscarEntidade(estado,p.donoId) ?? { id:p.donoId, equipe:p.equipeDono }, ator, ctx.modo))
    .sort((a,b) => distancia(u,a)-distancia(u,b) || a.id-b.id).slice(0,LIMITE_CAPTURA.projeteis-u.tiros);
  if (!tiros.length) return;
  estado.projeteis = estado.projeteis.filter(p => !tiros.includes(p));
  for (const p of tiros) {
    registrarCaptura(u,p,estado.tick,'tiro');
    q.saida.push({ t:'projetilFim', projetilId:p.id, tick:estado.tick, motivo:'expirou', interceptadoPor:ator.id });
  }
  u.tiros += tiros.length;
}

export function soltarBombas(estado: EstadoJogo, u: UltimateAlquimica): void {
  delete u.capturasVisuais;
  for (const b of estado.bombas ?? []) if (b.captura === u.id) {
    delete b.captura;
    const d = u.tipo === 'disco' ? u.rumo : rumo(u,b);
    b.vx = d.x * 0.18;
    b.vy = d.y * 0.18;
    b.manipulada = true;
  }
}

function orbitar(q: Quadro, t: number): void {
  const { u, estado } = q;
  const proprias = (estado.bombas ?? []).filter(b => b.donoId === q.ator.id);
  const presas = proprias.filter(b => b.captura === u.id);
  const emOrbita = presas.length;
  const livres = proprias.filter(b => livre(b) && distancia(u,b) <= u.raio && visivel(q,u,b))
    .sort((a,b) => distancia(u,a) - distancia(u,b) || a.id-b.id);
  for (const b of livres.slice(0, LIMITE_CAPTURA.bombas - presas.length)) {
    b.captura = u.id;
    presas.push(b);
  }
  for (const [i,b] of presas.entries()) {
    if (b.detonar) continue;
    const ang = i * Math.PI / 2 + t * (4 + 8*t);
    const r = u.tipo === 'horizonte' ? 1.5 : 2.2 - 1.4*t;
    const p = projetar(u,{ x:Math.cos(ang), y:Math.sin(ang) },r);
    const destino = aberto(q,p) && visivel(q,u,p) ? p : u;
    if (!visivel(q,b,destino)) { delete b.captura; continue; }
    if (i >= emOrbita) registrarCaptura(u,b,estado.tick,'bomba',b.id);
    b.x = destino.x;
    b.y = destino.y;
  }
}

/** Reserva alvos em ordem de criação do núcleo, com precedência da presa na mira. */
export function capturar(q: Quadro, ocupados: Set<string>): void {
  const { u, estado } = q;
  expirarCapturas(u,estado.tick);
  const idade = estado.tick-u.inicio;
  const t = idade/(u.fim-u.inicio);
  if (idade % 4 === 0) trajetoria(q,t);
  if (idade < AVISO) return;
  if (idade % 3 === 0) engolirMateria(q);
  orbitar(q,t);
  if (idade % 8 === 0 || !u.capturados.length || estado.tick >= u.fim) {
    const alvos = proximos(q).filter(e=>!ocupados.has(e.id));
    const prioritaria = u.alvo ?? u.hospedeiro;
    alvos.sort((a,b) => Number(b.id === prioritaria) - Number(a.id === prioritaria));
    u.capturados = alvos.slice(0,LIMITE_CAPTURA.inimigos).map(e=>e.id);
  }
  const puxar = pulsoDeAtracao(u,idade);
  for (const id of u.capturados) {
    if (ocupados.has(id)) continue;
    const e = inimigo(q,id);
    if (!e || distancia(e,u)>u.raio || !visivel(q,u,e)) continue;
    ocupados.add(id);
    if (u.tipo === 'horizonte' && id === u.hospedeiro) continue;
    if (!puxar || distancia(e,u) < 1.2) continue;
    const giro = (u.tipo === 'disco' ? 0.94 : 0.45) * (1-t);
    mover(q,e,projetar(e,rumo(e,u),1,giro),1,true);
  }
}

// Fase contínua em centésimos de tick. A frequência dobra na segunda metade.
// Arredondar o intervalo perderia vários dos pequenos ganhos a cada dez níveis.
export function pulsoDeAtracao(u: UltimateAlquimica, idade: number): boolean {
  const duracao = u.fim-u.inicio;
  const pulsos = (i:number) => Math.floor((2*i+Math.max(0,2*i-duracao))*(u.atracaoPct??100)/3200);
  return pulsos(idade)>pulsos(idade-1);
}

export function colapsar(q: Quadro, etapa: string, primeiro: boolean): void {
  const { u } = q;
  const raio = u.raioDano ?? u.raio;
  const dentro = u.capturados.flatMap(id => {
    const e = inimigo(q,id);
    return e && distancia(e,u)<=raio && visivel(q,u,e) ? [e] : [];
  });
  if (u.tipo === 'supernova' && primeiro) {
    for (const e of dentro) {
      const lado = (e.y-u.y)*u.rumo.x - (e.x-u.x)*u.rumo.y;
      if (Math.abs(lado) < 0.7) continue;
      atingir(q,e,etapa);
      mover(q,e,projetar(e,u.rumo,0,Math.sign(lado)),2);
    }
    return;
  }
  if (u.tipo === 'orbita' && primeiro) {
    for (let i=0; i<6; i++) {
      const a = i*Math.PI/3;
      const d = { x:Math.cos(a), y:Math.sin(a) };
      const inicio = projetar(u,d,2);
      const ponta = projetar(inicio,d,0,raio);
      if (!visivel(q,u,inicio)) continue;
      fio(q,inicio,ponta,etapa);
      u.pontos.push(ponta);
    }
    return;
  }
  // O capturado recebe o colapso com a massa acumulada mesmo se estiver sobre um fio.
  // Os fios só atingem os demais. O deslocamento vem por último para preservar a geometria.
  const aquecidos = u.tipo === 'eclipse'
    ? proximos(q,u,raio+3).filter(e=>calor(q,e)>0 && e.id !== u.alvo).slice(0,4).map(ponto)
    : undefined;
  const bonusPct = Math.min(28, 2 * (u.detritos + u.tiros));
  quebrarNaDetonacao(q.estado, q.ctx, q.ator, u, u, raio, q.saida);
  for (const e of dentro) atingir(q,e,etapa,bonusPct);
  if (aquecidos) for (const e of aquecidos) fio(q,u,e,etapa);
  if (u.tipo === 'orbita') for (const ponta of u.pontos) fio(q,u,ponta,etapa);
  if (u.tipo === 'errante') fio(q,u,projetar(u,u.dir,0,raio),etapa,1.4);
  if (u.tipo === 'disco') fio(q,u,projetar(u,u.rumo,raio+2),etapa,1.3);
  for (const e of dentro) {
    if (u.tipo === 'disco') mover(q,e,projetar(e,u.rumo,1),4);
    if (u.tipo === 'supernova') mover(q,e,projetar(e,u.rumo,1),3);
    if (u.tipo === 'errante') mover(q,e,projetar(e,u.dir,0,1),2);
    if (u.tipo === 'horizonte') mover(q,e,u,1,true);
  }
}
