import type { Graphics } from 'pixi.js';
import type { Elemento } from '../combat/elementos';
import type { Projetil } from '../core/estado';
import { arcoEletrico } from './materia-da-entrega';

type P = { x: number; y: number };
type Materia = Elemento | 'fisico' | null;
const CORPOS_ELEMENTAIS = new Set(['cadeia_veneno', 'fragmentos_veneno', 'fragmentos_fisico', 'cura_veneno', 'rastro_fogo', 'rastro_gelo', 'prisao_psiquico', 'amarra_vento']);

/** Uma só camada desenha o corpo destas rotas, na altura e posição da simulação. */
export function vooDeMateria(p: Projetil): boolean {
  if (!p.rota) return false;
  return !!p.traz || p.rota.tipo === 'queda' || p.rota.tipo === 'coluna'
    || p.habilidadeId.startsWith('campo_') || p.habilidadeId.startsWith('maldicao_')
    || p.habilidadeId.startsWith('marca_') || CORPOS_ELEMENTAIS.has(p.habilidadeId);
}

/** O laço se enrola na direção do voo e continua tangente à órbita depois do acerto. */
export function desenharLacoDeAr(g: Graphics, ponta: P, anterior: P, fase: number, cor: number): void {
  const angulo = Math.atan2(ponta.y - anterior.y, ponta.x - anterior.x);
  const u = Math.cos(angulo), v = Math.sin(angulo);
  const p = (frente: number, lado: number): [number, number] =>
    [ponta.x + u*frente - v*lado, ponta.y + v*frente + u*lado];
  const abertura = 4.5 + 1.2*Math.sin(fase);
  g.moveTo(...p(-13, 2)).bezierCurveTo(...p(-7, abertura + 2), ...p(8, abertura + 1), ...p(7, -1))
    .bezierCurveTo(...p(6, -abertura - 3), ...p(-6, -abertura), ...p(-3, 0))
    .stroke({ color: cor, width: 1.7, alpha: .92 });
  g.moveTo(...p(-9, -3)).quadraticCurveTo(...p(-5, -abertura - 3), ...p(2, -abertura))
    .stroke({ color: cor, width: .9, alpha: .65 });
}

/** Matéria suspensa, pequena o bastante para que os grãos continuem separados. */
export function desenharMateria(g: Graphics, elemento: Materia, ponto: P, tamanho: number, fase: number): void {
  const { x, y } = ponto, r = tamanho;
  switch (elemento) {
    case 'veneno':
      g.ellipse(x, y, r, r * .82).fill(0x587644).stroke({ color: 0x314735, width: 1 });
      g.circle(x - r * .2, y - r * .16, r * .32).fill(0xafc66a);
      g.circle(x + r * Math.cos(fase) * 1.4, y + r * Math.sin(fase) * .9, r * .33).fill(0x87994d);
      break;
    case 'fogo':
      g.poly([x-r,y, x-r*.6,y-r, x,y-r*2, x+r*.18,y-r, x+r*.8,y-r*1.4, x+r,y, x,y+r*.5]).fill(0xcd5830);
      g.ellipse(x, y, r * .64, r * .61).fill(0xefab48);
      break;
    case 'gelo':
      g.poly([x,y-r*1.5, x+r*.84,y-r*.23, x+r*.42,y+r*.8, x-r*.67,y+r*.56, x-r*.8,y-r*.45]).fill(0x6997b5).stroke({ color: 0xaddde4, width: 1 });
      g.poly([x,y-r*1.15,x+r*.63,y-r*.2,x-r*.29,y]).fill(0xc2e4e6);
      break;
    case 'terra':
      g.poly([x-r,y-r*.24,x-r*.4,y-r,x+r*.42,y-r*.8,x+r,y,x+r*.41,y+r*.7,x-r*.69,y+r*.54]).fill(0x907453).stroke({ color: 0x51463c, width: 1.2 });
      g.poly([x-r*.8,y-r*.2,x-r*.4,y-r*.75,x+r*.2,y-r*.6,x,y-r*.25]).fill(0xbca184);
      break;
    case 'fisico': case null:
      g.poly([x-r*.94,y+r*.6,x-r*.28,y-r*.53,x+r,y-r*.76,x+r*.34,y+r*.22]).fill(0x90999d).stroke({color:0x49515a,width:1});
      g.moveTo(x-r*.55,y+r*.3).lineTo(x+r*.67,y-r*.54).stroke({color:0xd1d5d0,width:.85});
      break;
    case 'raio':
      arcoEletrico(g, {x:x-r*.7,y:y-r*2.8}, {x,y:y+r*.4}, 0xdfbc68, fase);
      break;
    case 'sagrado':
      g.poly([x,y-r*1.4,x+r*.46,y,x,y+r,x-r*.46,y]).fill(0xf2d58a);
      g.ellipse(x, y, r * 1.14, r * .55).stroke({ color: 0xd6b765, width: 1 });
      break;
    case 'psiquico':
      g.moveTo(x-r,y).quadraticCurveTo(x,y-r*1.4,x+r,y).quadraticCurveTo(x,y+r*.9,x-r,y).fill(0x9c668f);
      g.ellipse(x,y,r*.24,r*.45).fill(0xeeafd5);
      break;
    case 'trevas':
      g.moveTo(x-r,y-r*1.45).quadraticCurveTo(x+r*.9,y-r*.72,x+r*.66,y+r*.12)
        .quadraticCurveTo(x+r*.1,y+r,x-r*.52,y+r*.34).quadraticCurveTo(x-r,y-r*.05,x-r,y-r*1.45).fill(0x544261);
      g.ellipse(x+r*.1,y+r*.12,r*.28,r*.15).fill(0xb794bf);
      break;
    case 'vento':
      g.moveTo(x-r,y+r*.2).quadraticCurveTo(x-r*.15,y-r*.85,x+r,y-r*.18)
        .quadraticCurveTo(x,y-r*.27,x-r,y+r*.2).fill(0xabcac2);
      break;
  }
}

