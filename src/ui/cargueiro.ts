import { bauDeResgate } from './bau-resgate';
import type { ContextoSimulacao } from '../core/contexto';
import type { Bolsa, ItemNaMochila } from '../entities/entidade';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { t, type ChaveTexto } from '../i18n';
import { iconeDoItem } from './icones';
import { botao, dialogo, linhaDeAcoes, linhaDeItem, lista, paragrafo, seletorDeQuantidade, type Dialogo } from './mundo-dialogos';
import { nomeDaEntrada } from './nome-do-item';
import './cargueiro.css';

type Inventario = Extract<AvisoDoMundo, { tipo: 'cargueiro' }>;
type Enviar = (acao: AcaoDoMundo) => void;

function apresentacao(fala: string, detalhe: string) {
  const foto = document.createElement('img');
  foto.src = new URL('../assets/cargueiro.webp', import.meta.url).href;
  foto.alt = 'Goblin rebelde com mochila';
  const bloco = document.createElement('div');
  bloco.className = 'cargueiro-fala';
  bloco.append(foto, paragrafo(fala, 'fala'), paragrafo(detalhe, 'detalhe-item'));
  return bloco;
}

export function ofertaCargueiro(ctx: ContextoSimulacao, bolsa: Bolsa, chamar: () => void, loja = false) {
  const r = ctx.balance.mundo.cargueiro;
  const preco = `${r.ouro} de ouro`;
  const abrir = () => {
    const d = dialogo('Cargueiro');
    const pode = bolsa.ouro >= r.ouro;
    d.corpo.append(
      apresentacao('Goblin rebelde', 'Guarde itens no acampamento que escolher ou retire de qualquer um dos seus baús.'),
      paragrafo(`Por visita · ${preco}`),
      paragrafo(`Na mochila · ${bolsa.ouro} de ouro`),
      paragrafo(t('mundo.recusa.cargueiro_recusa')),
      paragrafo(`Procure um lugar seguro. Se o Cargueiro sofrer dano, ele vai embora e cobra mais ${r.taxa} de ouro. Seu saldo pode ficar negativo.`, 'risco-cargueiro'),
      linhaDeAcoes(botao('Cancelar', d.fechar), botao('Chamar Cargueiro', () => { d.fechar(); chamar(); }, !pode)),
    );
  };
  if (!loja) return botao('Cargueiro', abrir, false, 'botao-cabecalho');
  const li = document.createElement('li');
  li.className = 'linha-item oferta-cargueiro';
  li.append(apresentacao('Cargueiro', `Acesso aos baús · ${preco}`), botao('Chamar', abrir, false, 'botao-cabecalho'));
  return li;
}

export function painelCargueiro(ctx: ContextoSimulacao, enviar: Enviar) {
  let d: Dialogo | null = null;
  let visita = '';
  let destino = '';
  let busca = '';
  let guardar = false;
  function fechar() {
    d?.fechar();
    d = null;
    visita = '';
  }

  function mostrar(a: Inventario) {
    if (a.inicio && a.visita !== visita) {
      fechar();
      visita = a.visita;
      destino = a.baus[0]?.id ?? '';
      busca = '';
      guardar = false;
      d = dialogo('Cargueiro', () => { enviar({ a: 'cargueiro', op: 'fechar', visita }); fechar(); });
      d.el.classList.add('painel-cargueiro');
    }
    if (!d || a.visita !== visita) return;
    const corpo = d.corpo;
    const rolagem = corpo.scrollTop;
    const r = ctx.balance.mundo.cargueiro;
    const abas = linhaDeAcoes();
    for (const modo of [false, true]) {
      const b = botao(modo ? 'Guardar' : 'Retirar', () => {
        guardar = modo;
        busca = '';
        corpo.scrollTop = 0;
        mostrar(a);
      }, false, 'botao-cabecalho');
      b.setAttribute('aria-pressed', String(guardar === modo));
      abas.append(b);
    }
    abas.append(botao('Atualizar', () => { enviar({ a: 'cargueiro', op: 'atualizar', visita }); }, false, 'botao-cabecalho'));
    const aberto = !!corpo.querySelector('.bau-resgate[open]');
    corpo.replaceChildren(apresentacao('É seguro aqui?', `Se me acertarem, vou embora e cobro ${r.taxa} de ouro. Seu saldo é ${a.ouro}.`), abas);
    if (a.bauResgate) {
      const resgate = bauDeResgate(ctx, a.bauResgate, enviar, visita);
      resgate.open = aberto;
      corpo.append(resgate);
    }
    if (a.erro) corpo.append(paragrafo(t(`mundo.recusa.${a.erro}` as ChaveTexto), 'risco-cargueiro'));
    const filtro = document.createElement('input');
    filtro.type = 'search';
    filtro.placeholder = guardar ? 'Buscar na mochila' : 'Buscar em todos os baús';
    filtro.setAttribute('aria-label', filtro.placeholder);
    filtro.value = busca;
    const ul = lista();
    if (guardar) {
      const rotulo = document.createElement('label');
      rotulo.textContent = 'Guardar em';
      const seletor = document.createElement('select');
      for (const bau of a.baus) seletor.add(new Option(`${bau.nome} · ${bau.itens.length}/${bau.slots}`, bau.id));
      seletor.value = destino;
      if (seletor.selectedIndex < 0) seletor.add(new Option('Escolha outro destino', '', true, true), 0);
      seletor.onchange = () => { destino = seletor.value; listar(); };
      rotulo.append(seletor);
      corpo.append(rotulo);
    }
    corpo.append(filtro, ul);
    function linha(i: ItemNaMochila, bau: string, origem?: string) {
      const nome = nomeDaEntrada(ctx, i);
      if (!normalizar(nome + ' ' + (origem ?? '')).includes(normalizar(busca))) return;
      const recusado = i.itemId === r.itemRecusado;
      const q = !recusado && i.qtd > 1 ? seletorDeQuantidade(i.qtd, `${bau}-${i.invId}`, nome) : null;
      const b = botao(recusado ? 'Só no baú' : guardar ? 'Guardar' : 'Pegar', () => {
        b.disabled = true;
        enviar({ a: 'cargueiro', op: guardar ? 'guardar' : 'tirar', visita, bau, invId: i.invId, qtd: q?.valor() ?? 1 });
      }, recusado || !a.baus.some(x => x.id === bau), 'botao-cabecalho');
      const li = linhaDeItem(nome + (i.qtd > 1 ? ` ×${i.qtd}` : ''), ...(q ? [q.el, b] : [b]));
      const item = ctx.conteudo.itens.get(i.itemId);
      if (item) li.prepend(iconeDoItem(item));
      if (origem) li.querySelector('span')?.append(paragrafo(origem, 'detalhe-item'));
      ul.append(li);
    }
    function listar() {
      ul.replaceChildren();
      if (guardar) for (const i of a.mochila) linha(i, destino);
      else for (const bau of a.baus) for (const i of bau.itens) linha(i, bau.id, bau.nome);
      if (!ul.children.length) {
        const li = document.createElement('li');
        li.textContent = busca ? 'Nenhum item encontrado.' : guardar ? 'Mochila vazia.' : 'Baús vazios.';
        ul.append(li);
      }
    }
    filtro.oninput = () => { busca = filtro.value; listar(); };
    listar();
    corpo.scrollTop = rolagem;
  }
  return { mostrar, fechar };
}

function normalizar(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
