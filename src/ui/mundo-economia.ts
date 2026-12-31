import { vinculado } from '../progression/viagem';
import { precoDeVenda } from '../progression/itens';
import { bauDeResgate } from './bau-resgate';
import { nomeDaReputacao } from '../mundo/reputacao';
// Os diálogos da economia do Mundo (marco 30, 30/10/2026, D-129), abertos pelos NPCs da vila e redesenhados a cada
// resposta da sala:
// - o quadro de missões: as ofertas do dia (aceitar), as aceitas com o progresso (entregar, abandonar) e as já
//   entregues hoje;
// - o banco: o baú e a mochila lado a lado (janela-cofre.ts, D-217), e o ouro nos dois sentidos;
// - o mercado do reino: a busca e as páginas dos anúncios (comprar pelo preço visto), os meus anúncios (cancelar),
//   o ouro a receber e o formulário de anunciar (com a taxa do anúncio e o que fica da venda).

import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade, ItemNaMochila } from '../entities/entidade';
import { t } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { liquidoDaVenda, taxaDeAnuncio } from '../mundo/mercado';
import { metaDa, type MissaoDoMundo } from '../mundo/missoes-mundo';
import { NIVEL_SINO, REQUISITO_SINO } from '../mundo/ultimo-sino';
import type { Reino } from '../mundo/reino';
import { INTERVALO_KIT } from '../progression/kits-de-classe';
import { botao, campoNumero, comChave, linhaDeAcoes, linhaDeItem, lista, painel, paragrafo, subtitulo } from './mundo-dialogos';
import { desenharTotem, novoEstadoDoTotem } from './totem-acampamento';
import { desenharCofre, novoEstadoDoCofre } from './janela-cofre';
import { nomeDaEntrada, rotuloDaOferta } from './nome-do-item';
import { indicadorDeEquipamento } from './comparacao-equipamento';
import { botaoDeDestino, criarDiarioDeMissoes, mostrarResgates, mostrarMarcos } from './diario-missoes';

type Aviso<T extends AvisoDoMundo['tipo']> = Extract<AvisoDoMundo, { tipo: T }>;

export interface OpcoesDaEconomia {
  ctx: ContextoSimulacao;
  reino: Reino;
  eu: () => Entidade | null;
  enviar: (acao: AcaoDoMundo) => void;
  agoraMs: () => number;
  abrirCampanha?: () => void;
  marcarMissao: (lugar: string, nome: string) => void;
  fogoLocal?: () => { restante: number; usado: boolean } | undefined;
}

export interface PaineisDaEconomia {
  fecharCaixa: () => void;
  quadro(a: Aviso<'quadro'>): void;
  banco(a: Aviso<'banco'>): void;
  mercado(a: Aviso<'mercado'>): void;
  /** O progresso de uma missão aceita: o texto para a faixa de avisos (e o quadro aberto se redesenha). */
  missao(a: Aviso<'missao'>): string;
  /** 04/12/2026: o diário das missões em andamento (abre de qualquer lugar). */
  missoes(a: Aviso<'missoes'>): void;
  abrirDiario(): void;
  atualizarNivel(nivel: number, avisar: (texto: string, ms: number) => void): void;
  /** 06/12/2026 (D-217): o convite de um membro da party para mesclar os acampamentos. */
  mescla(a: Aviso<'mesclaAcampamento'>): void;
}

