import type { Container, Graphics } from 'pixi.js';
import { LoteDestrocos } from './lote-destrocos';
import type { SistemaParticulas } from './particulas';
import type { ObjetoNoMundo } from '../core/estado';
import { DURACAO_DESTRUICAO, DURACAO_RECONSTRUCAO, inicioDaVolta } from '../world/reconstrucao';
import { msDe } from '../core/tempo';
import { chama } from './objetos-mundo';
import { centroDaCelula, type Projecao } from './projecao';
import { PRESETS_MUNDO, presetDaQuebra } from './presets-mundo';

/** As duas animações percorrem a mesma trajetória em sentidos opostos. */
export class FragmentosDoCenario {
  private readonly testemunhadas = new Map<string, number>();

  private lote?: LoteDestrocos;

  montar(pai: Container, particulas?: Pick<SistemaParticulas, 'texturaDoPincel'>): void {
    this.lote = new LoteDestrocos(pai, particulas);
  }

  terminar(): void { this.lote?.terminar(); }
  destruir(): void { this.lote?.destruir(); }

  testemunhar(id: string, tick: number, visivel: boolean): void {
    if (visivel) this.testemunhadas.set(id, tick);
  }

  atualizar(agora: number): void {
    this.lote?.comecar();
    for (const [id, tick] of this.testemunhadas) if (agora - tick > DURACAO_DESTRUICAO) this.testemunhadas.delete(id);
  }

  desenhar(g: Graphics, o: ObjetoNoMundo, tick: number, proj?: Projecao, emCamera?: (x: number, y: number) => boolean, reduzido = false): void {
    const colhida = o.tipo === 'coleta' && o.ref !== 'fonte_natural';
    if (colhida && (!o.reacao || reduzido || tick - o.abertoTick >= DURACAO_DESTRUICAO)) return;
    if (emCamera && !emCamera(o.x, o.y)) return;
    const idade = tick - o.abertoTick;
    const volta = inicioDaVolta(o);
    const reverso = tick >= volta;
    const animar = !reduzido && (reverso || (idade < DURACAO_DESTRUICAO && this.testemunhadas.has(o.objetoId)));
    if (!animar && !o.destrocos) return;
    const projetar = (x: number, y: number) => {
      const c = centroDaCelula(x, y);
      return proj?.projetar(c.x, c.y) ?? c;
    };
    const p = projetar(o.x, o.y);
    const progresso = animar ? Math.max(0, reverso ? 1 - (tick - volta) / DURACAO_RECONSTRUCAO : idade / DURACAO_DESTRUICAO) : 1;
    const tempo = msDe(idade);
    if (o.reacao === 'raio' && !reverso && this.lote) {
      for (const [i, alvo] of (o.arcos ?? []).entries()) {
        if (tempo < 180 * i || (emCamera && !emCamera(alvo.x, alvo.y))) continue;
        const ponto = projetar(alvo.x, alvo.y);
        this.lote.usar('fuligem', ponto.x, ponto.y, marcaDeRaio);
      }
    }
    if (!animar && this.lote) {
      const chave = `${o.ref === 'fonte_natural' ? o.itemId : o.ref}/${o.destrocos}/${o.reacao ?? ''}/${o.x % 6}`;
      this.lote.usar(chave, p.x, p.y, modelo => this.pintar(modelo, o, 0, 0, 1, false, false, 0, projetar));
      return;
    }
    this.pintar(g, o, p.x, p.y, progresso, animar, reverso, tempo, projetar, emCamera);
  }

