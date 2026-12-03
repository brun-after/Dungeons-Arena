// Números de dano e cura saindo do alvo (§2.7 "Rolagem de dados"): cor por resultado, marca de
// crítico, "0" na falha crítica e escalonamento de 80 ms entre alvos de uma área. Nunca bloqueia
// a ação. Com movimento reduzido, só o número final, parado.
// Marco 13 (14/10/2026): guarda a célula e projeta a cada quadro (troca de visão no meio do número).
// Ajuste de 15/10/2026 (D-060): o d20 desenhado sobre o alvo nos extremos (16+ e falha), com pulo de escala.
// Marco 26 (29/10/2026, D-122): os textos são reaproveitados (um estoque por tipo) e há um teto de números vivos;
// antes, cada número criava e destruía um Text (desenho do texto e textura nova), e as lutas cheias do fim da sessão
// geravam engasgos do coletor no celular.

import { Container, Graphics, Text } from 'pixi.js';
import { CELULA_PX } from './camera-calculo';
import { centroDaCelula, type Projecao } from './projecao';
import { FONTE_DO_JOGO } from '../ui/runa-texto';

/** 25/11/2026: os números na fonte do jogo (o negrito do Pixi engrossa o traço fino da serifa no tamanho pequeno). */
const FONTE_NUMEROS = `"${FONTE_DO_JOGO}", Georgia, serif`;

const VIDA_MS = 900;
const SUBIDA_PX = 34;
export const ESCALONAMENTO_MS = 80;

// Marco 48 (20/11/2026, D-193): 'estado' é o tique de um estado (na cor do elemento) e 'reacao' o dano que o
// elemento faz além do golpe (descarga, estilhaço, eco, reação), maior e separado do número do golpe.
// Marco 53 (22/11/2026, D-203): 'xp' é o XP ganho, subindo do personagem como o ouro (antes, só no registro).
export type TipoNumero = 'dano' | 'critico' | 'falha' | 'cura' | 'recurso' | 'esquiva' | 'ouro' | 'estado' | 'reacao' | 'xp' | 'tecnica';

const ESTILO: Readonly<Record<TipoNumero, { cor: number; tamanho: number }>> = {
  dano: { cor: 0xece8f4, tamanho: 18 },
  critico: { cor: 0xf39c12, tamanho: 24 },
  falha: { cor: 0x8e8a99, tamanho: 16 },
  cura: { cor: 0x2ecc71, tamanho: 18 },
  recurso: { cor: 0x5dade2, tamanho: 18 },
  esquiva: { cor: 0x8e8a99, tamanho: 14 },
  ouro: { cor: 0xf1c40f, tamanho: 18 },
  estado: { cor: 0xece8f4, tamanho: 15 },
  reacao: { cor: 0xffd27a, tamanho: 21 },
  tecnica: { cor: 0xf4cf88, tamanho: 13 },
  xp: { cor: 0xb98cff, tamanho: 18 },
};

/** d20 nos extremos: cor da faixa (dourado no bom, vermelho na falha). */
const COR_DADO = { bom: 0xf1c40f, falha: 0xe74c3c } as const;
const VIDA_DADO_MS = 800;
/** Teto de números (sem contar o d20) na tela ao mesmo tempo; passando dele, o mais antigo sai. */
export const MAX_NUMEROS_VIVOS = 40;

interface Numero {
  texto: Container;
  /** O tipo do texto reaproveitável (null no d20, que é destruído). */
  tipo: TipoNumero | null;
  inicioMs: number;
  /** O d20 desenhado (pulo de escala e vida própria). */
  dado: boolean;
  /** Célula de origem e o desvio horizontal (px de tela) para números simultâneos. */
  celulaX: number;
  celulaY: number;
  desvio: number;
  linha?: number;
}

export class CamadaNumeros {
  private readonly vivos: Numero[] = [];
  private readonly livres = new Map<TipoNumero, Text[]>();

  constructor(
    private readonly camada: Container,
    private readonly movimentoReduzido: () => boolean,
    private readonly projecao: () => Projecao,
  ) {}

  /** `celulaX/Y` em células; `atrasoMs` para escalonar números de área. */
  /** `cor` troca a cor do tipo (o elemento do estado); o texto reaproveitado volta à cor do tipo sem ela. */
  mostrar(conteudo: string, tipo: TipoNumero, celulaX: number, celulaY: number, agoraMs: number, atrasoMs = 0, cor?: number): void {
    if (this.vivos.reduce((n, v) => n + (v.dado ? 0 : 1), 0) >= MAX_NUMEROS_VIVOS) {
      const i = this.vivos.findIndex((v) => !v.dado);
      const velho = i >= 0 ? this.vivos[i] : undefined;
      if (velho) {
        this.vivos.splice(i, 1);
        this.soltar(velho);
      }
    }
    const texto = this.texto(tipo);
    if (texto.text !== conteudo) texto.text = conteudo;
    const fill = cor ?? ESTILO[tipo].cor;
    if (texto.style.fill !== fill) texto.style.fill = fill;
    texto.visible = false;
    texto.alpha = 1;
    // Pequeno desvio horizontal para números simultâneos não se sobreporem.
    const desvio = ((this.vivos.length % 3) - 1) * 10;
    const inicioMs = agoraMs + atrasoMs;
    let linha: number | undefined;
    if (tipo === 'tecnica') {
      const ocupadas = new Set(this.vivos.filter(n => n.linha !== undefined && Math.abs(n.inicioMs-inicioMs) < VIDA_MS &&
        Math.max(Math.abs(n.celulaX-celulaX), Math.abs(n.celulaY-celulaY)) <= 3).map(n => n.linha));
      linha = 0;
      while (ocupadas.has(linha)) linha++;
    }
    this.vivos.push({ texto, tipo, inicioMs, celulaX, celulaY, desvio, dado: false, ...(linha !== undefined && { linha }) });
  }

