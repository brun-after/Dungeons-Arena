// O totem do acampamento (04/12/2026): o resumo da fogueira, a fila de proteção e o que se pode inscrever.
// Antes a fila era uma linha só de texto, sem como mudar a ordem; agora cada selo é uma linha da lista ordenada,
// com o estado (ativo ou quando começa), quanto dura, a resistência e o nível que segura, e se move pelos botões
// (topo, subir, descer, fim) ou arrastando. Apagar pede confirmação e diz se o material volta (só o que não
// começou). Quem decide é a sala (`mexerNaFila`, em `mundo/selos.ts`); aqui só se emitem as intenções.
// 14/12/2026: a fila, a inscrição e a party ficam em páginas (abas) separadas abaixo do resumo; antes era uma coluna
// só, e para inscrever era preciso rolar a fila inteira.

import type { ContextoSimulacao } from '../core/contexto';
import { t, type ChaveTexto } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { ALCANCE_DA_FOGUEIRA } from '../mundo/repulsao-fogueira';
import { ehMagiaDaFogueira, MAGIAS_DA_FOGUEIRA } from '../mundo/magias-fogueira';
import { agoraDoMundo } from './hora-do-mundo';
import { duracaoDoCiclo, horaDoMundo } from '../mundo/ciclo';
import { criarJogador } from '../entities/fabrica';
import { PRESETS_QUALIDADE } from '../render/qualidade';
import { janelaDeTreino } from './treino/janela';
import { SELOS, VIDA_DO_SELO, reforcos, type Selo, type SeloNaFila } from '../mundo/selos';
import { botao, comChave, linhaDeAcoes, paragrafo, subtitulo } from './mundo-dialogos';
import { duracaoLegivel } from './tempo';
import { nomeDoElemento } from './descrever';
import { icone } from './icones';
import { desenharPartyNoTotem, type EstadoDaPartyNoTotem } from './party-no-totem';
import './gestao-mundo.css';

type Gestao = NonNullable<Extract<AvisoDoMundo, { tipo: 'banco' }>['gestao']>;
type Opcao = NonNullable<Extract<AvisoDoMundo, { tipo: 'banco' }>['opcoes']>[number];
type Categoria = 'neutra' | 'elemental' | 'melhoria';
const CATEGORIAS: readonly Categoria[] = ['neutra', 'elemental', 'melhoria'];
export type PaginaDoTotem = 'fila' | 'inscrever' | 'magias' | 'party';

export interface EstadoDoTotem {
  /** 14/12/2026: a página aberta (a fila, a inscrição ou a party). */
  pagina: PaginaDoTotem;
  categoria: Categoria;
  /** O selo cujo "apagar" espera a confirmação (`posição:tipo`). */
  confirmando: string | null;
  /** D-217: a confirmação de mudar ou levantar o acampamento. */
  party: EstadoDaPartyNoTotem;
  /** 14/12/2026: quantos de cada selo (ou reforço) o jogador digitou, para o número ficar entre um aviso e outro. */
  quantidades: Map<string, number>;
}

export interface OpcoesDoTotem {
  ctx: ContextoSimulacao;
  enviar: (acao: AcaoDoMundo) => void;
  fogoLocal?: () => { restante: number; usado: boolean } | undefined;
  fechar?: () => void;
  redesenhar: () => void;
  /** Quando o aviso chegou (os prazos da fila contam a partir daí). */
  recebidoEm: number;
}

