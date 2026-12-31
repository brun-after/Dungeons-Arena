import { receita } from './formulas-alquimicas';
// HUD do jogador (§2.15): barras de vida e mana com cor por faixa, último d20 (ignorável),
// registro de combate com aria-live e aviso de morte. Só reescreve o DOM quando o valor muda.
// Marco 14 (14/10/2026): os efeitos ativos viram chips com anel de duração e cartão (chips-efeito.ts).

import { t } from '../i18n';
import type { Entidade } from '../entities/entidade';
import { EstadoAtual } from './estado-atual';
import { ChipsEfeito } from './chips-efeito';
import { BuffsPendentes } from './buffs-pendentes';
import { icone } from './icones';
import type { DadosRede } from './diagnostico';
import type { IdentidadeClasse } from './barra-classe';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { criarPainelEstatisticas, estatisticasDoJogador } from './estatisticas';
import { curvaDeXp, xpParaProximo } from '../progression/nivel';
import { AlertaDeControle } from './alerta-controle';
import { faixaDeJogo } from './aviso';
import { medalhaoNoArco } from './interface-toque';

/** Marco 53 (D-203): os destaques no canto do registro (quantos e por quanto tempo). */
const MAX_DESTAQUES = 4;
const DESTAQUE_MS = 5000;
const MAX_LINHAS_LOG = 6;

export function classeDoHp(fracao: number): 'alto' | 'medio' | 'baixo' {
  if (fracao > 0.5) return 'alto';
  if (fracao > 0.25) return 'medio';
  return 'baixo';
}

function barra(classe: string): { raiz: HTMLDivElement; preenchimento: HTMLDivElement } {
  const raiz = document.createElement('div');
  raiz.className = `barra ${classe}`;
  raiz.setAttribute('role', 'meter');
  raiz.setAttribute('aria-valuemin', '0');
  const preenchimento = document.createElement('div');
  preenchimento.className = 'preenchimento';
  raiz.append(preenchimento);
  return { raiz, preenchimento };
}


/** Os rótulos da barra da classe (vazia ou enchendo, cheia). Marco 62 (D-225): a sobrecarga do Mago. */
const ROTULOS_DA_BARRA = {
  pressao: ['hud.pressao', 'hud.pressaoCheia'],
  furia: ['hud.furia', 'hud.furiaCheia'],
  mira: ['hud.mira', 'hud.miraCheia'],
  dominio: ['hud.dominioMortos', 'hud.dominioMortos'],
  sobrecarga: ['hud.sobrecarga', 'hud.sobrecargaCheia'],
} as const;
export class Hud {
  readonly status: HTMLElement;
  readonly log: HTMLElement;
  readonly botaoLog: HTMLButtonElement;
  private readonly morte: HTMLElement;
  private readonly vida = barra('vida');
  private readonly mana = barra('mana');
  /** Marco 21 (D-088): a fúria do Guerreiro; marco 22 (D-089): também a Mira firme do Arqueiro. Escondida nas outras. */
  private readonly classe = barra('classe');
  /** Marco 53 (22/11/2026, D-203): o XP até o próximo nível, sempre à vista (antes, só na Ficha). */
  private readonly xp = barra('xp');
  /** Marco 22 (D-089): o elemento encarnado do Mago. */
  private readonly encarnacao = document.createElement('span');
  /** Marco 61 (D-223): o chip da forma do Druida. */
  private readonly forma = document.createElement('span');
  private readonly tema = document.createElement('span');
  /** 09/11/2026 (D-143): quantos mortos o Necromante tem de pé, ao lado da vida. */
  readonly estilo = document.createElement('button');
  readonly invocacoes = document.createElement('button');
  private readonly numeros = document.createElement('span');
  private readonly rede = document.createElement('span');
  /** Marco 8A: ícones dos efeitos ativos, na cor do registro; marco 14: com duração e cartão. */
  private readonly efeitos = document.createElement('span');
  private readonly chips: ChipsEfeito;
  /** D-067: buffs ofensivos armados e a carga de refúgio. */
  private readonly pendentes: BuffsPendentes;
  private ultimo = '';
  /** 15/11/2026: o dano, a velocidade de ataque e a de movimento no canto inferior esquerdo (só no computador). */
  private readonly estatisticas = criarPainelEstatisticas();
  /** Marco 53 (22/11/2026, D-203): o selo grande do controle de grupo. */
  private readonly atual: EstadoAtual;
  private readonly controle: AlertaDeControle;
  private proximaEstatistica = 0;
  /** Marco 53 (D-203): o modo não põe o registro na tela; os destaques (o importante, por alguns segundos) ficam. */
  private readonly semRegistro: boolean;
  private readonly destaques = document.createElement('ol');