export function criarPaineisDaEconomia(o: OpcoesDaEconomia): PaineisDaEconomia {
  const itens = o.ctx.conteudo.itens;
  const nomeDoItem = (id: string) => itens.get(id)?.nome ?? id;
  // Marco 53 (D-203): o livro raro diz a skill que ensina.
  const pilha = (i: { itemId: string; qtd: number; ref?: string | null }) => {
    const nome = rotuloDaOferta(nomeDaEntrada(o.ctx, i), itens.get(i.itemId));
    return i.qtd > 1 ? t('mundo.pilha', { nome, qtd: i.qtd }) : nome;
  };
  const missoes = new Map(o.reino.missoes.map((m) => [m.id, m]));
  const mochila = (): ItemNaMochila[] => o.eu()?.bolsa?.mochila ?? [];
  const quantidadeNaMochila = (id: string) => mochila().reduce((total, item) => total + (item.itemId === id ? item.qtd : 0), 0);
  const ouro = () => o.eu()?.bolsa?.ouro ?? 0;

  const pQuadro = painel(t('mundo.quadro.titulo'));
  const pBanco = painel(t('mundo.banco.titulo'));
  const pMercado = painel(t('mundo.mercado.titulo'));
  let ultimoQuadro: Aviso<'quadro'> | null = null;

  const textoDaRecompensa = (m: MissaoDoMundo, origem?: string) => {
    const partes = [t('mundo.quadro.ouro', { ouro: m.recompensa.ouro }), t('mundo.quadro.xp', { xp: m.recompensa.xp }), ...m.recompensa.itens.map(nomeDoItem)];
    const reputacao = nomeDaReputacao(o.reino, m, origem);
    if (reputacao) partes.push(reputacao);
    if (m.experiencia === 'nivel') partes.push('XP calculada pelo seu nível ao aceitar');
    if (m.experiencia === 'desempenho') partes.push('até o dobro de XP por rapidez e por voltar sem cair');
    return partes.join(' · ');
  };

  const quadro = (a: Aviso<'quadro'>) => {
    for (const id of missoes.keys()) if (id.startsWith('contrato_')) missoes.delete(id);
    for (const m of a.contratos ?? []) missoes.set(m.id, m);
    for (const ativa of a.ativas) if (ativa.contrato) missoes.set(ativa.id, ativa.contrato);
    ultimoQuadro = a;
    pQuadro.mostrar((corpo, fechar) => {
      const regras = o.ctx.balance.mundo.missoes;
      // Marco 38 (D-142): o andarilho fala antes das missões dele.
      if (a.encontro) corpo.append(paragrafo(`Vagas disponíveis: ${a.encontro.vagas} · até ${new Date(a.encontro.ate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`));
      if (a.falante) corpo.append(paragrafo(t('mundo.quadro.falante', { nome: a.falante.nome, fala: a.falante.fala })));
      mostrarResgates(corpo, a.resgates, id => { o.enviar({ a: 'missao', op: 'aceitar', id }); });
      const abrir = o.abrirCampanha;
      if (abrir && a.nivelSino !== undefined) {
        const bloqueada = a.nivelSino < NIVEL_SINO;
        corpo.append(
          subtitulo('Missão do Reino · O Último Sino'),
          paragrafo('“Ada continua pedindo pão para oito. Já faz sete noites que só ela aparece para jantar.”'),
          paragrafo(bloqueada ? REQUISITO_SINO : 'Campanha de vários dias · Solo ou em grupo · Nível ' + String(NIVEL_SINO) + '+'),
          botao('Ouvir a história de Ada', () => { fechar(); abrir(); }, bloqueada),
        );
      }
      mostrarMarcos(corpo, o, a.marcos);
      corpo.append(paragrafo(t('mundo.quadro.texto', { ativas: a.ativas.length, max: regras.ativasMax })));
      corpo.append(subtitulo(t('mundo.quadro.aceitas')));
      const ul = lista('lista-itens quadro-missoes');
      if (!a.resgates?.some(r => r.aceita) && a.ativas.length === 0) corpo.append(paragrafo(t('mundo.quadro.nenhuma')));
      for (const ativa of a.ativas) {
        const m = missoes.get(ativa.id);
        if (!m) continue;
        const meta = metaDa(m);
        const progresso = m.alvo.tipo === 'entregar' ? quantidadeNaMochila(m.alvo.itemId) : ativa.progresso;
        const compradorPresente = m.alvo.tipo !== 'entregar' || !m.alvo.comprador || m.alvo.comprador === a.fonte;
        const completa = progresso >= meta && compradorPresente && (!m.amostra || quantidadeNaMochila(m.amostra.itemId) >= m.amostra.qtd);
        ul.append(
          linhaDeItem(
            t('mundo.quadro.ativa', { nome: m.nome, progresso: Math.min(progresso, meta), meta }) + (ativa.contrato ? ` · ${m.texto} (${textoDaRecompensa(m, ativa.regiao)})` : ' · ' + nomeDaReputacao(o.reino, m, ativa.regiao)),
            ...botaoDeDestino(o, m, () => { pQuadro.fechar(); }),
            comChave(botao(m.alvo.tipo === 'entregar' && m.alvo.comprador ? 'Fechar venda' : t('mundo.quadro.entregar'), () => { o.enviar({ a: 'missao', op: 'entregar', id: m.id }); }, !completa), `entregar-${m.id}`),
            comChave(botao(t('mundo.quadro.abandonar'), () => { o.enviar({ a: 'missao', op: 'abandonar', id: m.id }); }), `abandonar-${m.id}`),
          ),
        );
      }
      corpo.append(ul);
      corpo.append(subtitulo(t('mundo.quadro.ofertas')));
      const ofertas = lista('lista-itens quadro-missoes');
      for (const id of a.ofertas) {
        const m = missoes.get(id);
        if (!m) continue;
        const feita = a.feitasHoje.includes(id);
        const aceita = a.ativas.some((x) => x.id === id);
        const li = linhaDeItem(
          `${m.nome}: ${m.texto} (${textoDaRecompensa(m, a.fonte)})`,
          comChave(
            botao(feita ? t('mundo.quadro.feita') : aceita ? t('mundo.quadro.aceita') : t('mundo.quadro.aceitar'), () => { o.enviar({ a: 'missao', op: 'aceitar', id }); }, feita || aceita || a.ativas.length >= regras.ativasMax),
            `aceitar-${id}`,
          ),
        );
        ofertas.append(li);
      }
      corpo.append(ofertas);
    });
  };

  const pTotem = painel(t('totem.titulo'));
  const pCaixa = painel('Baú do acampamento');
  // 04/12/2026: o totem ficou num módulo próprio (a fila de proteção com ordem editável).
  const estadoTotem = novoEstadoDoTotem();
  const estadoCofre = novoEstadoDoCofre();
  let resgateAberto = false;
  const banco = (a: Aviso<'banco'>, recebidoEm = Date.now()) => {
    const gestao = a.gestao;
    if (gestao) {
      if (gestao.abrirEm === 'ritual') { pTotem.fechar(); return; }
      if (gestao.abrirEm) {
        estadoTotem.pagina = gestao.abrirEm;
        delete gestao.abrirEm;
      }
      // Redesenhar (a confirmação de apagar) reusa o último aviso, com os prazos contados de quando chegou.
      const redesenhar = () => { banco(a, recebidoEm); };
      pTotem.mostrar((corpo) => { desenharTotem(corpo, gestao, a.opcoes ?? [], estadoTotem, { fechar: () => { pTotem.fechar(); }, ctx: o.ctx, enviar: o.enviar, redesenhar, recebidoEm, ...(o.fogoLocal && { fogoLocal: o.fogoLocal }) }); });
      return;
    }
    // 06/12/2026 (D-217): o baú e o banco em grade, lado a lado com a mochila (janela-cofre.ts).
    const redesenhar = () => { banco(a, recebidoEm); };
    (a.caixa ? pCaixa : pBanco).mostrar((corpo) => { desenharCofre(corpo, a, estadoCofre, { ctx: o.ctx, enviar: o.enviar, mochila, ouro }, redesenhar);
      if (a.bauResgate) {
        const resgate = bauDeResgate(o.ctx, a.bauResgate, o.enviar);
        resgate.open = resgateAberto;
        resgate.ontoggle = () => { resgateAberto = resgate.open; };
        corpo.prepend(resgate);
      }
    });
  };

  // O mercado lembra a busca e a página entre as respostas.
  let busca = '';
  const mercado = (a: Aviso<'mercado'>) => {
    const regras = o.ctx.balance.mundo.mercado;
    pMercado.mostrar((corpo) => {
      corpo.append(paragrafo(t('mundo.mercado.texto', { anuncio: regras.taxaAnuncioPct, venda: regras.taxaVendaPct, horas: regras.duracaoH })));
      // A busca.
      const form = document.createElement('form');
      form.className = 'acoes-slot';
      const campo = document.createElement('input');
      campo.type = 'search';
      campo.maxLength = 40;
      campo.value = busca;
      campo.setAttribute('aria-label', t('mundo.mercado.buscar'));
      campo.placeholder = t('mundo.mercado.buscar');
      comChave(campo, 'busca');
      const ir = document.createElement('button');
      ir.type = 'submit';
      ir.className = 'botao-menu';
      ir.textContent = t('mundo.mercado.buscar');
      form.append(campo, ir);
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        busca = campo.value.trim();
        o.enviar({ a: 'mercado', op: 'listar', pagina: 0, busca });
      });
      corpo.append(form);
      // Os anúncios.
      const ul = lista();
      if (a.anuncios.length === 0) corpo.append(paragrafo(t('mundo.mercado.nenhum')));
      const jogador = o.eu();
      for (const x of a.anuncios) {
        const indicador = indicadorDeEquipamento(o.ctx, jogador, itens.get(x.itemId));
        ul.append(
          linhaDeItem(
            t('mundo.mercado.anuncio', { item: pilha(x), preco: x.preco, vendedor: x.vendedor }),
            ...(indicador ? [indicador] : []),
            // O próprio anúncio não se compra (o servidor recusa; o botão já vem desligado).
            comChave(botao(t('mundo.mercado.comprar', { preco: x.preco }), () => { o.enviar({ a: 'mercado', op: 'comprar', id: x.id, preco: x.preco }); }, ouro() < x.preco || a.meus.some((m) => m.id === x.id)), `comprar-${x.id}`),
          ),
        );
      }
      corpo.append(ul);
      const paginas = Math.max(1, Math.ceil(a.total / regras.pagina));
      corpo.append(
        linhaDeAcoes(
          comChave(botao(t('mundo.mercado.anterior'), () => { o.enviar({ a: 'mercado', op: 'listar', pagina: a.pagina - 1, busca }); }, a.pagina <= 0), 'anterior'),
          paragrafo(t('mundo.mercado.pagina', { pagina: a.pagina + 1, paginas }), 'texto-mundo'),
          comChave(botao(t('mundo.mercado.proxima'), () => { o.enviar({ a: 'mercado', op: 'listar', pagina: a.pagina + 1, busca }); }, a.pagina + 1 >= paginas), 'proxima'),
        ),
      );
      // Os meus.
      corpo.append(subtitulo(t('mundo.mercado.meus', { n: a.meus.length, max: regras.anunciosPorPersonagem })));
      corpo.append(linhaDeAcoes(paragrafo(t('mundo.mercado.aReceber', { ouro: a.aReceber }), 'texto-mundo'), comChave(botao(t('mundo.mercado.receber'), () => { o.enviar({ a: 'mercado', op: 'receber' }); }), 'receber')));
      const meus = lista();
      for (const x of a.meus) {
        const vencido = !x.vendido && x.expiraEm <= o.agoraMs();
        const estado = x.vendido ? t('mundo.mercado.vendido') : vencido ? t('mundo.mercado.vencido') : t('mundo.mercado.aberto');
        meus.append(
          linhaDeItem(
            t('mundo.mercado.meu', { item: pilha(x), preco: x.preco, estado }),
            comChave(botao(t('mundo.mercado.cancelar'), () => { o.enviar({ a: 'mercado', op: 'cancelar', id: x.id }); }, !!x.vendido || vencido), `cancelar-${x.id}`),
          ),
        );
      }
      corpo.append(meus);
      // Anunciar.
      corpo.append(subtitulo(t('mundo.mercado.anunciar')));
      const escolha = document.createElement('select');
      escolha.setAttribute('aria-label', t('mundo.mercado.item'));
      comChave(escolha, 'item-anuncio');
      for (const i of mochila()) {
        if (vinculado(i.itemId) || i.ref==='resgate_dungeon') continue;
        const op = document.createElement('option');
        op.value = i.invId;
        op.textContent = pilha(i);
        escolha.append(op);
      }
      const qtd = campoNumero(t('mundo.mercado.qtd'), 1, 1, 9999);
      const preco = campoNumero(t('mundo.mercado.preco'), 10, 1, regras.precoMax);
      const taxa = paragrafo('', 'texto-mundo');
      const conta = () => {
        const p = preco.valor();
        taxa.textContent = t('mundo.mercado.taxa', { taxa: taxaDeAnuncio(p, regras), liquido: liquidoDaVenda(p, regras) });
        const entrada=mochila().find(i=>i.invId===escolha.value);
        const item=entrada && itens.get(entrada.itemId);
        if (entrada && item) taxa.textContent+=' · NPC paga '+String(precoDeVenda(item,o.ctx.balance.economia.vendaPct)*Math.min(qtd.valor(),entrada.qtd))+' · Líquido após as duas taxas '+String(liquidoDaVenda(p,regras)-taxaDeAnuncio(p,regras));
      };
      escolha.addEventListener('change',conta);
      qtd.el.addEventListener('input',conta);
      preco.el.addEventListener('input', conta);
      conta();
      const anunciar = botao(t('mundo.mercado.anunciar'), () => {
        const item = mochila().find((i) => i.invId === escolha.value);
        if (item) o.enviar({ a: 'mercado', op: 'anunciar', invId: item.invId, qtd: Math.min(item.qtd, qtd.valor()), preco: preco.valor() });
      }, escolha.options.length === 0);
      corpo.append(linhaDeAcoes(escolha, qtd.el, preco.el), taxa, linhaDeAcoes(comChave(anunciar, 'anunciar')));
    });
  };

  const diario = criarDiarioDeMissoes({ ...o, mochila });
  // A XP entregue por um contrato também muda o nível, sem emitir o evento de combate.
  let ultimoNivel = 0;
  const atualizarNivel: PaineisDaEconomia['atualizarNivel'] = (nivel, avisar) => {
    if (nivel === ultimoNivel) return;
    const anterior = ultimoNivel;
    ultimoNivel = nivel;
    if (!anterior) return;
    const marco = nivel - nivel % INTERVALO_KIT;
    if (marco > anterior) avisar(`Kit de nível ${marco} disponível! Abra Missões no menu Jornada para resgatar.`, 6000);
    if (diario.aberto() || pQuadro.aberto()) o.enviar({ a: 'missao', op: 'listar' });
  };
  const missoesRecebidas = (a: Aviso<'missoes'>) => {
    diario.missoes(a);
    if (ultimoQuadro && pQuadro.aberto()) quadro({ ...ultimoQuadro, marcos: a.marcos, ativas: a.ativas });
  };
  const missao = (a: Aviso<'missao'>): string => {
    diario.progresso(a);
    const m = missoes.get(a.id);
    if (ultimoQuadro && pQuadro.aberto()) {
      quadro({ ...ultimoQuadro, ativas: ultimoQuadro.ativas.map((x) => (x.id === a.id ? { ...x, progresso: a.progresso } : x)) });
    }
    const nome = a.nome ?? m?.nome ?? a.id;
    return a.progresso >= a.meta ? t('mundo.missao.completa', { nome }) : t('mundo.missao.progresso', { nome, progresso: a.progresso, meta: a.meta });
  };

  const pMescla = painel(t('mescla.titulo'));
  const mescla = (a: Aviso<'mesclaAcampamento'>) => {
    pMescla.mostrar((corpo, fechar) => {
      const responder = (op: 'aceitarMescla' | 'recusarMescla') => { o.enviar({ a: 'acampamento', op, nome: a.de }); fechar(); };
      corpo.append(paragrafo(a.mudanca ? a.de + ' moveu o acampamento para ' + a.mudanca + '. Acompanhar a mudança sem gastar outra pedra? Se recusar, você fica no local original.' : t('mescla.texto', { de: a.de }), 'texto-mundo'), linhaDeAcoes(
        comChave(botao(t('mescla.aceitar'), () => { responder('aceitarMescla'); }), 'aceitar-mescla'),
        comChave(botao(t('mescla.recusar'), () => { responder('recusarMescla'); }), 'recusar-mescla'),
      ));
    });
  };

  return { fecharCaixa: () => { pCaixa.fechar(); }, quadro, banco, mercado, missao, missoes: missoesRecebidas, atualizarNivel, abrirDiario: () => { diario.abrir(); }, mescla };
}
