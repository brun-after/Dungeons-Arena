import type { Comando } from '../core/comandos';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Entidade } from '../entities/entidade';
import { atacado, forjaPortatil, type Oficio } from '../progression/bancadas';
import { emCombate } from '../progression/buffs';
import type { Modal } from './modal';
import type { OpcoesMochila } from './mochila';
import { bigorna } from './forja/bigorna';
import { desenharMesaDaForja, mesaVazia } from './forja/mesa';
import { receitasDaForja } from './forja/receitas';
import { elemento as el } from './menu-acessivel';
import { t } from '../i18n';
import './oficina.css';

const titulos = { Magias: 'Transmutação', Forja: 'Ferraria', Poções: 'Alquimia' };

export function oficina(o: OpcoesMochila, modal: Modal, emitir: (c: Comando) => void, redesenhar: () => void) {
  const { dialogo, corpo } = modal;
  const mesa = mesaVazia(), selecao = { aberta: true, base: '' };
  const posicoes = new Map<Oficio, number[]>();
  const paineis = () => [corpo, ...corpo.querySelectorAll<HTMLElement>('.conteudo-modal,.orbes-alquimia')];
  const palco = el('figure', 'oficina');
  const tela = el('canvas');
  const legenda = el('figcaption');
  palco.append(tela, legenda);
  const receitas = el('details','apoio-menu');
  let atual: Oficio | null = null, geracao = 0, hp = 0, entrou = false;
  let pronta = false, perigo = false;
  let encerrar: (() => void) | undefined;
  let desenho = { vertices: [] as string[], runas: [] as boolean[] };

  function trocar(oficio: Oficio | null, j?: Entidade) {
    if (oficio === atual) return;
    if (atual) posicoes.set(atual, paineis().map(p => p.scrollTop));
    geracao++;
    encerrar?.();
    encerrar = undefined;
    mesa.cena?.cancelar();
    palco.remove();
    atual = oficio;
    if (o.ctx.modo.comandosDeRede.includes('bancada')) emitir({ t: 'bancada', oficio });
    if (!oficio || !j?.bolsa) {
      delete dialogo.dataset.oficio;
      return;
    }
    hp = j.hp;
    pronta = perigo = false;
    entrou = true;
    dialogo.dataset.oficio = oficio;
    dialogo.classList.toggle('oficina-quieta', o.reduzido());
    legenda.textContent = titulos[oficio];
    tela.width = 1;
    tela.setAttribute('aria-label', titulos[oficio] + ' · ' + j.nome);
    dialogo.insertBefore(palco, corpo);
    const id = geracao;
    const modelo = o.ctx.conteudo.classes.get(j.bolsa.classeId)?.modelo ?? 'aventureiro';
    void import('../render/oficina/retrato').then(async mod => {
      if (geracao !== id) return;
      const fim = await mod.retratoOficina(tela, oficio, modelo, j.aparencia, o.reduzido, () => desenho);
      if (geracao !== id) fim();
      else encerrar = fim;
    }).catch(() => {
      if (geracao === id) legenda.textContent = titulos[oficio] + ' · Prévia 3D indisponível';
    });
  }

  // Um comando ainda no clarão ou na têmpera pertence apenas àquela abertura.
  function enviar() {
    const id = geracao;
    return (cmd: Comando) => { if (geracao === id && modal.aberto()) emitir(cmd); };
  }
  function impacto(ev: EventoSimulacao) {
    const j = o.jogador();
    if (atual && j && atacado(ev, j.id)) modal.fechar();
  }
  const cancelar = [
    o.bus?.on('impacto', impacto), o.bus?.on('efeitoResultado', impacto), o.bus?.on('esquivou', impacto),
    o.bus?.on('itemRecusado', e => {
      if (atual !== 'Forja' || e.id !== o.jogador()?.id) return;
      const msg = corpo.querySelector('.resultado-alquimia');
      if (msg) msg.textContent = t(`item.${e.motivo}` as const);
    }),
  ];
  return {
    trocar, enviar,
    sair: () => { if (atual) { trocar(null); corpo.replaceChildren(); } },
    destruir() { cancelar.forEach(f => f?.()); trocar(null); },
    atualizar() {
      if (!atual) return;
      const j = o.jogador();
      if (!j || j.hp < hp || j.hp <= 0) { modal.fechar(); return; }
      hp = j.hp;
      const s = o.estado?.();
      if (atual !== 'Forja' || !s) return;
      const ativa = forjaPortatil(j);
      const combate = ativa && emCombate(s, o.ctx, j);
      if (pronta !== ativa || perigo !== combate) {
        pronta = ativa;
        perigo = combate;
        redesenhar();
      }
    },
    restaurar() {
      if (!atual || !entrou) return;
      entrou = false;
      const pos = posicoes.get(atual);
      paineis().forEach((p, i) => { p.scrollTop = pos?.[i] ?? 0; });
    },
    pergaminho(pai: HTMLElement) {
      desenho = {
        vertices: [...pai.querySelectorAll<HTMLElement>('.vertice-alquimia')].map(e => e.style.getPropertyValue('--cor-elemento')),
        runas: [...pai.querySelectorAll('[data-chave^="encaixe-runa-"]')].map(e => e.classList.contains('ocupado')),
      };
    },
    forjar(pai: HTMLElement, j: Entidade) {
      const s = o.estado?.();
      if (!s || !j.bolsa) return;
      if (perigo) pai.append(el('p', 'aviso-alquimia', t('item.preparo_em_combate')));
      const enviarMetal = enviar();
      bigorna(pai, j.bolsa, o.ctx, enviarMetal, selecao, null);
      receitas.replaceChildren(el('summary', '', 'Receitas de ferraria'));
      receitasDaForja(receitas, s, o.ctx, j, enviarMetal);
      pai.append(receitas);
      desenharMesaDaForja(pai, s, o.ctx, j, enviarMetal, mesa, redesenhar);
    },
  };
}
