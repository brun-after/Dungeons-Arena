import type { Graphics } from 'pixi.js';
import type { EstadoJogo } from '../core/estado';
import type { EfeitoAtivo, Entidade } from '../entities/entidade';
import type { Celula } from '../core/comandos';

/** Sinais presos ao efeito vivo. Purificação, resistência, morte e gasto de escudo encurtam o desenho no mesmo quadro. */
export function sinalDoEstado(f: Pick<EfeitoAtivo, 'tipo' | 'habilidadeId'>): string | undefined {
  switch (f.tipo) {
    case 'dano_periodico': return f.habilidadeId === 'marca_de_area' ? 'glifo_sombrio' : undefined;
    case 'aparando': return f.habilidadeId === 'postura_de_aparo' ? 'guarda' : undefined;
    case 'contragolpe': return f.habilidadeId === 'contragolpe' ? 'resposta' : undefined;
    case 'presagio': return f.habilidadeId === 'pressagio' ? 'pressagio' : undefined;
    case 'silenciar': return f.habilidadeId === 'mente_partida' || f.habilidadeId === 'toque_silente' ? 'silencio' : undefined;
    case 'resfriado': return f.habilidadeId === 'toque_glacial' || f.habilidadeId === 'estilhaco_gelido' ? 'frio' : undefined;
    case 'cego': return f.habilidadeId === 'toque_do_vazio' ? 'iris' : undefined;
    case 'atordoar': return f.habilidadeId === 'golpe_atordoante' || f.habilidadeId === 'golpe_demoniaco' ? 'estrelas' : undefined;
    case 'atolado': return f.habilidadeId === 'bocejo' ? 'palpebra' : f.habilidadeId === 'olho_do_obelisco' ? 'passos' : undefined;
    case 'enraizado': return f.habilidadeId === 'estaca_de_pedra' || f.habilidadeId === 'leitura_armadilha' ? 'raiz' : undefined;
    case 'eletrizado': return f.habilidadeId === 'faisca_da_bobina' ? 'carga' : undefined;
    case 'sem_ataque': return f.habilidadeId === 'leitura_hesitacao' ? 'hesitar' : undefined;
    case 'desafiado': return f.habilidadeId === 'leitura_provocar' ? 'vinculo' : undefined;
    case 'apavorar': return f.habilidadeId === 'leitura_medo' ? 'sobressalto' : undefined;
    case 'envenenado': return f.habilidadeId === 'leitura_contagio' || f.habilidadeId === 'dardo_toxico' ? 'contagio' : undefined;
    case 'marcado': return f.habilidadeId === 'sorver_seiva' ? 'seiva' : f.habilidadeId === 'leitura_revelar' ? 'revelar' : undefined;
    case 'fantasma': return f.habilidadeId === 'leitura_sombra' ? 'sombra' : undefined;
    case 'sangrando': return ['garra_de_harpia', 'picadas', 'mordida_faminta', 'flagelo', 'corte_dilacerante'].includes(f.habilidadeId ?? '') ? 'sangue' : undefined;
    case 'escudo': return f.habilidadeId === 'pregacao' ? 'placa' : undefined;
  }
  return undefined;
}

