// 20/12/2026. Desenho das árvores móveis. Nenhuma placa, silhueta ou barra entrega uma árvore adormecida.
// Só entram aqui os poucos exemplares do encontro, na mesma passagem que já desenha as entidades.
import { Container, Graphics, Sprite } from 'pixi.js';
import type { ContextoSimulacao } from '../core/contexto';
import type { ArvoreViva } from '../entities/arvore';
import type { Entidade, PontoVisual } from '../entities/entidade';
import { raioDaSombra } from '../world/camuflagem';
import {
  aplicarPecaDoCenario, carregarPecaDoCenario, criarSombraDoCenario, esmaecerPecaDoCenario, posicionarPecaDoCenario,
} from './cenario-iso';
import { montarGestos } from './gestos-arvore';
import type { InspecaoDeCriaturas } from './inspecao-criaturas';
import { sumidoPara } from './movimento-visual';
import { centroDaCelula, type Projecao } from './projecao';
import { corDoHp } from './sprites';
import type { Palco } from './stage';

type Camadas = Pick<Palco, 'entidades' | 'terreno' | 'rotulos'>;

interface Quadro {
  inspecao: InspecaoDeCriaturas;
  local: Entidade | undefined;
  posicao: (e: Entidade) => PontoVisual;
  proj: Projecao;
  agoraMs: number;
  tickVisual: number;
  reduzido: boolean;
  oculto: ((x: number, y: number) => boolean) | undefined;
}

interface Corpo {
  raiz: Container;
  sombra: Sprite;
  tronco: Container;
  imagem: Sprite;
  animar?: ReturnType<typeof montarGestos>;
  ultimoMs: number;
  ergue: number;
}

interface Desenho {
  corpo?: Corpo;
  marca?: Graphics;
}

function criarCorpo(palco: Camadas, id: string, nome: ArvoreViva['visual']['nome'], agoraMs: number): Corpo {
  const raiz = palco.entidades.addChild(new Container({ label: id }));
  const sombra = palco.terreno.addChild(criarSombraDoCenario());
  const tronco = raiz.addChild(new Container());
  const imagem = tronco.addChild(new Sprite());
  imagem.label = nome;
  imagem.visible = false;
  void carregarPecaDoCenario(nome)?.then(t => {
    if (!imagem.destroyed) aplicarPecaDoCenario(imagem, nome, t);
  }).catch(() => undefined);
  return { raiz, sombra, tronco, imagem, ultimoMs: agoraMs - 16, ergue: 0 };
}

function desenharCorpo(c: Corpo, e: Entidade, a: ArvoreViva, ctx: ContextoSimulacao, q: Quadro, x: number, y: number): void {
  const { raiz, sombra, imagem, tronco } = c;
  const dt = Math.max(0, q.agoraMs - c.ultimoMs);
  c.ultimoMs = q.agoraMs;
  const { nome, escala } = a.visual;
  const regras = ctx.balance.mundo.noite.camuflagem;
  const mata = raioDaSombra(ctx.fase, e.x, e.y, regras) / regras.raioSombra;
  posicionarPecaDoCenario(raiz, sombra, { nome, escala, x, y }, q.proj, mata);
  sombra.visible = true;
  raiz.visible = imagem.visible;
  const local = q.local && q.posicao(q.local);
  const pj = local && centroDaCelula(local.x, local.y);
  // A copa ainda dá passagem à vista do jogador, mas a expressão e os galhos continuam legíveis.
  raiz.alpha = imagem.alpha;
  esmaecerPecaDoCenario(raiz, nome, pj ? q.proj.projetar(pj.x, pj.y) : null, dt);
  imagem.alpha = raiz.alpha;
  raiz.alpha = 1;
  if (a.modo === 'dormindo' && c.ergue === 0) return;

  c.ergue = a.modo === 'dormindo' ? 0 : q.reduzido ? 1 : Math.min(1, c.ergue + dt / 190);
  c.animar ??= montarGestos(raiz, tronco, a);
  c.animar(e, q.proj, q.tickVisual, q.agoraMs, q.reduzido, c.ergue, ctx.conteudo.habilidades.get('folhas_arvore')?.raioArea ?? 4);
}

export class ArvoresNaCena {
  private readonly itens = new Map<string, Desenho>();

  constructor(private readonly palco: Camadas, private readonly cena3d: boolean) {}

  desenhar(e: Entidade, a: ArvoreViva, ctx: ContextoSimulacao, q: Quadro): void {
    let item = this.itens.get(e.id);
    if (!item) this.itens.set(e.id, item = {});
    if (item.marca) item.marca.visible = false;
    const pos = q.posicao(e);
    if (e.morto || q.oculto?.(pos.x, pos.y)) {
      if (item.corpo) item.corpo.raiz.visible = item.corpo.sombra.visible = false;
      return;
    }
    const { nome, x: vx, y: vy } = a.visual;
    const x = pos.x + (vx - Math.round(vx)), y = pos.y + (vy - Math.round(vy));
    if (!this.cena3d) {
      item.corpo ??= criarCorpo(this.palco, e.id, nome, q.agoraMs);
      desenharCorpo(item.corpo, e, a, ctx, q, x, y);
    }
    if (a.modo === 'dormindo') return;

    // Na cena 3D o próprio cenário desenha o corpo. Só o alvo e a luta precisam de interface.
    const alvo = q.local?.alvoSelecionado === e.id;
    const mostrarVida = a.modo === 'perseguindo' || e.hp < e.hpMax || alvo;
    const c = centroDaCelula(x, y);
    const p = q.proj.projetar(c.x, c.y);
    if (q.local && (this.cena3d || item.corpo?.raiz.visible) && !sumidoPara(e, q.local, Math.floor(q.tickVisual), ctx.modo)) {
      q.inspecao.arvore(ctx, e, p, mostrarVida);
    }
    if (!mostrarVida) return;
    const marca = item.marca ??= this.palco.rotulos.addChild(new Graphics({ label: e.id + ':rotulos' }));
    marca.position.set(p.x, p.y);
    marca.visible = true;
    marca.clear();
    if (alvo) marca.ellipse(0, 0, 23, 11.5).stroke({ width: 2.5, color: q.local?.alvoTravado ? 0xff7043 : 0xf1c40f });
    const vida = e.hp / Math.max(1, e.hpMax);
    marca.rect(-21, 16, 42, 6).fill(0x100c09);
    marca.rect(-20, 17, 40 * vida, 4).fill(corDoHp(vida));
    if (e.acao) {
      const fase = (q.tickVisual - e.acao.inicioTick) / Math.max(1, e.acao.lancamentoTick - e.acao.inicioTick);
      marca.rect(-21, 22, 42, 5).fill(0x100c09);
      marca.rect(-20, 23, 40 * Math.min(1, Math.max(0, fase)), 3).fill(0xff7b54);
    }
  }

  removerAusentes(vistos?: ReadonlySet<string>, aoRemover?: (id: string) => void): void {
    if (!this.itens.size) return;
    for (const [id, item] of this.itens) {
      if (vistos?.has(id)) continue;
      item.corpo?.raiz.destroy({ children: true });
      item.corpo?.sombra.destroy();
      item.marca?.destroy();
      this.itens.delete(id);
      aoRemover?.(id);
    }
  }
}