export function novoEstadoDoTotem(): EstadoDoTotem {
  return { pagina: 'fila', categoria: 'neutra', confirmando: null, party: { confirmando: null }, quantidades: new Map() };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function chip(rotulo: string, valor: string): HTMLElement {
  const c = el('div', 'chip-totem');
  c.append(el('span', 'rotulo-chip', rotulo), el('strong', 'valor-chip', valor));
  return c;
}

function magiasNoTotem(pagina: HTMLElement, gestao: Gestao, opcoes: readonly Opcao[], o: OpcoesDoTotem) {
  const cartas = el('div', 'cartas-acampamento magias-fogueira');
  const regras = o.ctx.balance.mundo.acampamento.magias;
  const atualizar: ((acesa: boolean) => void)[] = [];
  for (const id of Object.keys(MAGIAS_DA_FOGUEIRA)) {
    if (!ehMagiaDaFogueira(id)) continue;
    const op = opcoes.find(x => x.chave === id);
    if (!op?.estoque) continue;
    const carta = el('article');
    carta.style.setProperty('--cor-magia', '#' + MAGIAS_DA_FOGUEIRA[id].cor.toString(16));
    const descricao = t(`totem.fogo.${id}.dica`, {
      raio: ALCANCE_DA_FOGUEIRA, pct: regras.fraquezaPct, raioLuz: regras.raioRevelacao,
      raioAtracao: regras.raioAtracao, mult: regras.atracaoMult,
    });
    const estoque = t('totem.fogo.estoque', { madeira: op.nome, ...op.estoque });
    const ativar = comChave(botao('', () => { o.enviar({ a: 'manter', recurso: id }); }, true, 'botao-selo'), 'magia-' + id);
    const titulo = subtitulo(t(`totem.fogo.${id}`));
    titulo.prepend(icone(MAGIAS_DA_FOGUEIRA[id].madeira));
    carta.append(titulo, paragrafo(descricao), el('p', 'estoque-selo', estoque), ativar);
    cartas.append(carta);
    atualizar.push(acesa => {
      const ativa = acesa && gestao.magiaFogueira === id;
      carta.classList.toggle('ativa', ativa);
      ativar.disabled = !acesa || ativa || !!op.indisponivel;
      ativar.textContent = !acesa ? t('totem.fogo.acenda') : ativa ? t('totem.fogo.ativa') : t('totem.fogo.queimar', { madeira: op.nome });
    });
  }
  pagina.append(paragrafo(t('totem.magiasDica')), cartas);
  let anterior: boolean | undefined;
  return (acesa: boolean) => {
    if (anterior === acesa) return;
    anterior = acesa;
    for (const atualizarCarta of atualizar) atualizarCarta(acesa);
  };
}

function categoriaDe(chave: string): Categoria {
  return Object.hasOwn(SELOS, chave) ? SELOS[chave as Selo].modo : 'melhoria';
}

export function desenharTotem(corpo: HTMLElement, gestao: Gestao, opcoes: readonly Opcao[], ui: EstadoDoTotem, o: OpcoesDoTotem): void {
  corpo.classList.add('gestao-acampamento');
  const recebidoEm = o.recebidoEm;
  const itens = o.ctx.conteudo.itens;

  // O resumo: a fogueira (com o tempo correndo), o nível, o círculo e o reforço.
  const resumo = el('section', 'resumo-totem');
  const fogo = chip(t('totem.fogueira'), '');
  const valorFogo = fogo.querySelector('.valor-chip');
  const botaoFogo = botao('', () => {
    const recurso = botaoFogo.dataset.recurso;
    if (recurso) o.enviar({ a: 'manter', recurso });
  });
  const nivel = (gestao.nivelFogueira ?? 1).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const tocha = botao('', () => {
    o.enviar({ a: 'manter', recurso: 'tocha' });
    o.fechar?.();
  });
  resumo.append(fogo, chip(t('totem.nivel'), nivel), ...chipsDeSaude(gestao), chip(t('totem.reforco'), `+${String(gestao.grau)}`), botaoFogo, tocha);

  // A fila.
  const fila = gestao.fila;
  const total = fila.reduce((soma, s) => soma + s.restanteMs, 0);
  const cobertura = el('strong', 'cobertura-geral');
  const cabecalho = el('div', 'cabecalho-fila');
  cabecalho.append(subtitulo(t('totem.fila')), el('span', 'cobertura-fila', fila.length ? t('totem.cobertura', { tempo: duracaoLegivel(total), n: fila.length }) : ''));
  const relogios: { span: HTMLElement; s: SeloNaFila }[] = [];
  const lista = el('ol', 'fila-selos');
  if (fila.length === 0) lista.append(el('li', 'fila-vazia', t('totem.filaVazia')));
  if (fila.length > 1) corpo.dataset.reordenavel = 'sim';
  let arrastando: number | null = null;
  fila.forEach((s, i) => {
    const chave = `${String(i)}:${s.tipo}`;
    const li = el('li', `selo-fila modo-${s.modo}${s.ativo ? ' ativo' : ''}`);
    li.dataset.selo = s.tipo;
    li.dataset.posicao = String(i + 1);
    const cor = s.elemento ? o.ctx.conteudo.elementos.get(s.elemento)?.cor : undefined;
    if (cor) li.style.setProperty('--cor-selo', cor);
    // Arrastar para outra posição (os botões fazem o mesmo para quem não arrasta).
    if (fila.length > 1) {
      li.draggable = true;
      li.addEventListener('dragstart', (ev) => { arrastando = i; ev.dataTransfer?.setData('text/plain', String(i)); li.classList.add('arrastado'); });
      li.addEventListener('dragend', () => { arrastando = null; li.classList.remove('arrastado'); });
      li.addEventListener('dragover', (ev) => { if (arrastando !== null && arrastando !== i) { ev.preventDefault(); li.classList.add('destino'); } });
      li.addEventListener('dragleave', () => { li.classList.remove('destino'); });
      li.addEventListener('drop', (ev) => {
        ev.preventDefault();
        li.classList.remove('destino');
        const de = arrastando;
        const origem = de === null ? undefined : fila[de];
        if (de !== null && origem && de !== i) o.enviar({ a: 'fila', op: 'mover', i: de, para: i, tipo: origem.tipo });
      });
    }
    const posicao = el('span', 'posicao-selo', String(i + 1));
    const info = el('div', 'info-selo');
    const titulo = el('div', 'titulo-selo');
    titulo.append(el('strong', undefined, s.nome), el('span', 'etiqueta-selo', t(`totem.modo.${s.modo}` as ChaveTexto) + (s.elemento ? ` · ${nomeDoElemento(s.elemento)}` : '')));
    const prazo = el('span', 'prazo-selo');
    relogios.push({ span: prazo, s });
    const detalhes = el('span', 'detalhe-selo', t('totem.detalhe', { vida: s.vida }));
    info.append(titulo, prazo, detalhes);
    if (opcoes.some(op => op.chave === s.tipo)) info.append(botao('Inscrever mais deste selo', () => {
      abrir('inscrever');
      escolher(s.modo);
      const campo = cartas.querySelector<HTMLInputElement>('[data-chave="qtd-' + s.tipo + '"]');
      campo?.closest('article')?.scrollIntoView({ block: 'nearest' });
      campo?.focus({ preventScroll: true });
    }, false, 'botao-selo'));
    const acoes = el('div', 'acoes-selo');
    // Ícones do jogo (sem pictograma, D-067): setas para subir e descer, texto curto para topo e fim.
    const mover = (para: number, rotulo: string, conteudo: string | Element, desligado: boolean) => {
      const b = comChave(botao('', () => { o.enviar({ a: 'fila', op: 'mover', i, para, tipo: s.tipo }); }, desligado, 'botao-selo'), `mover-${chave}-${String(para)}`);
      b.append(conteudo);
      b.title = rotulo;
      b.setAttribute('aria-label', `${rotulo}: ${s.nome}`);
      return b;
    };
    const ultimo = fila.length - 1;
    acoes.append(
      mover(0, t('totem.topo'), t('totem.topoCurto'), i === 0),
      mover(i - 1, t('totem.subir'), icone('seta_cima'), i === 0),
      mover(i + 1, t('totem.descer'), icone('seta_baixo'), i === ultimo),
      mover(ultimo, t('totem.fim'), t('totem.fimCurto'), i === ultimo),
    );
    const materialId = s.materialOriginal ?? SELOS[s.tipo].material;
    const material = itens.get(materialId)?.nome ?? materialId;
    const devolve = !s.ativo;
    if (gestao.party?.meu === false) ui.confirmando = null;
    else if (ui.confirmando === chave) {
      const sim = comChave(botao(t('totem.confirmarApagar'), () => { ui.confirmando = null; o.enviar({ a: 'fila', op: 'remover', i, tipo: s.tipo }); }, false, 'botao-selo perigo'), `apagar-sim-${chave}`);
      const nao = comChave(botao(t('totem.cancelar'), () => { ui.confirmando = null; o.redesenhar(); }, false, 'botao-selo'), `apagar-nao-${chave}`);
      const aviso = el('span', 'aviso-apagar', devolve ? t('totem.devolve', { material }) : t('totem.semDevolucao'));
      acoes.append(aviso, sim, nao);
    } else {
      const apagar = comChave(botao('', () => { ui.confirmando = chave; o.redesenhar(); }, false, 'botao-selo apagar'), `apagar-${chave}`);
      apagar.append(icone('fechar'));
      apagar.title = t('totem.apagar');
      apagar.setAttribute('aria-label', `${t('totem.apagar')}: ${s.nome}`);
      acoes.append(apagar);
    }
    li.append(posicao, info, acoes);
    lista.append(li);
  });

  // O que inscrever, por categoria.
  const abas = linhaDeAcoes();
  abas.classList.add('abas-totem');
  abas.setAttribute('role', 'tablist');
  const cartas = el('div', 'cartas-acampamento');
  const rotuloCategoria = (c: Categoria) => t(`totem.categoria.${c}` as ChaveTexto);
  const atualizarGanhos: (() => void)[] = [];
  const escolher = (modo: Categoria) => {
    atualizarGanhos.length = 0;
    ui.categoria = modo;
    cartas.replaceChildren();
    for (const tab of abas.querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab.dataset.chave === modo));
    for (const op of opcoes) {
      if (op.chave === 'acender' || op.chave === 'recolher' || ehMagiaDaFogueira(op.chave) || categoriaDe(op.chave) !== modo) continue;
      const [nome, ...detalhes] = op.nome.split(' · ');
      const carta = el('article', op.indisponivel ? 'indisponivel' : undefined);
      carta.append(subtitulo(nome ?? op.nome), paragrafo(detalhes.join(' · ')), ...pedidoDeQuantidade(op, modo === 'melhoria', ui, o, gestao, atualizarGanhos));
      cartas.append(carta);
    }
    if (!cartas.childElementCount) cartas.append(paragrafo(t('totem.semSelosConhecidos')));
  };
  for (const modo of CATEGORIAS) abas.append(comChave(botao(rotuloCategoria(modo), () => { escolher(modo); }), modo));

  // D-217: a party (acessos, mescla) e mudar ou levantar o acampamento, para o dono; para o membro, de quem é.
  const party = desenharPartyNoTotem(gestao.party, ui.party, o.enviar, o.redesenhar);
  // D-218: outro personagem da mesma conta mescla o próprio acampamento a este, sem convite.
  if (gestao.mesclarConta !== undefined) {
    const nome = gestao.mesclarConta;
    party.append(paragrafo(t('totem.mesclarContaDica', { nome })), botao(t('totem.mesclarConta'), () => { o.enviar({ a: 'acampamento', op: 'mesclar', nome: nome || '-' }); }));
  }
  // As páginas: só a escolhida fica à vista (o resumo fica sempre em cima).
  const paginas: Record<PaginaDoTotem, HTMLElement> = {
    fila: el('section', 'pagina-totem'),
    inscrever: el('section', 'pagina-totem'),
    magias: el('section', 'pagina-totem'),
    party: el('section', 'pagina-totem'),
  };
  paginas.fila.append(cabecalho, lista);
  paginas.inscrever.append(paragrafo(t('totem.inscreverDica')), abas, cartas);
  const atualizarMagias = magiasNoTotem(paginas.magias, gestao, opcoes, o);
  paginas.party.append(party);
  const temParty = party.childElementCount > 0;
  const seletor = linhaDeAcoes();
  seletor.classList.add('paginas-totem');
  seletor.setAttribute('role', 'tablist');
  const rotulos: Record<PaginaDoTotem, string> = {
    fila: t('totem.pagina.fila', { n: fila.length }),
    inscrever: t('totem.inscreverTitulo'),
    magias: t('totem.magias'),
    party: t('totem.pagina.party'),
  };
  const abrir = (p: PaginaDoTotem) => {
    if (ui.pagina !== p) corpo.scrollTop = 0;
    ui.pagina = p;
    for (const [chave, pagina] of Object.entries(paginas)) pagina.hidden = chave !== p;
    for (const b of seletor.querySelectorAll('button')) {
      b.setAttribute('aria-selected', String(b.dataset.chave === `pagina-${p}`));
      b.setAttribute('aria-pressed', String(b.dataset.chave === `pagina-${p}`));
    }
  };
  for (const p of ['fila', 'inscrever', 'magias', 'party'] as const) {
    if (p === 'party' && !temParty) continue;
    const b = comChave(botao(rotulos[p], () => { abrir(p); }, false, 'aba-pagina-totem'), `pagina-${p}`);
    b.setAttribute('role', 'tab');
    seletor.append(b);
  }
  cabecalho.append(botao('Adicionar selos', () => { abrir('inscrever'); }, false, 'botao-selo'));
  paginas.inscrever.append(botao('Ver fila completa', () => { abrir('fila'); }, false, 'botao-selo'));
  const topo = el('div', 'topo-selos');
  topo.append(cobertura, seletor);
  corpo.append(resumo, topo, paginas.fila, paginas.inscrever, paginas.magias, ...(temParty ? [paginas.party] : []));
  abrir(ui.pagina === 'party' && !temParty ? 'fila' : ui.pagina);

  // Os relógios: a fogueira e os prazos da fila correm enquanto o painel está aberto.
  const contar = () => {
    const passou = Date.now() - recebidoEm;
    const tempo = Math.max(0, total - passou);
    cobertura.textContent = tempo ? 'Proteção total dos selos · ' + duracaoLegivel(tempo) : 'Sem selos ativos';
    if (ui.pagina === 'inscrever') for (const atualizar of atualizarGanhos) atualizar();
    const contador = cabecalho.querySelector('.cobertura-fila');
    if (contador) contador.textContent = tempo ? duracaoLegivel(tempo) : '';
    const vivo = o.fogoLocal?.();
    const restante = Math.max(0, vivo?.restante ?? gestao.fogoMs - passou);
    atualizarMagias(restante > 0);
    const nome = gestao.magiaFogueira ? t(`totem.fogo.${gestao.magiaFogueira}`) + ' · ' : '';
    if (valorFogo) valorFogo.textContent = restante > 0 ? nome + duracaoLegivel(restante) : t('totem.apagada');
    const usado = vivo?.usado ?? (gestao.fogoMs > 0 || opcoes.some((op) => op.chave === 'recolher'));
    botaoFogo.hidden = restante > 0;
    tocha.hidden = restante <= 0;
    const recarga = (gestao.recargaTochaMs ?? 0) - passou;
    const motivo = recarga > 0 ? 'magia em ' + duracaoLegivel(recarga) : gestao.chefePerto ? 'chefe próximo' : '';
    tocha.disabled = horaDoMundo(agoraDoMundo(), o.ctx.balance.mundo.ciclo).fase === 'dia';
    tocha.textContent = tocha.disabled ? 'Tocha disponível ao entardecer'
      : !gestao.magiaFogueira ? 'Acender tocha · 5 min'
      : motivo ? 'Acender tocha comum · ' + motivo : 'Acender tocha mágica · 5 min';
    tocha.title = 'A magia recarrega em 10 dias do Mundo. Renovar a chama prolonga só a luz. Chefes próximos suspendem a magia.';
    botaoFogo.dataset.recurso = usado ? 'recolher' : 'acender';
    botaoFogo.textContent = usado ? t('totem.recolher') : t('totem.acender', { lenha: o.ctx.balance.mundo.acampamento.lenhaPorNoite });
    for (const { span, s } of relogios) {
      const comeca = s.comecaEmMs - passou;
      span.textContent = comeca > 0
        ? t('totem.comeca', { em: duracaoLegivel(comeca), dura: duracaoLegivel(s.restanteMs) })
        : t('totem.ativo', { resta: duracaoLegivel(s.restanteMs + comeca) });
    }
    if (resumo.isConnected) window.setTimeout(contar, 1000);
  };
  contar();
  escolher(ui.categoria);
}