export function desenharEstadoDoBestiario(g: Graphics, sinal: string, q: Celula, fonte: Celula | null, tempo: number): void {
  const { x, y } = q;
  const topo = y - 27, fase = tempo / 220;
  const traco = { width: 2, color: 0xe8d8b4, alpha: 0.93 };
  switch (sinal) {
    case 'guarda':
    case 'resposta': {
      const lado = sinal === 'guarda' ? 1 : -1;
      g.moveTo(x+lado*4,y-9).lineTo(x+lado*12,y-22).lineTo(x+lado*10,y-11)
        .stroke({ width: 1.8, color: sinal === 'guarda' ? 0xc5dae9 : 0xe3d7ba });
      g.moveTo(x+lado*3,y-12).lineTo(x+lado*10,y-8).stroke({ width: 1.7, color: 0xbda77f });
      break;
    }
    case 'glifo_sombrio':
      g.ellipse(x, y, 11, 4.5).fill({ color: 0x271934, alpha: 0.82 }).stroke({ width: 1.4, color: 0xc8a0ec });
      g.moveTo(x-5,y-1).lineTo(x,y+2).lineTo(x+5,y-1).moveTo(x,y+2).lineTo(x,y-5).stroke({ width: 1.5, color: 0xe0c9fb });
      break;
    case 'placa':
      g.poly([x-9,y-21,x-1,y-24,x+8,y-20,x+6,y-9,x,y-5,x-7,y-9]).fill({ color: 0xbe954a, alpha: 0.8 }).stroke({ ...traco, color: 0xffeaaa });
      break;
    case 'estrelas':
      for (let i=0; i<3; i++) {
        const a = fase + i * Math.PI * 2 / 3, cx = x + Math.cos(a)*10, cy = topo - 4 + Math.sin(a)*2.5;
        g.star(cx, cy, 4, 2.9, 1.2, a).fill(0xffdf68);
      }
      break;
    case 'silencio':
      g.moveTo(x+6,topo-3).arc(x,topo,7,-0.45,Math.PI*1.12).stroke(traco);
      g.moveTo(x-5,topo+6).lineTo(x+5,topo-6).stroke({ ...traco, color: 0xc7acd3 });
      break;
    case 'frio':
      for (const d of [-7,0,7]) g.poly([x+d-3,y+2,x+d-1,y-5-Math.abs(d)*0.4,x+d+4,y+2]).fill(0xa4e2f0).stroke({ width: 1, color: 0xf1fbfc });
      break;
    case 'pressagio':
    case 'iris': {
      const abertura = 1.8 + 0.6*Math.cos(fase);
      const alturaOlho = sinal === 'iris' ? topo - 11 : topo;
      g.ellipse(x,alturaOlho,8,4.5).stroke({ ...traco, color: 0xc4a9da });
      g.ellipse(x,alturaOlho,abertura,4).fill(0x45304f);
      break;
    }
    case 'palpebra':
      for (const lado of [-1,1]) g.moveTo(x+lado*5-3,topo-1).quadraticCurveTo(x+lado*5,topo+4,x+lado*5+3,topo-1).stroke(traco);
      break;
    case 'passos':
      for (const lado of [-1,1]) g.ellipse(x+lado*5,y+lado*2,2.2,4).fill(0xa09cba);
      break;
    case 'seiva':
      g.poly([x,topo-7,x+5,topo+1,x,topo+6,x-5,topo+1]).fill(0x7b9f38).stroke({ ...traco, color: 0xdcf098 });
      break;
    case 'revelar':
      g.ellipse(x,topo,8.5,4.4).stroke(traco); g.circle(x,topo,2.5).fill(traco.color);
      break;
    case 'hesitar':
      g.moveTo(x-3,topo-5).lineTo(x-3,topo+5).moveTo(x+3,topo-5).lineTo(x+3,topo+5).stroke(traco);
      break;
    case 'sobressalto':
      g.moveTo(x-7,topo+2).lineTo(x-5,topo-5).lineTo(x-2,topo).moveTo(x+3,topo).lineTo(x+6,topo-5).lineTo(x+8,topo+2).stroke(traco);
      break;
    case 'vinculo':
      if (fonte) g.moveTo(x,y-6).lineTo(fonte.x,fonte.y-6).stroke({ width: 1.4, color: 0xff956c, alpha: 0.52 });
      break;
    case 'contagio':
      for (let i=0; i<3; i++) g.circle(x+5*Math.cos(i*2.1),topo+4*Math.sin(i*2.1),2.5).fill(0x9fc967);
      break;
    case 'raiz':
      for (const lado of [-1,1]) g.moveTo(x+lado*10,y+2).lineTo(x+lado*5,y-4).lineTo(x+lado*7,y-7).stroke({ ...traco, color: 0xb8a184 });
      break;
    case 'carga':
      g.poly([x+1,topo-7,x-4,topo+1,x,topo+1,x-1,topo+7,x+5,topo-2,x+1,topo-2]).fill(0xe8d57b);
      break;
    case 'sangue':
      g.ellipse(x+6,y-9+(tempo%650)/90,1.8,2.9).fill(0xc13446);
      break;
    case 'sombra':
      g.ellipse(x-5,y,10,3).fill({ color: 0x725084, alpha: 0.65 });
      g.moveTo(x-15,y-6).lineTo(x-7,y-8).moveTo(x-15,y-1).lineTo(x-9,y-3).stroke({ ...traco, color: 0xc399ce });
      break;
  }
}

export function desenharEstadosDoBestiario(g: Graphics, estado: EstadoJogo, tela: (e: Entidade) => Celula,
  visivel: (e: Entidade) => boolean, tempo: number): void {
  for (const e of estado.entidades) {
    if (e.morto || !visivel(e)) continue;
    for (const f of e.efeitos) {
      const sinal = f.ateTick > estado.tick && sinalDoEstado(f);
      if (!sinal) continue;
      const fonte = sinal === 'vinculo' ? estado.entidades.find(quem => quem.id === f.origemId && !quem.morto && visivel(quem)) : undefined;
      desenharEstadoDoBestiario(g, sinal, tela(e), fonte ? tela(fonte) : null, tempo);
    }
  }
}
