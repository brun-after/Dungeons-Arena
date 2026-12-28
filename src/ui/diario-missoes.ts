import { nomeDaReputacao } from '../mundo/reputacao';
// O diário das missões em andamento (04/12/2026). Abre de qualquer lugar do Mundo (a tecla do diário, J por
// padrão): pede à sala a lista das aceitas (`{ a: 'missao', op: 'listar' }`) e mostra cada uma com o tipo, o que
// falta, a barra de progresso, onde entregar e a recompensa. O progresso que chega pelos avisos `missao` redesenha
// o diário aberto. Entregar e abandonar seguem no quadro da vila.

import type { ContextoSimulacao } from '../core/contexto';
import type { ItemNaMochila } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo, MarcosDeClasse } from '../mundo/avisos';
import { destinoDaMissao, metaDa, type MissaoDoMundo } from '../mundo/missoes-mundo';
import { INTERVALO_KIT, kitDeClasse } from '../progression/kits-de-classe';
import type { Reino } from '../mundo/reino';
import { botao, comChave, painel, paragrafo } from './mundo-dialogos';
import './gestao-mundo.css';

type Aviso<T extends AvisoDoMundo['tipo']> = Extract<AvisoDoMundo, { tipo: T }>;

export interface OpcoesDoDiario {
  ctx: ContextoSimulacao;
  reino: Reino;
  enviar: (acao: AcaoDoMundo) => void;
  marcarMissao: (lugar: string, nome: string) => void;
  mochila: () => readonly ItemNaMochila[];
}

