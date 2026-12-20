import { Container, RenderTexture, type Renderer } from 'pixi.js';
import { celulasDaForma } from '../../combat/formas';
import type { Habilidade } from '../../combat/habilidades';
import { movimentosLiberados } from '../../combat/movimento-classe';
import type { MovimentoDaClasse } from '../../combat/movimentos-dados';
import { habilidadeDoAtor } from '../../combat/perfil';
import { ultimateDe } from '../../combat/ultimate-do-par';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';
import type { SistemaParticulas } from '../particulas';
import { perfilVisualDe } from '../perfil-visual';
import { tierDaArma } from '../solos-visual';
import type { CenaVfx } from './cena';
import { corDe, ficha, prepararForma, resolver } from './grimorio/cena';
import { previaDeVoo } from './grimorio/previa';
import { RECEITAS } from './grimorio/receitas';
import { Pincel } from './pincel';

export function repertorio(ctx: ContextoSimulacao, e: Entidade, barra: readonly (Habilidade | null)[], tick: number) {
  const habilidades = new Map<string, Habilidade>();
  const incluir = (h?: Habilidade | null) => { if (h) habilidades.set(h.chave, h); };
  for (const h of barra) incluir(h);
  for (const id of [e.ataqueBasico, e.armas?.secundario, e.armas?.daForma, ultimateDe(ctx, e)?.id]) {
    if (id) incluir(habilidadeDoAtor(ctx, e, id, tick));
  }
  // As etapas agendadas (inclusive as de uma ultimate) têm receitas próprias.
  for (const h of [...habilidades.values()]) for (const efeito of h.efeitos) {
    if (efeito.tipo === 'fase' && efeito.ref) incluir(habilidadeDoAtor(ctx, e, efeito.ref, tick));
  }
  const bolsa = e.bolsa;
  if (bolsa) for (const { id } of bolsa.conhecidas) {
    const def = ctx.conteudo.definicoes.get(id);
    if (def?.base.passiva && (!def.familiaGeral || bolsa.passivasAtivas?.includes(id))) incluir(habilidadeDoAtor(ctx, e, id, tick));
  }
  return {
    habilidades: [...habilidades.values()], movimentos: movimentosLiberados(ctx, e),
    estilo: perfilVisualDe(ctx, e, tick)?.estilos[0]?.id, tier: tierDaArma(e),
  };
}
export type Repertorio = ReturnType<typeof repertorio>;

type Amostra = { h: Habilidade; tier: number; estilo: string | undefined } | { movimento: MovimentoDaClasse };
const de = { x: 2, y: 2 }, ate = { x: 5, y: 3 };

/** A mesma receita do combate, em três instantes sobrepostos. O palco privado
 * compartilha as texturas e o WebGL, mas não os efeitos em curso, a câmera ou o relógio. */
export class PreparoJogador {
  private readonly raiz = new Container();
  private readonly pincel: Pincel;
  private readonly alvo = RenderTexture.create({ width: 48, height: 48 });
  private readonly feitas = new Set<string>();
  private readonly fila = new Map<string, Amostra>();
  private cancelar?: () => void;
  private carregando = true;
  private assinatura = '';
  inicial?: Repertorio;

  constructor(private readonly renderer: Renderer, private readonly particulas: SistemaParticulas,
    private readonly ctx: ContextoSimulacao) {
    this.pincel = new Pincel(this.raiz, nome => particulas.texturaDoPincel(nome));
  }

  sincronizar(e: Entidade, barra: readonly (Habilidade | null)[], chave: string, tick: number): void {
    const b = e.bolsa;
    const assinatura = [chave, e.ataqueBasico, e.armas?.secundario, e.armas?.daForma, e.nivel, tierDaArma(e),
      b?.conhecidas.length, b?.passivasAtivas?.join(','), this.particulas.reduzido, !!this.particulas.limite].join('/');
    if (this.assinatura === assinatura) return;
    this.assinatura = assinatura;
    const r = repertorio(this.ctx, e, barra, tick);
    if (this.carregando) this.inicial = r;
    this.atualizar(r);
  }

