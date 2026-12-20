import type { Celula } from '../../core/comandos';
import { buscarEntidade } from '../../core/estado';
import { ehBasico } from '../basico';
import { distanciaAoFio } from './cenario';
import { apontar, atingir, calor, deslizar, distancia, fio, inimigo, mover, onda, ponto, prender, proximos, quente, rumo, valido, visivel, type Quadro } from './ultimates-impacto';
import { projetar, type UltimateAlquimica } from './ultimates-tipos';

const LIMITE_TROCAS = 2;

export function abrirPar(q: Quadro): void {
  const { u } = q;
  if (u.tipo === 'pavio' || u.tipo === 'estufa') {
    u.nos = proximos(q).slice(0,8).map(e=>e.id);
    u.pontos = u.nos.map(id=>ponto(inimigo(q,id) ?? u));
    if (u.tipo === 'pavio') u.pontos.unshift(u.nos.length === 1 ? u.origem : u.mira);
  }
  if (u.tipo === 'estrada') u.pontos = [u.mira, u.origem];
  if (u.tipo === 'ariete') apontar(u,u.origem);
  if (u.tipo === 'serpente') {
    apontar(u,u.origem);
    u.pontos = [u.origem];
  }
  if (u.tipo === 'geleira' || u.tipo === 'galeria') {
    const r = u.tipo === 'geleira' ? Math.min(4,u.raio) : 1;
    for (let i = -r; i <= r; i++) u.pontos.push(projetar(u,u.rumo,0,i));
  }
}

function refletir(q: Quadro, alvo: Celula): void {
  const { u } = q;
  if (u.refletiu) return;
  u.refletiu = true;
  const dir = rumo(u.origem,alvo);
  for (const f of u.pontos) fio(q,f,projetar(f,dir,u.raio+2,-2*((f.y-u.y)*u.rumo.x-(f.x-u.x)*u.rumo.y)),'faceta');
}

/** Só o primeiro disparo direto do dono na galeria pode ramificar. A marca das outras vias vem de impactos reais. */
function observarAtaques(q: Quadro): void {
  const { u, estado, ator } = q;
  if (u.tipo === 'galeria' && !u.refletiu) {
    const p = estado.projeteis.find(p=>p.donoId === ator.id && !p.habilidadeId.startsWith('ult_')
      && p.acaoId > u.id && !p.atingidos.length && distancia(p,u) <= u.raio);
    if (p) refletir(q, {x:p.x+p.dirX, y:p.y+p.dirY});
  }
  for (const ev of q.saida) {
    if (ev.t !== 'impacto' || ev.tick !== estado.tick || ev.falha || ev.acaoId === u.id || ev.habilidadeId.startsWith('ult_')) continue;
    const e = inimigo(q,ev.alvoId);
    if (!e) continue;
    const fonte = buscarEntidade(estado,ev.fonteId);
    if (!fonte) continue;
    if (u.tipo === 'estufa') {
      const i = u.nos.indexOf(e.id);
      if (i < 0 || u.abertos.includes(i)) continue;
      u.abertos.push(i);
      fio(q,e,projetar(e,rumo(fonte,e),u.raio+1),'cacos');
    }
    if (ev.fonteId !== ator.id || !ehBasico(ator,ev.habilidadeId) || ev.acaoId === u.ultimoEvento) continue;
    if (u.tipo !== 'fornalha' && u.tipo !== 'matilha') continue;
    // Cada travessia precisa mudar de presa. A velocidade do básico não aumenta o número de travessias.
    if (e.id === (u.alvo ?? u.hospedeiro) || u.nos.length >= LIMITE_TROCAS) continue;
    if (distancia(e,u) > u.raio * 3 || !visivel(q,u,e)) continue;
    const p = ponto(u);
    u.ultimoEvento = ev.acaoId;
    u.alvo = e.id;
    u.nos.push(e.id);
    u.pontos = [p,ponto(e)];
    fio(q,p,e,'troca'+String(ev.acaoId));
    apontar(u,ponto(e));
  }
}