  constructor(
    raiz: HTMLElement,
    nomeDe: (id: string) => string | null = () => null,
    /** Marco 18: nome e ícone de uma habilidade (o chip do estudo). */
    habilidade: (id: string) => { nome: string } & import('./gravuras/plano').Fonte | null = () => null,
    /** O contexto e o estado, para o painel de estatísticas (sem eles, o painel não aparece). */
    private readonly mundo?: { ctx: ContextoSimulacao; estado: () => EstadoJogo },
  ) {
    this.pendentes = new BuffsPendentes((id) => habilidade(id)?.nome ?? id, habilidade);
    this.status = document.createElement('div');
    this.status.className = 'status-jogador';
    this.numeros.className = 'numeros-vida';
    this.rede.className = 'chip-rede';
    this.rede.hidden = true;
    this.rede.setAttribute('role', 'status');
    const barras = document.createElement('div');
    barras.className = 'barras';
    this.classe.raiz.hidden = true;
    this.classe.raiz.setAttribute('aria-valuemax', '100');
    this.xp.raiz.hidden = true;
    this.xp.raiz.setAttribute('aria-valuemin', '0');
    barras.append(this.vida.raiz, this.mana.raiz, this.classe.raiz, this.xp.raiz);
    this.encarnacao.className = 'chip-encarnacao';
    this.encarnacao.hidden = true;
    this.forma.className = 'chip-forma';
    this.forma.hidden = true;
    this.efeitos.className = 'chips-efeito';
    this.efeitos.setAttribute('aria-label', t('hud.efeitos'));
    this.invocacoes.className = 'chip-invocacoes';
    this.invocacoes.hidden = true;
    this.invocacoes.type = 'button';
    this.invocacoes.setAttribute('aria-haspopup', 'dialog');
    this.tema.className = 'chip-tema';
    this.tema.hidden = true;
    this.estilo.className = 'chip-estilo';
    this.estilo.type = 'button';
    this.estilo.hidden = true;
    this.atual = new EstadoAtual(barras, nomeDe, () => [this.encarnacao, this.estilo, this.forma, this.invocacoes]
      .filter(c => !c.hidden).map(c => [c.textContent, c.title].filter(Boolean).join(' · ')));
    this.status.append(barras, this.numeros, this.atual.sono, this.invocacoes, this.estilo, this.tema, this.encarnacao, this.forma, this.efeitos, this.pendentes.elemento, this.rede);
    this.chips = new ChipsEfeito(this.efeitos, nomeDe);

    this.log = document.createElement('ol');
    this.log.className = 'log-combate';
    // Marco 53 (22/11/2026, D-203): sem o registro na tela (o Mundo), o importante vai para os destaques.
    this.semRegistro = mundo?.ctx.modo.registroNaTela === false;
    this.log.hidden = this.semRegistro;
    this.destaques.className = 'destaques-hud';
    this.destaques.setAttribute('aria-live', 'polite');
    this.log.setAttribute('aria-live', 'polite');
    this.log.setAttribute('aria-label', t('hud.log'));

    this.botaoLog = document.createElement('button');
    this.botaoLog.type = 'button';
    this.botaoLog.className = 'botao-cabecalho so-toque';
    this.botaoLog.append(icone('registro'));
    this.botaoLog.setAttribute('aria-label', t('hud.abrirLog'));
    this.botaoLog.setAttribute('aria-expanded', 'false');
    medalhaoNoArco(this.botaoLog, 'registro', t('medalhao.registro'));
    this.botaoLog.addEventListener('click', () => {
      const aberto = this.log.classList.toggle('aberto');
      this.botaoLog.setAttribute('aria-expanded', String(aberto));
    });

    this.morte = document.createElement('div');
    this.morte.className = 'aviso-morte';
    this.morte.setAttribute('role', 'alert');
    this.morte.hidden = true;
    const titulo = document.createElement('strong');
    titulo.textContent = t('morte.titulo');
    const detalhe = document.createElement('span');
    detalhe.textContent = t('morte.reviver');
    this.morte.append(titulo, detalhe);

    this.estatisticas.elemento.hidden = true;
    if (this.semRegistro) this.botaoLog.hidden = true;
    raiz.append(this.log, this.morte, this.estatisticas.elemento);
    faixaDeJogo(raiz).append(this.destaques);
    this.controle = new AlertaDeControle(raiz);
  }
  /** Marco 16: desmonta o que prende a página (o ouvinte de teclado dos chips de efeito). */
  destruir(): void {
    this.atual.destruir();
    this.chips.destruir();
  }


