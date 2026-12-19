import { acao, progresso } from './menu-acessivel';
import type { VerGolpe } from './treino/janela';
// Aba "Diário" da mochila (marco 18, 17/10/2026, D-070). Mostra o que o personagem já descobriu — reações, combos,
// ressonâncias, marcos de nível, fusões, variações de item, conjuntos, regras de buff, missões, origens raras e eventos
// de fase — e o que falta como silhueta ("???", com o tipo à vista). As missões aparecem com a contagem. Um rumor
// (meia pista) muda a cada abertura. Só lê o estado.
// Marco 26 (26/10/2026, D-111): cada descoberta vira um cartão com "Como" (as habilidades, condições ou peças) e
// "Efeito" (ui/diario-detalhes.ts); o combo diz se está na sua barra, e a silhueta do combo, quantas habilidades tem.

import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { entradasDoDiario, TIPOS_DE_ENTRADA, type EntradaDoDiario, type TipoDeEntrada } from '../progression/diario';
import { descreverEntrada } from './diario-detalhes';
import { desenharMonstruario } from './mochila-monstruario';

export { descreverEntrada } from './diario-detalhes';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/** Quantos rumores existem no dicionário (`rumor.1` … `rumor.N`). */
const RUMORES = 12;
const PISTAS_DE_RESSONANCIA = 3;

export function desenharDiario(corpo: HTMLElement, j: Entidade, ctx: ContextoSimulacao, secao: 'diario' | 'desafios' | 'monstruario', ver: VerGolpe, objetivo: string, fixar: (id: string) => void): void {
  if (secao === 'monstruario') { desenharMonstruario(corpo, j, ctx, ver); return; }
  const bolsa = j.bolsa;
  if (!bolsa) return;
  if (secao === 'desafios') {
    corpo.append(el('h3', 'subtitulo-modal', 'Desafios do personagem'));
    const missoes = el('ul', 'lista-itens');
    const completas = el('details', 'grupo-diario');
    completas.append(el('summary', undefined, 'Concluídas'));
    const feitas = el('ul', 'lista-itens');
    for (const m of ctx.conteudo.missoes.values()) {
      const li = el('li', 'linha-item missao');
      li.dataset.missao = m.id;
      const feita = bolsa.missoesConcluidas.includes(m.id);
      const n = Math.min(m.meta, progresso(j,m.id));
      const textos = el('div', 'textos-item');
      textos.append(el('strong', 'nome-item', m.nome), el('span', 'detalhe-item', m.texto));
      const medidor = el('progress');
      medidor.max = m.meta;
      medidor.value = feita ? m.meta : n;
      medidor.setAttribute('aria-label', m.nome);
      textos.append(medidor);
      li.append(textos, el('span', feita ? 'estado-missao feita' : 'estado-missao', feita ? t('diario.concluida') : String(n) + '/' + String(m.meta)));
      const ativo = objetivo === m.id;
      if (!feita || ativo) li.append(acao(ativo ? 'Desafixar' : 'Fixar no início','fixar-' + m.id,() => { fixar(ativo ? '' : m.id); },ativo));
      if (ativo) missoes.prepend(li);
      else (feita ? feitas : missoes).append(li);
    }
    if (missoes.childElementCount) corpo.append(missoes);
    else corpo.append(el('p','detalhe-item','Todos os desafios foram concluídos.'));
    completas.append(feitas);
    if (feitas.childElementCount) corpo.append(completas);
    return;
  }
  const todas = entradasDoDiario(ctx).filter(e => e.tipo !== 'missao');
  const vistas = new Set(bolsa.diario);
  const n = todas.filter(e => vistas.has(e.id)).length;
  const total = el('p', 'linha-pontos', t('diario.contagem', { n, total: todas.length }));
  total.dataset.descobertas = String(n);
  corpo.append(total);
  const rumor = el('p', 'rumor', t(`rumor.${1 + (Math.floor(Date.now() / 60_000) % RUMORES)}` as ChaveTexto));
  corpo.append(rumor);

  // As entradas por tipo, cada grupo dobrável; o que falta é silhueta.
  const porTipo = new Map<TipoDeEntrada, EntradaDoDiario[]>();
  for (const e of todas) porTipo.set(e.tipo, [...(porTipo.get(e.tipo) ?? []), e]);
  for (const tipo of TIPOS_DE_ENTRADA) {
    const lista = porTipo.get(tipo) ?? [];
    if (lista.length === 0 || tipo === 'criatura') continue;
    const vistasDoTipo = lista.filter((e) => vistas.has(e.id));
    const grupo = el('details', 'grupo-diario');
    grupo.dataset.tipo = tipo;
    const resumo = el('summary', undefined, t('diario.grupo', { tipo: t(`diario.tipo.${tipo}` as ChaveTexto), n: vistasDoTipo.length, total: lista.length }));
    grupo.append(resumo);
    const ul = el('ul', 'entradas-diario');
    // D-173 (14/11/2026): as ressonâncias ficam escondidas; o diário mostra as vistas e só três pistas por vez.
    const eixosComPista = new Set<string>();
    for (const e of lista) {
      if (tipo === 'ressonancia' && !vistas.has(e.id)) {
        // Uma pista por eixo, para as três apontarem caminhos diferentes.
        const eixo = ctx.conteudo.ressonancias.get(e.id.slice(12))?.eixo ?? '';
        if (eixosComPista.has(eixo) || eixosComPista.size >= PISTAS_DE_RESSONANCIA) continue;
        eixosComPista.add(eixo);
      }
      const li = el('li', vistas.has(e.id) ? 'entrada-diario vista' : 'entrada-diario silhueta');
      if (vistas.has(e.id)) {
        const d = descreverEntrada(ctx, e.id);
        const titulo = el('strong', undefined, d.nome);
        const combo = tipo === 'combo' ? ctx.conteudo.combos.get(e.id.slice(6)) : undefined;
        if (combo && combo.sequencia.every((id) => bolsa.barra.includes(id))) titulo.append(' ', el('span', 'marca-barra', t('diario.naBarra')));
        li.append(titulo);
        if (d.como.length > 0) li.append(el('span', 'linha-diario', `${t('diario.como')}: ${d.como.join(' · ')}`));
        if (d.efeito) li.append(el('span', 'linha-diario', `${t('diario.efeito')}: ${d.efeito}`));
        li.dataset.entrada = e.id;
      } else {
        const combo = tipo === 'combo' ? ctx.conteudo.combos.get(e.id.slice(6)) : undefined;
        const res = tipo === 'ressonancia' ? ctx.conteudo.ressonancias.get(e.id.slice(12)) : undefined;
        const pista = res ? t('diario.pistaRessonancia', { eixo: t(`eixo.${res.eixo}` as ChaveTexto) }) : '???';
        li.append(el('strong', undefined, combo ? t('diario.silhuetaCombo', { n: combo.sequencia.length }) : pista));
      }
      ul.append(li);
    }
    grupo.append(ul);
    corpo.append(grupo);
  }
}
