import { mesaDePocoes } from './experimento';
import oficios from '../data/profissoes.json';
import { maestria } from '../progression/profissoes';
import { elixires, SEIVA_SAGRADA } from '../progression/elixires';
import type { Comando } from '../core/comandos';
import { faixaDeJogo } from './aviso';
import type { ContextoSimulacao } from '../core/contexto';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import fontes from '../data/fontes.json';
import type { Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { conheceReceita, receitasPocoes } from '../progression/receitas-pocao';
import { icone, iconeDoItem } from './icones';
import './pocoes.css';

type Emitir = (cmd: Comando) => void;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, texto = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = classe;
  e.textContent = texto;
  return e;
}

function botao(rotulo: string, acao: () => void): HTMLButtonElement {
  const b = el('button', 'botao-cabecalho', rotulo);
  b.type = 'button';
  b.addEventListener('click', acao);
  return b;
}

export function mirarPocao(ui: HTMLElement, jogador: () => Entidade | undefined, enviar: Emitir, ctx: ContextoSimulacao) {
  let invId = '';
  let terreno = false;
  let seiva = false;
  const mira = el('div', 'mira-pocao');
  mira.setAttribute('role', 'status');
  function cancelar() {
    if (!invId) return false;
    invId = '';
    terreno = false;
    seiva = false;
    mira.remove();
    return true;
  }
  const emitir: Emitir = (cmd) => {
    if (cmd.t === 'usarItem' && !cmd.alvo) {
      cancelar();
      const item = jogador()?.bolsa?.mochila.find((i) => i.invId === cmd.invId);
      const r = item && receitasPocoes.get(item.itemId);
      const f = item && elixires.get(item.itemId);
      if (f && f.alvo !== 'proprio' && f.alvo !== 'grupo') {
        invId = cmd.invId;
        terreno = f.alvo === 'chao' || f.alvo === 'arvore';
        seiva = item.itemId === SEIVA_SAGRADA;
        const alvo = seiva ? 'uma árvore viva natural' : terreno ? f.alvo === 'chao' ? 'um lugar livre' : 'uma árvore' : 'um inimigo';
        mira.replaceChildren(f.nome + ' · Escolha ' + alvo + ' a até 10 células',botao('Cancelar',cancelar));
        if (f.alvo === 'portal') mira.append(botao('Em mim e ao redor',() => {
          const eu = jogador();
          if (eu && invId) enviar({ t:'usarItem',invId,alvo:eu.id });
          cancelar();
        }));
        faixaDeJogo(ui).append(mira);
        return;
      }
      if (r?.alvo === 'hostil') {
        invId = cmd.invId;
        mira.replaceChildren((ctx.conteudo.itens.get(r.itemId)?.nome ?? r.itemId) + ' · Escolha um inimigo em até ' + String(r.raio) + ' células', botao('Cancelar', cancelar));
        faixaDeJogo(ui).append(mira);
        return;
      }
    }
    enviar(cmd);
  };
  return { emitir, cancelar, tocar(id?: string,ponto?: import('../core/comandos').Celula) {
    if (!invId) return false;
    const alvo = seiva ? id ?? ponto : terreno ? ponto : id;
    if (alvo) {
      enviar({ t: 'usarItem', invId, alvo });
      cancelar();
    }
    return true;
  } };
}

const raridades: Record<string, string> = { comum: 'Comum', incomum: 'Incomum', raro: 'Rara', epico: 'Épica', lendario: 'Lendária' };
const alvos: Record<string, string> = { proprio: 'Uso próprio', aliados: 'Aliados', hostil: 'Inimigo' };