  /** `identidade`: a barra (fúria, mira) e a encarnação da classe (marcos 21 e 22). */
  atualizar(jogador: Entidade | undefined, tick = 0, identidade: IdentidadeClasse = { barra: null, encarnacao: null }): void {
    if (!jogador) return;
    this.chips.atualizar(jogador, tick);
    this.controle.atualizar(jogador, tick);
    this.pendentes.atualizar(jogador, tick);
    this.atualizarEstatisticas(jogador, tick);
    const { barra: bc, encarnacao, encarnacaoS = 0, invocacoes: inv = null, forma = null } = identidade;
    const pct = bc ? Math.round(bc.fracao * 100) : -1;
    const textoInv = inv?.posse ?? (inv ? `${inv.vivas}/${inv.limite}${inv.extras > 0 ? ` +${inv.extras}` : ''}` : '');
    const r = jogador.retorta;
    const mistura = r?.preparo ?? r?.mutacoes?.[0];
    const fase = bc?.tipo === 'sobrecarga' && pct >= 100
      ? (jogador.movimentoClasse?.descargaBasicoAte ?? 0) > tick ? 'Básico' : 'Descarga'
      : bc?.tipo === 'dominio' ? (jogador.dominioMortos?.alertaAte ?? 0) > tick ? 'Detectando você' :
      (jogador.dominioMortos?.alertaCasterAte ?? 0) > tick ? 'Caster em risco' :
      ({livre: 'Livre', mestre: 'Defesa', aliado: 'Aliado', alvo: 'Alvo'})[jogador.formacaoHorda ?? 'livre'] +
      (jogador.composicaoHorda === undefined ? '' : ' · ' + (['Def.', 'Equil.', 'Ofens.', 'Pers.'][jogador.composicaoHorda] ?? ''))
      : r?.rupturaAte ? 'Ruptura' : mistura ? receita(mistura).nome : '';
    const chave = `${fase}/${jogador.hp}/${jogador.hpMax}/${jogador.mana}/${jogador.manaMax}/${jogador.morto}/${bc?.tipo ?? ''}${pct}/${encarnacao ?? ''}${encarnacaoS}/${textoInv}/${identidade.estilo?.texto ?? ''}/${forma ?? ''}/${jogador.nivel}/${jogador.xp}`;
    const recurso = bc ? ({ pressao: 'Pressão', mira: 'Mira', furia: 'Fúria', dominio: 'Domínio', sobrecarga: 'Sobrecarga' })[bc.tipo] : '';
    this.atual.atualizar(jogador, tick, recurso + ' ' + String(pct) + '%');
    if (chave === this.ultimo) return;
    this.ultimo = chave;
    this.atualizarXp(jogador);
    const fracaoVida = jogador.hp / Math.max(1, jogador.hpMax);
    this.vida.preenchimento.style.width = `${fracaoVida * 100}%`;
    this.vida.raiz.dataset.faixa = classeDoHp(fracaoVida);
    this.vida.raiz.setAttribute('aria-valuemax', String(jogador.hpMax));
    this.vida.raiz.setAttribute('aria-valuenow', String(jogador.hp));
    this.vida.raiz.setAttribute('aria-label', t('hud.vida', { atual: jogador.hp, maximo: jogador.hpMax }));
    this.mana.preenchimento.style.width = `${(jogador.mana / Math.max(1, jogador.manaMax)) * 100}%`;
    this.mana.raiz.setAttribute('aria-valuemax', String(jogador.manaMax));
    this.mana.raiz.setAttribute('aria-valuenow', String(jogador.mana));
    this.mana.raiz.setAttribute('aria-label', t('hud.mana', { atual: jogador.mana, maximo: jogador.manaMax }));
    const valor = (nome: string, atual: number, max: number) =>
      nome + ' ' + String(Math.ceil(atual)) + '/' + String(max) + ' · ' + String(Math.round(100 * atual / Math.max(1, max))) + '%';
    this.vida.raiz.dataset.valor = valor('Vida', jogador.hp, jogador.hpMax);
    this.mana.raiz.dataset.valor = valor('Mana', jogador.mana, jogador.manaMax);
    // D-259: a leitura curta da interface em arco.
    this.vida.raiz.dataset.curto = `${String(Math.ceil(jogador.hp))}/${String(jogador.hpMax)}`;
    this.mana.raiz.dataset.curto = `${String(Math.round(100 * jogador.mana / Math.max(1, jogador.manaMax)))}%`;
    this.classe.raiz.hidden = !bc;
    if (bc) {
      const cheia = pct >= (bc.tipo === 'pressao' ? 86 : 100);
      this.classe.raiz.dataset.tipo = bc.tipo;
      if (bc.elemento) this.classe.raiz.dataset.elemento = bc.elemento;
      else delete this.classe.raiz.dataset.elemento;
      this.classe.preenchimento.style.width = `${pct}%`;
      this.classe.raiz.dataset.cheia = String(cheia);
      this.classe.raiz.setAttribute('aria-valuenow', String(pct));
      const rotulo = ROTULOS_DA_BARRA[bc.tipo][cheia ? 1 : 0];
      this.classe.raiz.toggleAttribute('data-receita', !!fase);
      this.classe.raiz.setAttribute('aria-label', (fase ? fase + ' · ' : '') + t(rotulo, { pct }));
      this.classe.raiz.dataset.valor = fase && (bc.tipo === 'pressao' || bc.tipo === 'dominio' || bc.tipo === 'sobrecarga') ? fase + ' · ' + String(pct) + '%' : (bc.tipo === 'sobrecarga' ? '' : recurso + ' ') + String(pct) + '%';
    }
    this.encarnacao.hidden = !encarnacao;
    if (encarnacao) {
      this.encarnacao.dataset.elemento = encarnacao;
      this.encarnacao.textContent = t('hud.encarnacaoTempo', { nome: t(`hud.encarnacao.${encarnacao}`), s: encarnacaoS });
      this.encarnacao.title = `${t(`hud.encarnacaoDica.${encarnacao}`)}. ${t('hud.encarnacaoCarga')}`;
    }
    this.classe.raiz.title = bc ? this.classe.raiz.getAttribute('aria-label') ?? '' : '';
    this.forma.hidden = !forma;
    if (forma) {
      this.forma.textContent = forma;
      this.forma.setAttribute('aria-label', t('hud.forma', { nome: forma }));
    }
    this.numeros.textContent = `${jogador.hp}/${jogador.hpMax}`;
    this.estilo.hidden = !identidade.estilo;
    this.estilo.title = identidade.estilo?.dica ?? '';
    this.estilo.textContent = identidade.estilo ? identidade.estilo.texto + ' · Técnicas' : '';
    this.estilo.dataset.cheio = String(identidade.estilo?.cheio ?? false);
    this.invocacoes.hidden = !inv;
    if (inv) {
      this.invocacoes.replaceChildren(icone('caveira'), document.createTextNode(textoInv));
      const dica = 'Abrir a horda · Toque duplo alterna composições · Segure para dar ordens · ' + (inv.posse ?? t('hud.invocacoes', { vivas: inv.vivas, limite: inv.limite, extras: inv.extras }));
      this.invocacoes.title = dica;
      this.invocacoes.setAttribute('aria-label', dica);
      this.invocacoes.dataset.cheio = String(inv.vivas >= inv.limite);
    }
    this.morte.hidden = !jogador.morto;
  }

