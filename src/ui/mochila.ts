import { golpeNasMaosDe } from '../combat/arremesso';
import { compararHabilidades } from './comparar-habilidades';
import { indicadorDeEquipamento } from './comparacao-equipamento';
import { buscaItens } from './busca-itens';
import { acao, botoesDaMochila, elemento as el, inicioMochila, lerLeitura, navegacao, preferenciasMenu, salvarLeitura, type Aba } from './menu-acessivel';
import { desenharMonstruario, type Inspecao } from './mochila-monstruario';
import { atalhosJornada } from './atalhos-jornada';
import { janelaDeTreino } from './treino/janela';
import type { OpcoesSala } from './treino/sala';
import { retratoPersonagem } from './retrato-personagem';
// Mochila e ficha (§2.10, §2.12). Marco 6 (13/10/2026). Só lê o estado e emite comandos.
// No toque, tocar a linha inteira equipa, usa ou desequipa; equipar e desequipar mantêm o modal aberto. No desktop, cada linha
// tem o seu botão. A lista é redesenhada só quando a bolsa, o nível ou o XP mudam.

import { textoDaPeca } from './texto-da-peca';
import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade, ItemNaMochila } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { SLOTS_DE_EQUIPAMENTO, type Slot } from '../modos/modo';
import { DT_MS } from '../core/loop';
import { leituraDoLivro, motivoParaNaoEstudarLivro, nivelParaRank, reaprendivel, ticksDeEstudo, ticksRestantesDoEstudo } from '../progression/habilidades-personagem';
import { derivarFicha, multiplicadoresDoItem } from '../progression/derivados';
import { descontoNaLojaPct, mediaManaPorSegundo, perfilDestreza, reducaoRecargaBasicoPct, vidaPorCelula } from '../progression/efeitos-atributo';
import { painelDeEstilos, previaDoPonto } from './radar-estilos';
import { criarPainelEstatisticas, danoDoBasico, estatisticasDoJogador } from './estatisticas';
import { criarEscolhaDruida } from './escolha-druida';
import { criarTelaAtualizacao } from './tela-atualizacao';
import { painelDoVinculo } from './radar-vinculo';
import { nomeDaEntrada } from './nome-do-item';
import { linhasDaReceita, moldeDaReceita } from './forja/texto-receita';
import { criarDicaAtributo, linhasDaDica, nomeDoAtributo, type DicaAtributo } from './dica-atributo';
import { habilidadeDoAtor } from '../combat/perfil';
import { cabeNoSlot, NOMES_ATRIBUTOS, type Item, type NomeAtributo } from '../progression/itens';
import { consumiveisComAtalho } from '../progression/inventario';
import { curvaDeXp, tetoDoAtributo, xpParaProximo } from '../progression/nivel';
import { DistribuicaoAtributos } from './distribuicao-atributos';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { atualizarFeridas, desenharHabilidades, type EstadoAbaHabilidades } from './mochila-habilidades';
import { painelAlquimia } from './pocoes';
import { elixires } from '../progression/elixires';
import { conheceReceita, receitasPocoes } from '../progression/receitas-pocao';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import { desenharAlquimia } from './alquimia/bancada';
import { livroDeProfissoes } from './profissoes';
import { bancadaVazia } from './alquimia/bancada-estado';
import { desenharDiario } from './mochila-diario';
import { podePossuir } from '../combat/posse';
import { desenharHorda, invocacoesDoDono } from './mochila-horda';
import { duracaoLegivel } from './tempo';
import { criarModal } from './modal';
import { acaoDoAtalho, HABILIDADES_NO_TECLADO, nomeCurtoDaTecla } from '../input/atalhos';
import { lerPreferencias } from '../plataforma/preferencias';
import { icone, iconeDoItem } from './icones';
import { classeDoItem, comRuna } from './runa-dom';

import { ofertaCargueiro } from './cargueiro';

export interface OpcoesMochila extends OpcoesSala {
  chamarCargueiro?: () => void;
  ui: HTMLElement;
  jornada?: import('./atalhos-jornada').BotoesJornada;
  bus?: Barramento<EventosDaSimulacao>;
  ctx: ContextoSimulacao;
  jogador: () => Entidade | undefined;
  retornoDosPontos?: () => import('../net/cliente').RetornoDosPontos;
  emitir: (cmd: Comando) => void;
  /** Marco 10A-3: o estado, para saber se o jogador tem invocações (opcional). */
  estado?: () => EstadoJogo;
  toque: boolean;
  aoAbrir: () => void;
  /** 07/12/2026: itens que a tela usa por conta própria (no Mundo, o Portal temporário e a Pedra de retorno). */
  usosDoItem?: Readonly<Partial<Record<string, () => void>>>;
}

export interface Mochila {
  inspecionar: (ficha: Inspecao) => void;
  equipar: (slot:number, id:string|null) => void;
  menus: ReturnType<typeof atalhosJornada>['menus'];
  destruir: () => void;
  botao: HTMLButtonElement;
  botaoAtributos: HTMLButtonElement;
  alternar: () => void;
  abrirPocoes: () => void;
  invocacoes: () => void;
  aberta: () => boolean;
  /** Chamado a cada quadro: atualiza o botão e, com o modal aberto, o conteúdo. */
  atualizar: () => void;
}

function botao(texto: string, chave: string, aoClicar: () => void, classe = 'botao-cabecalho'): HTMLButtonElement {
  const b = acao(texto, chave, aoClicar);
  b.className = classe;
  return b;
}

/**
 * Marco 18 (D-069): a moldura do ícone segue a forma (gema na Épica, brilho na Lendária, coroa na Última) e a cor do
 * elemento, se houver.
 */
export function molduraDoItem(item: Item | undefined): string {
  if (!item) return 'icone-item';
  // Marco 53 (D-203): a aura do ícone na cor da raridade.
  const classes = ['icone-item', `aura-${item.raridade}`];
  if (item.tipo === 'equipamento') classes.push('equipamento-ilustrado');
  if (item.forma) classes.push(`forma-${item.forma}`);
  if (item.elemento) classes.push(`elemento-${item.elemento}`);
  return classes.join(' ');
}