function trilha(q: Quadro, t: number): void {
  const { u } = q;
  const anterior = u.pontos.at(-1) ?? u.origem;
  const e = inimigo(q,u.hospedeiro);
  if (u.tipo === 'serpente' && !u.cruzou) {
    const alvo = e ? ponto(e) : u.mira;
    // O arco em torno da presa estacionária fecha uma volta completa no fim do trajeto.
    const a = Math.max(0, t-0.25) * 2*Math.PI/0.65;
    const p = t < 0.25 ? projetar(alvo,u.rumo,-1.5) : projetar(alvo,u.rumo,-1.5*Math.cos(a),1.5*Math.sin(a));
    u.dir = rumo(u,p);
    deslizar(q,Math.min(1.6,distancia(u,p)));
    for (let i=1; i < u.pontos.length-3; i++) {
      const de = u.pontos[i-1], ate = u.pontos[i];
      if (de && ate && distanciaAoFio(u,de,ate) < 0.42) {
        u.cruzou = true;
        u.pontos = u.pontos.slice(i-1);
        u.pontos.push({ x:u.x, y:u.y });
        incendiar(q,'volta');
        return;
      }
    }
    if (distancia(u,anterior)>0.12) u.pontos.push({x:u.x,y:u.y});
  }
  if (u.tipo === 'estrada' && t < 0.62 && distancia(anterior,q.ator)>0.6) u.pontos.push(ponto(q.ator));
}

function incendiar(q: Quadro, etapa: string): void {
  const { u } = q;
  for (const e of q.estado.entidades) {
    if (!valido(q,e)) continue;
    let dentro = false;
    for (const [i,a] of u.pontos.entries()) {
      const b = u.pontos[i+1] ?? u.pontos[0];
      if (!b) continue;
      if ((a.y > e.y) !== (b.y > e.y) && e.x < (b.x-a.x)*(e.y-a.y)/(b.y-a.y)+a.x) dentro = !dentro;
    }
    if (dentro && visivel(q,u,e)) atingir(q,e,etapa);
  }
}

function abanar(q: Quadro,t: number): void {
  const { u } = q;
  const delta = (q.estado.tick-u.inicio);
  if (u.tipo === 'ariete') {
    const anterior = ponto(u);
    if (t >= 0.5 && !u.volta) { u.dir = rumo(u,u.origem); u.volta = true; }
    deslizar(q,0.55,true);
    fio(q,anterior,u,u.volta?'volta':'ida');
  }
  if (u.tipo === 'colmeia' || u.tipo === 'matilha' || u.tipo === 'fornalha') {
    const alvo = u.tipo === 'fornalha' && !u.ultimoEvento ? quente(q,u.mira) : inimigo(q, u.alvo ?? u.hospedeiro);
    if (alvo && distancia(u,alvo) < u.raio+3 && visivel(q,u,alvo)) {
      if (u.tipo === 'fornalha') u.alvo = alvo.id;
      apontar(u,ponto(alvo));
    }
    if (u.tipo === 'colmeia' && t >= 0.44 && u.nos.length === 0) {
      const alvos = proximos(q,u,u.raio+2).filter(e=>e.id !== u.hospedeiro && calor(q,e)>0).slice(0,4);
      u.nos = alvos.map(e=>e.id);
      u.pontos = alvos.map(ponto);
      for (const p of u.pontos) fio(q,u,p,'parasita');
    }
  }
  if (u.tipo === 'serpente' || u.tipo === 'estrada') trilha(q,t);
  if (u.tipo === 'pavio' || u.tipo === 'estufa') {
    u.nos.forEach((id,i)=>{
      const e = inimigo(q,id);
      if (e) u.pontos[i+(u.tipo === 'pavio'?1:0)] = ponto(e);
    });
  }
  if (u.tipo === 'estrada' || u.tipo === 'pavio') {
    const n = u.pontos.length-1;
    const avanco = u.tipo === 'estrada' ? (t-0.62)/0.38 : t;
    const fim = Math.floor(n*avanco);
    for (let i=u.abertos.length; i<fim; i++) {
      const j = u.tipo === 'estrada' ? n-1-i : i;
      const a=u.pontos[j], b=u.pontos[j+1];
      if (a && b) fio(q,a,b,'fogo');
      u.abertos.push(j);
    }
  }
  if (u.tipo === 'geleira' && t >= 0.35) {
    for (const indice of u.pontos.keys()) {
      const placa = u.pontos[indice];
      if (!placa || u.abertos.includes(indice)) continue;
      if (q.estado.projeteis.some(p=>p.donoId === q.ator.id && distancia(p,placa)<0.85)) {
        u.abertos.push(indice);
        fio(q,placa,projetar(placa,u.rumo,u.raio),'estilhaco');
      }
    }
  }
  if (!['coroa','cama','pista','prensa','geleira','demolicao'].includes(u.tipo)) return;
  for (const e of proximos(q,u,u.raio+1)) {
    const x = (e.x-u.x)*u.rumo.x+(e.y-u.y)*u.rumo.y;
    const y = (e.y-u.y)*u.rumo.x-(e.x-u.x)*u.rumo.y;
    if (u.tipo === 'coroa' && Math.abs(distancia(e,u)-u.raio)<0.7) {
      const setor = Math.round((Math.atan2(y,x)+Math.PI)*4/Math.PI)%8;
      if (!u.abertos.includes(setor)) {
        u.abertos.push(setor);
        atingir(q,e,'fuga');
      }
    }
    if (u.tipo === 'cama' && Math.abs(Math.abs(y)-u.raio*0.65)<0.65 && Math.abs(x)<=u.raio) {
      const lado = y < 0 ? 'esq' : 'dir';
      if (u.atingidos.includes(lado+':'+e.id)) continue;
      atingir(q,e,lado);
      mover(q,e,projetar(e,u.rumo,0,-Math.sign(y)),Math.ceil(u.raio));
    }
    if (u.tipo === 'demolicao' && Math.abs(Math.abs(y)-(1-t)*u.raio)<0.62 && Math.abs(x)<=u.raio) atingir(q,e,'fileira');
    if (u.tipo === 'pista' && delta%16 === 0 && Math.abs(x)>=0.75 && Math.abs(y)<1.6) mover(q,e,projetar(e,u.rumo,-Math.sign(x)));
    if (u.tipo === 'prensa' && delta%16 === 0 && Math.abs(x)<=u.raio) {
      if (t<0.55) {
        if ((y>=0) === (t<0.28)) prender(q,e,220);
        else mover(q,e,projetar(e,u.rumo,y>=0?1:-1));
      } else if (Math.abs(y)>0.6) mover(q,e,projetar(e,u.rumo,0,-Math.sign(y)));
    }
    if (u.tipo === 'geleira' && t>=0.35 && Math.abs(x)<0.9 && !u.abertos.includes(Math.round(y)+Math.min(4,u.raio))) prender(q,e,120);
  }
}

