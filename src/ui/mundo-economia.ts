// Os diálogos da economia do Mundo (marco 30, 30/10/2026, D-129), abertos pelos NPCs da vila e redesenhados a cada
// resposta da sala:
// - o quadro de missões: as ofertas do dia (aceitar), as aceitas com o progresso (entregar, abandonar) e as já
//   entregues hoje;
// - o banco: o baú (tirar) e a mochila (guardar), e o ouro nos dois sentidos;
// - o mercado do reino: a busca e as páginas dos anúncios (comprar pelo preço visto), os meus anúncios (cancelar),
//   o ouro a receber e o formulário de anunciar (com a taxa do anúncio e o que fica da venda).

import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade, ItemNaMochila } from '../entities/entidade';
import { t } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { liquidoDaVenda, taxaDeAnuncio } from '../mundo/mercado';
import { metaDa, type MissaoDoMundo } from '../mundo/missoes-mundo';
import type { Reino } from '../mundo/reino';
import { botao, campoNumero, comChave, linhaDeAcoes, linhaDeItem, lista, painel, paragrafo, seletorDeQuantidade, subtitulo } from './mundo-dialogos';
import { SELOS, type Selo } from '../mundo/selos';
import { nomeDaEntrada } from './nome-do-item';

type Aviso<T extends AvisoDoMundo['tipo']> = Extract<AvisoDoMundo, { tipo: T }>;

export interface OpcoesDaEconomia {
  ctx: ContextoSimulacao;
  reino: Reino;
  eu: () => Entidade | null;
  enviar: (acao: AcaoDoMundo) => void;
  agoraMs: () => number;
  fogoLocal?: () => { restante: number; usado: boolean } | undefined;
}

export interface PaineisDaEconomia {
  quadro(a: Aviso<'quadro'>): void;
  banco(a: Aviso<'banco'>): void;
  mercado(a: Aviso<'mercado'>): void;
  /** O progresso de uma missão aceita: o texto para a faixa de avisos (e o quadro aberto se redesenha). */
  missao(a: Aviso<'missao'>): string;
}