  /** Mantém o XP visível inclusive ao atingir o limite de nível. */
  private atualizarXp(jogador: Entidade): void {
    const ctx = this.mundo?.ctx;
    const temXp = !!ctx && !!jogador.bolsa;
    this.xp.raiz.hidden = !temXp;
    if (!temXp) return;
    if (jogador.nivel >= ctx.balance.xp.nivelMax) {
      const texto = 'Nv. ' + String(jogador.nivel) + ' · XP ' + String(jogador.xp) + ' · 100% (Máx.)';
      this.xp.preenchimento.style.width = '100%';
      this.xp.raiz.title = this.xp.raiz.dataset.valor = this.xp.raiz.dataset.pct = texto;
      this.xp.raiz.setAttribute('aria-label', texto);
      this.xp.raiz.setAttribute('aria-valuemax', '100');
      this.xp.raiz.setAttribute('aria-valuenow', '100');
      return;
    }
    const proximo = xpParaProximo(jogador.nivel, curvaDeXp(ctx));
    const pct = Math.min(100, Math.floor((jogador.xp / Math.max(1, proximo)) * 100));
    this.xp.preenchimento.style.width = `${pct}%`;
    const texto = t('hud.xp', { nivel: jogador.nivel, xp: jogador.xp, proximo, pct });
    this.xp.raiz.title = texto;
    this.xp.raiz.setAttribute('aria-valuemax', String(proximo));
    this.xp.raiz.setAttribute('aria-valuenow', String(jogador.xp));
    this.xp.raiz.setAttribute('aria-label', texto);
    this.xp.raiz.dataset.valor = 'Nv. ' + String(jogador.nivel) + ' · XP ' + String(jogador.xp) + '/' + String(proximo) + ' · ' + String(pct) + '%';
    this.xp.raiz.dataset.pct = t('hud.xpCurto', { nivel: jogador.nivel, pct });
  }

