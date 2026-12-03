import type { DiretorVfx } from './diretor';
import type { AreaVfx, P } from './cena';
import type { NomeTextura } from './pincel';
import { orbitar, tween } from './blocos';

const PREPAROS: Readonly<Record<string, readonly [NomeTextura, number]>> = {
  dreno_psiquico: ['elo', 0xab76ae], prisao_psiquico: ['elo', 0xc594c6], marca_psiquico: ['mira_alvo', 0xbb8bb8],
  grito_fisico: ['onda_som', 0xbda990], grito_sagrado: ['onda_som', 0xc9b883], nova_sagrado: ['runa2', 0xc9ba82],
  recuo_fisico: ['lasca', 0x998b76], recuo_gelo: ['estilhaco', 0x87b7cc], recuo_psiquico: ['runa1', 0xae86bb],
};

export function prepararLivro(d: DiretorVfx, id: string, p: P): boolean {
  const sinal = PREPAROS[id];
  if (!sinal) return false;
  const [textura, cor] = sinal;
  tween(d.cena(), { textura, de: { x: p.x + 0.26, y: p.y - 0.27 }, cor, s: [0.18, 0.34], a: [0.8, 0], ms: 175, subir: -2 });
  return true;
}

export function areaDoLivro(d: DiretorVfx, id: string, a: AreaVfx): boolean {
  if (id === 'explosao_fisico') {
    const cena = d.cena(), miolo = a.mira;
    cena.tocar({ms:620, desenhar(t, _ms, pincel) {
      const abre = Math.min(1, .5+t*4), alpha = Math.min(1,(1-t)*3);
      for (const destino of a.celulas) {
        const dx = destino.x-miolo.x, dy = destino.y-miolo.y;
        if (!dx && !dy) continue;
        let de = cena.chao(miolo);
        for (let i=1; i<=3; i++) {
          const k = i*abre/3, desvio = i===2 ? .12 : -.04;
          const ate = cena.chao({x:miolo.x+dx*k-dy*desvio, y:miolo.y+dy*k+dx*desvio});
          pincel.esticar('feixe', {x:de.x,y:de.y+1.4}, {x:ate.x,y:ate.y+1.4}, 5, {cor:0xd3b991, alpha});
          pincel.esticar('feixe', de, ate, 4, {cor:0x30261e, alpha});
          de = ate;
        }
        pincel.desenhar('rocha', de.x, de.y-6*Math.sin(t*Math.PI), {sx:.3,cor:0xac9274, alpha});
      }
    } });
  } else if (id === 'nova_fisico') {
    orbitar(d.cena(), () => a.origem, 'lamina', 0xc4c3b4, { n: 2, raio: Math.max(0.8,a.raio), ms: 290, voltas: 0.9, tamanho: 0.68, tangente: true });
  } else if (id === 'grito_fisico' || id === 'grito_sagrado' || id === 'nova_sagrado') {
    for (const p of a.celulas) {
      if (Math.max(Math.abs(p.x - a.origem.x), Math.abs(p.y - a.origem.y)) !== a.raio) continue;
      tween(d.cena(), { textura: id === 'nova_sagrado' ? 'runa2' : 'onda_som', de: p, cor: a.cor, noChao: true, s: [0.24, 0.39], a: [0.8,0], ms: 310 });
    }
  } else return false;
  return true;
}