/** 14/12/2026: a saúde real (círculo e todos os selos da fila) e o escudo que apanha agora, com a barra de cada um. */
function chipsDeSaude(gestao: Gestao): HTMLElement[] {
  const saude = gestao.saude;
  if (!saude) return [chip(t('totem.circulo'), String(gestao.circulo))];
  const numero = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const comBarra = (c: HTMLElement, atual: number, max: number, classe: string) => {
    const barra = el('span', `barra-chip ${classe}`);
    barra.style.setProperty('--fracao', String(max > 0 ? Math.max(0, Math.min(1, atual / max)) : 0));
    c.append(barra);
    return c;
  };
  const real = comBarra(chip(t('totem.saude'), `${numero(saude.atual)} / ${numero(saude.max)}`), saude.atual, saude.max, 'saude');
  real.title = t('totem.saudeDica');
  const e = saude.escudo;
  const camada = e.camada === 'selo' && e.tipo ? SELOS[e.tipo].nome.split(' · ')[0] ?? e.tipo : t(`totem.camada.${e.camada}` as ChaveTexto);
  const escudo = comBarra(chip(t('totem.escudo'), e.camada === 'nenhuma' ? camada : `${camada} · ${numero(e.vida)} / ${numero(e.max)}`), e.vida, e.max, 'escudo');
  escudo.title = t('totem.escudoDica');
  real.dataset.saude = 'real';
  escudo.dataset.saude = 'escudo';
  return [real, escudo];
}

