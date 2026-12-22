import type { Elemento } from '../combat/elementos';
import type { Encanto } from '../combat/mago';
import type { EstadoJogo } from '../core/estado';
import { msDe } from '../core/tempo';
import elementos from '../data/elementos.json';
import { PALETAS_DO_CHAO } from './chao-elemental';

const cores = new Map(elementos.elementos.map(e => [e.id, Number.parseInt(e.cor.slice(1), 16)]));
export const corDoEncanto = (el: Elemento) => cores.get(el) ?? 0xc1fff0;
export const volta = Math.PI * 2;
export const ouro = 0xe7bd72;
export const luz = 0xfff2cd;

export function tempoDoEncanto(c: Encanto, tick: number, reduzido: boolean) {
  const idade = msDe(tick - c.inicio);
  const vida = (tick - c.inicio) / Math.max(1, c.ateTick - c.inicio);
  const alfa = Math.max(0, Math.min(1, .25 + idade / 220, msDe(c.ateTick - tick) / 400));
  return { t: reduzido ? .35 : idade / 1000, vida, alfa };
}

// Só as áreas imóveis recebem placas de terreno. A pintura do chão soma meia célula ao raio.
export function pisoDoEncanto(c: Encanto) {
  if (c.tipo !== 'forja' && c.tipo !== 'olho' && c.tipo !== 'chuva') return;
  return { x: c.x, y: c.y, semente: c.id, raio: Math.max(0, c.raio - .5), quadrada: false,
    materia: c.elemento, intensidade: c.tipo === 'chuva' ? .83 : .62 };
}

export type Traco = (x: number, y: number, x2: number, y2: number, largura: number, cor: number, alfa: number) => void;

/** A mesma gravação nos dois renderizadores, em células. A orla externa é sempre o alcance real.
 * Os losangos acendem quando lançar de onde se está já é suficiente para ativar o combo. */
export function gravarSelo(estado: EstadoJogo, c: Encanto, reduzido: boolean, traco: Traco) {
  if (c.tipo === 'lanca' || c.tipo === 'prisma') return;
  const { t, vida, alfa } = tempoDoEncanto(c, estado.tick, reduzido);
  if (alfa <= 0) return;
  const { x, y, raio: r } = c;
  const cor = corDoEncanto(c.elemento);
  const clara = PALETAS_DO_CHAO[c.elemento].borda;
  const arco = (raio: number, inicio: number, angulo: number, n: number, tinta: number, largura: number, op: number) => {
    let px = x + raio * Math.cos(inicio), py = y + raio * Math.sin(inicio);
    for (let i = 1; i <= n; i++) {
      const a = inicio + angulo * i / n;
      const X = x + raio * Math.cos(a), Y = y + raio * Math.sin(a);
      traco(px,py,X,Y,largura,tinta,alfa * op);
      px = X;
      py = Y;
    }
  };
  const anel = (raio: number, tinta: number, largura: number, op: number) => {
    arco(raio,0,volta,raio > 2 ? 48 : 32,tinta,largura,op);
  };
  if (c.tipo === 'onda' || c.tipo === 'explosao') {
    const u = reduzido ? 1 : 1 - (1 - vida) ** 4;
    anel(r * u,cor,.18,1-vida);
    anel(r * u * .86,clara,.06,.9-vida*.8);
    return;
  }
  if (c.tipo === 'golem') {
    if (c.dash && estado.tick < c.dash.ateTick) return;
    const pulso = t % 1;
    anel(r * (.22 + .78 * pulso),cor,.079,.7 * (1 - pulso));
    for (let i=0; i<3; i++) arco(r,t*.45+i*volta/3,1.6,9,cor,.042,.46);
    // A vida aparece só quando o corpo apanha, no lado da base voltado para a câmera.
    if (c.hp < c.hpMax) {
      arco(.54,-.23,2.03,16,0x1b1223,.09,.85);
      arco(.54,-.23,2.03*c.hp/c.hpMax,16,luz,.056,1);
    }
    return;
  }
  const dono = estado.entidades.find(e => e.id === c.donoId);
  const dentro = dono && Math.hypot(dono.x-x,dono.y-y) <= r;
  if (c.tipo === 'tornado') {
    for (let i=0; i<3; i++) arco(r,t*2+i*volta/3,1.4,9,dentro ? luz : cor,.052,.62);
    return;
  }
  anel(r,cor,.05,dentro ? .89 : .61);
  const forja = c.tipo === 'forja';
  const olho = c.tipo === 'olho';
  const n = forja ? 6 : 4;
  const passo = volta/n;
  const giro = olho ? t * .25 : Math.PI/4;
  if (forja) arco(r*.88,giro,volta,n,clara,.034,.45);
  if (olho) {
    const iris = c.marcas[0]?.elemento;
    anel(r*.24,iris ? corDoEncanto(iris) : clara,.063,.8);
    for (const sinal of [-1,1]) {
      const a = giro + sinal * Math.PI/2;
      const dx = Math.cos(a), dy = Math.sin(a);
      for (const lado of [-1,1]) {
        traco(x+dx*r*.29,y+dy*r*.29,x+lado*dy*r*.72,y-lado*dx*r*.72,.05,clara,alfa*.7);
      }
    }
  }
  for (let i=0; i<n; i++) {
    const a = giro + passo*i, dx = Math.cos(a), dy = Math.sin(a);
    const acesa = forja && i%2 === 0 && i/2 < c.despertos.length;
    const tinta = acesa ? luz : dentro ? ouro : clara;
    arco(r-.16,a+.11,passo-.22,8,tinta,.036,dentro ? .8 : .48);
    const px = x+dx*(r-.16), py = y+dy*(r-.16);
    for (const s of [-1,1]) {
      const X = px+s*dy*.14, Y = py-s*dx*.14;
      traco(px+dx*.19,py+dy*.19,X,Y,.052,tinta,alfa);
      traco(X,Y,px-dx*.23,py-dy*.23,.052,tinta,alfa);
    }
    if (acesa || dentro) traco(px-dx*.08,py-dy*.08,px+dx*.06,py+dy*.06,.076,acesa ? luz : cor,alfa);
  }
}