export interface DiarioDeMissoes {
  abrir(): void;
  aberto(): boolean;
  /** A resposta da sala; só desenha se o diário foi aberto. */
  missoes(a: Aviso<'missoes'>): void;
  /** O progresso de uma missão (o diário aberto se atualiza). */
  progresso(a: Aviso<'missao'>): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export function botaoDeDestino(o: Pick<OpcoesDoDiario, 'reino' | 'marcarMissao'>, m: MissaoDoMundo, fechar: () => void): HTMLButtonElement[] {
  const lugar = destinoDaMissao(o.reino, m);
  if (!lugar) return [];
  return [comChave(botao('Marcar no mapa', () => {
    fechar();
    o.marcarMissao(lugar, m.nome);
  }), `mapa-${m.id}`)];
}

/** A missão fixa é separada das aceitas. Quem já passou por vários marcos pode escolher o kit. */
export function mostrarResgates(corpo: HTMLElement, pistas: readonly import('../mundo/resgate-saque').Pista[] = [], aceitar?: (id: string) => void): void {
  for (const r of pistas) {
    const prazo = new Date(r.ate).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    corpo.append(el('h3', '', 'Recuperar o saque do acampamento'), paragrafo(r.texto),
      paragrafo(r.aceita ? 'Derrote o chefe até ' + prazo : 'Para recuperar tudo, aceite até ' + prazo + '. Depois, você terá 12 horas reais.'));
    if (!r.aceita && aceitar) corpo.append(botao('Aceitar resgate', () => { aceitar(r.id); }));
  }
}

export function mostrarMarcos(corpo: HTMLElement, o: Pick<OpcoesDoDiario, 'ctx' | 'enviar'>, a: MarcosDeClasse | undefined): void {
  if (!a) return;
  const classe = o.ctx.conteudo.classes.get(a.classe)?.nome ?? a.classe;
  const max = o.ctx.balance.xp.nivelMax;
  const disponiveis: number[] = [];
  for (let n = INTERVALO_KIT; n <= Math.min(max, a.nivel); n += INTERVALO_KIT) {
    if (!a.recebidos.includes(n)) disponiveis.unshift(n);
  }
  const proximo = (Math.floor(a.nivel / INTERVALO_KIT) + 1) * INTERVALO_KIT;
  const nivel = disponiveis[0] ?? Math.min(proximo, max);
  const kit = kitDeClasse(a.classe, nivel);
  if (!kit) return;
  const pronta = disponiveis.length > 0;
  const card = el('section', 'missao-andamento marco-classe' + (pronta ? ' completa' : ''));
  const topo = el('div', 'topo-missao');
  topo.append(el('strong', undefined, `Evolução de classe · ${classe}`), el('span', 'tipo-missao', 'Missão fixa'));
  card.append(topo);
  corpo.append(card);
  if (proximo > max && !pronta) {
    card.append(el('p', undefined, 'Todos os kits de classe foram resgatados.'));
    return;
  }
  if (proximo <= max) {
    const progresso = el('progress');
    progresso.max = INTERVALO_KIT;
    progresso.value = a.nivel % INTERVALO_KIT;
    progresso.setAttribute('aria-label', `Progresso até o nível ${proximo}`);
    card.append(el('p', undefined, `Nível ${a.nivel} · Próximo kit no nível ${proximo}`), progresso);
  }
  const detalhes = el('details', 'detalhes-missao');
  detalhes.append(el('summary', undefined, `${kit.nome} · Arma e armadura completa`));
  const pecas = el('ul');
  for (const id of kit.itens) pecas.append(el('li', undefined, o.ctx.conteudo.itens.get(id)?.nome ?? id));
  detalhes.append(pecas);
  card.append(detalhes);
  if (!pronta) return;
  const cabe = a.livres >= kit.itens.length;
  if (!cabe) card.append(el('p', undefined, `O kit precisa de ${kit.itens.length} espaços na mochila. Você tem ${a.livres} livres.`));
  const resgate = (n: number) => comChave(botao(`Resgatar kit de nível ${n}`, () => {
    o.enviar({ a: 'missao', op: 'resgatarKit', nivel: n });
  }, !cabe), `kit-${n}`);
  card.append(resgate(nivel));
  if (disponiveis.length > 1) {
    const anteriores = el('details', 'detalhes-missao');
    anteriores.append(el('summary', undefined, `Kits anteriores (${disponiveis.length - 1})`), ...disponiveis.slice(1).map(resgate));
    card.append(anteriores);
  }
}

function regioesDe(reino: Reino): Map<string, string> {
  const m = new Map<string, string>();
  for (const r of [reino, ...(reino.territorios ?? [])]) for (const x of r.regioes) m.set(x.id, x.nome);
  return m;
}

export function criarDiarioDeMissoes(o: OpcoesDoDiario): DiarioDeMissoes {
  const p = painel(t('diarioMissoes.titulo'), undefined, 'missoes');
  const base = new Map(o.reino.missoes.map((m) => [m.id, m]));
  const regioes = regioesDe(o.reino);
  const masmorras = new Map(o.reino.masmorras.map((x) => [x.id, x.nome]));
  const covis = new Map(o.reino.covis.map((x) => [x.id, x.nome]));
  const itens = o.ctx.conteudo.itens;
  let ultimo: Aviso<'missoes'> | null = null;

  const naMochila = (id: string) => o.mochila().reduce((n, i) => n + (i.itemId === id ? i.qtd : 0), 0);
  const nomeDoPreset = (id: string) => o.ctx.conteudo.presets.get(id)?.nome ?? id;

  const objetivo = (m: MissaoDoMundo): string => {
    const a = m.alvo;
    switch (a.tipo) {
      case 'cacar':
        return t(a.regiao ? 'diarioMissoes.alvo.cacarEm' : 'diarioMissoes.alvo.cacar', { qtd: a.qtd, alvo: nomeDoPreset(a.preset), regiao: a.regiao ? regioes.get(a.regiao) ?? a.regiao : '' });
      case 'entregar':
        return t('diarioMissoes.alvo.entregar', { qtd: a.qtd, item: itens.get(a.itemId)?.nome ?? a.itemId });
      case 'dimensao':
        return t('diarioMissoes.alvo.dimensao', { qtd: a.qtd, dimensao: o.ctx.conteudo.dimensoes.get(a.dimensao)?.nome ?? a.dimensao });
      case 'covil':
        return t('diarioMissoes.alvo.covil', { covil: covis.get(a.covil) ?? a.covil });
      case 'masmorra':
        return t('diarioMissoes.alvo.masmorra', { masmorra: masmorras.get(a.masmorra) ?? a.masmorra });
      case 'escoltar':
        return t('diarioMissoes.alvo.escoltar', { protegido: nomeDoPreset(a.protegido) });
    }
  };

  const ondeEntregar = (m: MissaoDoMundo): string => {
    if (m.alvo.tipo === 'entregar' && m.alvo.comprador) return t('diarioMissoes.entregarA', { onde: regioes.get(m.alvo.comprador) ?? m.alvo.comprador.replace(/^npc:/, '') });
    const vilas = m.vilas.map((v) => regioes.get(v) ?? v);
    return vilas.length ? t('diarioMissoes.entregarEm', { vilas: vilas.join(', ') }) : t('diarioMissoes.entregarQuadro');
  };

  const abertas = new Set<string>();
  const desenhar = () => {
    const a = ultimo;
    p.mostrar((corpo) => {
      if (!a) {
        corpo.append(paragrafo(t('diarioMissoes.carregando')));
        return;
      }
      mostrarResgates(corpo, a.resgates);
      mostrarMarcos(corpo, o, a.marcos);
      corpo.append(paragrafo(t('diarioMissoes.texto', { n: a.ativas.length, max: a.ativasMax })));
      if (a.ativas.length === 0) {
        if (!a.resgates?.length) corpo.append(paragrafo(t('diarioMissoes.nenhuma')));
        return;
      }
      const lista = el('ul', 'diario-missoes lista-itens');
      const prontas: HTMLElement[] = [];
      for (const ativa of a.ativas) {
        const m = ativa.contrato ?? base.get(ativa.id);
        if (!m) continue;
        const meta = metaDa(m);
        const feito = Math.min(meta, m.alvo.tipo === 'entregar' ? naMochila(m.alvo.itemId) : ativa.progresso);
        const amostraOk = !m.amostra || naMochila(m.amostra.itemId) >= m.amostra.qtd;
        const completa = feito >= meta && amostraOk;
        const li = el('li', `missao-andamento${completa ? ' completa' : ''}`);
        li.dataset.missao = m.id;
        const topo = el('div', 'topo-missao');
        topo.append(el('strong', undefined, m.nome), el('span', 'tipo-missao', t(`diarioMissoes.tipo.${m.alvo.tipo}` as ChaveTexto) + (ativa.contrato ? ` · ${t('diarioMissoes.contrato')}` : '')));
        const barra = el('div', 'barra-missao');
        barra.setAttribute('role', 'progressbar');
        barra.setAttribute('aria-valuemin', '0');
        barra.setAttribute('aria-valuemax', String(meta));
        barra.setAttribute('aria-valuenow', String(feito));
        barra.setAttribute('aria-label', m.nome);
        const preenchido = el('span');
        preenchido.style.width = `${String(Math.round((feito / meta) * 100))}%`;
        barra.append(preenchido);
        const rodape = el('div', 'rodape-missao');
        const detalhes = el('details','detalhes-missao');
        detalhes.open = abertas.has(m.id);
        detalhes.ontoggle = () => { if (!detalhes.isConnected) return; if (detalhes.open) abertas.add(m.id); else abertas.delete(m.id); };
        detalhes.append(el('summary',undefined,'Recompensa e detalhes'));
        rodape.append(
          el('span', undefined, completa ? t('diarioMissoes.pronta', { onde: ondeEntregar(m) }) : t('diarioMissoes.progresso', { feito, meta })),
          ...botaoDeDestino(o, m, () => { p.fechar(); }),
        );
        detalhes.append(
          el('span', undefined, t('diarioMissoes.recompensa', { ouro: m.recompensa.ouro, xp: m.recompensa.xp }) + (m.recompensa.itens.length ? ` · ${m.recompensa.itens.map((i) => itens.get(i)?.nome ?? i).join(', ')}` : '')),
        );
        li.append(topo, el('p', undefined, objetivo(m)));
        const reputacao = nomeDaReputacao(o.reino, m, ativa.regiao);
        if (reputacao) detalhes.append(el('p', 'detalhe-item', reputacao));
        if (m.texto) detalhes.append(el('p', 'detalhe-item', m.texto));
        if (m.amostra && !amostraOk) li.append(el('p', 'detalhe-item', t('diarioMissoes.amostra', { qtd: m.amostra.qtd, item: itens.get(m.amostra.itemId)?.nome ?? m.amostra.itemId })));
        if (!completa) detalhes.append(el('p', 'detalhe-item', ondeEntregar(m)));
        li.append(barra, rodape, detalhes);
        if (completa) prontas.push(li);
        else lista.append(li);
      }
      if (prontas.length) {
        lista.prepend(...prontas);
        corpo.append(paragrafo(prontas.length === 1 ? '1 missão pronta para entregar' : String(prontas.length) + ' missões prontas para entregar'));
      }
      corpo.append(lista);
    });
  };

  return {
    aberto: () => p.aberto(),
    abrir: () => {
      if (p.aberto()) { p.fechar(); return; }
      ultimo = null;
      desenhar();
      o.enviar({ a: 'missao', op: 'listar' });
    },
    missoes: (a) => {
      // A resposta da sala pode chegar depois que o jogador já fechou a Jornada.
      if (!p.aberto()) return;
      ultimo = a;
      desenhar();
    },
    progresso: (a) => {
      if (!ultimo || !p.aberto()) return;
      ultimo = { ...ultimo, ativas: ultimo.ativas.map((x) => (x.id === a.id ? { ...x, progresso: a.progresso } : x)) };
      desenhar();
    },
  };
}