export function painelAlquimia(ctx: ContextoSimulacao, jogador: () => Entidade | undefined, bus: Barramento<EventosDaSimulacao> | undefined, atualizar: () => void) {
  type Aba = import('../progression/bancadas').Oficio | 'Portais';
  const podePreparar = ctx.modo.comandosDeRede.includes('prepararPocao');
  const experimentar = mesaDePocoes();
  const lotes = new Map<string, number>();
  let aba: Aba | null = null;
  const escolher = () => { aba = null; retorno = null; };
  let quantidade = 1;
  let filtro = '';
  let mostrar: '' | 'estoque' | 'preparo' = '';
  let retorno: { texto: string; ok: boolean; aba: Aba } | null = null;
  let tentativa: 'criarPortais' | 'fundir' | 'prepararPocao' | 'usarItem' | null = null;
  const acompanhar = (emitir: Emitir): Emitir => (cmd) => {
    if (cmd.t === 'criarPortais' || cmd.t === 'fundir' || cmd.t === 'prepararPocao' || cmd.t === 'usarItem') tentativa = cmd.t;
    emitir(cmd);
  };
  function resultado(id: string, texto: string, ok: boolean, destino: Aba) {
    if (jogador()?.id !== id) return;
    if (tentativa === 'prepararPocao' && ok && mostrar === 'preparo') mostrar = 'estoque';
    tentativa = null;
    retorno = { texto, ok, aba: destino };
    atualizar();
  }
  bus?.on('receitaAprendida', (e) => { resultado(e.id, 'Receita aprendida · ' + (ctx.conteudo.itens.get(e.itemId)?.nome ?? e.itemId), true, 'Poções'); });
  bus?.on('portaisCriados', e => { resultado(e.id, 'Portal temporário ×' + String(e.qtd) + ' na mochila', true, 'Portais'); });
  bus?.on('publicacao', e => { resultado(e.id, (ctx.conteudo.itens.get(e.itemId)?.nome ?? e.itemId) + ' na mochila', true, 'Magias'); });
  bus?.on('pocaoPreparada', (e) => { resultado(e.id, 'Preparada · ' + (ctx.conteudo.itens.get(e.itemId)?.nome ?? e.itemId) + ' ×' + String((e.qtd ?? 1) + (e.extras ?? 0)) + ' na mochila' + (e.extras ? ' · ' + String(e.extras) + ' por excelência' : ''), true, 'Poções'); });
  bus?.on('usouItem', (e) => {
    if (tentativa === 'usarItem') resultado(e.id, 'Usada · ' + (ctx.conteudo.itens.get(e.itemId)?.nome ?? e.itemId), true, 'Poções');
  });
  bus?.on('itemRecusado', (e) => { if (tentativa === 'criarPortais' || tentativa === 'prepararPocao' || tentativa === 'usarItem') resultado(e.id, t(`item.${e.motivo}` as const), false, tentativa === 'criarPortais' ? 'Portais' : 'Poções'); });
  bus?.on('fusaoCriada', (e) => { resultado(e.id, 'Fusão concluída · Nível ' + String(e.raridade) + (e.melhorou ? ' · Estudo iniciado' : ' · Sem melhoria. A magia anterior foi mantida.'), true, 'Magias'); });
  bus?.on('fusaoFalhou', (e) => { resultado(e.id, t('alquimia.falhou'), false, 'Magias'); });
  bus?.on('habilidadeRecusada', (e) => { if (tentativa === 'fundir') resultado(e.id, t(`habilidades.motivo.${e.motivo}` as ChaveTexto, { nivel: '?' }), false, 'Magias'); });

  function cabecalho(pai: HTMLElement) {
    const barra = el('div', 'escolha-alquimia');
    pai.append(barra);
    const objetivos = [
      ['Magias','Habilidade','estrela','Combine habilidades e até três materiais. Confira a chance antes de transmutar.'],
      ['Poções','Poção','pocao','Escolha uma receita, veja o que falta e use um frasco pronto.'],
      ['Forja','Forja','martelo','Fabrique equipamentos, use moldes e grave inscrições.'],
      ['Portais','Portal','teleporte','Junte fragmentos e abra um caminho para uma região descoberta.'],
    ] as const;
    if (!aba) {
      barra.classList.add('escolher-resultado');
      barra.append(el('h3','', 'O que você quer criar?'));
      for (const [id, titulo, simbolo, descricao] of objetivos) {
        if (id === 'Forja' && !ctx.modo.comandosDeRede.includes('forjar')) continue;
        if (id === 'Portais' && ctx.modo.id !== 'mundo') continue;
        const b = botao('', () => { aba = id; voltarAoTopo(); atualizar(); });
        b.setAttribute('aria-label',titulo);
        b.dataset.chave = 'criar-' + id;
        b.append(icone(simbolo), el('strong','',titulo), el('span','',descricao));
        barra.append(b);
      }
      return null;
    }
    function voltarAoTopo() {
      pai.scrollTop = 0;
      pai.closest('.modal-corpo')?.scrollTo(0, 0);
    }
    const objetivo = botao(aba === 'Magias' ? 'Habilidade' : aba, () => { escolher(); voltarAoTopo(); atualizar(); });
    objetivo.dataset.chave = 'criar-' + aba;
    objetivo.setAttribute('aria-pressed','true');
    objetivo.title = 'Trocar objetivo';
    const trocar = botao('Trocar objetivo', () => { objetivo.click(); });
    trocar.dataset.chave = 'trocar-objetivo';
    barra.append(objetivo, trocar);
    const msg = el('div', 'resultado-alquimia');
    msg.setAttribute('role', 'status');
    if (retorno && retorno.aba === aba) {
      msg.classList.add(retorno.ok ? 'sucesso' : 'falha');
      msg.append(icone(retorno.ok ? 'ok' : 'aviso', 'icone-resultado-alquimia'), retorno.texto);
    } else if (aba === 'Poções' && !podePreparar) {
      msg.textContent = 'Na arena, use as poções da mochila. Prepare novas poções na campanha.';
    } else if (aba === 'Magias' && !ctx.modo.comandosDeRede.includes('fundir')) {
      msg.textContent = 'Na arena, você pode simular combinações. Faça a transmutação na campanha.';
    } else if (aba === 'Forja') msg.textContent = 'Escolha uma peça ou um projeto. Trabalhe fora de combate.';
    else msg.textContent = aba === 'Portais' ? 'Combine fragmentos fora de combate.' : aba === 'Poções' ? 'Prepare fora de combate. Encontre novas receitas no loot.' : 'Combine magias e confira a chance antes de transmutar.';
    barra.append(msg);
    return aba;
  }

  function listar(pai: HTMLElement, j: Entidade, preparar: Emitir, usar: Emitir) {
    const bolsa = j.bolsa;
    if (!bolsa) return;
    const quantidades = new Map<string, number>();
    for (const i of bolsa.mochila) if (i.ref === null) quantidades.set(i.itemId, (quantidades.get(i.itemId) ?? 0) + i.qtd);
    const todas = [...receitasPocoes.values()];
    const aprendidas = todas.filter((r) => conheceReceita(bolsa, r.itemId));
    const barra = el('div', 'filtros-pocoes');
    const lista = el('div', 'lista-pocoes');
    const select = el('select', '');
    select.setAttribute('aria-label', 'Filtrar por alvo');
    for (const [id, nome] of Object.entries({ '': 'Todos os alvos', ...alvos })) select.add(new Option(nome, id));
    select.value = filtro;
    select.onchange = () => { filtro = select.value; pai.scrollTop = 0; atualizar(); };
    barra.append(select);
    for (const [nome, valor] of [['Na mochila', 'estoque'], ['Só com ingredientes', 'preparo']] as const) {
      const b = botao(nome, () => { mostrar = mostrar === valor ? '' : valor; pai.scrollTop = 0; atualizar(); });
      b.dataset.chave = 'filtro-' + valor;
      b.setAttribute('aria-pressed', String(mostrar === valor));
      barra.append(b);
    }
    barra.append(el('strong', 'total-receitas', `${aprendidas.length}/${todas.length} receitas`));
    const tentar = acompanhar((cmd) => {
      if (cmd.t === 'usarItem') usar(cmd);
      else preparar(cmd);
    });
    if (podePreparar) experimentar(pai, bolsa, ctx, quantidades, tentar);
    pai.append(barra, lista);
    for (const r of todas) {
      const item = ctx.conteudo.itens.get(r.itemId);
      const entrada = bolsa.mochila.find((i) => i.itemId === r.itemId);
      const conhecida = aprendidas.includes(r);
      if (!item || (!conhecida && !entrada) || (filtro && filtro !== r.alvo)) continue;
      const pode = conhecida && r.ingredientes.every(({ id, qtd }) => (quantidades.get(id) ?? 0) >= qtd);
      if ((mostrar === 'estoque' && !entrada) || (mostrar === 'preparo' && !pode)) continue;
      const card = el('article', 'receita-pocao ' + item.raridade);
      card.dataset.pocao = r.itemId;
      const nome = el('h4', '', item.nome + (entrada ? ' ×' + String(quantidades.get(item.id) ?? 0) : ''));
      nome.prepend(iconeDoItem(item));
      card.append(nome, el('small', '', (raridades[item.raridade] ?? item.raridade) + '  ·  ' + (alvos[r.alvo] ?? r.alvo)), el('p', '', item.descricao));
      const acoes = el('div', 'acoes-pocao');
      if (entrada) {
        const rotulo = r.alvo === 'hostil' ? 'Escolher alvo' : r.alvo === 'aliados' ? 'Usar no grupo' : 'Beber';
        acoes.append(botao(rotulo, () => { tentar({ t: 'usarItem', invId: entrada.invId }); }));
      }
      if (conhecida) {
        const ingredientes = el('div', 'ingredientes-pocao');
        const onde = el('details','apoio-menu fontes-pocao');
        onde.append(el('summary','','Onde encontrar o que falta'));
        for (const { id, qtd } of r.ingredientes) {
          const n = quantidades.get(id) ?? 0;
          const fonte = fontes.recursos.find((f) => f.id === id);
          const parte = el('span', n < qtd ? 'falta' : 'tem', (ctx.conteudo.itens.get(id)?.nome ?? id) + ' ' + String(n) + '/' + String(qtd));
          if (fonte) parte.title = 'Mais frequente em ' + fonte.bioma + ' · ' + fonte.dimensao;
          if (fonte && n < qtd) onde.append(el('p','', (ctx.conteudo.itens.get(id)?.nome ?? id) + ' · ' + fonte.bioma + ' · ' + fonte.dimensao));
          ingredientes.append(parte);
        }
        const max = Math.min(oficios.loteMax, ...r.ingredientes.map(i => Math.floor((quantidades.get(i.id) ?? 0) / i.qtd)));
        const dose = el('input', 'lote-pocoes');
        dose.type = 'number';
        dose.min = '1';
        dose.value = String(Math.max(1, Math.min(max, lotes.get(r.itemId) ?? 1)));
        dose.max = String(max);
        dose.setAttribute('aria-label', 'Quantidade de ' + item.nome);
        const b = botao(!podePreparar ? 'Preparo indisponível' : pode ? 'Preparar ×1' : 'Faltam ingredientes', () => {
          b.disabled = true;
          b.textContent = 'Preparando…';
          tentar({ t: 'prepararPocao', itemId: r.itemId, qtd: dose.valueAsNumber });
        });
        b.disabled = !podePreparar || !pode;
        card.append(ingredientes);
        if (onde.childElementCount > 1) card.append(onde);
        if (pode && podePreparar) {
          const resumo = el('small', 'resumo-lote');
          const atualizar = () => {
            const n = dose.valueAsNumber;
            b.disabled = !Number.isInteger(n) || n < 1 || n > max;
            if (!b.disabled) lotes.set(r.itemId, n);
            b.textContent = b.disabled ? 'Ajustar quantidade' : 'Preparar ×' + String(n);
            resumo.textContent = b.disabled ? 'Escolha de 1 a ' + String(max) :
              r.ingredientes.map(i => String(n * i.qtd) + ' ' + (ctx.conteudo.itens.get(i.id)?.nome ?? i.id)).join(' + ') +
              ' · rendimento mínimo de ' + String(n) + ' garantida(s) · dose extra se houver espaço (' + String(maestria(bolsa, 'pocoes').excelencia) + '% inicial)';
          };
          dose.addEventListener('input', atualizar);
          atualizar();
          card.append(resumo);
          if (max > 1) acoes.append(dose, botao('Máx. ' + String(max), () => { dose.value = String(max); atualizar(); }));
        }
        acoes.append(b);
      } else card.append(el('p', 'receita-a-descobrir', 'Encontre a receita no loot para preparar esta poção.'));
      card.append(acoes);
      lista.append(card);
    }
    if (!lista.childElementCount) lista.append(el('p', 'detalhe-item', mostrar === 'estoque' ? 'Nenhum frasco na mochila para este filtro.' : 'Nenhuma receita disponível com estes filtros.'));
  }
  function portais(pai: HTMLElement, j: Entidade, emitir: Emitir, usar?: () => void) {
    const contar = (id: string) => j.bolsa?.mochila.reduce((n, i) => n + (i.itemId === id && i.ref === null ? i.qtd : 0), 0) ?? 0;
    const tem = contar('fragmento_portal');
    const { fragmentosAcampamento: custo, duracaoS } = ctx.balance.mundo.portalTemporario;
    const max = Math.min(1000, Math.floor(tem / custo));
    quantidade = Math.min(quantidade, Math.max(1, max));
    const card = el('article', 'receita-pocao receita-portal');
    const titulo = el('h4', '', 'Portal temporário');
    titulo.prepend(iconeDoItem(ctx.conteudo.itens.get('portal_temporario'), 'teleporte'));
    const pedras = el('div', 'pedras-portal');
    for (let i = 0; i < custo; i++) {
      const pedra = iconeDoItem(ctx.conteudo.itens.get('fragmento_portal'), 'runa');
      if (i >= tem) pedra.classList.add('ausente');
      pedras.append(pedra);
    }
    const ajustar = (n: number) => { quantidade = n; retorno = null; atualizar(); };
    const menos = botao('−', () => { ajustar(quantidade - 1); });
    const mais = botao('+', () => { ajustar(quantidade + 1); });
    const todos = botao('Máximo', () => { ajustar(max); });
    menos.setAttribute('aria-label', 'Diminuir quantidade');
    mais.setAttribute('aria-label', 'Aumentar quantidade');
    menos.disabled = quantidade <= 1;
    mais.disabled = todos.disabled = quantidade >= max;
    const lote = el('div', 'lote-portal');
    lote.append(menos, el('strong', '', String(quantidade)), mais, todos);
    const criar = botao(max ? 'Criar ×' + String(quantidade) + ' · Usar ' + String(custo * quantidade) + ' fragmentos' :
      custo - tem === 1 ? 'Falta 1 fragmento' : 'Faltam ' + String(custo - tem) + ' fragmentos', () => {
      criar.disabled = true;
      acompanhar(emitir)({ t: 'criarPortais', qtd: quantidade });
    });
    criar.disabled = max === 0;
    card.append(titulo, el('small', '', 'Fragmentos disponíveis · ' + String(tem) + '  |  Portais na mochila · ' + String(contar('portal_temporario'))),
      pedras, el('strong', '', String(custo) + ' fragmentos por portal'),
      el('p', '', 'Escolha no mapa uma região descoberta. Você e sua party podem atravessar por ' + String(duracaoS) + ' s. Não abre em dungeons.'),
      lote, criar);
    if (max) card.append(el('p','','Após criar · ' + String(tem - quantidade * custo) + ' fragmentos restantes'));
    if (usar && contar('portal_temporario') > 0) {
      const abrir = botao('Usar portal',usar);
      abrir.dataset.chave = 'usar-portal';
      card.append(abrir);
    }
    card.append(el('p','','Para voltar à barraca, use Acampamentos em Jornada pelo mesmo custo em fragmentos.'));
    pai.append(card);
  }


  function abrirPocoes() {
    aba = 'Poções';
  }
  return { escolher, objetivo: () => aba, abrirForja: () => { aba = 'Forja'; retorno = null; }, abrirMistura: () => { aba = 'Magias'; retorno = null; }, cabecalho, portais, listar, acompanhar, abrirPocoes, emPocoes: () => aba === 'Poções', limpar: () => { retorno = null; tentativa = null; } };
}
