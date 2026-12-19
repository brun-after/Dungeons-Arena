// 17/12/2026. As listas e os atalhos do chat usam o mesmo destino que o
// servidor publicou. Presença e convites podem mudar enquanto o jogador digita.
import { t } from '../i18n';
import type { AvisoDoMundo } from '../mundo/avisos';
import type { AcaoVinculos, Contato, Pessoa, VinculosVistos } from '../mundo/vinculos';
import { botao, dialogo, linhaDeAcoes, lista, paragrafo, subtitulo } from './mundo-dialogos';
import type { OpcoesDoSocial } from './mundo-social';

type Grupo = Extract<AvisoDoMundo, { tipo: 'grupo' }>;
type Aba = 'chat' | 'amigos' | 'guilda';
const acao = (rotulo: string, fazer: () => void) => botao(rotulo, fazer, false, 'botao-cabecalho');
const tem = (lista: Pessoa[], id: string) => lista.some(p => p.id === id);
const contagem = (lista: Contato[]) => t('social.contagem', { n: lista.filter(p => p.online).length, total: lista.length });
const rotulo = (aba: Aba, n: number) => n ? t('social.pendentes', { aba: t(`social.${aba}`), n }) : t(`social.${aba}`);

function confirmar(texto: string, fazer: () => void) {
  const d = dialogo(t('social.confirmar'));
  d.corpo.append(paragrafo(texto), linhaDeAcoes(acao(t('social.cancelar'), d.fechar),
    acao(t('social.confirmar'), () => { d.fechar(); fazer(); })));
}

function formulario(campo: string, titulo: string, enviar: (nome: string) => void, max = 24, min = 1) {
  const form = document.createElement('form');
  const entrada = document.createElement('input');
  entrada.placeholder = campo;
  entrada.setAttribute('aria-label', campo);
  entrada.required = true;
  entrada.minLength = min;
  entrada.maxLength = max;
  const ok = document.createElement('button');
  ok.type = 'submit';
  ok.className = 'botao-cabecalho';
  ok.textContent = titulo;
  form.append(entrada, ok);
  form.onsubmit = ev => {
    ev.preventDefault();
    const nome = entrada.value.trim();
    if (nome.length < min) return;
    enviar(nome);
    entrada.value = '';
  };
  return form;
}

function linha(p: Pessoa, detalhes: string, acoes: HTMLElement[], online?: boolean) {
  const li = document.createElement('li');
  li.className = 'contato-social';
  const nome = document.createElement('strong');
  nome.textContent = p.nome;
  nome.title = p.nome;
  li.append(nome);
  if (online !== undefined) li.dataset.online = String(online);
  if (detalhes) li.append(paragrafo(detalhes, 'detalhes-social'));
  if (acoes.length) li.append(linhaDeAcoes(...acoes));
  return li;
}

