import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import fontes from '../data/fontes.json';
import type { Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { receitasPocoes } from '../progression/pocoes';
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
  const mira = el('div', 'mira-pocao');
  mira.setAttribute('role', 'status');
  function cancelar() {
    if (!invId) return false;
    invId = '';
    mira.remove();
    return true;
  }
  const emitir: Emitir = (cmd) => {
    if (cmd.t === 'usarItem' && !cmd.alvo) {
      cancelar();
      const item = jogador()?.bolsa?.mochila.find((i) => i.invId === cmd.invId);
      const r = item && receitasPocoes.get(item.itemId);
      if (r?.alvo === 'hostil') {
        invId = cmd.invId;
        mira.replaceChildren((ctx.conteudo.itens.get(r.itemId)?.nome ?? r.itemId) + ' · Escolha um inimigo em até ' + String(r.raio) + ' células', botao('Cancelar', cancelar));
        ui.append(mira);
        return;
      }
    }
    enviar(cmd);
  };
  return { emitir, cancelar, tocar(alvo?: string) {
    if (!invId) return false;
    if (alvo) {
      enviar({ t: 'usarItem', invId, alvo });
      cancelar();
    } else mira.replaceChildren('Selecione um inimigo visível ou cancele a mira.', botao('Cancelar', cancelar));
    return true;
  } };
}

const raridades: Record<string, string> = { comum: 'Comum', incomum: 'Incomum', raro: 'Rara', epico: 'Épica', lendario: 'Lendária' };
const alvos: Record<string, string> = { proprio: 'Uso próprio', aliados: 'Aliados', hostil: 'Inimigo' };

