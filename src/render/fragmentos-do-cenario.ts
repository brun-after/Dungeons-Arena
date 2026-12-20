import type { Container, Graphics } from 'pixi.js';
import { LoteDestrocos } from './lote-destrocos';
import type { SistemaParticulas } from './particulas';
import type { ObjetoNoMundo } from '../core/estado';
import { DURACAO_DESTRUICAO, DURACAO_RECONSTRUCAO, inicioDaVolta } from '../world/reconstrucao';
import { msDe } from '../core/tempo';
import { chama } from './objetos-mundo';
import { centroDaCelula, type Projecao } from './projecao';
import { formaDoDestroco } from '../combat/telecinese';
import { ALTURA_PX, materialDaPeca, pecaDaPilha, pecaNoPixi } from './pecas-de-cenario';
import type { Destrocos3d } from './cena3d/destrocos3d';

/** As duas animações percorrem a mesma trajetória em sentidos opostos. */
export class FragmentosDoCenario {
  private readonly testemunhadas = new Map<string, number>();

  cena3d: Destrocos3d | undefined;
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
    const soltos = o.tipo === 'destrocos';
    if (soltos && tick >= volta) return;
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
    const material = materialDaPeca(formaDoDestroco(o), o.reacao);
    for (let i = 0; i < (o.destrocos ?? 0); i++) {
      const peca = pecaDaPilha(o, i, material, progresso);
      if (o.dispersao && !reduzido) {
        const k = Math.max(0, Math.min(1, (tick-o.dispersao.tick)/20));
        peca.x += (o.dispersao.x-o.x)*(1-k);
        peca.y += (o.dispersao.y-o.y)*(1-k);
        peca.altura += 3.2*k*(1-k);
        peca.giro += (1-k)*Math.PI*2;
      }
      if (this.cena3d) this.cena3d.desenhar(peca);
      else if (this.lote) pecaNoPixi(this.lote, peca, projetar);
      else {
        const base = projetar(peca.x, peca.y);
        const x = base.x, y = base.y - peca.altura * ALTURA_PX;
        g.poly([x - 7, y, x - 3, y - 5, x + 6, y - 3, x + 5, y + 4, x - 4, y + 3]).fill(peca.cor);
        g.poly([x - 7, y, x - 3, y - 5, x + 6, y - 3, x, y]).fill({ color: 0xffedc6, alpha: 0.55 });
        g.poly([x - 7, y, x, y, x + 5, y + 4, x - 4, y + 3]).fill({ color: 0x1c1220, alpha: 0.45 });
      }
    }
    if (soltos || (!animar && !o.reacao)) return;
    if (!animar && this.lote) {
      const chave = `${o.ref === 'fonte_natural' ? o.itemId : o.ref}/${o.destrocos}/${o.reacao ?? ''}/${o.x % 6}`;
      this.lote.usar(chave, p.x, p.y, modelo => { this.pintar(modelo, o, 0, 0, 1, false, false, 0, projetar); });
      return;
    }
    this.pintar(g, o, p.x, p.y, progresso, animar, reverso, tempo, projetar, emCamera);
  }

  private pintar(g: Graphics, o: ObjetoNoMundo, x: number, y: number, progresso: number, animar: boolean, reverso: boolean, tempo: number,
    projetar: (x: number, y: number) => { x: number; y: number }, emCamera?: (x: number, y: number) => boolean): void {
    const p = { x, y };
    const forma = formaDoDestroco(o);
    const { cor } = materialDaPeca(forma, o.reacao);
    // Partículas pequenas são independentes das peças que podem sair da pilha durante a quebra.
    for (let i = 5; animar && i < 9; i++) {
      const angulo = i * 2.4 + o.x % 6;
      const raio = 4 + progresso * (9 + i * 1.7);
      const x = p.x + Math.cos(angulo) * raio;
      const y = p.y + Math.sin(angulo) * raio * 0.52 - Math.sin(progresso * Math.PI) * (12 + i);
      const alpha = 1 - progresso;
      if (this.lote?.pincel) {
        this.lote.pincel.desenhar('lasca', x, y, { sx: 0.65, rot: angulo * progresso, cor, alpha });
        continue;
      }
      g.poly([x - 5, y + 1, x + 1, y - 6, x + 5, y + 2]).fill({ color: cor, alpha });
      g.poly([x - 5, y + 1, x + 1, y - 6, x - 1, y]).fill({ color: 0xeac896, alpha: alpha * 0.5 });
    }
    if (!o.reacao || (!o.destrocos && o.tipo !== 'coleta' && o.reacao !== 'sagrado')) return;
    const lote = animar ? this.lote : undefined;
    if (o.reacao === 'sagrado' && animar) {
      if (lote) lote.usar('luz', x, y, luz, 0, progresso);
      else luz(g, x, y, progresso);
    } else if (o.reacao === 'trevas') {
      const escala = 1 + (1 - progresso) * 1.36;
      if (lote) lote.usar('seco', x, y, seco, 0, 1, escala);
      else seco(g, x, y, escala);
    } else if (o.reacao === 'gelo') {
      const escala = Math.min(1, 3.5 * progresso);
      if (lote) lote.usar('gelo', x, y, gelo, 0, 1, escala);
      else gelo(g, x, y, escala);
    } else if (o.reacao === 'terra') {
      const rot = (Math.min(1, progresso * 1.8) - 1) * Math.PI * 0.5;
      const planta = forma === 'madeira' || forma === 'arbusto' || forma === 'cogumelo';
      if (lote) {
        const dx = Math.cos(rot);
        lote.usar('sombra', x + 13 * dx, y + 1, sombra, 0, (8 + 12 * dx) / 20, 1);
        lote.usar(`queda/${forma}`, x, y, modelo => { queda(modelo, planta, cor); }, rot);
      } else {
        sombra(g, x + 13, y + 1);
        queda(g, planta, cor, x, y);
      }
    } else if (o.reacao === 'fogo' || o.reacao === 'raio') {
      if (lote) lote.usar('cinza', x, y, cinza);
      else cinza(g, x, y);
      if (!animar || reverso) return;
      const queimar = (x: number, y: number, altura: number) => {
        const h = altura * (1 - progresso);
        if (lote?.pincel) lote.pincel.desenhar('labareda', x, y - h * 0.48, { sx: h / 22, rot: tempo / 65 });
        else chama(g, x, y, h, tempo);
      };
      queimar(x, y, o.reacao === 'fogo' ? 29 : 13);
      let de = p;
      for (const [i, destino] of (o.arcos ?? []).entries()) {
        if (tempo < 180 * i) break;
        const ate = projetar(destino.x, destino.y);
        if (emCamera && !emCamera(destino.x, destino.y)) {
          de = ate;
          continue;
        }
        if (tempo < 180 * i + 440) {
          if (lote?.pincel) lote.pincel.esticar('voltaico', { x: de.x, y: de.y - 8 }, { x: ate.x, y: ate.y - 8 }, 24, { cor: 0xe5f5ff });
          else {
            g.moveTo(de.x, de.y - 8);
            for (let j = 1; j <= 6; j++) g.lineTo(de.x + (ate.x - de.x) * j / 6,
              de.y + (ate.y - de.y) * j / 6 - 8 + Math.sin(j * 17 + tempo * 0.055) * 5);
            g.stroke({ color: 0xe5f5ff, width: 2 });
          }
        }
        queimar(ate.x, ate.y, 13);
        de = ate;
      }
    }
  }
}