/** O pulso simulado termina em b. A energia roubada só viaja com o projétil de volta criado pelo combate. */
export function desenharCanalDeMateria(g: Graphics, elemento: Materia, a: P, b: P, tempo: number, exposicao: number, atingiu: boolean, volta: boolean): boolean {
  if (volta) {
    desenharMateria(g, elemento, a, 3.3, tempo / 150);
    if (atingiu) desenharMateria(g, elemento, b, 4 + Math.sin(tempo / 130), tempo / 150);
    return true;
  }
  if (elemento === 'sagrado') return false;
  if (elemento === 'raio') {
    arcoEletrico(g, a, b, 0xe4bf58, Math.floor(tempo / 60));
    return true;
  }
  if (elemento === 'psiquico') {
    const pulso = Math.sin(tempo / 120);
    const foco = atingiu ? b : a;
    desenharMateria(g, elemento, { x: foco.x, y: foco.y - 7 }, 4 + (atingiu ? 2 : 0) + pulso, 0);
    return true;
  }
  const dx = b.x - a.x, dy = b.y - a.y, distancia = Math.hypot(dx, dy);
  if (!distancia) return true;
  if (elemento === 'gelo') {
    const ux = dx/distancia, uy = dy/distancia;
    const n = Math.max(3, Math.min(13, Math.ceil(distancia / 13)));
    for (let i = 0; i < n; i++) {
      const ciclo = ((i + (i % 3)*.21 + tempo/83) % n) / n;
      const desvio = Math.sin(i*2.31 + tempo/280) * (2 + 5*ciclo) * Math.sin(ciclo*Math.PI);
      const x = a.x + dx*ciclo - uy*desvio, y = a.y + dy*ciclo + ux*desvio;
      const largura = 2.3 + ciclo*(6.8 + Math.min(1,exposicao)*1.6) + .8*Math.sin(i);
      const cauda = Math.min(distancia*ciclo, 6 + largura*1.3);
      const frente = Math.min(distancia*(1-ciclo), largura*.94);
      const px = (u: number,v: number) => x + ux*u - uy*v;
      const py = (u: number,v: number) => y + uy*u + ux*v;
      const opacidade = .18 + .12*Math.sin(ciclo*Math.PI);
      g.moveTo(px(-cauda,0),py(-cauda,0))
        .quadraticCurveTo(px(-cauda*.5,-largura*.92),py(-cauda*.5,-largura*.92),px(0,-largura*.61),py(0,-largura*.61))
        .quadraticCurveTo(px(frente,-largura),py(frente,-largura),px(frente,0),py(frente,0))
        .quadraticCurveTo(px(frente*.45,largura*1.16),py(frente*.45,largura*1.16),px(-cauda,0),py(-cauda,0))
        .fill({ color:i%3 === 0 ? 0xc6eff0 : 0x94c8d2, alpha:opacidade });
      if (i%4 === 1) desenharMateria(g,'gelo',{x,y},1.6 + ciclo*1.4,i);
    }
    return true;
  }
  const n = Math.max(3, Math.min(12, Math.ceil(distancia / 14)));
  for (let i = 0; i < n; i++) {
    const t = (i / n + (tempo % 720) / 720) % 1;
    const lado = Math.sin(i * 2.4 + tempo / 160) * 3.2;
    const p = { x: a.x + dx*t - dy/distancia*lado, y: a.y + dy*t + dx/distancia*lado };
    const tamanho = 2.2 + 1.1*Math.sin(t*Math.PI);
    desenharMateria(g, elemento, p, tamanho, i);
  }
  return true;
}