export function painelAlquimia(ctx: ContextoSimulacao, jogador: () => Entidade | undefined, bus: Barramento<EventosDaSimulacao> | undefined, atualizar: () => void) {
  let pocoes = false;
  let filtro = '';
  let prontas = false;
  let retorno: { texto: string; ok: boolean; pocao: boolean } | null = null;
  let tentativa: 'fundir' | 'prepararPocao' | 'usarItem' | null = null;
  const acompanhar = (emitir: Emitir): Emitir => (cmd) => {
    if (cmd.t === 'fundir' || cmd.t === 'prepararPocao' || cmd.t === 'usarItem') tentativa = cmd.t;
    emitir(cmd);
  };
  function resultado(id: string, texto: string, ok: boolean, pocao: boolean) {
    if (jogador()?.id !== id) return;
    tentativa = null;
    retorno = { texto, ok, pocao };
    atualizar();
  }
  bus?.on('pocaoPreparada', (e) => { resultado(e.id, 'Preparada · ' + (ctx.conteudo.itens.get(e.itemId)?.nome ?? e.itemId) + ' ×1 na mochila', true, true); });
  bus?.on('usouItem', (e) => {
    if (tentativa === 'usarItem') resultado(e.id, 'Usada · ' + (ctx.conteudo.itens.get(e.itemId)?.nome ?? e.itemId), true, true);
  });
  bus?.on('itemRecusado', (e) => { if (tentativa === 'prepararPocao' || tentativa === 'usarItem') resultado(e.id, t(`item.${e.motivo}` as const), false, true); });
  bus?.on('fusaoCriada', (e) => { resultado(e.id, 'Fusão concluída · Nível ' + String(e.raridade) + (e.melhorou ? ' · Estudo iniciado' : ' · Sem melhoria. A magia anterior foi mantida.'), true, false); });
  bus?.on('fusaoFalhou', (e) => { resultado(e.id, 'A fusão falhou. As partes e runas foram consumidas. O material foi preservado.', false, false); });
  bus?.on('habilidadeRecusada', (e) => { if (tentativa === 'fundir') resultado(e.id, t(`habilidades.motivo.${e.motivo}` as ChaveTexto, { nivel: '?' }), false, false); });

  function cabecalho(pai: HTMLElement) {
    const barra = el('div', 'escolha-alquimia');
    for (const [nome, modo] of [['Magias', false], ['Poções', true]] as const) {
      const b = botao(nome, () => { pocoes = modo; pai.scrollTop = 0; atualizar(); });
      b.setAttribute('aria-pressed', String(modo === pocoes));
      barra.append(b);
    }
    const msg = el('div', 'resultado-alquimia');
    msg.setAttribute('role', 'status');
    if (retorno && retorno.pocao === pocoes) {
      msg.classList.add(retorno.ok ? 'sucesso' : 'falha');
      msg.append(icone(retorno.ok ? 'ok' : 'aviso', 'icone-resultado-alquimia'), retorno.texto);
    } else msg.textContent = pocoes ? 'Escolha uma receita para preparar uma unidade fora de combate.' : 'Combine magias e confira a chance antes de transmutar.';
    barra.append(msg);
    pai.append(barra);
    return pocoes;
  }

  function listar(pai: HTMLElement, j: Entidade, emitir: Emitir, abrirReceitas?: () => void) {
    const bolsa = j.bolsa;
    if (!bolsa) return;
    const quantidades = new Map<string, number>();
    for (const i of bolsa.mochila) if (i.ref === null) quantidades.set(i.itemId, (quantidades.get(i.itemId) ?? 0) + i.qtd);
    const barra = el('div', 'filtros-pocoes');
    const lista = el('div', 'lista-pocoes');
    if (abrirReceitas) {
      barra.append(el('strong', '', 'Na mochila'), botao('Preparar poções', () => { pocoes = true; abrirReceitas(); }));
    } else {
      const select = el('select', '');
      select.setAttribute('aria-label', 'Filtrar por alvo');
      for (const [id, nome] of Object.entries({ '': 'Todos os alvos', ...alvos })) select.add(new Option(nome, id));
      select.value = filtro;
      select.onchange = () => { filtro = select.value; pai.scrollTop = 0; atualizar(); };
      const disponiveis = botao('Só com ingredientes', () => { prontas = !prontas; pai.scrollTop = 0; atualizar(); });
      disponiveis.setAttribute('aria-pressed', String(prontas));
      barra.append(select, disponiveis);
    }
    if (abrirReceitas && retorno?.pocao) {
      const msg = el('div', 'resultado-alquimia ' + (retorno.ok ? 'sucesso' : 'falha'), retorno.texto);
      msg.setAttribute('role', 'status');
      barra.append(msg);
    }
    const tentar = acompanhar(emitir);
    pai.append(barra, lista);
    for (const r of receitasPocoes.values()) {
      const item = ctx.conteudo.itens.get(r.itemId);
      const entrada = bolsa.mochila.find((i) => i.itemId === r.itemId);
      const pode = r.ingredientes.every(({ id, qtd }) => (quantidades.get(id) ?? 0) >= qtd);
      if (!item || (abrirReceitas ? !entrada : (filtro && filtro !== r.alvo) || (prontas && !pode))) continue;
      const card = el('article', 'receita-pocao ' + item.raridade);
      card.dataset.pocao = r.itemId;
      const nome = el('h4', '', item.nome + (entrada ? ' ×' + String(quantidades.get(item.id) ?? 0) : ''));
      const frasco = iconeDoItem(item.icone, item);
      const matiz = r.alvo === 'hostil' ? 335 : r.alvo === 'aliados' ? 105 : r.itemId.includes('mana') ? 215 : r.itemId.includes('vida') ? 0 : 165;
      frasco.style.filter = 'hue-rotate(' + String(matiz) + 'deg)';
      nome.prepend(frasco);
      card.append(nome, el('small', '', (raridades[item.raridade] ?? item.raridade) + '  ·  ' + (alvos[r.alvo] ?? r.alvo)), el('p', '', item.descricao));
      if (abrirReceitas && entrada) {
        card.append(botao(r.alvo === 'hostil' ? 'Escolher alvo' : r.alvo === 'aliados' ? 'Usar no grupo' : 'Beber', () => { tentar({ t: 'usarItem', invId: entrada.invId }); }));
      } else {
        const ingredientes = el('div', 'ingredientes-pocao');
        for (const { id, qtd } of r.ingredientes) {
          const n = quantidades.get(id) ?? 0;
          const fonte = fontes.recursos.find((f) => f.id === id);
          const parte = el('span', n < qtd ? 'falta' : 'tem', (ctx.conteudo.itens.get(id)?.nome ?? id) + ' ' + String(n) + '/' + String(qtd));
          if (fonte) parte.title = 'Mais frequente em ' + fonte.bioma + ' · ' + fonte.dimensao;
          ingredientes.append(parte);
        }
        const b = botao(pode ? 'Preparar ×1' : 'Faltam ingredientes', () => {
          b.disabled = true;
          b.textContent = 'Preparando…';
          tentar({ t: 'prepararPocao', itemId: r.itemId });
        });
        b.disabled = !pode;
        card.append(ingredientes, b);
      }
      lista.append(card);
    }
    if (!lista.childElementCount) lista.append(el('p', 'detalhe-item', abrirReceitas ? 'Sem poções. Prepare uma na alquimia ou procure no saque.' : 'Nenhuma receita disponível com estes filtros.'));
  }
  return { cabecalho, listar, acompanhar, limpar: () => { retorno = null; tentativa = null; } };
}