/**
 * 14/12/2026: o número de selos (ou reforços) a inscrever, digitado, e o estoque que permite: a mochila e o baú do
 * acampamento (o material sai primeiro da mochila). O máximo é o estoque, até o teto do balance.
 */
function pedidoDeQuantidade(op: Opcao, reforco: boolean, ui: EstadoDoTotem, o: OpcoesDoTotem, gestao: Gestao, atualizarGanhos: (() => void)[]): HTMLElement[] {
  const estoque = op.estoque ?? { mochila: 0, bau: 0 };
  const total = estoque.mochila + estoque.bau;
  const maximo = Math.max(0, Math.min(total, o.ctx.balance.mundo.acampamento.inscricaoMax));
  const info = el('p', 'estoque-selo', t('totem.estoque', { material: op.material ?? '', total, mochila: estoque.mochila, bau: estoque.bau }));
  if (maximo > 0) info.append(el('strong', undefined, ` ${t('totem.maximo', { n: maximo })}`));
  const linha = el('div', 'quantidade-selo');
  const rotulo = el('label', 'campo-quantidade');
  const campo = comChave(el('input'), `qtd-${op.chave}`);
  campo.type = 'number';
  campo.inputMode = 'numeric';
  campo.min = '1';
  campo.max = String(Math.max(1, maximo));
  campo.step = '1';
  campo.disabled = !!op.indisponivel || maximo < 1;
  const lido = () => Number(campo.value);
  const valido = () => Number.isInteger(lido()) && lido() >= 1 && lido() <= maximo;
  campo.value = String(Math.min(Math.max(1, ui.quantidades.get(op.chave) ?? 1), Math.max(1, maximo)));
  rotulo.append(el('span', undefined, t('totem.quantidade')), campo);
  const texto = () => (reforco ? t('totem.reforcarN', { n: valido() ? lido() : 0 }) : t('totem.inscreverN', { n: valido() ? lido() : 0 }));
  const enviar = comChave(botao(texto(), () => {
    if (!valido()) return;
    ui.quantidades.set(op.chave, lido());
    o.enviar({ a: 'manter', recurso: op.chave, qtd: lido() });
  }, campo.disabled), `inscrever-${op.chave}`);
  const previa = el('p', 'ganho-selo');
  previa.setAttribute('aria-live', 'polite');
  const tipo = op.chave as Selo;
  const ganho = () => {
    const n = valido() ? lido() : 1;
    if (reforco) {
      const pontos = reforcos[op.chave as keyof typeof reforcos] * n;
      previa.textContent = '+' + String(pontos) + ' no círculo e em cada selo. Reforço total +' + String(gestao.grau + pontos) + '.';
      return;
    }
    const extra = n * duracaoDoCiclo(o.ctx.balance.mundo.ciclo);
    const atual = Math.max(0, gestao.fila.reduce((s, f) => s + f.restanteMs, 0) - (Date.now() - o.recebidoEm));
    previa.textContent = '+' + duracaoLegivel(extra) + ' · +' + String(n * (VIDA_DO_SELO + gestao.grau)) +
      ' de resistência. ' + (atual ? 'Começa em ' + duracaoLegivel(atual) : 'Ativação imediata') +
      ' · Total previsto ' + duracaoLegivel(atual + extra) + ' se nenhum selo romper.';
  };
  ganho();
  if (!reforco) atualizarGanhos.push(ganho);
  campo.addEventListener('input', () => {
    if (lido() > maximo) campo.value = String(maximo);
    ganho();
    enviar.disabled = campo.disabled || !valido();
    enviar.textContent = texto();
    if (valido()) ui.quantidades.set(op.chave, lido());
  });
  campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !enviar.disabled) enviar.click(); });
  linha.append(rotulo, enviar);
  if (reforco) return [info, previa, linha];
  const simular = botao('Ver em ação', () => {
    const classe = o.ctx.conteudo.classes.get('mago');
    if (!classe) return;
    const jogador = criarJogador(classe, 'autor', 3, 6, o.ctx.balance);
    jogador.nome = 'Demonstração';
    const treino = janelaDeTreino(o.ctx, {
      qualidade: () => PRESETS_QUALIDADE.medio, reduzido: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    }, true);
    treino.dialogo.addEventListener('close', () => { treino.destruir(); }, { once: true });
    treino.abrir({ id: 'bola_de_fogo', jogador, selo: { tipo, grau: gestao.grau } });
  }, false, 'botao-selo');
  return [info, el('p', 'efeito-selo', descricaoSelo(tipo)), previa, linha, simular];
}

function descricaoSelo(tipo: Selo) {
  const s = SELOS[tipo];
  if (s.modo === 'neutra') return 'Bloqueia invasores e projéteis de qualquer nível.';
  const ataque = 'Ataca a até 6 células por 8 de dano ou 16 em retaliação PvP. ';
  if (tipo === 'santuario') return ataque + 'Cura 7 de vida por segundo em aliados a até 10 células.';
  if (tipo === 'eclipse') return ataque + 'Aliados a até 6 células causam 15% mais dano.';
  if (tipo === 'trovao') return ataque + 'Aliados a até 6 células têm 15% de chance de disparar uma descarga em cadeia ao acertar monstros.';
  return ataque + 'Aplica ' + (s.nome.split(' · ').at(-1) ?? s.nome) + ' aos invasores a até 6 células.';
}
