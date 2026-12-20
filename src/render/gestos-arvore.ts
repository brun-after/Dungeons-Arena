// 20/12/2026. As partes da árvore usam os pixels da imagem de cenário (96 px por célula).
// A geometria é construída uma única vez por despertar. A animação só move as peças.
import { Container, Graphics } from 'pixi.js';
import type { TipoArvore, ArvoreViva } from '../entities/arvore';
import type { Entidade } from '../entities/entidade';
import type { Projecao } from './projecao';
import { centroDaCelula } from './projecao';
import { msDe } from '../core/tempo';

const ESCURO = 0x180f0e;
const CASCA = 0x603c26;
const LUZ = 0x996745;
const BORDA = { color: ESCURO, width: 2 };
const OLHOS = { raivosa: 0xff753a, cacadora: 0xffdb76, pacifica: 0xc2ee8e, fujona: 0xffefc3 };

/** Um nó aberto na casca. Nos pinheiros a saia de agulhas normalmente cobre o tronco. */
function rosto(tipo: TipoArvore, nome: string): Graphics {
  const g = new Graphics({ label: 'rosto-' + tipo });
  g.poly([-16, -22, -7, -17, 0, -23, 12, -17, 17, -23, 20, -2, 14, 15, 4, 25, -8, 21, -17, 12, -20, -6]).fill(0x382218).stroke(BORDA);
  g.poly([-15, -18, -5, -12, -11, 7, -3, 19, -12, 15, -18, -4]).fill(CASCA);
  g.poly([-1, -15, 5, -19, 0, 4, -4, 7]).fill(LUZ);
  const luz = OLHOS[tipo];
  for (const sinal of [-1, 1]) {
    const x = sinal * 9;
    if (tipo === 'pacifica') {
      g.moveTo(x - 5, -2).quadraticCurveTo(x, -11, x + 5, -2).stroke({ width: 4, color: luz });
    } else if (tipo === 'fujona') {
      g.ellipse(x, -5, 7, 10).fill(luz).stroke(BORDA);
      g.ellipse(x + 1, -4, 2.7, 5).fill(ESCURO);
    } else {
      const y = tipo === 'raivosa' ? -12 : -7;
      g.poly([sinal * 2, -5, sinal * 16, y, sinal * 13, -1, x, 1, sinal * 5, 0]).fill(luz).stroke(BORDA);
      g.moveTo(sinal * 2, -7).lineTo(sinal * 16, y - 2).stroke({ width: 3, color: LUZ });
    }
  }
  if (tipo === 'fujona') g.ellipse(0, 12, 6, 7).fill(ESCURO).stroke({ width: 2, color: LUZ });
  else if (tipo === 'raivosa') g.poly([-11, 14, -6, 6, 7, 6, 12, 14, 4, 10, 0, 14, -4, 10]).fill(luz);
  else if (tipo === 'pacifica') g.moveTo(-9, 7).quadraticCurveTo(0, 19, 9, 7).stroke({ width: 3.5, color: luz });
  else g.moveTo(-7, 10).lineTo(7, 10).stroke({ width: 3, color: luz });
  g.y = nome.startsWith('morta') ? -56 : -42;
  return g;
}

/** Os dedos das raízes são ramos baixos e bifurcados. As pontas correm rente ao chão. */
function raizes(grupo: Container) {
  const ramos = Array.from({ length: 7 }, (_, i) => {
    const g = grupo.addChild(new Graphics());
    g.poly([0, -8, 23, -9, 41, -2, 62, -6, 47, 2, 54, 9, 38, 5, 24, 0, 0, 7]).fill(CASCA).stroke(BORDA);
    g.poly([0, -6, 22, -8, 40, -1, 21, -4]).fill(LUZ);
    g.poly([19, -5, 34, -18, 30, -8, 40, -5]).fill(CASCA);
    return { g, angulo: i * (Math.PI * 2 / 7) + 0.28 };
  });
  grupo.scale.y = 0.5;
  return (fase: number) => {
    for (const { g, angulo } of ramos) {
      const puxao = fase + angulo * 3;
      g.rotation = angulo + 0.16 * Math.cos(puxao);
      g.scale.x = 0.85 + 0.21 * Math.sin(puxao);
      g.y = -5 * Math.max(0, Math.cos(puxao));
    }
  };
}

/** O cotovelo e o joelho fletem em sentidos opostos. Mãos e pés acompanham o giro da segunda peça. */
function membro(grupo: Container, braco: boolean, lado: number) {
  const junta = grupo.addChild(new Container({ label: braco ? 'braço' : 'perna' }));
  const giro = new Container();
  const tamanho = braco ? 37 : 31;
  for (const parte of [junta, giro]) {
    const g = parte.addChild(new Graphics());
    g.poly([-7, 0, -4, -6, 6, -4, 6, tamanho, 1, tamanho + 4, -6, tamanho]).fill(CASCA).stroke(BORDA);
    g.poly([-5, 0, 2, -2, -3, tamanho - 2]).fill(LUZ);
  }
  junta.addChild(giro);
  giro.y = tamanho;
  const ponta = giro.addChild(new Graphics());
  ponta.y = tamanho;
  if (braco) {
    ponta.poly([-6, -4, -13, 6, -9, 9, -5, 5, -6, 18, -1, 12, 3, 20, 5, 10, 10, 15, 7, -3]).fill(LUZ).stroke(BORDA);
  } else {
    ponta.poly([-8, -4, 6, -6, 24, 3, 20, 10, -7, 8]).fill(CASCA).stroke(BORDA);
    ponta.poly([0, -2, 16, 3, 2, 3]).fill(LUZ);
  }
  junta.x = lado * (braco ? 12 : 9);
  junta.y = braco ? -30 : -6;
  return (fase: number) => {
    const passo = Math.sin(fase) * lado;
    junta.rotation = braco ? -lado * 1.75 + 0.64 * passo : 0.78 * passo - 0.45;
    giro.rotation = braco ? -lado * (0.95 + 0.6 * Math.cos(fase)) : 0.9 + 0.6 * Math.cos(fase) * lado;
  };
}