function marcaDeRaio(g: Graphics): void {
  g.ellipse(0, 0, 10, 4).fill({ color: 0x3b2119, alpha: 0.5 });
}

function luz(g: Graphics, x = 0, y = 0, escala = 1): void {
  g.ellipse(x, y, 23 * escala, 10 * escala).stroke({ width: 2, color: 0xffefb6, alpha: 0.85 });
}

function cinza(g: Graphics, x = 0, y = 0): void {
  g.ellipse(x, y, 14, 6).fill({ color: 0x301815, alpha: 0.68 });
}

function seco(g: Graphics, x = 0, y = 0, escala = 1): void {
  const h = 14 * escala;
  g.moveTo(x, y).lineTo(x - 4, y - h).lineTo(x + 7, y - h - 4)
    .moveTo(x - 2, y - h * 0.55).lineTo(x - 12, y - h * 0.77).lineTo(x - 14, y - h)
    .stroke({ width: 2.5, color: 0x694937 });
}

function gelo(g: Graphics, x = 0, y = 0, escala = 1): void {
  for (const lado of [-1, 0, 1]) {
    const a = x + 7 * lado;
    const h = (24 - 8 * Math.abs(lado)) * escala;
    g.poly([a - 6, y, a + lado * 4, y - h, a + 6, y]).fill({ color: 0x71b5da, alpha: 0.83 });
    g.poly([a - 6, y, a + lado * 4, y - h, a, y - 3]).fill(0xc5f6ff);
  }
}

function sombra(g: Graphics, x = 0, y = 0): void {
  g.ellipse(x, y, 20, 4).fill({ color: 0x1c1512, alpha: 0.35 });
}

function queda(g: Graphics, planta: boolean, cor: number, x = 0, y = 0): void {
  g.poly([x, y - 4, x + 27, y - 2, x + 25, y + 3, x, y + 4]).fill(planta ? 0x704830 : cor);
  g.poly([x, y - 3, x + 24, y - 2, x, y]).fill(0xc0925e);
  if (planta) {
    g.poly([x + 12, y - 9, x + 25, y - 10, x + 33, y, x + 24, y + 9, x + 11, y + 6, x + 17, y]).fill(cor);
    g.poly([x + 12, y - 9, x + 25, y - 10, x + 33, y, x + 21, y - 3]).fill({ color: 0xcdcf76, alpha: 0.53 });
  }
}
