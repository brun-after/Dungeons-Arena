import { conheceReceita } from '../progression/receitas-pocao';
import { servicosDaLoja, confirmarServico } from './servicos-loja';
import { recuperacao } from '../progression/servicos-loja';
import { familiasEmPortugues, escolaDe } from '../progression/origens-loot';
import './servicos-loja.css';
import { receitasDaForja } from './forja/receitas';
import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
import { indicadorDeEquipamento } from './comparacao-equipamento';
// Modal da loja (§2.10). Marco 9A (14/10/2026). Só lê o estado e emite comandos: abre sozinho
// quando a simulação abre a janela da loja para o jogador local e fecha quando ela acaba. Fechar
// pelo modal (botão fechar, Esc, toque no fundo) emite `fecharLoja`, que arma a recarga.

import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { t } from '../i18n';
import { precoDeVenda, vendavel, type Item } from '../progression/itens';
import { ofertasDoMundo } from '../mundo/lojas-mundo';
import { precoDoItem } from '../progression/itens-progressao';
import { aceitaVenda, fatorDaOferta, saldoLoja } from '../progression/estoques';
import { catalogoDaLoja, estoqueDaLoja, lojaAberta } from '../progression/loja';
import { armaDoItem, molduraDoItem, resumoDoItem } from './resumo-item';
import { ferreiroAberto } from '../progression/moldes';
import { criarModal } from './modal';
import { nomeDaEntrada, rotuloDaOferta } from './nome-do-item';
import { linhasDaReceita, moldeDaReceita } from './forja/texto-receita';
import { fatorDaNoite } from '../mundo/vila-noite';
import { horaDoMundo } from '../mundo/ciclo';
import { agoraDoMundo } from './hora-do-mundo';
import { seletorDeQuantidade } from './mundo-dialogos';
import { icone, iconeDoItem } from './icones';
import { classeDoItem, comRuna } from './runa-dom';
import { vitrineDaLoja } from '../progression/vitrine';
import { chipsDoFiltro, filtrarVitrine, filtrosVazios, FILTROS_DA_VITRINE, textoDaRenovacao, type FiltrosDaVitrine } from './vitrine-loja';

import { ofertaCargueiro } from './cargueiro';

export interface OpcoesLoja {
  chamarCargueiro?: () => void;
  ctx: ContextoSimulacao;
  estado: () => EstadoJogo;
  jogador: () => Entidade | undefined;
  emitir: (cmd: Comando) => void;
  /** Ao abrir: fecha outros modais e solta as teclas. */
  abrirForja: () => void;
  aoAbrir: () => void;
  /** Marco 38 (08/11/2026, D-142): no mercado do Mundo, abre os anúncios dos jogadores. */
  abrirAnuncios?: () => void;
}

