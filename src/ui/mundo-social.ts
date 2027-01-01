import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
// O social do Mundo no cliente (marco 30, 30/10/2026, D-129):
// - o painel ao lado do jogo: o grupo (os membros, onde estão, convidar pelo nome, sair, expulsar) e o chat (os
//   canais local, região e grupo; o nome de quem fala abre "silenciar" e "denunciar"). Silenciar é só deste
//   aparelho (guardado no navegador); a denúncia vai ao servidor;
// - o convite de grupo (aceitar ou ignorar);
// - a troca direta: propor a quem está mais perto; a janela da troca fica em janela-troca.ts (D-205).
// Texto sempre por `textContent`: o chat de outra pessoa nunca vira HTML.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { CANAIS_DO_CHAT, type AcaoDoMundo, type CanalDoChat } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { lerLugar } from '../mundo/lugares';
import type { Reino } from '../mundo/reino';
import { criarConviteHud } from './convite-hud';
import { criarJanelaTroca } from './janela-troca';
import { botao, entradaDaParty, linhaDeAcoes, lista, painel, paragrafo, subtitulo } from './mundo-dialogos';
import { criarContatos } from './contatos-mundo';
import { medalhaoNoArco } from './interface-toque';
import './mundo-social.css';

type Aviso<T extends AvisoDoMundo['tipo']> = Extract<AvisoDoMundo, { tipo: T }>;

const CHAVE_SILENCIADOS = 'dungeons-arena:mundo-silenciados';