/** "FOR +2 · CON +10% · DEF +1" */
/** Marco 27 (D-126): a arma diz a família e o básico dela (o nome da variação). D-251: nas mãos da classe de quem lê. */
export function armaDoItem(ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>, item: Item, classeId?: string): { familia: string; basico: string } | undefined {
  const arma = item.arma ? ctx.conteudo.armas.armas.get(item.arma) : undefined;
  const basico = arma ? resolverHabilidade(ctx, golpeNasMaosDe(ctx.conteudo.armas.arremesso, classeId, arma.basico))?.nome : undefined;
  return arma && basico ? { familia: t(`familiaArma.${arma.familia}` as ChaveTexto), basico } : undefined;
}

export function resumoDoItem(item: Item, arma?: { familia: string; basico: string }, classeDoLeitor?: string, balance?: ContextoSimulacao['balance']): string {
  const partes: string[] = [];
  if (arma) partes.push(t('mochila.basicoDaArma', { familia: arma.familia, basico: arma.basico }));
  for (const nome of NOMES_ATRIBUTOS) {
    const b = item.bonusAtributos[nome];
    if (!b) continue;
    const sinal = b.valor >= 0 ? '+' : '';
    partes.push(`${nomeDoAtributo(nome, classeDoLeitor, true)} ${sinal}${b.valor}${b.modo === 'pct' ? '%' : ''}`);
  }
  if (item.bonusDefesa !== 0) partes.push(`${t('atributoCurto.defesa')} ${item.bonusDefesa > 0 ? '+' : ''}${item.bonusDefesa}`);
  // Marco 28 (D-127): o multiplicador do item (cresce com o nível e a raridade).
  const m = balance ? multiplicadoresDoItem(item, balance) : null;
  if (m && m.danoPct > 0) partes.push(t('item.danoPct', { v: m.danoPct }));
  if (m && m.defesaPct > 0) partes.push(t('item.defesaPct', { v: m.defesaPct }));
  if (item.tipo !== 'equipamento') partes.push(item.descricao);
  // Marco 18 (D-069): a forma e o que a Lendária/Última faz.
  if (item.forma) partes.unshift(t(`forma.${item.forma}` as ChaveTexto));
  if (item.forma && item.descricao) partes.push(item.descricao);
  // Marco 46 (D-189): o propósito, o estilo e os efeitos da peça de armadura.
  if (item.peca) partes.push(textoDaPeca(item.peca));
  return partes.join(' · ');
}