export interface Loja {
  aberta: () => boolean;
  /** Chamado a cada quadro. */
  atualizar: () => void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export function criarLoja(o: OpcoesLoja): Loja {
  const { ctx, emitir } = o;
  const itens = ctx.conteudo.itens;
  let assinatura = '';
  let consulta = '';
  // Fechado pela simulação (a janela acabou): não emite `fecharLoja` de novo.
  let fechandoPeloEstado = false;
  // Fechado pelo jogador: não reabre enquanto o `fecharLoja` não chega à simulação.
  let janelaFechada = -1;
  let janelaAtual = -1;
  let tentarEm = 0;
  const pedirFechamento = () => {
    tentarEm = performance.now() + 500;
    emitir({ t: 'fecharLoja', janela: janelaFechada });
  };
  /** 09/11/2026 (D-144): a vida no quadro anterior; perder vida com a loja aberta faz a janela tremer. */
  let vidaAntes = -1;
  /** Marco 47 (20/11/2026, D-190): os filtros da vitrine de armadura (só da tela) e o contador de renovação. */
  let filtros: FiltrosDaVitrine = filtrosVazios();
  let lojaDosFiltros = '';
  let renovacao: HTMLElement | null = null;
  const assinaturaDe = (bolsa: NonNullable<Entidade['bolsa']>, loja: ObjetoNoMundo) =>
    JSON.stringify([bolsa.mochila, bolsa.equipamento, bolsa.atributosBase, bolsa.ajusteMetal, o.jogador()?.nivel, bolsa.ouro, bolsa.tomosComprados, bolsa.trofeus, bolsa.abatesLoot, bolsa.sucata, loja.objetoId, loja.lote, loja.revendas, ofertasDoMundo(o.estado(), o.ctx, loja), estoqueDaLoja(o.estado(), o.ctx, loja), filtros, o.jogador()?.interacao?.vendas]);

  const modal = criarModal({
    titulo: t('loja.titulo'),
    rotuloFechar: t('loja.fechar'),
    classe: 'mochila loja',
    aoFechar: () => {
      if (!fechandoPeloEstado) {
        janelaFechada = janelaAtual;
        pedirFechamento();
      }
      fechandoPeloEstado = false;
      assinatura = '';
    },
  });

  const saldo = el('p', 'saldo-loja');
  const listas = el('div', 'conteudo-modal');
  // D-067: a loja não tem prazo (fecha pelo jogador). D-144: a perseguição não a fecha mais; levar dano faz tremer.
  const tremer = () => {
    modal.dialogo.classList.remove('tremor-loja');
    modal.dialogo.getBoundingClientRect(); // reinicia a animação
    modal.dialogo.classList.add('tremor-loja');
  };
  modal.dialogo.addEventListener('animationend', () => { modal.dialogo.classList.remove('tremor-loja'); });
  modal.corpo.append(saldo, listas);

  const linha = (item: Item | undefined, rotulo: string, qtd: number, acao: { texto: string; chave: string; desligado: boolean; fazer: (qtd: number) => void; qtdMax?: number } | null, nota?: string) => {
    const li = el('li', 'linha-item');
    const conteudo = el('span', 'conteudo-item');
    const iconeItem = el('span', molduraDoItem(item));
    iconeItem.append(iconeDoItem(item));
    iconeItem.setAttribute('aria-hidden', 'true');
    const textos = el('span', 'textos-item');
    // Marco 26 (28/10/2026, D-116): o livro de skill de classe leva a runa da classe.
    const jogador = o.jogador();
    const oferta = rotuloDaOferta(rotulo, item);
    const nome = el('span', `nome-item raridade-${item?.raridade ?? 'comum'}`, oferta);
    const indicador = indicadorDeEquipamento(ctx, jogador, item);
    if (indicador) nome.append(' ', indicador);
    textos.append(comRuna(nome, item ? classeDoItem(ctx.conteudo, item.id) : null));
    const molde = item ? moldeDaReceita(ctx, item.id) : null;
    const detalhe = nota ?? (molde ? linhasDaReceita(ctx, molde, jogador?.bolsa?.classeId).join(' · ') : item ? resumoDoItem(item, armaDoItem(ctx, item, jogador?.bolsa?.classeId), jogador?.bolsa?.classeId, ctx.balance) : '');
    if (detalhe) textos.append(el('span', 'detalhe-item', detalhe));
    conteudo.append(iconeItem, textos);
    if (qtd > 1) conteudo.append(el('span', 'qtd-item', `×${qtd}`));
    li.append(conteudo);
    if (acao) {
      // Marco 53 (22/11/2026, D-203): a pilha escolhe quantas unidades (antes, uma por clique).
      const quantas = acao.qtdMax && acao.qtdMax > 1 ? seletorDeQuantidade(acao.qtdMax, `${acao.chave}-qtd`, rotulo) : null;
      if (quantas) li.append(quantas.el);
      const b = el('button', 'botao-cabecalho', acao.texto);
      b.type = 'button';
      b.dataset.chave = acao.chave;
      b.disabled = acao.desligado;
      b.setAttribute('aria-label', `${acao.texto}: ${oferta}`);
      b.addEventListener('click', () => { acao.fazer(quantas?.valor() ?? 1); });
      li.append(b);
    }
    return li;
  };

  const desenhar = (j: Entidade, loja: ObjetoNoMundo) => {
    const bolsa = j.bolsa;
    if (!bolsa) return;
    if (lojaDosFiltros !== loja.objetoId) {
      lojaDosFiltros = loja.objetoId;
      filtros = filtrosVazios();
      consulta = '';
    }
    assinatura = assinaturaDe(bolsa, loja);
    const focoAntes = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.chave : undefined;
    saldo.textContent = t('loja.saldo', { ouro: bolsa.ouro });
    saldo.dataset.ouro = String(bolsa.ouro);
    listas.textContent = '';
    renovacao = null;
    if(ctx.fase.id.startsWith('mundo_masmorra_'))listas.append(el('p','detalhe-item',t('loja.retornoDungeon',{mortes:bolsa.mortesNaDungeon??0})));
    // Marco 38 (D-142): o mercado da vila vende o estoque do reino e, pelo botão, os anúncios dos jogadores.
    if (loja.ref === 'mercado' && o.abrirAnuncios) {
      const b = el('button', 'botao-cabecalho', t('loja.anunciosDoReino'));
      b.type = 'button';
      b.dataset.chave = 'anuncios-do-reino';
      const abrir = o.abrirAnuncios;
      b.addEventListener('click', () => { abrir(); });
      listas.append(b);
    }

    listas.append(el('h3', 'subtitulo-modal', t('loja.estoque')));
    const tempo = textoDaRenovacao(o.estado(), ctx, loja);
    if (tempo) {
      renovacao = el('p', 'tempo-loja', tempo);
      listas.append(renovacao);
    }
    const estoque = el('ul', 'lista-itens estoque-loja');
    const busca = el('input','buscar-banca');
    busca.type='search';
    busca.value=consulta;
    busca.dataset.chave='busca-banca';
    busca.placeholder='Nome, família, escola, raridade, nível, receita ou preço';
    busca.setAttribute('aria-label',busca.placeholder);
    const filtrar = ()=>{
      consulta=busca.value;
      const texto = (s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      for(const li of estoque.querySelectorAll<HTMLElement>('[data-busca]')){
        const alvo=texto(li.dataset.busca ?? '');
        li.hidden=!texto(busca.value.trim()).split(/\s+/).every(p=>alvo.includes(p));
      }
    };
    busca.oninput=filtrar;
    listas.append(busca);
    if (o.chamarCargueiro) {
      const chamar = o.chamarCargueiro;
      estoque.append(ofertaCargueiro(ctx, bolsa, () => { modal.fechar(); chamar(); }, true));
    }
    const vitrine = new Set(vitrineDaLoja(o.estado(), o.ctx, loja));
    const catalogo = new Set(catalogoDaLoja(o.estado(),o.ctx,loja));
    if (loja.ref==='noturno') listas.prepend(el('p','detalhe-item','Sobretaxa noturna de '+String(ctx.balance.mundo.vilaNoite.sobretaxa.pct)+'% incluída nos preços.'));
    if (loja.ref === 'errante') listas.prepend(el('p','detalhe-item','O ambulante só compra materiais raros ou superiores. As vendas são finais e ficam na banca por até 3 minutos.'));
    const ofertas = ofertasDoMundo(o.estado(), o.ctx, loja);
    // Marco 17: o preço já com o desconto do Carisma.
    const linhaDeCompra = (item: Item, rotulo: string) => {
      // Marco 53 (D-203): à noite, o vendedor da noite e o andarilho cobram mais (o relógio do cliente, como no aviso).
      const preco = precoDoItem(item, j, o.ctx, fatorDaOferta(loja,item.id,fatorDaNoite(o.ctx, loja, o.ctx.fase.exterior ? horaDoMundo(agoraDoMundo(), o.ctx.balance.mundo.ciclo).noite : 0)));
      const saldo = saldoLoja(loja,item,o.estado().tick,catalogo.has(item.id));
      if (loja.ref==='errante') {
        const margem=Math.round(fatorDaOferta(loja,item.id,1)*100)-100;
        rotulo+=' · '+(margem>0?'+':'')+String(margem)+'%';
      }
      if (Number.isFinite(saldo)) rotulo += saldo ? ' · Restam ' + String(saldo) : ' · Esgotado';
      const oferta=linha(item, rotulo, 1, { texto: t('loja.comprar', { preco }), chave: `comprar-${item.id}`, desligado: !saldo || bolsa.ouro < preco, fazer: () => { emitir({ t: 'comprar', itemId: item.id }); } });
      oferta.dataset.preco=String(preco);
      return oferta;
    };
    for (const id of estoqueDaLoja(o.estado(), o.ctx, loja)) {
      const item = itens.get(id);
      if (!item || vitrine.has(id)) continue;
      const familia = item.arma && ctx.conteudo.armas.familias.get(item.arma);
      const origem = familia ? familiasEmPortugues[familia] : item.ensina ? escolaDe(item) : '';
      const receita=item.pocaoEnsinada ? (conheceReceita(bolsa,item.pocaoEnsinada)?'Receita conhecida':'Receita nova') : '';
      const rotulo = [item.nome,origem,receita,ofertas.includes(id)?t('loja.ofertaTemporaria'):'',!catalogo.has(id)?'Revenda':''].filter(Boolean).join(' · ');
      const linhaItem = linhaDeCompra(item,rotulo);
      linhaItem.dataset.busca = [rotulo,item.raridade,item.tipo,'nv '+String(item.nivelMinimo),linhaItem.dataset.preco,'ouro'].join(' ');
      estoque.append(linhaItem);
    }
    filtrar();
    listas.append(estoque);
    if (vitrine.size > 0) desenharVitrine([...vitrine].map((id) => itens.get(id)).filter((i): i is Item => !!i), linhaDeCompra);

    listas.append(el('h3', 'subtitulo-modal', t('loja.suaMochila')));
    if (bolsa.mochila.length === 0) listas.append(el('p', 'vazio-modal', t('loja.semItens')));
    const mochila = el('ul', 'lista-itens');
    const chaveProtecao = 'loja:protegidos:' + (bolsa.personagemId || j.id);
    let protegidos: string[] = [];
    try {
      const lista: unknown = JSON.parse(lerOpcao(chaveProtecao) ?? '[]');
      if (Array.isArray(lista)) protegidos = lista.filter((id): id is string => typeof id === 'string');
    } catch { /* Sem preferências salvas. */ }
    servicosDaLoja(o,bolsa,loja,listas,protegidos);
    for (const entrada of bolsa.mochila) {
      const idProtegido = entrada.itemId + (entrada.ref ? '/' + entrada.ref : '');
      const protegido = protegidos.includes(idProtegido);
      const item = itens.get(entrada.itemId);
      const pode = item ? aceitaVenda(loja,item) && vendavel(item) && entrada.ref !== 'resgate_dungeon' : false;
      const preco = item ? precoDeVenda(item, ctx.balance.economia.vendaPct) : 0;
      const oferta = linha(
          item,
          nomeDaEntrada(ctx, entrada),
          entrada.qtd,
          pode ? { texto: t('loja.vender', { preco }), chave: `vender-${entrada.invId}`, desligado: protegido, qtdMax: entrada.qtd, fazer: (qtd) => { emitir({ t: 'vender', invId: entrada.invId, qtd }); } } : null,
          pode ? undefined : t('loja.naoCompra'),
        );
      if (pode) {
        const trava = el('button', 'botao-cabecalho');
        trava.append(icone(protegido ? 'cadeado' : 'cadeado_aberto'));
        trava.type = 'button';
        trava.title = (protegido ? 'Liberar venda de ' : 'Proteger contra venda de ') + (item?.nome ?? entrada.itemId);
        trava.setAttribute('aria-label', trava.title);
        trava.setAttribute('aria-pressed', String(protegido));
        trava.onclick = () => {
          const novos = protegido ? protegidos.filter(id => id !== idProtegido) : [...protegidos, idProtegido];
          salvarOpcao(chaveProtecao, JSON.stringify(novos));
          desenhar(j, loja);
        };
        oferta.append(trava);
      }
      const sucata = item && recuperacao(item,bolsa);
      if(sucata && !protegido && !entrada.ref && ferreiroAberto(o.estado(),j)) {
        const texto = 'Desmontar · '+String(sucata.qtd)+' minério de ferro · sobra '+String(sucata.resto)+'%';
        oferta.append(confirmarServico(texto,()=>{emitir({t:'servicoLoja',servico:'desmontar',alvo:entrada.invId,insumos:[entrada.itemId]});}));
      }
      mochila.append(oferta);
    }
    listas.append(mochila);
    // Marco 53 (22/11/2026, D-203): as vendas desta visita, desfazíveis até sair da loja.
    const vendas = j.interacao?.tipo === 'loja' ? j.interacao.vendas ?? [] : [];
    if (vendas.length > 0) {
      listas.append(el('h3', 'subtitulo-modal', t('loja.vendasDaVisita')), el('p', 'detalhe-item', t('loja.vendasDica')));
      const ul = el('ul', 'lista-itens');
      vendas.forEach((v, indice) => {
        const item = itens.get(v.itemId);
        const acao = { texto: t('loja.desfazer', { preco: v.preco }), chave: `desfazer-${String(indice)}`, desligado: bolsa.ouro < v.preco, fazer: () => { emitir({ t: 'desfazerVenda', indice }); } };
        ul.append(linha(item, nomeDaEntrada(ctx, { itemId: v.itemId, ref: v.ref }), v.qtd, acao, bolsa.ouro < v.preco ? t('loja.desfazerSemOuro') : undefined));
      });
      listas.append(ul);
    }
    if (ferreiroAberto(o.estado(), j)) {
      const abrir = el('button', 'botao-cabecalho', 'Abrir forja');
      abrir.onclick = () => { modal.fechar(); o.abrirForja(); };
      listas.prepend(abrir);
    } else receitasDaForja(listas, o.estado(), ctx, j, emitir, loja, linha);
    if (focoAntes) modal.corpo.querySelector<HTMLElement>(`[data-chave="${CSS.escape(focoAntes)}"]`)?.focus();
  };

  /** Marco 47 (D-190): a vitrine de armadura, com os filtros. */
  const desenharVitrine = (pecas: Item[], linhaDeCompra: (item: Item, rotulo: string) => HTMLLIElement) => {
    listas.append(el('h3', 'subtitulo-modal', t('loja.vitrine')));
    const escolher = (f: (typeof FILTROS_DA_VITRINE)[number], v: string | null) => {
      filtros = { ...filtros, [f]: v };
      assinatura = '';
    };
    for (const f of FILTROS_DA_VITRINE) listas.append(chipsDoFiltro(pecas, f, filtros, escolher));
    const visiveis = filtrarVitrine(pecas, filtros);
    const ul = el('ul', 'lista-itens vitrine-loja');
    for (const item of visiveis) ul.append(linhaDeCompra(item, item.nome));
    listas.append(ul);
    if (visiveis.length === 0) listas.append(el('p', 'vazio-modal', t('loja.vitrineVazia')));
  };

  /**
   * Marco 18 (D-070): a forja. As receitas de item aparecem com os materiais; a de ascender lista as peças Lendárias da
   * mochila, uma linha para cada.
   */
  const atualizar = () => {
    const j = o.jogador();
    const estado = o.estado();
    const loja = j ? lojaAberta(estado, j) : null;
    if (!j || !loja) {
      vidaAntes = -1;
      // Uma loja fora do recorte de rede ainda pode estar congelando o jogador.
      if (j?.interacao?.tipo === 'loja') {
        janelaFechada = j.interacao.janela ?? 0;
        if (performance.now() >= tentarEm) pedirFechamento();
      } else janelaFechada = -1;
      if (modal.aberto()) {
        fechandoPeloEstado = true;
        modal.fechar();
      }
      return;
    }
    janelaAtual = j.interacao?.janela ?? 0;
    if (modal.aberto() && vidaAntes >= 0 && j.hp < vidaAntes) tremer();
    vidaAntes = j.hp;
    if (!modal.aberto()) {
      if (janelaAtual === janelaFechada) {
        if (performance.now() >= tentarEm) pedirFechamento();
        return;
      }
      o.aoAbrir();
      modal.abrir();
    }
    const bolsa = j.bolsa;
    if (bolsa && assinaturaDe(bolsa, loja) !== assinatura) desenhar(j, loja);
    else if (renovacao) {
      const texto = textoDaRenovacao(estado, ctx, loja);
      if (renovacao.textContent !== texto) renovacao.textContent = texto;
    }
  };

  return { aberta: modal.aberto, atualizar };
}