  atualizar(r: Repertorio): void {
    this.fila.clear();
    const modo = (this.particulas.reduzido ? 'r' : '') + (this.particulas.limite ? '+' : '-');
    for (const h of r.habilidades) {
      const tier = h.id.startsWith('basico_') ? r.tier : 0;
      const estilo = h.tags.includes('ultimate') ? r.estilo : undefined;
      const chave = [modo, h.chave, tier, estilo].join('|');
      if (!this.feitas.has(chave)) this.fila.set(chave, { h, tier, estilo });
    }
    for (const movimento of r.movimentos) {
      const chave = modo + movimento.id;
      if (!this.feitas.has(chave)) this.fila.set(chave, { movimento });
    }
    if (!this.carregando) this.agendar();
  }

  async carregar(): Promise<void> {
    while (this.fila.size) {
      for (let i = 0; i < 3 && this.fila.size; i++) this.proxima();
      if (this.fila.size) await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
    this.carregando = false;
    delete this.inicial;
  }

  private agendar(): void {
    if (!this.fila.size || this.cancelar) return;
    const executar = () => {
      delete this.cancelar;
      this.proxima();
      this.agendar();
    };
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(executar, { timeout: 500 });
      this.cancelar = () => { cancelIdleCallback(id); };
    } else {
      const id = setTimeout(executar, 50);
      this.cancelar = () => { clearTimeout(id); };
    }
  }

  private proxima(): void {
    const item = this.fila.entries().next().value;
    if (!item) return;
    const [chave, amostra] = item;
    this.fila.delete(chave);
    try {
      this.pincel.comecar();
      try { this.desenhar(amostra); }
      finally { this.pincel.terminar(); }
      this.renderer.render({ container: this.raiz, target: this.alvo, clear: true });
      // Muitas trocas e fusões em uma sessão não devem reter um histórico ilimitado.
      if (this.feitas.size >= 128) this.feitas.clear();
      this.feitas.add(chave);
    } catch (erro) {
      console.warn('Efeito adiado para o primeiro uso', chave, erro);
    }
  }

  private desenhar(amostra: Amostra): void {
    const p = this.particulas;
    const origem = p.naTela(de.x, de.y);
    const destino = p.naTela(ate.x, ate.y);
    this.raiz.scale.set(0.16);
    this.raiz.position.set(24 - (origem.x + destino.x) * 0.08, 24 - (origem.y + destino.y) * 0.08);
    const c: CenaVfx = {
      particulas: p, agora: 0, reduzido: p.reduzido, iso: p.iso,
      tela: q => p.naTela(q.x, q.y), chao: q => p.noChao(q.x, q.y), ondeEsta: () => de,
      tremor: () => undefined, marca: () => undefined,
      tocar: a => { a.desenhar(0.4, a.ms * 0.4, this.pincel); },
    };
    if ('movimento' in amostra) {
      const forma = RECEITAS[amostra.movimento.id];
      if (forma) resolver(c, forma, de, de, 0xffdfac);
      return;
    }
    const { h, estilo, tier } = amostra;
    const em = h.politicaImpacto === 'proprio' || h.tipoArea === 'ao_redor' || h.passiva ? de : ate;
    const area = h.politicaImpacto === 'area' ? celulasDaForma(h, de, em, this.ctx.fase) : [];
    if (!h.passiva) {
      prepararForma(c, h, h.conjuracaoMs, () => de, () => em, undefined, estilo);
      previaDeVoo(c, h, de, em, 0);
    }
    resolver(c, ficha(h), de, em, corDe(h), h.raioArea, area, tier,
      h.politicaImpacto === 'projetil' || h.entrega?.cadencia === 'feixe');
  }

  destruir(): void {
    this.cancelar?.();
    this.fila.clear();
    this.pincel.destruir();
    this.raiz.destroy();
    this.alvo.destroy(true);
  }
}