export function criarPaineisDaEconomia(o: OpcoesDaEconomia): PaineisDaEconomia {
  const itens = o.ctx.conteudo.itens;
  const nomeDoItem = (id: string) => itens.get(id)?.nome ?? id;
  // Marco 53 (D-203): o livro raro diz a skill que ensina.
  const pilha = (i: { itemId: string; qtd: number; ref?: string | null }) => (i.qtd > 1 ? t('mundo.pilha', { nome: nomeDaEntrada(o.ctx, i), qtd: i.qtd }) : nomeDaEntrada(o.ctx, i));
  const missoes = new Map(o.reino.missoes.map((m) => [m.id, m]));
  const mochila = (): ItemNaMochila[] => o.eu()?.bolsa?.mochila ?? [];
  const quantidadeNaMochila = (id: string) => mochila().reduce((total, item) => total + (item.itemId === id ? item.qtd : 0), 0);
  const ouro = () => o.eu()?.bolsa?.ouro ?? 0;

  const pQuadro = painel(t('mundo.quadro.titulo'));
  const pBanco = painel(t('mundo.banco.titulo'));
  const pMercado = painel(t('mundo.mercado.titulo'));
  let ultimoQuadro: Aviso<'quadro'> | null = null;

  const textoDaRecompensa = (m: MissaoDoMundo) => {
    const partes = [t('mundo.quadro.ouro', { ouro: m.recompensa.ouro }), t('mundo.quadro.xp', { xp: m.recompensa.xp }), ...m.recompensa.itens.map(nomeDoItem)];
    if (m.experiencia === 'nivel') partes.push('XP calculada pelo seu nível ao aceitar');
    if (m.experiencia === 'desempenho') partes.push('até o dobro de XP por rapidez e por voltar sem cair');
    return partes.join(' · ');
  };

  const quadro = (a: Aviso<'quadro'>) => {
    for (const id of missoes.keys()) if (id.startsWith('contrato_')) missoes.delete(id);
    for (const m of a.contratos ?? []) missoes.set(m.id, m);
    for (const ativa of a.ativas) if (ativa.contrato) missoes.set(ativa.id, ativa.contrato);
    ultimoQuadro = a;
    pQuadro.mostrar((corpo) => {
      const regras = o.ctx.balance.mundo.missoes;
      // Marco 38 (D-142): o andarilho fala antes das missões dele.
      if (a.encontro) corpo.append(paragrafo(`Vagas disponíveis: ${a.encontro.vagas} · até ${new Date(a.encontro.ate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`));
      if (a.falante) corpo.append(paragrafo(t('mundo.quadro.falante', { nome: a.falante.nome, fala: a.falante.fala })));
      corpo.append(paragrafo(t('mundo.quadro.texto', { ativas: a.ativas.length, max: regras.ativasMax })));
      corpo.append(subtitulo(t('mundo.quadro.aceitas')));
      const ul = lista();
      if (a.ativas.length === 0) corpo.append(paragrafo(t('mundo.quadro.nenhuma')));
      for (const ativa of a.ativas) {
        const m = missoes.get(ativa.id);
        if (!m) continue;
        const meta = metaDa(m);
        const progresso = m.alvo.tipo === 'entregar' ? quantidadeNaMochila(m.alvo.itemId) : ativa.progresso;
        const compradorPresente = m.alvo.tipo !== 'entregar' || !m.alvo.comprador || m.alvo.comprador === a.fonte;
        const completa = progresso >= meta && compradorPresente && (!m.amostra || quantidadeNaMochila(m.amostra.itemId) >= m.amostra.qtd);
        ul.append(
          linhaDeItem(
            t('mundo.quadro.ativa', { nome: m.nome, progresso: Math.min(progresso, meta), meta }) + (ativa.contrato ? ` · ${m.texto} (${textoDaRecompensa(m)})` : ''),
            comChave(botao(m.alvo.tipo === 'entregar' && m.alvo.comprador ? 'Fechar venda' : t('mundo.quadro.entregar'), () => { o.enviar({ a: 'missao', op: 'entregar', id: m.id }); }, !completa), `entregar-${m.id}`),
            comChave(botao(t('mundo.quadro.abandonar'), () => { o.enviar({ a: 'missao', op: 'abandonar', id: m.id }); }), `abandonar-${m.id}`),
          ),
        );
      }
      corpo.append(ul);
      corpo.append(subtitulo(t('mundo.quadro.ofertas')));
      const ofertas = lista();
      for (const id of a.ofertas) {
        const m = missoes.get(id);
        if (!m) continue;
        const feita = a.feitasHoje.includes(id);
        const aceita = a.ativas.some((x) => x.id === id);
        const li = linhaDeItem(
          `${m.nome}: ${m.texto} (${textoDaRecompensa(m)})`,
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

  const pTotem = painel('Totem do acampamento');
  const pCaixa = painel('Baú do acampamento');
  const categorias = { neutra: 'Proteção', efeito: 'Auras', ataque: 'Ataque', melhoria: 'Reforços' };
  let categoria: keyof typeof categorias = 'neutra';
  const banco = (a: Aviso<'banco'>) => {
    const gestao = a.gestao;
    if (gestao) {
      const fim = Date.now() + gestao.fogoMs;
      pTotem.mostrar(corpo => {
        corpo.classList.add('gestao-acampamento');
        const resumo = document.createElement('section');
        resumo.className = 'resumo-acampamento';
        const fogo = paragrafo('');
        const botaoFogo = botao('', () => {
          const recurso = botaoFogo.dataset.recurso;
          if (recurso) o.enviar({ a: 'manter', recurso });
        });
        const opcoes = a.opcoes ?? [];
        const contar = () => {
          const vivo = o.fogoLocal?.();
          const segundos = Math.max(0, Math.ceil((vivo?.restante ?? (fim - Date.now())) / 1000));
          fogo.textContent = segundos ? `Fogueira · ${Math.floor(segundos / 60)}min ${segundos % 60}s` : 'Fogueira apagada';
          const usado = vivo?.usado ?? (gestao.fogoMs > 0 || opcoes.some(op => op.chave === 'recolher'));
          botaoFogo.hidden = segundos > 0;
          botaoFogo.dataset.recurso = usado ? 'recolher' : 'acender';
          botaoFogo.textContent = usado ? 'Recolher as brasas' : `Acender · ${o.ctx.balance.mundo.acampamento.lenhaPorNoite} lenhas`;
          if (fogo.isConnected) window.setTimeout(contar, 500);
        };
        const nivel = (gestao.nivelFogueira ?? 1).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
        resumo.append(fogo, paragrafo(`Nível do acampamento · ${nivel}`), paragrafo(`Círculo · ${gestao.circulo} de resistência`), paragrafo(`Reforço permanente +${gestao.grau}`), botaoFogo);
        const abas = linhaDeAcoes();
        const cartas = document.createElement('div');
        cartas.className = 'cartas-acampamento';
        const escolher = (modo: keyof typeof categorias) => {
          categoria = modo;
          cartas.replaceChildren();
          for (const tab of abas.querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab.dataset.chave === modo));
          for (const op of opcoes) {
            if (['acender', 'recolher'].includes(op.chave) || (Object.hasOwn(SELOS, op.chave) ? SELOS[op.chave as Selo].modo : 'melhoria') !== modo) continue;
            const [nome, ...detalhes] = op.nome.split(' · ');
            const carta = document.createElement('article');
            carta.append(subtitulo(nome ?? op.nome), paragrafo(detalhes.join(' · ')), botao(modo === 'melhoria' ? 'Reforçar' : 'Inscrever selo', () => { o.enviar({ a: 'manter', recurso: op.chave }); }, op.indisponivel));
            cartas.append(carta);
          }
        };
        for (const modo of Object.keys(categorias) as (keyof typeof categorias)[]) abas.append(comChave(botao(categorias[modo], () => { escolher(modo); }), modo));
        corpo.append(resumo, subtitulo('Fila de proteção'), paragrafo(gestao.fila || 'Nenhum selo inscrito'), abas, cartas);
        contar();
        escolher(categoria);
      });
      return;
    }
    (a.caixa ? pCaixa : pBanco).mostrar((corpo) => {
      if (a.caixa) corpo.classList.add('inventario-acampamento');
      // Marco 44 (15/11/2026, D-178): a caixa do acampamento usa o mesmo painel, sem o ouro.
      if (a.titulo) corpo.append(subtitulo(a.titulo));
      if (a.defesa) corpo.append(paragrafo(a.defesa));
      for (const op of a.opcoes ?? []) corpo.append(botao(op.nome, () => { o.enviar({ a: 'manter', recurso: op.chave }); }, op.indisponivel));
      const caixa = a.caixa ? { caixa: true as const } : {};
      corpo.append(paragrafo(a.caixa ? t('mundo.caixa.texto', { usados: a.itens.length, slots: a.slots }) : t('mundo.banco.texto', { usados: a.itens.length, slots: a.slots, ouro: a.ouro, mochila: ouro() })));
      if (!a.caixa) {
      const valor = campoNumero(t('mundo.banco.valor'), Math.min(100, Math.max(1, ouro())), 1, 100_000_000);
      corpo.append(
        linhaDeAcoes(
          valor.el,
          comChave(botao(t('mundo.banco.guardarOuro'), () => { o.enviar({ a: 'bancoOuro', op: 'guardar', valor: valor.valor() }); }), 'guardar-ouro'),
          comChave(botao(t('mundo.banco.tirarOuro'), () => { o.enviar({ a: 'bancoOuro', op: 'tirar', valor: valor.valor() }); }), 'tirar-ouro'),
        ),
      );
      }
      corpo.append(subtitulo(t('mundo.banco.bau')));
      const bau = lista();
      if (a.itens.length === 0) corpo.append(paragrafo(t('mundo.banco.vazio')));
      // Marco 53 (22/11/2026, D-203): a pilha escolhe quantas unidades vão (antes, sempre a pilha inteira).
      const comQuantidade = (i: ItemNaMochila, op: 'tirar' | 'guardar', texto: string) => {
        const q = i.qtd > 1 ? seletorDeQuantidade(i.qtd, `${op}-${i.invId}-qtd`, pilha(i)) : null;
        const b = comChave(botao(texto, () => { o.enviar({ a: 'banco', op, invId: i.invId, qtd: q?.valor() ?? i.qtd, ...caixa }); }), `${op}-${i.invId}`);
        return linhaDeItem(pilha(i), ...(q ? [q.el, b] : [b]));
      };
      for (const i of a.itens) bau.append(comQuantidade(i, 'tirar', t('mundo.banco.tirar')));
      corpo.append(bau);
      corpo.append(subtitulo(t('mundo.banco.mochila')));
      const sua = lista();
      for (const i of mochila()) sua.append(comQuantidade(i, 'guardar', t('mundo.banco.guardar')));
      corpo.append(sua);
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
      for (const x of a.anuncios) {
        ul.append(
          linhaDeItem(
            t('mundo.mercado.anuncio', { item: pilha(x), preco: x.preco, vendedor: x.vendedor }),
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
      };
      preco.el.addEventListener('input', conta);
      conta();
      const anunciar = botao(t('mundo.mercado.anunciar'), () => {
        const item = mochila().find((i) => i.invId === escolha.value);
        if (item) o.enviar({ a: 'mercado', op: 'anunciar', invId: item.invId, qtd: Math.min(item.qtd, qtd.valor()), preco: preco.valor() });
      }, mochila().length === 0);
      corpo.append(linhaDeAcoes(escolha, qtd.el, preco.el), taxa, linhaDeAcoes(comChave(anunciar, 'anunciar')));
    });
  };

  const missao = (a: Aviso<'missao'>): string => {
    const m = missoes.get(a.id);
    if (ultimoQuadro && pQuadro.aberto()) {
      quadro({ ...ultimoQuadro, ativas: ultimoQuadro.ativas.map((x) => (x.id === a.id ? { ...x, progresso: a.progresso } : x)) });
    }
    const nome = a.nome ?? m?.nome ?? a.id;
    return a.progresso >= a.meta ? t('mundo.missao.completa', { nome }) : t('mundo.missao.progresso', { nome, progresso: a.progresso, meta: a.meta });
  };

  return { quadro, banco, mercado, missao };
}