export function criarContatos(o: OpcoesDoSocial, grupo: () => Grupo, mudar: (aba: Aba) => void, falar: () => void) {
  const regras = o.ctx.balance.mundo.social;
  const enviar = (a: AcaoVinculos) => { o.enviar(a); };
  const abas = document.createElement('nav');
  abas.className = 'abas-social';
  const el = document.createElement('section');
  el.className = 'contatos-social';
  let dados: VinculosVistos | undefined;
  let aberta: Aba = 'chat';
  const adicionar = formulario(t('social.nome'), t('social.adicionar'), nome => { enviar({ a: 'vinculos', op: 'pedir', nome }); });
  const criar = formulario(t('social.nomeGuilda'), t('social.criar'), nome => { enviar({ a: 'vinculos', op: 'criar', nome }); }, regras.nomeMax, regras.nomeMin);
  const convidar = formulario(t('social.nome'), t('mundo.grupo.convidar'), nome => { enviar({ a: 'vinculos', op: 'convidar', nome }); });
  const botoes = (['chat', 'amigos', 'guilda'] as const).map(aba => {
    const b = acao(t(`social.${aba}`), () => { abrir(aba); });
    abas.append(b);
    return { b, aba };
  });
  const executar = (texto: string, a: AcaoVinculos, pergunta?: string) =>
    acao(texto, () => { if (pergunta) confirmar(pergunta, () => { enviar(a); }); else enviar(a); });

  function atalhos(p: Pessoa, online: boolean, naParty = false) {
    const itens: HTMLButtonElement[] = [];
    const d = dados;
    if (!d || p.id === d.eu) return itens;
    const nome = p.nome;
    const g = grupo();
    const id = g.membros.find(m => m.personagemId === p.id)?.socialId ??
      [...d.amigos, ...d.recebidos, ...d.enviados, ...d.guilda?.membros ?? [], ...d.guilda?.convidados ?? []]
        .find(x => x.personagemId === p.id)?.id ?? p.id;
    if (id === d.eu) return itens;
    if (online && !naParty && !g.membros.some(m => (m.socialId ?? m.personagemId) === id) &&
        (!g.id || g.membros.some(m => m.eu && m.lider)) && g.membros.length < o.ctx.balance.mundo.grupo.max) {
      itens.push(acao(t('social.pedirParty'), () => { o.enviar({ a: 'grupo', op: 'convidar', nome, id }); }));
    }
    const guilda = d.guilda;
    if (guilda?.lider === d.eu && !tem(guilda.membros, id) && !tem(guilda.convidados, id) && guilda.membros.length < regras.membros) {
      itens.push(executar(t('social.pedirGuilda'), { a: 'vinculos', op: 'convidar', nome, id }));
    }
    if (tem(d.recebidos, id)) itens.push(executar(t('social.aceitar'), { a: 'vinculos', op: 'aceitar', id }));
    else if (online && !tem(d.amigos, id) && !tem(d.enviados, id)) {
      itens.push(executar(t('social.amizade'), { a: 'vinculos', op: 'pedir', nome, id }));
    }
    return itens;
  }

  function membros(pessoas: Contato[], d: VinculosVistos, guilda: boolean) {
    const ul = lista('lista-social');
    for (const p of [...pessoas].sort((a, b) => Number(b.online) - Number(a.online) || a.nome.localeCompare(b.nome))) {
      const { nome, id } = p;
      const legenda = [t(p.online ? 'social.online' : 'social.offline')];
      if (id === d.eu) legenda.push(t('social.eu'));
      if (guilda && d.guilda?.lider === id) legenda.push(t('social.lider'));
      if (grupo().membros.some(m => (m.socialId ?? m.personagemId) === id)) legenda.push(t('social.naParty'));
      const acoes = atalhos(p, p.online);
      if (!guilda) {
        acoes.push(executar(t('social.remover'), { a: 'vinculos', op: 'remover', id }, t('social.confirmarRemover', { nome })));
      } else if (d.guilda?.lider === d.eu && d.eu !== id) {
        acoes.push(executar(t('social.transferir'), { a: 'vinculos', op: 'transferir', id }, t('social.confirmarTransferir', { nome })),
          executar(t('social.remover'), { a: 'vinculos', op: 'expulsar', id }, t('social.confirmarExpulsar', { nome })));
      }
      ul.append(linha(p, legenda.join(' · '), acoes, p.online));
    }
    return ul;
  }

  function pendentes(pessoas: Pessoa[], op: 'cancelar' | 'revogar') {
    if (!pessoas.length) return;
    const ul = lista('lista-social');
    for (const p of pessoas) ul.append(linha(p, '', [executar(t('social.cancelar'), { a: 'vinculos', op, id: p.id })]));
    el.append(subtitulo(t(op === 'cancelar' ? 'social.enviados' : 'social.convidados')), ul);
  }

  function amigos(d: VinculosVistos) {
    el.append(adicionar);
    if (d.recebidos.length) {
      const ul = lista('lista-social');
      for (const p of d.recebidos) ul.append(linha(p, '', [
        executar(t('social.aceitar'), { a: 'vinculos', op: 'aceitar', id: p.id }),
        executar(t('social.recusar'), { a: 'vinculos', op: 'recusar', id: p.id }),
      ]));
      el.append(subtitulo(t('social.recebidos')), ul);
    }
    if (d.amigos.length) el.append(subtitulo(contagem(d.amigos)), membros(d.amigos, d, false));
    else if (!d.recebidos.length) el.append(paragrafo(t('social.nenhum'), 'detalhes-social'));
    pendentes(d.enviados, 'cancelar');
  }

  function guilda(d: VinculosVistos) {
    const g = d.guilda;
    if (g) {
      if (d.guildasAnteriores?.length) {
        el.append(subtitulo('Outras guildas da sua conta'), paragrafo('Escolha qual guilda administrar e acompanhar no chat.'));
        for (const outra of d.guildasAnteriores) el.append(executar(outra.nome, { a: 'vinculos', op: 'selecionarGuilda', id: outra.id }));
      }
      el.append(subtitulo(g.nome), paragrafo(contagem(g.membros), 'detalhes-social'),
        acao(t('social.chatGuilda'), () => { abrir('chat'); falar(); }));
      if (g.lider === d.eu) el.append(convidar);
      el.append(membros(g.membros, d, true));
      pendentes(g.convidados, 'revogar');
      const proximo = g.membros[1];
      const aviso = g.lider !== d.eu ? t('social.confirmarSair', { nome: g.nome }) : proximo
        ? t('social.sucessao', { nome: proximo.nome }) : t('social.extinguir', { nome: g.nome });
      el.append(executar(t('social.sair'), { a: 'vinculos', op: 'sair' }, aviso));
      return;
    }
    if (d.convites.length) {
      const ul = lista('lista-social');
      for (const c of d.convites) ul.append(linha(c, t('social.conviteDe', { nome: c.lider }), [
        executar(t('social.entrar'), { a: 'vinculos', op: 'entrar', id: c.id }),
        executar(t('social.recusar'), { a: 'vinculos', op: 'ignorar', id: c.id }),
      ]));
      el.append(subtitulo(t('social.convites')), ul);
    }
    el.append(paragrafo(t('social.semGuilda'), 'detalhes-social'), criar,
      paragrafo(t('social.limites', { min: regras.nomeMin, max: regras.nomeMax, n: regras.membros }), 'detalhes-social'));
  }

  function desenhar() {
    for (const { b, aba } of botoes) {
      b.setAttribute('aria-pressed', String(aba === aberta));
      const n = aba === 'amigos' ? dados?.recebidos.length : aba === 'guilda' ? dados?.convites.length : 0;
      b.textContent = rotulo(aba, n ?? 0);
    }
    el.hidden = aberta === 'chat';
    if (el.hidden) return;
    const foco = document.activeElement;
    const campo = foco instanceof HTMLInputElement && el.contains(foco) ? foco : null;
    el.replaceChildren();
    if (!dados) el.append(executar(t('social.recarregar'), { a: 'vinculos', op: 'consultar' }));
    else if (aberta === 'amigos') amigos(dados);
    else guilda(dados);
    if (campo?.isConnected) campo.focus({ preventScroll: true });
  }

  function abrir(aba: Aba) {
    aberta = aba;
    desenhar();
    mudar(aba);
  }
  function receber(d: VinculosVistos) {
    if (dados) {
      const antes = dados;
      const pedido = d.recebidos.find(p => !tem(antes.recebidos, p.id));
      const convite = d.convites.find(c => !tem(antes.convites, c.id));
      const enviado = d.enviados.find(p => !tem(antes.enviados, p.id));
      const convidado = d.guilda?.convidados.find(p => !tem(antes.guilda?.convidados ?? [], p.id));
      if (enviado) o.avisar(t('social.pedidoEnviado', { nome: enviado.nome }));
      if (convidado) o.avisar(t('social.guildaEnviado', { nome: convidado.nome }));
      if (pedido) o.avisar(t('social.novoPedido', { nome: pedido.nome }));
      if (convite) o.avisar(t('social.novoConvite', { nome: convite.nome }));
    }
    dados = d;
    desenhar();
  }
  desenhar();
  return { el, abas, receber, atalhos, desenhar, abrir, noChat: () => aberta === 'chat',
    pendentes: () => dados ? dados.recebidos.length + dados.convites.length : 0 };
}