  /** O painel de estatísticas: a conta (a ficha derivada) roda umas 5 vezes por segundo, não a cada quadro. */
  private atualizarEstatisticas(jogador: Entidade, tick: number): void {
    if (!this.mundo || document.body.classList.contains('toque')) return;
    if (tick < this.proximaEstatistica && tick >= this.proximaEstatistica - 12) return;
    this.proximaEstatistica = tick + 12;
    this.estatisticas.atualizar(jogador.morto ? null : estatisticasDoJogador(this.mundo.ctx, jogador, this.mundo.estado()));
  }

  /** Indicador de rede (§2.15): ping e qualidade, só na arena. */
  /** Marco 23 (D-092): o chip do tema da fase (com o clima no tema elemental). */
  mostrarTema(nome: string, dica: string, elemento: string | null): void {
    this.tema.hidden = false;
    this.tema.textContent = nome;
    this.tema.title = dica;
    this.tema.setAttribute('aria-label', dica ? `${nome}: ${dica}` : nome);
    if (elemento) this.tema.dataset.elemento = elemento;
  }

  mostrarRede(r: DadosRede): void {
    const texto = r.conectado ? t('rede.ping', { ms: Math.round(r.rttMs) }) : t('rede.conectando');
    if (this.rede.textContent === texto) return;
    this.rede.hidden = false;
    this.rede.textContent = texto;
    this.rede.dataset.qualidade = !r.conectado ? 'ruim' : r.rttMs <= 150 ? 'boa' : r.rttMs <= 250 ? 'media' : 'ruim';
  }

  /**
   * Uma linha no registro. Marco 53 (D-203): `destaque` é o que importa ao jogador (uma recusa, um estudo, um buff); no
   * modo sem registro na tela, só esses aparecem, maiores e por alguns segundos, no mesmo canto.
   */
  registrar(texto: string, destaque = false): void {
    if (this.semRegistro) {
      if (destaque) this.destacar(texto);
      return;
    }
    const linha = document.createElement('li');
    linha.textContent = texto;
    this.log.append(linha);
    while (this.log.children.length > MAX_LINHAS_LOG) this.log.firstElementChild?.remove();
  }

  private destacar(texto: string): void {
    const ultima = this.destaques.lastElementChild;
    if (ultima instanceof HTMLElement && ultima.dataset.texto === texto) {
      // O mesmo aviso de novo (a recarga apertada várias vezes): conta em vez de repetir a linha.
      const n = Number(ultima.dataset.n ?? '1') + 1;
      ultima.dataset.n = String(n);
      ultima.textContent = `${texto} ×${String(n)}`;
      ultima.getAnimations().forEach((a) => { a.currentTime = 0; });
      return;
    }
    const linha = document.createElement('li');
    linha.textContent = texto;
    linha.dataset.texto = texto;
    this.destaques.append(linha);
    while (this.destaques.children.length > MAX_DESTAQUES) this.destaques.firstElementChild?.remove();
    const animacao = linha.animate([{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none', offset: 0.06 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: DESTAQUE_MS, fill: 'forwards' });
    animacao.onfinish = () => { linha.remove(); };
  }
}