  /** Um Text do estoque do tipo, ou um novo. */
  private texto(tipo: TipoNumero): Text {
    const reaproveitado = this.livres.get(tipo)?.pop();
    if (reaproveitado) return reaproveitado;
    const estilo = ESTILO[tipo];
    const texto = new Text({
      text: '',
      style: {
        fontFamily: FONTE_NUMEROS,
        fontSize: estilo.tamanho,
        fontWeight: '700',
        fill: estilo.cor,
        stroke: { color: 0x000000, width: tipo === 'tecnica' ? 2 : 4 },
      },
    });
    texto.anchor.set(0.5);
    this.camada.addChild(texto);
    return texto;
  }

  /** O número que acabou: o texto volta ao estoque escondido (o d20 é destruído). */
  private soltar(n: Numero): void {
    if (n.dado || !n.tipo || !(n.texto instanceof Text)) {
      n.texto.destroy({ children: true });
      return;
    }
    n.texto.visible = false;
    const livres = this.livres.get(n.tipo) ?? [];
    if (livres.length >= MAX_NUMEROS_VIVOS) {
      n.texto.destroy();
      return;
    }
    livres.push(n.texto);
    this.livres.set(n.tipo, livres);
  }

  /** Ajuste de 15/10/2026: o d20 sobre o alvo, só nos extremos (quem chama decide). */
  mostrarDado(valor: number, faixa: keyof typeof COR_DADO, celulaX: number, celulaY: number, agoraMs: number): void {
    const cor = COR_DADO[faixa];
    const dado = new Container();
    const r = valor === 20 ? 17 : 14;
    const pontos: number[] = [];
    for (let i = 0; i < 6; i++) pontos.push(Math.cos((Math.PI / 3) * i - Math.PI / 2) * r, Math.sin((Math.PI / 3) * i - Math.PI / 2) * r);
    const forma = new Graphics().poly(pontos).fill({ color: 0x14121a, alpha: 0.9 }).stroke({ width: 2.5, color: cor });
    // Facetas internas, para ler como um d20 e não como um botão.
    forma.poly([0, -r, r * 0.6, r * 0.35, -r * 0.6, r * 0.35]).stroke({ width: 1, color: cor, alpha: 0.45 });
    const numero = new Text({
      text: String(valor),
      style: { fontFamily: FONTE_NUMEROS, fontSize: valor === 20 ? 16 : 13, fontWeight: '800', fill: cor, stroke: { color: 0x000000, width: 3 } },
    });
    numero.anchor.set(0.5);
    numero.position.set(0, 2);
    dado.addChild(forma, numero);
    dado.visible = false;
    this.camada.addChild(dado);
    this.vivos.push({ texto: dado, tipo: null, inicioMs: agoraMs, celulaX, celulaY, desvio: 26, dado: true });
  }

  atualizar(agoraMs: number): void {
    const reduzido = this.movimentoReduzido();
    const proj = this.projecao();
    // Sai de cima da cabeça: no isométrico o token é mais alto (em pé).
    const acima = proj.visao === 'iso' ? CELULA_PX * 1.1 : CELULA_PX * 0.55;
    for (let i = this.vivos.length - 1; i >= 0; i--) {
      const n = this.vivos[i];
      if (!n) continue;
      const idade = agoraMs - n.inicioMs;
      if (idade < 0) continue;
      const vida = n.dado ? VIDA_DADO_MS : VIDA_MS;
      if (idade > vida) {
        this.vivos.splice(i, 1);
        this.soltar(n);
        continue;
      }
      const t = idade / vida;
      n.texto.visible = true;
      const c = centroDaCelula(n.celulaX, n.celulaY);
      const p = proj.projetar(c.x, c.y);
      const y = p.y - acima - (n.linha === undefined ? 0 : 28 + 17 * n.linha);
      n.texto.position.set(p.x + n.desvio, reduzido ? y : y - (n.dado ? SUBIDA_PX * 0.5 : SUBIDA_PX) * t);
      n.texto.alpha = reduzido ? 1 : 1 - Math.max(0, (t - 0.6) / 0.4);
      // O dado entra com um pulo: cresce até 1,3 e assenta em 1 nos primeiros 25% da vida.
      if (n.dado) n.texto.scale.set(reduzido ? 1 : t < 0.25 ? 0.6 + 2.8 * t : Math.max(1, 1.3 - (t - 0.25) * 1.2));
    }
  }

  destruir(): void {
    for (const n of this.vivos) n.texto.destroy({ children: true });
    this.vivos.length = 0;
    for (const lista of this.livres.values()) for (const texto of lista) texto.destroy();
    this.livres.clear();
  }
}