export function criarMochila(o: OpcoesMochila): Mochila {
  const { ctx } = o;
  const treino = janelaDeTreino(ctx, o);
  const comparacao = compararHabilidades(ctx,o.jogador,treino,o.emitir);
  const emitir = comparacao.emitir;
  // Marco 39 (12/11/2026, D-149): o personagem antigo monta a build no sistema novo antes de jogar.
  const escolhaDruida = criarEscolhaDruida({ ctx, jogador: o.jogador, emitir });
  const telaAtualizacao = criarTelaAtualizacao({ ctx, jogador: o.jogador, emitir });
  const itens = ctx.conteudo.itens;
  let aba: Aba = 'inicio';
  let inspecao: Inspecao | null = null;
  let retorno: Aba = 'inicio';
  const personagem = () => o.jogador()?.bolsa?.personagemId || o.jogador()?.nome || 'local';
  let leitura = lerLeitura(personagem());
  let dispensada = false;
  const distribuicao = new DistribuicaoAtributos();
  let mostrarContas = false;
  let detalhesDaFicha = false;
  let organizar = false;
  let buscaItem = '';
  const salvar = () => {
    salvarLeitura(leitura, personagem());
    desenhar();
  };
  const ir = (destino: Aba) => {
    if (destino !== 'preferencias' && aba !== 'preferencias') inspecao = null;
    if (destino === 'preferencias') retorno = aba;
    if (aba === 'habilidades') recolherCartas();
    if (destino === 'alquimia' && aba !== 'preferencias') alquimia.escolher();
    if (aba !== destino) { organizar = false; buscaItem = ''; }
    aba = destino;
    estadoHabilidades.essenciaInvId = null;
    desenhar();
    const foco = modal.corpo.querySelector<HTMLElement>('[data-chave="secao-' + destino + '"], [data-chave="aba-' + destino + '"], .conteudo-modal button');
    foco?.focus({ preventScroll: true });
  };
  let dica: DicaAtributo | null = null;
  let assinatura = '';
  let atualizarHorda: ReturnType<typeof desenharHorda> | undefined;
  const estadoHabilidades: EstadoAbaHabilidades = { escolhendo: null };
  // Marco 50 (21/11/2026, D-196): o que está na bancada da alquimia (fica entre um redesenho e outro).
  const bancada = bancadaVazia();
  function recolherCartas() {
    delete estadoHabilidades.aberta;
    delete estadoHabilidades.organizador;
    delete estadoHabilidades.editarBarra;
    delete estadoHabilidades.organizar;
    estadoHabilidades.escolhendo = null;
    estadoHabilidades.essenciaInvId = null;
    estadoHabilidades.niveis?.clear();
    estadoHabilidades.secoesAbertas?.clear();
  }
  let abaDesenhada: Aba = aba;
  const rolagens = new Map<Aba, number[]>();

  const alquimia = painelAlquimia(ctx, o.jogador, o.bus, () => { if (modal.aberto() && aba === 'alquimia') desenhar(); });
  const modal = criarModal({
    titulo: t('mochila.titulo'),
    rotuloFechar: t('mochila.fechar'),
    classe: 'mochila',
    aoAbrir: () => {
      document.addEventListener('keydown', atalhos.teclaNaMochila, true);
      leitura = lerLeitura(personagem());
      dispensada = false;
      abaDesenhada = 'inicio';
      alquimia.limpar();
      // D-067: abrir a mochila gasta a carga de refúgio (imune por 45 s), se houver.
      if (o.jogador()?.bolsa) emitir({ t: 'abrirMenu' });
      o.aoAbrir();
      desenhar();
    },
    // Marco 53 (22/11/2026, D-203): o que se soltou aqui só fica recolhível 5 s depois de fechar.
    aoFechar: () => {
      document.removeEventListener('keydown', atalhos.teclaNaMochila, true);
      distribuicao.limpar();
      organizar = false;
      buscaItem = '';
      recolherCartas();
      atualizarHorda = undefined;
      inspecao = null;
      aba = 'inicio';
      if (o.jogador()?.bolsa) emitir({ t: 'fecharMochila' });
    },
  });
  const topo = modal.dialogo.querySelector('header');
  const saldo = el('span','saldo-menu');
  const prefs = acao('Preferências','preferencias',() => { ir(aba === 'preferencias' ? retorno : 'preferencias'); });
  topo?.querySelector('.modal-fechar')?.before(saldo, prefs);
  const classe = () => {
    const j = o.jogador();
    return j?.bolsa?.classeId ?? j?.classeId;
  };
  function alternarAba(destino: Aba) {
    if (!o.jogador()?.bolsa) return;
    if (modal.aberto()) {
      if (aba === destino) modal.fechar();
      else ir(destino);
    } else {
      if (destino === 'alquimia') alquimia.escolher();
      aba = destino;
      modal.abrir();
    }
  }
  const atalhos = atalhosJornada(o.ui, alternarAba, { classe, modal,
    alternarPocoes: () => { if (aba === 'alquimia' && alquimia.emPocoes()) modal.fechar(); else abrirPocoes(); },
  }, o.jornada);
  function abrirPocoes() {
    if (!o.jogador()?.bolsa) return;
    recolherCartas();
    aba = 'alquimia';
    alquimia.abrirPocoes();
    if (modal.aberto()) desenhar();
    else modal.abrir();
    const conteudo = modal.corpo.querySelector('.conteudo-alquimia');
    if (conteudo) conteudo.scrollTop = 0;
  }

  const botoes = botoesDaMochila(() => { if (o.jogador()?.bolsa) modal.abrir(); }, () => { alternarAba('ficha'); });

  // D-076 (17/10/2026): trocar equipamentos não fecha a mochila, permitindo organizar vários slots.
  const agir = (cmd: Comando) => {
    emitir(cmd);
    const id = cmd.t === 'usarItem' && o.jogador()?.bolsa?.mochila.find((i) => i.invId === cmd.invId)?.itemId;
    if ((id && (receitasPocoes.get(id)?.alvo === 'hostil' || elixires.has(id))) || (o.toque && cmd.t !== 'equipar' && cmd.t !== 'desequipar')) modal.fechar();
  };

  const linhaItem = (opcoes: {
    chave: string;
    item: Item | undefined;
    qtd: number;
    rotulo: string;
    acao: (() => void) | null;
    textoAcao: string;
    bloqueio: string | null;
    ajuda?: string;
    vazio?: boolean;
    ordem?: { subir: (() => void) | null; descer: (() => void) | null; invId: string };
    atalho?: string;
    /** Marco 27 (D-126): a arma também vai para a mão secundária. */
    extra?: { texto: string; acao: () => void };
  }): HTMLLIElement => {
    const li = el('li', opcoes.vazio ? 'linha-item vazio' : 'linha-item');
    const conteudo = el('span', 'conteudo-item');
    const iconeItem = el('span', molduraDoItem(opcoes.item));
    iconeItem.append(iconeDoItem(opcoes.item));
    iconeItem.setAttribute('aria-hidden', 'true');
    const textos = el('span', 'textos-item');
    const nome = el('span', `nome-item raridade-${opcoes.item?.raridade ?? 'comum'}`, opcoes.rotulo);
    // Marco 26 (28/10/2026, D-116): o livro que ensina skill de classe leva a runa da classe.
    if (opcoes.item) comRuna(nome, classeDoItem(ctx.conteudo, opcoes.item.id));
    const indicador = opcoes.ordem && indicadorDeEquipamento(ctx, o.jogador(), opcoes.item);
    if (indicador) nome.append(' ', indicador);
    textos.append(nome);
    // Marco 53 (22/11/2026, D-203): a receita da forja diz para quem serve, a raridade e onde cai.
    const molde = opcoes.item ? moldeDaReceita(ctx, opcoes.item.id) : null;
    const resumo = molde ? linhasDaReceita(ctx, molde, o.jogador()?.bolsa?.classeId).join(' · ') : opcoes.item ? resumoDoItem(opcoes.item, armaDoItem(ctx, opcoes.item, o.jogador()?.bolsa?.classeId), o.jogador()?.bolsa?.classeId, ctx.balance) : '';
    const detalhe = opcoes.bloqueio ?? opcoes.ajuda ?? (opcoes.atalho ? [t('mochila.atalho', { tecla: opcoes.atalho }), resumo].filter(Boolean).join(' · ') : resumo);
    if (detalhe) textos.append(el('span', 'detalhe-item', detalhe));
    conteudo.append(iconeItem, textos);
    if (opcoes.qtd > 1) conteudo.append(el('span', 'qtd-item', `×${opcoes.qtd}`));
    const acao = opcoes.acao;
    if (o.toque && acao && !opcoes.bloqueio && opcoes.item?.tipo !== 'livro') {
      const b = botao('', opcoes.chave, acao, 'linha-toque');
      b.setAttribute('aria-label', `${opcoes.textoAcao}: ${opcoes.rotulo}`);
      if (indicador) b.setAttribute('aria-description', indicador.title);
      b.append(conteudo);
      li.append(b);
    } else {
      li.append(conteudo);
      if (acao) {
        const b = botao(opcoes.textoAcao, opcoes.chave, acao);
        b.disabled = opcoes.bloqueio !== null;
        b.setAttribute('aria-label', `${opcoes.textoAcao}: ${opcoes.rotulo}`);
        li.append(b);
      }
    }
    const extra = opcoes.extra;
    if (extra && !opcoes.bloqueio) {
      const b = botao(extra.texto, `${opcoes.chave}-extra`, extra.acao);
      b.setAttribute('aria-label', `${extra.texto}: ${opcoes.rotulo}`);
      li.append(b);
    }
    const ordem = opcoes.ordem;
    if (ordem && organizar) {
      const grupo = el('span', 'ordem-item');
      for (const [texto, rotulo, fazer, sufixo] of [
        ['seta_cima', t('mochila.subir', { item: opcoes.rotulo }), ordem.subir, 'subir'],
        ['seta_baixo', t('mochila.descer', { item: opcoes.rotulo }), ordem.descer, 'descer'],
      ] as const) {
        const b = botao('', `${sufixo}-${ordem.invId}`, () => fazer?.(), 'botao-cabecalho botao-ordem');
        b.append(icone(texto));
        b.disabled = !fazer;
        b.setAttribute('aria-label', rotulo);
        grupo.append(b);
      }
      li.append(grupo);
    }
    // Só entradas da mochila têm ordem e invId. Os slots equipados precisam ser desequipados primeiro.
    if (ordem && ctx.modo.objetosDeFase) {
      const grupo = el('span', 'soltar-item');
      const adicionar = (texto: string, chave: string, qtd: number) => {
        const b = botao(texto, chave, () => { emitir({ t: 'soltarItem', invId: ordem.invId, qtd }); });
        b.setAttribute('aria-label', `${texto}: ${opcoes.rotulo}`);
        b.title = t('mochila.dicaSoltar');
        grupo.append(b);
      };
      adicionar(t('mochila.soltar'), `soltar-${ordem.invId}`, 1);
      if (opcoes.qtd > 1) adicionar(t('mochila.soltarPilha'), `soltar-pilha-${ordem.invId}`, opcoes.qtd);
      li.append(grupo);
    }
    return li;
  };

  const desenharItens = (j: Entidade, corpo: HTMLElement) => {
    const bolsa = j.bolsa;
    if (!bolsa) return;
    // A mochila vem primeiro: é onde estão as ações; os slots ficam numa grade compacta.
    const somenteEquip = aba === 'equipamentos';
    const bolsaPainel = el('section', 'bolsa-rolavel');
    const equipamentoPainel = el('section', 'equipamento-fixo');
    corpo.append(bolsaPainel);
    if (somenteEquip) corpo.append(retratoPersonagem(bolsa.classeId, j), equipamentoPainel);
    const ouro = el('p', 'saldo-loja', t('loja.saldo', { ouro: bolsa.ouro }));
    ouro.dataset.ouro = String(bolsa.ouro);
    if (o.chamarCargueiro) {
      const chamar = o.chamarCargueiro;
      ouro.append(' ', ofertaCargueiro(ctx, bolsa, () => { modal.fechar(); chamar(); }));
    }
    bolsaPainel.append(
      ouro,
      el('h3', 'subtitulo-modal', somenteEquip ? 'Equipamentos disponíveis' : t('mochila.itens', { n: bolsa.mochila.length, max: ctx.balance.inventario.capacidade })),
    );
    if (somenteEquip) bolsaPainel.append(el('p','detalhe-item','As setas comparam cada peça com a equipada e dão mais peso aos atributos em que você investiu.'));
    const lista = el('ul', 'lista-itens');
    if (!somenteEquip && bolsa.estudo) {
      const aviso = el('p','estudo-item', (resolverHabilidade(ctx,bolsa.estudo.id)?.nome ?? 'Habilidade') + ' · ');
      const tempo = el('strong');
      tempo.dataset.estudoRestante = bolsa.estudo.id;
      aviso.append(tempo);
      aviso.setAttribute('aria-live', 'off');
      bolsaPainel.append(aviso);
    }
    const teclas = lerPreferencias().atalhos;
    const atalhos = consumiveisComAtalho(bolsa, itens).map((i) => i.invId);
    bolsa.mochila.forEach((entrada, indice) => {
      if (somenteEquip && !itens.get(entrada.itemId)?.slotPadrao) return;
      const n = atalhos.indexOf(entrada.invId);
      const tecla = n >= 0 ? acaoDoAtalho(n + HABILIDADES_NO_TECLADO) : null;
      const codigo = tecla && teclas[tecla];
      // A ordenação não fecha o modal (no toque também): é para arrumar várias linhas seguidas.
      const mover = (posicao: number) => () => { emitir({ t: 'moverItem', invId: entrada.invId, posicao }); };
      lista.append(
        linhaDaMochila(j, entrada, {
          subir: indice > 0 ? mover(indice - 1) : null,
          descer: indice < bolsa.mochila.length - 1 ? mover(indice + 1) : null,
          invId: entrada.invId,
        }, codigo ? nomeCurtoDaTecla(codigo) : undefined),
      );
    });
    if (!lista.childElementCount) bolsaPainel.append(el('p','vazio-modal', somenteEquip ? 'Nenhuma peça na reserva.' : t('mochila.semItens')));
    if (lista.childElementCount || buscaItem) {
      buscaItens(bolsaPainel,lista,{ equipamento:somenteEquip, busca:buscaItem, organizar,
        filtrar: texto=>{ buscaItem=texto; }, alternar:()=>{ organizar=!organizar; desenhar(); } });
    }
    bolsaPainel.append(lista);
    if (ctx.modo.objetosDeFase && lista.childElementCount) bolsaPainel.append(el('p', 'detalhe-item', t('mochila.dicaSoltar')));
    if (!somenteEquip) return;

    equipamentoPainel.append(el('h3', 'subtitulo-modal', t('mochila.equipado')));
    const slots = el('ul', 'lista-itens slots');
    for (const slot of SLOTS_DE_EQUIPAMENTO) {
      const entrada = bolsa.equipamento[slot];
      const item = entrada ? itens.get(entrada.itemId) : undefined;
      const nomeSlot = t(`slot.${slot}` as ChaveTexto);
      slots.append(
        linhaItem({
          chave: `slot-${slot}`,
          item,
          qtd: 1,
          rotulo: item ? `${nomeSlot}: ${item.nome}` : `${nomeSlot}: ${t('mochila.vazio')}`,
          vazio: !item,
          acao: item ? () => { agir({ t: 'desequipar', slot }); } : null,
          textoAcao: t('mochila.desequipar'),
          bloqueio: null,
        }),
      );
    }
    equipamentoPainel.append(slots);
  };

  const linhaDaMochila = (
    j: Entidade,
    entrada: ItemNaMochila,
    ordem: { subir: (() => void) | null; descer: (() => void) | null; invId: string },
    atalho: string | undefined,
  ): HTMLLIElement => {
    const item = itens.get(entrada.itemId);
    // Marco 14: livro também se usa (ensina a habilidade).
    const usoProprio = o.usosDoItem?.[entrada.itemId];
    const consumivel = !!usoProprio || item?.tipo === 'consumivel' || item?.tipo === 'livro' || item?.tipo === 'receita';
    const slot: Slot | null = item?.slotPadrao ?? null;
    const acao = usoProprio
      ? () => { modal.fechar(); usoProprio(); }
      : consumivel && item
      ? () => {
        if (item.progressao?.tipo === 'rank') {
          estadoHabilidades.essenciaInvId = entrada.invId;
          aba = 'habilidades';
          desenhar();
        } else agir({ t: 'usarItem', invId: entrada.invId });
      }
      : slot
        ? () => { agir({ t: 'equipar', invId: entrada.invId, slot }); }
        : null;
    const conhecida = item?.pocaoEnsinada && j.bolsa && conheceReceita(j.bolsa, item.pocaoEnsinada);
    const bloqueio = item?.progressao?.tipo === 'rank' && !ctx.modo.comandosDeRede.includes('subirRank')
      ? 'Use esta essência fora da arena para evoluir uma habilidade.'
      : conhecida ? t('item.receita_conhecida') : item && j.nivel < item.nivelMinimo ? t('mochila.requerNivel', { nivel: item.nivelMinimo }) : null;
    const publicacao = item?.id === 'livro_transmutado' || item?.id === 'formula_transmutada';
    const id = !publicacao && item?.tipo === 'livro' && (item.ensina ?? entrada.ref);
    if (id && !bloqueio && j.bolsa) {
      const leitura = leituraDoLivro(j, ctx, id);
      const geral = leitura === 'geral';
      const motivo = geral && motivoParaNaoEstudarLivro(ctx,j,id);
      const imediato = !geral || reaprendivel(j.bolsa,id);
      const estudar = geral && !motivo;
      const ajuda = motivo ? t(`habilidades.motivo.${motivo}` as ChaveTexto,{ nivel: nivelParaRank(ctx,id,1) }) + ' Você pode liberar agora e estudar em Habilidades.'
        : imediato ? 'Aprendizado imediato, sem gastar ponto.' : 'Estudo · ' + duracaoLegivel(ticksDeEstudo(ctx,j,id) * DT_MS) + ' · 1 ponto de habilidade';
      const ler = () => { emitir({ t: 'usarItem', invId: entrada.invId }); };
      return linhaItem({
        chave: 'inv-' + entrada.invId, item, qtd: entrada.qtd, rotulo: nomeDaEntrada(ctx, entrada), ajuda, ordem,
        acao: estudar ? () => { emitir({ t:'usarItem', invId: entrada.invId, estudar:true }); } : ler,
        textoAcao: motivo ? 'Liberar para depois' : imediato ? 'Aprender agora' : 'Ler e estudar',
        bloqueio: leitura === 'outra_classe' ? t('item.outra_classe') : leitura === 'ja_conhece' ? t('item.ja_conhece') : null,
        ...(estudar && { extra: { texto:'Liberar para depois', acao: ler } }),
      });
    }
    // O livro raro mostra a habilidade gerada que ensina (marco 53: também a de catálogo, em nome-do-item.ts).
    return linhaItem({
      chave: `inv-${entrada.invId}`,
      item,
      qtd: entrada.qtd,
      rotulo: nomeDaEntrada(ctx, entrada),
      acao,
      textoAcao: publicacao ? (entrada.itemId === 'livro_transmutado' ? 'Estudar livro' : 'Registrar fórmula') : item?.tipo === 'receita' ? 'Aprender' : consumivel ? t('mochila.usar') : t('mochila.equipar'),
      bloqueio,
      ordem,
      ...(atalho !== undefined && { atalho }),
      ...(item && slot === 'arma_principal' && cabeNoSlot(item, 'arma_secundaria') && { extra: { texto: t('mochila.naSecundaria'), acao: () => { agir({ t: 'equipar', invId: entrada.invId, slot: 'arma_secundaria' }); } } }),
    });
  };

  const desenharFicha = (j: Entidade, corpo: HTMLElement) => {
    const bolsa = j.bolsa;
    if (!bolsa) return;
    const proximo = xpParaProximo(j.nivel, curvaDeXp(ctx));
    if (bolsa.xpLegado) corpo.append(el('p', 'detalhe-item', t('progressao.xpLegado', { n: bolsa.xpLegado })));
    const nivelMax = j.nivel >= ctx.balance.xp.nivelMax;
    corpo.append(
      el('p', 'linha-nivel', nivelMax ? t('ficha.nivelMax', { nivel: j.nivel }) : t('ficha.nivel', { nivel: j.nivel, xp: j.xp, proximo })),
    );
    distribuicao.atualizar(bolsa, o.estado?.().tick ?? 0, o.retornoDosPontos?.());
    const { iniciais, tetoDe, atributosBase, livres, total } = distribuicao.projetar(bolsa, j.nivel, ctx);
    const aguardando = distribuicao.aguardando;
    const projetada = { ...bolsa, atributosBase, pontosAtributo: livres };
    const previa = derivarFicha(projetada, j.nivel, ctx);
    const editar = (nome: NomeAtributo, n: number) => {
      distribuicao.editar(nome, n);
      desenhar();
    };
    const confirmar = (nome?: NomeAtributo) => {
      const pontos = distribuicao.confirmar(bolsa, o.estado?.().tick ?? 0, nome);
      if (!pontos) return;
      emitir({ t: 'distribuirPontos', pontos });
      desenhar();
    };
    const topoFicha = el('div', 'resumo-pontos');
    const status = aguardando ? ' · Confirmando…' : total ? ' · ' + String(total) + ' em prévia' : '';
    const pontos = el('strong', 'linha-pontos', String(livres) + (livres === 1 ? ' ponto livre' : ' pontos livres') + status);
    pontos.setAttribute('role','status');
    pontos.dataset.pontos = String(bolsa.pontosAtributo);
    topoFicha.append(pontos);
    if (total && !aguardando) {
      topoFicha.append(acao('Confirmar tudo (' + String(total) + ')','aplicar-todos',() => { confirmar(); }),
        acao('Cancelar tudo','cancelar-todos', () => { distribuicao.limpar(); desenhar(); }));
    }
    corpo.append(topoFicha);
    if (distribuicao.aviso) {
      const alerta = el('p', 'detalhe-item', distribuicao.aviso);
      alerta.setAttribute('role', 'alert');
      corpo.append(alerta);
    }
    const opcoes = el('div','opcoes-ficha');
    opcoes.append(el('span','detalhe-item', bolsa.pontosAtributo
      ? 'Use + para testar. Só a confirmação gasta pontos. Ao fechar, a prévia é descartada.'
      : 'Toque em ? para ver como cada atributo afeta seu personagem.'),
      acao(mostrarContas ? 'Ocultar cálculos' : 'Ver cálculos','calculos',() => { mostrarContas = !mostrarContas; desenhar(); },mostrarContas));
    corpo.append(opcoes);
    // Base + bônus do equipamento = efetivo; o efetivo vem da mesma função da simulação.
    const efetiva = derivarFicha(bolsa, j.nivel, ctx);
    // Marco 18 (D-068): o "?" de cada atributo abre a dica rápida com os números do personagem.
    dica?.destruir();
    dica = criarDicaAtributo(modal.corpo);
    const dicaAtual = dica;
    const tabela = el('table', 'tabela-ficha');
    tabela.classList.toggle('simples', !mostrarContas);
    tabela.setAttribute('aria-label','Pontos de atributo');
    const cab = el('tr');
    // Marco 53 (22/11/2026, D-203): o inicial da classe e os pontos que o jogador pôs, em colunas separadas.
    for (const chave of ['ficha.atributo', 'ficha.inicial', 'ficha.seusPontos', 'ficha.bonus', 'ficha.efetivo'] as const) cab.append(el('th', undefined, t(chave)));
    cab.append(el('th', '', bolsa.pontosAtributo ? 'Distribuir' : ''));
    tabela.append(cab);
    for (const nome of NOMES_ATRIBUTOS) {
      const tr = el('tr');
      const base = bolsa.atributosBase[nome];
      const valor = efetiva.atributos[nome];
      const diff = valor - base;
      // Marco 28 (D-127): o atributo de classe aparece com o nome da classe.
      const rotulo = nomeDoAtributo(nome, bolsa.classeId);
      const nomeAtributo = el('td', 'nome-atributo', rotulo);
      nomeAtributo.append(' ', dicaAtual.botao(nome, () => linhasDaDica(nome, efetiva.atributos, ctx, j, efetiva.hpMax, efetiva.manaMax), rotulo));
      const inicial = Math.min(base, iniciais?.[nome] ?? base);
      const meus = base - inicial;
      tr.append(
        nomeAtributo,
        el('td', 'ponto-inicial', String(inicial)),
        el('td', meus > 0 ? 'ponto-meu' : undefined, meus > 0 ? `+${meus}` : '—'),
        el('td', diff > 0 ? 'bonus-positivo' : diff < 0 ? 'bonus-negativo' : undefined, diff === 0 ? '—' : `${diff > 0 ? '+' : ''}${diff}`),
        el('td', 'efetivo', String(valor)),
      );
      const n = distribuicao.quantidade(nome);
      const celulaMais = el('td', 'ajustar-pontos');
      if (bolsa.pontosAtributo > 0) {
        const linha = el('div','acoes-pontos');
        const mais = acao('+', 'ponto-' + nome, () => { editar(nome, n + 1); });
        mais.setAttribute('aria-label', t('ficha.aumentar', { atributo: rotulo }));
        const limite = atributosBase[nome] >= tetoDe(nome);
        mais.disabled = aguardando || limite || !livres;
        mais.title = limite ? t('ficha.noTeto', { teto: tetoDe(nome) }) : previaDoPonto(ctx, projetada, previa.atributos, j.nivel, nome) ?? '';
        const menos = acao('−', 'menos-' + nome, () => { editar(nome, n - 1); });
        menos.setAttribute('aria-label','Retirar um ponto da prévia de ' + rotulo);
        menos.disabled = aguardando || !n;
        linha.append(menos, el('strong','reservados',n ? '+' + String(n) : '0'), mais);
        celulaMais.append(linha);
        if (n) {
          tr.classList.add('com-previa');
          tr.querySelector('.efetivo')?.append(el('strong', 'valor-previsto', ' para ' + String(previa.atributos[nome])));
          const aplicar = acao('Confirmar', 'confirmar-' + nome, () => { confirmar(nome); });
          aplicar.setAttribute('aria-label', 'Confirmar ' + String(n) + ' em ' + rotulo);
          const cancelar = acao('Cancelar','cancelar-' + nome, () => { editar(nome, 0); });
          aplicar.disabled = cancelar.disabled = aguardando;
          cancelar.setAttribute('aria-label','Cancelar prévia de ' + rotulo);
          linha.append(aplicar, cancelar);
        } else if (limite) linha.append(el('small','','No limite'));
      }
      tr.append(celulaMais);
      tr.dataset.atributo = nome;
      tr.dataset.efetivo = String(valor);
      tabela.append(tr);
    }
    const colunas = el('div','campos-atributo');
    colunas.append(tabela);
    corpo.append(colunas);
    const resumo = el('p', 'resumo-ficha', t('ficha.resumo', { defesa: efetiva.defesa, hp: efetiva.hpMax, mana: efetiva.manaMax }));
    if (total) resumo.append(el('strong','valor-previsto', 'Prévia · ' + t('ficha.resumo', { defesa: previa.defesa, hp: previa.hpMax, mana: previa.manaMax })));
    corpo.append(resumo);
    const detalhes = el('details', 'apoio-menu');
    detalhes.open = detalhesDaFicha;
    detalhes.ontoggle = () => { if (detalhes.isConnected) detalhesDaFicha = detalhes.open; };
    detalhes.append(el('summary','','Estilos, afinidades e números de combate'),
      el('p', 'detalhe-item', t('ficha.teto', { teto: tetoDoAtributo(j.nivel,ctx.balance), nivel: j.nivel, base: ctx.balance.atributos.teto.base, porNivel: ctx.balance.atributos.teto.porNivel, maximo: ctx.balance.atributos.maximo })));
    corpo.append(detalhes);
    // Marco 39 (12/11/2026, D-147): o pentagrama de estilos, desde o nível 2 (substitui as ressonâncias).
    const estilos = painelDeEstilos(ctx, bolsa, efetiva.atributos, j.nivel);
    if (estilos) detalhes.append(estilos);
    // Marco 39 (D-150): o eneágono do vínculo elemental, com a resistência de cada ponta.
    const vinculo = painelDoVinculo(ctx, j, o.estado?.().tick ?? 0);
    if (vinculo) detalhes.append(vinculo);
    // Marco 17 (D-063): o que os atributos dão, para o jogador ver o efeito do que escolheu.
    const basico = habilidadeDoAtor(ctx, j, j.ataqueBasico);
    if (basico?.formulaDano) {
      // Marco 39 (D-148): a rolagem e o bônus fixo do poder base (nível e classe), com os estilos e os itens por cima.
      const dano = danoDoBasico(ctx, j, bolsa, efetiva) ?? { min: 0, max: 0 };
      const recarga = (basico.recargaMs * (1 - reducaoRecargaBasicoPct(efetiva.atributos, ctx.balance, perfilDestreza(ctx, j)) / 100)) / 1000;
      const manaPorSegundo = mediaManaPorSegundo(efetiva.atributos, ctx.balance, bolsa.classeId);
      const derivados = el(
        'p',
        'derivados-ficha',
        t('ficha.derivados', {
          min: dano.min,
          max: dano.max,
          recarga: recarga.toFixed(2).replace('.', ','),
          mana: manaPorSegundo.toFixed(1).replace('.', ','),
          vida: vidaPorCelula(efetiva.atributos, ctx.balance),
          desconto: descontoNaLojaPct(efetiva.atributos, ctx.balance),
        }),
      );
      derivados.dataset.danoMax = String(dano.max);
      detalhes.append(derivados);
    }
    // O Necromante administra os mortos na Horda, inclusive a dispensa.
    const estado = o.estado?.();
    if (j.bolsa?.classeId === 'necromante') {
      corpo.append(botao('Gerenciar horda', 'aba-horda', () => { ir('horda'); }));
    } else if (estado?.entidades.some((x) => x.invocacao?.donoId === j.id && !x.invocacao.dominado && !x.morto)) {
      corpo.append(el('h3', 'subtitulo-modal', t('ficha.invocacoes')));
      corpo.append(botao(t('ficha.dispensar'), 'dispensar', () => { agir({ t: 'dispensar' }); modal.fechar(); }));
    }
  };

  /** A assinatura do que muda a mochila (o estudo entra sem o tempo que falta, que corre a cada tick). */
  const assinaturaDe = (j: Entidade): string => {
    const b = j.bolsa;
    if (aba === 'horda') {
      const estado = o.estado?.();
      const invocacoes = invocacoesDoDono(estado, j);
      return JSON.stringify([j.nivel, b?.ouro, j.posseId, invocacoes.map(e => [e.id, e.invocacao?.modo, estado && podePossuir(estado, j, e)])]);
    }
    const estudo = b?.estudo ? { id: b.estudo.id, velocidade12: b.estudo.velocidade12 } : null;
    const feridas = b?.feridas && Object.keys(b.feridas);
    return JSON.stringify([b ? { ...b, estudo, feridas } : null, j.nivel, j.xp, j.aparencia, aba === 'inicio' && j.efeitos.filter(f => f.tipo === 'tocha').map(f => f.ref)]);
  };

  const desenhar = () => {
    const j = o.jogador();
    if (!j || (!j.bolsa && !inspecao)) return;
    assinatura = assinaturaDe(j);
    atualizarHorda = undefined;
    const focoAntes = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.chave : undefined;
    const corpo = modal.corpo;
    // A dica dos atributos é da aba Ficha: sai a cada redesenho (a ficha cria outra).
    dica?.destruir();
    dica = null;
    // No celular o corpo inteiro rola, inclusive a navegação. No desktop cada coluna mantém sua posição.
    const paineis = () => [corpo, ...corpo.querySelectorAll<HTMLElement>('.conteudo-modal, .bolsa-rolavel, .equipamento-fixo')];
    rolagens.set(abaDesenhada, paineis().map(e => e.scrollTop));
    corpo.textContent = '';
    modal.dialogo.dataset.texto = String(leitura.tamanho);
    modal.dialogo.dataset.pagina = aba;
    prefs.textContent = aba === 'preferencias' ? 'Voltar' : 'Preferências';
    prefs.hidden = saldo.hidden = !j.bolsa;
    saldo.textContent = j.bolsa ? String(j.bolsa.ouro) + ' de ouro' : '';
    if (j.bolsa) corpo.append(navegacao(aba, ir));
    const conteudo = el('div', 'conteudo-modal');
    if (aba === 'inicio') {
      inicioMochila(conteudo, ctx, j, { ...leitura, dicas: leitura.dicas && !dispensada }, ir, id => {
        estadoHabilidades.aberta = id;
        estadoHabilidades.niveis = new Map([[id, 2]]);
        estadoHabilidades.organizador = { busca: '', editando: null };
        estadoHabilidades.gruposFechados = new Set();
        ir('habilidades');
        modal.corpo.querySelector<HTMLElement>('[data-habilidade="' + CSS.escape(id) + '"] .abrir-carta')?.focus();
      }, () => { dispensada = true; desenhar(); }, () => { leitura.objetivo = ''; salvar(); }, emitir);
      if (j.bolsa) conteudo.append(acao('Profissões', 'livro-profissoes', () => { ir('profissoes'); }));
      // 15/11/2026: no computador, o dano, a velocidade de ataque e a de movimento no canto inferior esquerdo.
      const estado = o.estado?.();
      if (!o.toque && estado) {
        const painel = criarPainelEstatisticas('painel-estatisticas na-visao-geral');
        painel.atualizar(estatisticasDoJogador(ctx, j, estado));
        const detalhes = el('details','estatisticas-menu');
        detalhes.append(el('summary',undefined,'Estatísticas de combate'), painel.elemento);
        conteudo.append(detalhes);
      }
    }
    else if (aba === 'preferencias') preferenciasMenu(conteudo, leitura, () => { estadoHabilidades.niveis?.clear(); salvar(); });
    else if (aba === 'itens' || aba === 'equipamentos') { conteudo.classList.add('inventario-paineis'); desenharItens(j, conteudo); }
    else if (aba === 'ficha') desenharFicha(j, conteudo);
    else if (aba === 'horda') {
      atualizarHorda = desenharHorda(conteudo, j, ctx, o.estado?.(), emitir, modal.fechar);
    }
    else if (aba === 'habilidades') {
      estadoHabilidades.padrao = leitura.nivel;
      estadoHabilidades.ver = treino.abrir;
      estadoHabilidades.combinar = id => {
        if (!bancada.vertices.includes(id)) {
          const slot = bancada.vertices.indexOf(null);
          if (slot >= 0) bancada.vertices[slot] = id;
        }
        alquimia.abrirMistura();
        recolherCartas();
        aba = 'alquimia';
        desenhar();
      };
      desenharHabilidades(conteudo, j, ctx, emitir, estadoHabilidades, desenhar, o.estado?.().tick ?? 0);
    }
    else if (aba === 'profissoes') {
      if (j.bolsa) livroDeProfissoes(conteudo, j.bolsa, abrirPocoes, () => { alquimia.abrirMistura(); aba = 'alquimia'; desenhar(); }, exibir => { emitir({ t: 'exibirFerraria', exibir }); }, { ctx, estado: o.estado?.(), j, emitir });
    }
    else if (aba === 'alquimia') {
      conteudo.classList.add('conteudo-alquimia');
      const modo = alquimia.cabecalho(conteudo);
      if (!modo && j.bolsa) conteudo.append(acao('Profissões', 'secao-profissoes', () => { ir('profissoes'); }));
      const portal = o.usosDoItem?.portal_temporario;
      if (modo === 'Portais') alquimia.portais(conteudo, j, emitir, portal && (() => { modal.fechar(); portal(); }));
      else if (modo === 'Poções') alquimia.listar(conteudo, j, emitir, agir);
      else if (modo === 'Magias') desenharAlquimia(conteudo, j, ctx, alquimia.acompanhar(emitir), bancada, desenhar);
    }
    else if (aba === 'monstruario') desenharMonstruario(conteudo, j, ctx, treino.abrir, inspecao, () => { ir('monstruario'); });
    else desenharDiario(conteudo, j, ctx, aba, leitura.objetivo, id => { leitura.objetivo = id; salvar(); });
    corpo.append(conteudo);
    const voltarAoTopo = aba === 'habilidades' && (abaDesenhada !== aba || !estadoHabilidades.aberta && !focoAntes);
    const posicoes = voltarAoTopo || abaDesenhada !== aba ? [] : rolagens.get(aba) ?? [];
    paineis().forEach((e, i) => { e.scrollTop = posicoes[i] ?? 0; });
    abaDesenhada = aba;
    if (focoAntes) corpo.querySelector<HTMLElement>(`[data-chave="${CSS.escape(focoAntes)}"]`)?.focus({ preventScroll: true });
  };

  const atualizar = () => {
    telaAtualizacao.atualizar();
    escolhaDruida();
    const j = o.jogador();
    botoes.atualizar(j);
    atalhos.nav.hidden = !j?.bolsa;
    if (!j?.bolsa) return;
    const mudou = distribuicao.aguardando && distribuicao.atualizar(j.bolsa, o.estado?.().tick ?? 0, o.retornoDosPontos?.());
    if (modal.aberto() && (mudou || assinaturaDe(j) !== assinatura)) desenhar();
    if (modal.aberto() && atualizarHorda) atualizarHorda(o.estado?.());
    if (modal.aberto() && aba === 'inicio') {
      for (const [id, n, max] of [['vida', j.hp, j.hpMax], ['mana', j.mana, j.manaMax]] as const) {
        const m = modal.corpo.querySelector<HTMLProgressElement>('progress.' + id);
        if (!m || (m.value === n && m.max === max)) continue;
        m.max = Math.max(1, max);
        m.value = n;
        if (m.nextElementSibling) m.nextElementSibling.textContent = String(Math.ceil(n)) + ' / ' + String(max);
      }
    }
    // Marco 18: o que falta do estudo corre sem redesenhar a aba.
    if (modal.aberto() && j.bolsa.feridas) atualizarFeridas(modal.corpo, j.bolsa.feridas);
    const estudo = j.bolsa.estudo;
    const falta = estudo && modal.aberto() ? modal.corpo.querySelector<HTMLElement>(`[data-estudo-restante="${CSS.escape(estudo.id)}"]`) : null;
    if (falta && estudo) {
      const texto = t('habilidades.estudando', { tempo: duracaoLegivel(ticksRestantesDoEstudo(estudo) * DT_MS) });
      if (falta.textContent !== texto) falta.textContent = texto;
    }
  };

  return {
    inspecionar: ficha => {
      inspecao = ficha;
      aba = 'monstruario';
      modal.abrir();
    },
    equipar: (slot,id) => { emitir({t:'equiparHabilidade',slot,id}); },
    menus: atalhos.menus,
    destruir: () => { atalhos.destruir(); comparacao.destruir(); treino.destruir(); document.removeEventListener('keydown', atalhos.teclaNaMochila, true); dica?.destruir(); },
    botao: botoes.botao,
    botaoAtributos: botoes.botaoAtributos,
    abrirPocoes,
    invocacoes: () => { if (classe() === 'necromante') alternarAba('horda'); else emitir({ t: 'dispensar' }); },
    alternar: () => {
      if (modal.aberto()) modal.fechar();
      else if (o.jogador()?.bolsa) modal.abrir();
    },
    aberta: modal.aberto,
    atualizar,
  };
}