export function acompanharPar(q: Quadro): void {
  const idade = q.estado.tick-q.u.inicio;
  observarAtaques(q);
  if (idade%4 === 0 || q.estado.tick >= q.u.fim) abanar(q,Math.min(1,idade/(q.u.fim-q.u.inicio)));
}

export function fecharPar(q: Quadro, etapa: string): void {
  const { u } = q;
  const eixo = (lado: boolean, largura = 0.92) => { fio(q,
    projetar(u,u.rumo,lado?0:-u.raio,lado?-u.raio:0),projetar(u,u.rumo,lado?0:u.raio,lado?u.raio:0),etapa,largura); };
  switch (u.tipo) {
    case 'pavio': case 'estrada': case 'serpente':
      if (!u.cruzou) queimarLinha(q,u,etapa);
      else if (etapa === 'eco') incendiar(q,etapa);
      break;
    case 'ariete': onda(q,u,1.7,etapa); break;
    case 'fornalha': onda(q,u,1.8,etapa); break;
    case 'demolicao': eixo(false); break;
    case 'cama': case 'prensa':
      eixo(false,1.3);
      for (const e of proximos(q)) prender(q,e,650);
      break;
    case 'estufa': u.pontos.forEach((p,i)=>{ if (!u.abertos.includes(i)) onda(q,p,1,etapa); }); break;
    case 'colmeia':
      for (const p of u.pontos) fio(q,p,u,etapa);
      onda(q,u,1.8,etapa);
      break;
    case 'galeria': refletir(q,u.mira); fio(q,u.origem,projetar(u,u.rumo,u.raio),etapa); break;
    case 'matilha': eixo(true); break;
    case 'pista': onda(q,u,1.5,etapa); eixo(true); break;
    case 'coroa': onda(q,u,u.raio,etapa); break;
    case 'geleira':
      u.pontos.forEach((p,i)=>{ if (!u.abertos.includes(i)) fio(q,p,projetar(p,u.rumo,2),etapa); });
      break;
  }
}
function queimarLinha(q: Quadro, u: UltimateAlquimica, etapa: string): void {
  for (let i=1;i<u.pontos.length;i++) {
    const a=u.pontos[i-1], b=u.pontos[i];
    if (a && b) fio(q,a,b,etapa);
  }
  onda(q,u.pontos.at(-1) ?? u.mira,1,etapa);
}