function correr(grupo: Container) {
  const gestos = [membro(grupo, true, -1), membro(grupo, true, 1), membro(grupo, false, -1), membro(grupo, false, 1)];
  return (fase: number, sentido: number) => {
    grupo.scale.x = sentido;
    for (const gesto of gestos) gesto(fase);
  };
}

function folhas(raiz: Container, nome: string) {
  const grupo = raiz.addChild(new Container({ label: 'folhas' }));
  const seca = nome.startsWith('outono') || nome.startsWith('morta');
  const cores = seca ? [0xe78b38, 0xffd36a, 0xcf5526] : [0x8da838, 0xc4dc71, 0x5da969];
  const laminas = Array.from({ length: 12 }, (_, i) => {
    const g = grupo.addChild(new Graphics());
    g.poly([-14, 1, -3, -6, 3, -4, 15, 1, -4, 5]).fill(cores[i % 3] ?? 0x77994b).stroke({ width: 1.4, color: 0x402c13 });
    g.poly([-15, 1, 3, -1, 15, 1, -4, 2]).fill(0xfff5bb);
    return g;
  });
  return { grupo, laminas };
}

export function montarGestos(raiz: Container, tronco: Container, arvore: ArvoreViva) {
  const fujona = arvore.tipo === 'fujona';
  const membros = tronco.addChildAt(new Container({ label: fujona ? 'membros' : 'raízes' }), 0);
  const mover = fujona ? correr(membros) : raizes(membros);
  const face = tronco.addChild(rosto(arvore.tipo, arvore.visual.nome));
  let rajada: ReturnType<typeof folhas> | undefined;
  let acao: Entidade['acao'] = null;
  let sentido = 1;
  let ultimoX = raiz.x;

  return (e: Entidade, p: Projecao, tick: number, agoraMs: number, reduzido: boolean, ergue: number, alcance: number) => {
    const dx = raiz.x - ultimoX;
    ultimoX = raiz.x;
    if (Math.abs(dx) > 0.05) sentido = dx > 0 ? 1 : -1;
    const correndo = e.arvore?.modo === 'fugindo';
    const fase = reduzido ? 0.35 : agoraMs * (correndo ? 0.022 : fujona ? 0.011 : 0.007) + arvore.visual.x;
    mover(fase, sentido);
    membros.visible = face.visible = ergue > 0;
    membros.alpha = face.alpha = ergue;
    tronco.y = -ergue * (fujona ? 52 + 13 * Math.sin(fase) ** 2 : 10 + 3 * Math.cos(fase));
    tronco.rotation = ergue * (fujona ? sentido * 0.11 + Math.sin(fase) * 0.09 : Math.sin(fase) * 0.027);
    tronco.scale.y = 1;
    if (rajada) rajada.grupo.visible = false;
    if (e.acao) acao = e.acao;
    if (!acao || !ergue) { acao = null; return; }

    const t = (tick - acao.inicioTick) / Math.max(1, acao.lancamentoTick - acao.inicioTick);
    const desde = msDe(tick - acao.lancamentoTick);
    if (desde > 340 || (!e.acao && desde < -50)) { acao = null; return; }
    const angulo = Math.atan2(acao.alvoY - e.py, acao.alvoX - e.px);
    if (acao.habilidadeId === 'cabecada_arvore') {
      // Recolhe a copa, abaixa o galho para o lado do golpe e recobra o eixo.
      const forca = t < 0.72 ? -0.25 * t / 0.72 : t < 1 ? (t - 0.72) * 1.25 / 0.28 - 0.25 : 1 - desde / 340;
      const peso = forca * (reduzido ? 0.2 : 1);
      tronco.rotation += Math.cos(angulo + Math.PI / 4) * 0.62 * peso;
      tronco.scale.y = 1 - 0.34 * Math.sin(angulo + Math.PI / 4) * peso;
    } else if (acao.habilidadeId === 'folhas_arvore') {
      // A primeira fileira parte antes da resolução para tocar no alvo quando o cone acerta.
      rajada ??= folhas(raiz, arvore.visual.nome);
      rajada.grupo.visible = true;
      const saida = Math.min(1, Math.max(0, (t - 0.77) / 0.23));
      const esc = raiz.scale.x;
      const n = rajada.laminas.length;
      for (const [i, g] of rajada.laminas.entries()) {
        const a = angulo + ((i + 0.5) / n - 0.5) * 1.4;
        const c = centroDaCelula(e.px + alcance * Math.cos(a), e.py + alcance * Math.sin(a));
        const q = p.projetar(c.x, c.y);
        const f = reduzido ? a : t * 6 + i * 2.4;
        g.x = Math.cos(f) * 87 * (1 - saida) + (q.x - raiz.x) / esc * saida;
        g.y = (-134 + Math.sin(f) * 45) * (1 - saida) + ((q.y - raiz.y) / esc - 26) * saida;
        g.rotation = (1 - saida) * f + saida * Math.atan2(q.y - raiz.y, q.x - raiz.x);
        g.alpha = Math.min(1, t * 5, 1 - desde / 340);
      }
    }
  };
}
