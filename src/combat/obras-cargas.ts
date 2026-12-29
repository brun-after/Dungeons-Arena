import { avancar, desafio } from '../progression/desafios-oficios';
import { magiaNoBasico } from './vigia-forja';
import type { ContextoSimulacao } from '../core/contexto';
import type { Celula } from '../core/comandos';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade, type EstadoArmas } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { obras } from '../progression/obras-forja';
import { obraVestida } from '../progression/vestes';
import { aplicarEfeito, anotarDeslocamento } from './efeitos';
import { linhaAte, puxar } from './efeitos-instantaneos';
import { tiroLivre } from './linha-de-tiro';
import { construirEfeito } from './registro-efeitos';
import { agendar, distancia, sinal } from './pulsos-forja';

type Marca = NonNullable<EstadoArmas['marcaPrincipal']>;
type Cena = { s: EstadoJogo; ctx: ContextoSimulacao; j: Entidade; out: EventoSimulacao[] };
const ponto = ({x,y}: Celula) => ({ x,y });

function caminho({s,ctx,j}: Cena, de: Celula, ate: Celula) {
  if (distancia(de,ate) > 12 || !tiroLivre(s,ctx,de,ate,j)) return [];
  return [ponto(de), ...linhaAte(de,ate)];
}

export function ritmoDaArma(j: Entidade, ctx: ContextoSimulacao, passos: number, recuo: boolean) {
  const inv = j.bolsa?.equipamento.arma_principal;
  const id = obraVestida(ctx,inv);
  if (!inv || id !== (recuo ? 'F02' : 'F06')) return;
  const armas = j.armas ??= { contador: 0, golpes: 0 };
  const anterior = armas.ritmo;
  const n = anterior?.item === inv.invId && anterior.peca === inv.itemId ? anterior.passos : 0;
  armas.ritmo = { item: inv.invId, peca: inv.itemId, passos: Math.min(6,n+passos) };
}

export function obraNoImpacto(c: Cena, id: string, a: Entidade, atual: Marca, antes?: Marca) {
  const { s, ctx, j, out } = c;
  if ((j.recargasItens?.[id] ?? 0) > s.tick) return;
  const tempo = obras.get(id)?.recarga;
  const contar = (max: number) => {
    atual.cargas = (antes?.cargas ?? 0) + 1;
    if (atual.cargas < max) return false;
    atual.cargas = 0;
    return true;
  };
  switch (id) {
    case 'F09':
    case 'F11':
    case 'F16':
      magiaNoBasico(c,j,a,id);
      return;
    case 'F02':
    case 'F06': {
      const ritmo = j.armas?.ritmo;
      if (!ritmo || ritmo.item !== atual.item || ritmo.peca !== atual.peca || ritmo.passos < (id === 'F02' ? 3 : 6)) return;
      if (j.armas) delete j.armas.ritmo;
      if (id === 'F02') {
        sinal(s,out,j,102,[a]);
        agendar(s,j,1000,10,a,0,10,{tipo:'volta',obra:'F02'});
      } else {
        sinal(s,out,j,106,[a]);
        agendar(s,j,200,13,a,3,8,{tipo:'semente',obra:'F06'});
      }
      break;
    }
    case 'F04': {
      if (!contar(6)) {
        if (atual.cargas === 5) sinal(s,out,j,104,[j]);
        return;
      }
      let n = 0;
      for (const e of s.entidades) {
        if (e === j || e === a || !vivo(e) || distancia(a,e) > 3 || !podeFerir(j,e,ctx.modo) || !tiroLivre(s,ctx,a,e,j)) continue;
        const {x,y} = e;
        if (puxar(s,ctx,e,a,2)) anotarDeslocamento(out,s.tick,e,x,y,j,'puxao',ctx);
        if (++n === 6) break;
      }
      sinal(s,out,j,104,[a]);
      agendar(s,j,1000,15,a,3,17,{obra:'F04'});
      break;
    }
    case 'F05':
    case 'F15': {
      let origem: Celula;
      if (id === 'F05') {
        if (!antes || antes.alvo === a.id) return;
        origem = antes;
      } else {
        if (!contar(3)) return;
        let perto: Entidade | undefined;
        for (const e of s.entidades) {
          if (e === j || e === a || !vivo(e) || distancia(a,e) > 7 || !podeFerir(j,e,ctx.modo) || !tiroLivre(s,ctx,a,e,j)) continue;
          if (!perto || distancia(e,a) < distancia(perto,a)) perto = e;
        }
        if (!perto) return;
        origem = perto;
      }
      const trilha = caminho(c,origem,a).slice(1,-1);
      if (!trilha.length) return;
      const familia = id === 'F05' ? 5 : 6;
      sinal(s,out,j,id==='F05'?105:115,trilha);
      agendar(s,j,0,familia,a,0,0,{ tipo:'fio',trilha,obra:id });
      break;
    }
    case 'F08': {
      const pontos = [...(antes?.estrelas ?? []), ponto(a)];
      sinal(s,out,j,108,[a]);
      if (pontos.length < 5) { atual.estrelas = pontos; return; }
      const distintos=new Set(pontos.map(p=>String(p.x)+','+String(p.y))).size;
      if (distintos>=3) avancar(j,'F08');
      if (desafio(j.bolsa,'F08').concluido) {
        if (distintos===1) agendar(s,j,1900,15,a,0,6);
        else if (pontos[0]) pontos.push(pontos[0]);
      }
      for (let i = 1; i < pontos.length; i++) {
        const de = pontos[i-1], ate = pontos[i];
        if (!de || !ate) continue;
        const trilha = caminho(c,de,ate);
        if (trilha.length) agendar(s,j,1000+(i-1)*200,15,ate,0,5,{trilha});
      }
      break;
    }
    case 'F22': {
      if (antes?.alvo !== a.id || !antes.cargas) { atual.cargas = 1; return; }
      const dx = Math.sign(a.x-j.x), dy = Math.sign(a.y-j.y);
      const trilha = [-1,0,1].map(k => ({x:a.x+dx-k*dy,y:a.y+dy+k*dx})).filter(q =>
        q.x >= 0 && q.y >= 0 && q.x < ctx.fase.largura && q.y < ctx.fase.altura && tiroLivre(s,ctx,a,q,j));
      if (!trilha.length) return;
      sinal(s,out,j,22,trilha);
      agendar(s,j,200,13,a,0,0,{tipo:'raiz',trilha,obra:'F22'});
      break;
    }
    case 'F26': {
      if (!contar(3)) return;
      const x = j.x - Math.sign(a.x-j.x)*2, y = j.y - Math.sign(a.y-j.y)*2;
      if (x < 0 || y < 0 || x >= ctx.fase.largura || y >= ctx.fase.altura) return;
      sinal(s,out,j,26,[{x,y}]);
      for (const e of s.entidades) {
        if (e !== j && vivo(e) && distancia(e,{x,y}) <= 1 && podeFerir(j,e,ctx.modo) && tiroLivre(s,ctx,j,e)) {
          if (avancar(j,'F26')) aplicarEfeito(s,ctx,j,construirEfeito('acelerado',{pct:16,duracaoMs:1600}),j,null,out);
          aplicarEfeito(s,ctx,e,construirEfeito('resfriado',{pct:22,duracaoMs:2000}),j,null,out);
        }
      }
      break;
    }
    default: return;
  }
  if (tempo) (j.recargasItens ??= {})[id] = s.tick + ticksDe(tempo * 1000);
}