  private pintar(g: Graphics, o: ObjetoNoMundo, x: number, y: number, progresso: number, animar: boolean, reverso: boolean, tempo: number,
    projetar: (x: number, y: number) => { x: number; y: number }, emCamera?: (x: number, y: number) => boolean): void {
    const p = { x, y };
    const forma = o.ref === 'fonte_natural' ? o.itemId === 'erva_lunar' ? 'arbusto' : o.itemId === 'minerio_ferro' ? 'cristal' : 'madeira' : o.ref;
    const base = PRESETS_MUNDO[presetDaQuebra(forma ?? '')][0]?.cor ?? 0x9baec5;
    const cor = o.reacao === 'gelo' ? 0x97d7ee : o.reacao === 'fogo' ? 0x552d21 : o.reacao === 'trevas' ? 0x76553c : o.reacao === 'sagrado' ? 0xffdf91 : base;
    const n = animar ? 9 : (o.destrocos ?? 0);
    for (let i = 0; i < n; i++) {
      const angulo = i * 2.4 + o.x % 6;
      const raio = 4 + progresso * (9 + i * 1.7);
      const x = p.x + Math.cos(angulo) * raio;
      const y = p.y + Math.sin(angulo) * raio * 0.52 - Math.sin(progresso * Math.PI) * (12 + i);
      const alpha = i < (o.destrocos ?? 0) ? 1 : 1 - progresso;
      if (animar && this.lote?.pincel) {
        this.lote.pincel.desenhar('lasca', x, y, { sx: 0.65, rot: angulo * progresso, cor, alpha });
        continue;
      }
      g.poly([x - 5, y + 1, x + 1, y - 6, x + 5, y + 2]).fill({ color: cor, alpha });
      g.poly([x - 5, y + 1, x + 1, y - 6, x - 1, y]).fill({ color: 0xeac896, alpha: alpha * 0.5 });
    }
    if (!o.reacao || (!o.destrocos && o.tipo !== 'coleta' && o.reacao !== 'sagrado')) return;
    if (o.reacao === 'sagrado' && animar) {
      g.ellipse(x, y, 23 * progresso, 10 * progresso).stroke({ width: 2, color: 0xffefb6, alpha: 0.85 });
    } else if (o.reacao === 'trevas') {
      const h = 14 + (1 - progresso) * 19;
      g.moveTo(x, y).lineTo(x - 4, y - h).lineTo(x + 7, y - h - 4)
        .moveTo(x - 2, y - h * 0.55).lineTo(x - 12, y - h * 0.77).lineTo(x - 14, y - h)
        .stroke({ width: 2.5, color: 0x694937 });
    } else if (o.reacao === 'gelo') {
      for (const lado of [-1, 0, 1]) {
        const a = x + 7 * lado;
        const h = (24 - 8 * Math.abs(lado)) * Math.min(1, 3.5 * progresso);
        g.poly([a - 6, y, a + lado * 4, y - h, a + 6, y]).fill({ color: 0x71b5da, alpha: 0.83 });
        g.poly([a - 6, y, a + lado * 4, y - h, a, y - 3]).fill(0xc5f6ff);
      }
    } else if (o.reacao === 'terra') {
      const a = Math.min(1, progresso * 1.8) * Math.PI * 0.5;
      const dx = Math.sin(a), dy = -Math.cos(a);
      const galho = (d: number, lado: number) => [x + dx * d - dy * lado, y + dy * d + dx * lado];
      const planta = forma === 'madeira' || forma === 'arbusto' || forma === 'cogumelo';
      g.ellipse(x + 13 * dx, y + 1, 8 + 12 * dx, 4).fill({ color: 0x1c1512, alpha: 0.35 });
      g.poly([...galho(0, -4), ...galho(27, -2), ...galho(25, 3), ...galho(0, 4)]).fill(planta ? 0x704830 : cor);
      g.poly([...galho(0, -3), ...galho(24, -2), ...galho(0, 0)]).fill(0xc0925e);
      if (planta) {
        g.poly([...galho(12, -9), ...galho(25, -10), ...galho(33, 0), ...galho(24, 9), ...galho(11, 6), ...galho(17, 0)]).fill(cor);
        g.poly([...galho(12, -9), ...galho(25, -10), ...galho(33, 0), ...galho(21, -3)]).fill({ color: 0xcdcf76, alpha: 0.53 });
      }
    } else if (o.reacao === 'fogo' || o.reacao === 'raio') {
      g.ellipse(x, y, 14, 6).fill({ color: 0x301815, alpha: 0.68 });
      if (!animar || reverso) return;
      chama(g, x, y, (o.reacao === 'fogo' ? 29 : 13) * (1 - progresso), tempo);
      let de = p;
      for (const [i, destino] of (o.arcos ?? []).entries()) {
        if (tempo < 180 * i) break;
        const ate = projetar(destino.x, destino.y);
        if (emCamera && !emCamera(destino.x, destino.y)) {
          de = ate;
          continue;
        }
        if (tempo < 180 * i + 440) {
          g.moveTo(de.x, de.y - 8);
          for (let j = 1; j <= 6; j++) g.lineTo(de.x + (ate.x - de.x) * j / 6,
            de.y + (ate.y - de.y) * j / 6 - 8 + Math.sin(j * 17 + tempo * 0.055) * 5);
          g.stroke({ color: 0xe5f5ff, width: 2 });
        }
        chama(g, ate.x, ate.y, 13 * (1 - progresso), tempo);
        de = ate;
      }
    }
  }
}

function marcaDeRaio(g: Graphics): void {
  g.ellipse(0, 0, 10, 4).fill({ color: 0x3b2119, alpha: 0.5 });
}