function lerSilenciados(): Set<string> {
  try {
    const v: unknown = JSON.parse(lerOpcao(CHAVE_SILENCIADOS) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function gravarSilenciados(s: ReadonlySet<string>): void {
  try {
    salvarOpcao(CHAVE_SILENCIADOS, JSON.stringify([...s]));
  } catch {
    // Sem o armazenamento (aba privada), silenciar vale só nesta visita.
  }
}

export interface OpcoesDoSocial {
  abrirAliado?: import('./pedras-party').AbrirAliado;
  ctx: ContextoSimulacao;
  reino: Reino;
  estado: () => EstadoJogo | null;
  idLocal: () => string;
  enviar: (acao: AcaoDoMundo) => void;
  avisar: (texto: string) => void;
  /** Marco 53 (22/11/2026, D-203): seguir um companheiro do grupo (null para de seguir) e quem está sendo seguido. */
  seguir?: (nome: string | null) => void;
  seguindo?: () => string | null;
}

export interface PainelSocial {
  elemento: HTMLElement;
  receber(a: Aviso<'vinculos'> | Aviso<'conviteEnviado'>): void;
  abrirAmigos: () => void;
  chat(a: Aviso<'chat'>): void;
  grupo(a: Aviso<'grupo'>): void;
  convite(a: Aviso<'convite'>): void;
  troca(a: Aviso<'troca'>): void;
}

export function criarPainelSocial(o: OpcoesDoSocial): PainelSocial {
  const regras = o.ctx.balance.mundo;
  const eu = (): Entidade | null => o.estado()?.entidades.find((e) => e.id === o.idLocal()) ?? null;
  const silenciados = lerSilenciados();

  const el = document.createElement('aside');
  el.className = 'painel-social';
  el.setAttribute('aria-label', t('mundo.social.rotulo'));
  // Começa recolhido em qualquer dispositivo; o botão conta as mensagens novas.
  let novas = 0;
  const recolher = botao('', () => {
    mostrarAberto(el.dataset.fechado === '1');
  }, false, 'botao-cabecalho');
  medalhaoNoArco(recolher, 'registro', t('medalhao.chat'));
  const mostrarAberto = (aberto: boolean) => {
    if (!aberto) el.querySelector('.menu-chat')?.remove();
    el.dataset.fechado = aberto ? '0' : '1';
    if (aberto && contatos.noChat()) novas = 0;
    const n = novas + contatos.pendentes();
    recolher.textContent = aberto ? t('mundo.social.recolher') : n > 0 ? t('mundo.social.abrirNovas', { n }) : t('mundo.social.abrir');
    recolher.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    recolher.dataset.novas = !aberto && n > 0 ? String(Math.min(n, 99)) : '';
  };

  // O grupo.
  const secaoGrupo = document.createElement('section');
  secaoGrupo.className = 'grupo-mundo';
  let meuGrupo: Aviso<'grupo'> = { tipo: 'grupo', id: null, membros: [] };
  const contatos = criarContatos(o, () => meuGrupo, aba => {
    el.querySelector('.menu-chat')?.remove();
    el.dataset.aba = aba;
    el.scrollTop = 0;
    mostrarAberto(true);
    if (aba === 'chat') log.scrollTop = log.scrollHeight;
  }, () => { canal.value = 'guilda'; texto.focus(); });
  el.dataset.aba = 'chat';
  mostrarAberto(false);
  const nomeDoLugar = (lugar: string | null) => {
    if (!lugar) return t('mundo.grupo.foraDoJogo');
    const l = lerLugar(o.reino, lugar);
    return !l ? lugar : l.tipo === 'regiao' ? l.regiao.nome : l.tipo === 'masmorra' ? l.masmorra.nome : l.tipo === 'covil' ? l.covil.nome : o.reino.nome;
  };
  const ul = lista('lista-grupo');
  const desenharMembros = () => {
    ul.replaceChildren();
    const souLider = meuGrupo.membros.some(m => m.lider && m.eu);
    for (const m of meuGrupo.membros) {
      const classe = o.ctx.conteudo.classes.get(m.classeId)?.nome ?? m.classeId;
      const li = document.createElement('li');
      const nome = document.createElement('strong');
      nome.textContent = m.nome;
      nome.title = m.nome;
      const detalhes = t('social.detalhes', { classe, nivel: m.nivel, lugar: nomeDoLugar(m.lugar) });
      li.append(nome, paragrafo(m.lider ? t('social.lider') + ' · ' + detalhes : detalhes, 'detalhes-social'));
      const acoes = !m.eu && m.personagemId ? contatos.atalhos({ nome: m.nome, id: m.socialId ?? m.personagemId }, !!m.lugar, true) : [];
      if (o.abrirAliado && !m.eu && m.personagemId && m.lugar && m.atual && m.atual.hp > 0) {
        acoes.push(botao('Ir até ou convocar', () => { o.abrirAliado?.(m); }, false, 'botao-cabecalho'));
      }
      const estado = o.estado();
      const aqui = estado?.aliadosMapa?.some(e => e.nome === m.nome)
        || estado?.entidades.some(e => e.nome === m.nome && e.controlador !== 'ia');
      if (o.seguir && !m.eu && aqui) {
        const seguindo = o.seguindo?.() === m.nome;
        acoes.unshift(botao(t(seguindo ? 'mundo.grupo.pararDeSeguir' : 'mundo.grupo.seguir'), () => {
          o.seguir?.(seguindo ? null : m.nome);
          desenharMembros();
        }, false, `botao-cabecalho${seguindo ? ' ativo' : ''}`));
      }
      if (souLider && !m.eu) acoes.push(botao(t('mundo.grupo.expulsar'), () => {
        o.enviar({ a: 'grupo', op: 'expulsar', nome: m.nome, ...(m.personagemId && { id: m.personagemId }) });
      }, false, 'botao-cabecalho'));
      if (acoes.length) li.append(linhaDeAcoes(...acoes));
      ul.append(li);
    }
  };
  const desenharGrupo = () => {
    secaoGrupo.textContent = '';
    secaoGrupo.append(subtitulo(meuGrupo.id ? t('mundo.grupo.titulo', { n: meuGrupo.membros.length, max: regras.grupo.max }) : t('mundo.grupo.sem')));
    if (meuGrupo.codigo) secaoGrupo.append(paragrafo(t('mundo.grupo.codigo', { codigo: meuGrupo.codigo })));
    if (!meuGrupo.id) {
      secaoGrupo.append(botao(t('mundo.grupo.criarCodigo'), () => { o.enviar({ a: 'grupo', op: 'criar_codigo' }); }));
      secaoGrupo.append(...entradaDaParty(codigo => { o.enviar({ a: 'grupo', op: 'entrar_codigo', codigo }); }));
    }
    desenharMembros();
    secaoGrupo.append(ul);
    const form = document.createElement('form');
    form.className = 'acoes-slot';
    const nome = document.createElement('input');
    nome.maxLength = 24;
    nome.placeholder = t('mundo.grupo.nome');
    nome.setAttribute('aria-label', t('mundo.grupo.nome'));
    const convidar = document.createElement('button');
    convidar.type = 'submit';
    convidar.className = 'botao-cabecalho';
    convidar.textContent = t('mundo.grupo.convidar');
    form.append(nome, convidar);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const n = nome.value.trim();
      if (n) o.enviar({ a: 'grupo', op: 'convidar', nome: n });
      nome.value = '';
    });
    secaoGrupo.append(form);
    const acoes: HTMLElement[] = [botao(t('mundo.troca.propor'), proporTroca, false, 'botao-cabecalho')];
    if (meuGrupo.id) acoes.push(botao(t('mundo.grupo.sair'), () => { o.enviar({ a: 'grupo', op: 'sair' }); }, false, 'botao-cabecalho'));
    if (silenciados.size > 0) {
      acoes.push(
        botao(t('mundo.chat.ouvirTodos', { n: silenciados.size }), () => {
          silenciados.clear();
          gravarSilenciados(silenciados);
          desenharGrupo();
        }, false, 'botao-cabecalho'),
      );
    }
    secaoGrupo.append(linhaDeAcoes(...acoes));
  };

  // O chat.
  const log = document.createElement('ul');
  log.className = 'log-chat';
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  const form = document.createElement('form');
  form.className = 'form-chat';
  const canal = document.createElement('select');
  canal.setAttribute('aria-label', t('mundo.chat.canal'));
  for (const c of CANAIS_DO_CHAT) {
    const op = document.createElement('option');
    op.value = c;
    if (c === 'guilda') op.hidden = true;
    op.textContent = t(`mundo.chat.canal.${c}` as ChaveTexto);
    canal.append(op);
  }
  const texto = document.createElement('input');
  texto.maxLength = regras.chat.maxTexto;
  texto.placeholder = t('mundo.chat.escrever');
  texto.setAttribute('aria-label', t('mundo.chat.escrever'));
  const enviar = document.createElement('button');
  enviar.type = 'submit';
  enviar.className = 'botao-cabecalho';
  enviar.textContent = t('mundo.chat.enviar');
  form.append(canal, texto, enviar);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const msg = texto.value.trim();
    if (!msg) return;
    o.enviar({ a: 'chat', canal: canal.value as CanalDoChat, texto: msg });
    texto.value = '';
  });
  // Esc sai do campo e devolve as teclas ao jogo.
  texto.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') texto.blur();
  });

  const menuDoNome = (li: HTMLLIElement, nome: string, id?: string) => {
    const anterior = el.querySelector('.menu-chat');
    const aberto = anterior && li === mensagemSelecionada;
    anterior?.remove();
    if (aberto) return;
    mensagemSelecionada = li;
    const menu = linhaDeAcoes(
      ...(id ? contatos.atalhos({ nome, id }, true) : []),
      botao(t('mundo.chat.silenciar', { nome }), () => {
        silenciados.add(nome.toLowerCase());
        gravarSilenciados(silenciados);
        for (const x of log.querySelectorAll<HTMLLIElement>('li')) if (x.dataset.de === nome.toLowerCase()) x.remove();
        desenharGrupo();
      }, false, 'botao-cabecalho'),
      botao(t('mundo.chat.denunciar', { nome }), () => {
        o.enviar({ a: 'denunciar', nome, motivo: li.dataset.texto ?? '' });
        menu.remove();
      }, false, 'botao-cabecalho'),
    );
    menu.classList.add('menu-chat');
    menu.addEventListener('click', ev => {
      if (ev.target instanceof HTMLButtonElement) menu.remove();
    });
    // Os atalhos não cabem na altura do histórico de mensagens em modo paisagem.
    form.before(menu);
    menu.scrollIntoView({ block: 'nearest' });
  };
  let mensagemSelecionada: HTMLLIElement | null = null;

  const chat = (a: Aviso<'chat'>) => {
    if (a.canal === 'troca') {
      janelaTroca.chat(a);
      return;
    }
    if (silenciados.has(a.de.toLowerCase())) return;
    const li = document.createElement('li');
    li.dataset.canal = a.canal;
    li.dataset.de = a.de.toLowerCase();
    li.dataset.texto = a.texto;
    const rotulo = document.createElement('span');
    rotulo.className = 'canal-chat';
    rotulo.textContent = t(`mundo.chat.marca.${a.canal}` as ChaveTexto);
    li.append(rotulo);
    if (a.canal !== 'sistema') {
      const quem = botao(a.de, () => { menuDoNome(li, a.de, a.personagemId); }, false, 'nome-chat');
      li.append(quem);
    }
    const corpo = document.createElement('span');
    corpo.textContent = a.texto;
    li.append(corpo);
    log.append(li);
    while (log.children.length > regras.chat.historico) log.firstElementChild?.remove();
    if (el.dataset.fechado === '1' || !contatos.noChat()) {
      novas++;
      mostrarAberto(el.dataset.fechado === '0');
    }
    log.scrollTop = log.scrollHeight;
  };

  // O chat primeiro: na tela baixa do celular, o grupo é que fica na rolagem.
  el.append(recolher, contatos.abas, log, form, secaoGrupo, contatos.el);
  desenharGrupo();

  // O convite de grupo.
  const pConvite = painel(t('mundo.grupo.conviteTitulo'));
  const conviteGrupo = criarConviteHud(el);
  const convite = (a: Aviso<'convite'>) => {
    const aceitar = (fechar: () => void) => {
      o.enviar({ a: 'grupo', op: 'aceitar', grupo: a.grupo });
      fechar();
    };
    if (conviteGrupo.mostrar({
      texto: a.de + ' · ' + t('mundo.grupo.conviteTitulo'),
      rotulo: t('mundo.grupo.aceitar'),
      aceitar,
      duracaoMs: regras.grupo.conviteS * 1000,
    })) return;
    pConvite.mostrar((corpo, fechar) => {
      corpo.append(paragrafo(t('mundo.grupo.convite', { de: a.de })));
      corpo.append(
        linhaDeAcoes(
          botao(t('mundo.grupo.aceitar'), () => { aceitar(fechar); }),
          botao(t('mundo.grupo.ignorar'), fechar),
        ),
      );
    });
  };

  // A troca (D-205: a janela própria, em janela-troca.ts, com a cobrança e o chat da troca).
  const janelaTroca = criarJanelaTroca({ origem: el, ctx: o.ctx, eu, enviar: o.enviar, avisar: o.avisar, silenciados, gravarSilenciados: () => { gravarSilenciados(silenciados); } });
  function proporTroca(): void {
    const estado = o.estado();
    const meu = eu();
    if (!estado || !meu) return;
    const raio = regras.troca.raio;
    const perto = estado.entidades
      .filter((e) => e.id !== meu.id && !e.morto && e.controlador !== 'ia' && !e.invocacao)
      .map((e) => ({ e, d: Math.max(Math.abs(e.x - meu.x), Math.abs(e.y - meu.y)) }))
      .filter((x) => x.d <= raio)
      .sort((a, b) => a.d - b.d)[0];
    if (!perto) {
      o.avisar(t('mundo.troca.ninguem', { raio }));
      return;
    }
    o.enviar({ a: 'troca', op: 'propor', alvo: perto.e.id });
    o.avisar(t('mundo.troca.proposta', { nome: perto.e.nome }));
  }
  return {
    elemento: el,
    abrirAmigos: () => { contatos.abrir('amigos'); },
    receber: a => {
      if (a.tipo === 'conviteEnviado') { o.avisar(t('social.conviteParty', { nome: a.nome })); return; }
      contatos.receber(a);
      const opcao = canal.querySelector<HTMLOptionElement>('[value="guilda"]');
      if (opcao) opcao.hidden = !a.guilda;
      if (!a.guilda && canal.value === 'guilda') { texto.value = ''; canal.value = 'local'; }
      mostrarAberto(el.dataset.fechado === '0');
      desenharMembros();
    },
    chat,
    grupo: (a) => {
      if (a.id && !meuGrupo.id) conviteGrupo.fechar();
      const mudou = meuGrupo.id !== a.id || meuGrupo.codigo !== a.codigo || meuGrupo.membros.length !== a.membros.length;
      meuGrupo = a;
      if (mudou) { el.querySelector('.menu-chat')?.remove(); desenharGrupo(); contatos.desenhar(); }
      else desenharMembros();
    },
    convite,
    troca: (a) => { janelaTroca.troca(a); },
  };
}
