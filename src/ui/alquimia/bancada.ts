import { caderno } from './publicacoes';
// Marco 50 (21/11/2026, D-196): a aba Alquimia, a bancada de transmutação. As skills que podem entrar numa fórmula
// aparecem como orbes na cor do elemento, com a compreensão em volta. Arrastar um orbe até um vértice (núcleo,
// forma, eco) o põe ali; tocar põe no próximo livre. As runas e o material vêm da mochila e vão para os encaixes do
// anel. O círculo reage à mistura, a prévia compara a magia nova com as partes, e "Transmutar" emite `fundir` (a
// simulação confere tudo de novo). Só lê o estado e emite comandos.

import { resolverHabilidade } from '../../combat/compilar-habilidade';
import { ehFusao, MAX_MATERIAIS_FUSAO } from '../../combat/fusao/receita';
import type { Comando } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade, ItemNaMochila } from '../../entities/entidade';
import { t, type ChaveTexto } from '../../i18n';
import { chanceDeFusao, compreensaoDe, elementoDaRuna, fundivel, ID_RUNA_CURINGA, ID_RUNA_TRANSMUTACAO } from '../../progression/alquimia';
import { iconeDoItem } from '../icones';
import { gravura } from '../gravuras/icone';
import { tornarAlvo, tornarArrastavel } from './arrastar';
import { conferirBancada, misturaProvisoria, partesDa, type EstadoBancada } from './bancada-estado';
import { desenharCaderno } from './caderno';
import { ANGULOS_DOS_VERTICES, criarCirculo, type TomDoCirculo } from './circulo';
import { desenharPrevia } from './previa';
import './bancada.css';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function botao(texto: string, chave: string, aoClicar: () => void, classe = 'botao-cabecalho'): HTMLButtonElement {
  const b = el('button', classe, texto);
  b.type = 'button';
  b.dataset.chave = chave;
  b.addEventListener('click', aoClicar);
  return b;
}

const TAMANHO_CIRCULO = 280;

/** Põe a skill num vértice (ou no próximo livre); se ela já estava noutro, sai de lá. */
function colocar(b: EstadoBancada, id: string, vertice?: number): void {
  b.vertices = b.vertices.map((v) => (v === id ? null : v));
  const alvo = vertice ?? b.vertices.findIndex((v) => v === null);
  b.vertices[alvo >= 0 ? alvo : b.vertices.length - 1] = id;
}

export function desenharAlquimia(corpo: HTMLElement, j: Entidade, ctx: ContextoSimulacao, emitir: (cmd: Comando) => void, b: EstadoBancada, redesenhar: () => void): void {
  const bolsa = j.bolsa;
  if (!bolsa) return;
  const { heranca, nRunas, repetir, runa, pedido, montagem } = conferirBancada(ctx, bolsa, b);
  corpo.append(el('h3', 'subtitulo-modal', t('alquimia.titulo')));
  corpo.append(el('p', 'detalhe-item', t('alquimia.intro')));
  if (bolsa.estudo) corpo.append(el('p', 'detalhe-item aviso-alquimia', t('alquimia.estudoEmCurso')));

  caderno(corpo, bolsa, ctx, b, emitir, redesenhar);
  const provisoria = misturaProvisoria(ctx, bolsa, b);
  const motivo = typeof montagem === 'string' ? montagem : bolsa.estudo && montagem ? 'estudando' : null;
  const m = provisoria?.mistura;
  const tom: TomDoCirculo = !m ? (partesDa(b).length ? 'neutro' : 'vazio') : m.ressonante ? 'ressonante' : m.instaveis > 0 ? 'instavel' : 'neutro';
  const corDe = (id: string | null) => {
    const el2 = id ? resolverHabilidade(ctx, id)?.elemento : null;
    return el2 ? ctx.conteudo.elementos.get(el2)?.cor ?? '#d8d0e8' : id ? '#d8d0e8' : null;
  };

  const mesa = el('div', 'bancada-alquimia');
  mesa.dataset.tom = tom;

  // O grimório: os orbes das skills que podem entrar numa fórmula.
  const grimorio = el('section', 'grimorio-alquimia');
  grimorio.append(el('h4', 'subtitulo-modal', t('alquimia.grimorio')));
  const orbes = el('div', 'orbes-alquimia');
  const fundiveis = bolsa.conhecidas.filter((c) => !bolsa.feridas?.[c.id] && fundivel(ctx, c.id));
  for (const c of fundiveis) {
    const h = resolverHabilidade(ctx, c.id);
    if (!h) continue;
    const pct = compreensaoDe(bolsa, c.id);
    const orbe = el('button', `orbe-skill${b.vertices.includes(c.id) ? ' na-bancada' : ''}${ehFusao(c.id) ? ' orbe-fusao' : ''}`);
    orbe.type = 'button';
    orbe.dataset.chave = `orbe-${c.id}`;
    orbe.dataset.habilidade = c.id;
    orbe.style.setProperty('--cor-elemento', corDe(c.id) ?? '#d8d0e8');
    orbe.style.setProperty('--compreensao', `${String(pct)}%`);
    orbe.title = t('alquimia.orbe', { nome: h.nome, pct });
    orbe.append(gravura(h), el('span', 'nome-orbe', h.nome));
    tornarArrastavel(orbe, {
      tipo: 'skill',
      aoTocar: () => { colocar(b, c.id); redesenhar(); },
      aoSoltar: (alvo) => { colocar(b, c.id, Number(alvo.dataset.vertice)); redesenhar(); },
    });
    orbes.append(orbe);
  }
  if (fundiveis.length === 0) orbes.append(el('p', 'detalhe-item', t('alquimia.semSkills')));
  grimorio.append(orbes);

  // O círculo: o canvas vivo e, por cima, os três vértices e os encaixes do anel.
  const roda = el('section', 'roda-alquimia');
  const palco = el('div', 'palco-circulo');
  palco.style.setProperty('--tamanho', `${String(TAMANHO_CIRCULO)}px`);
  const ocupados = heranca.runas.length + b.runas.length + heranca.materiais.length + b.materiais.length + (runa ? 1 : 0);
  const circulo = criarCirculo(TAMANHO_CIRCULO, () => ({ vertices: b.vertices.map(corDe), tom, ocupados }));
  palco.append(circulo.elemento);
  b.vertices.forEach((id, i) => {
    const ang = ANGULOS_DOS_VERTICES[i] ?? 0;
    const v = el('button', `vertice-alquimia${id ? ' ocupado' : ''}`);
    v.type = 'button';
    v.dataset.chave = `vertice-${String(i)}`;
    v.dataset.vertice = String(i);
    v.style.left = `${String(50 + Math.cos(ang) * 36)}%`;
    v.style.top = `${String(50 + Math.sin(ang) * 36)}%`;
    tornarAlvo(v, `vertice-${String(i)}`, ['skill']);
    const nomeVertice = t(`alquimia.vertice.${String(i)}` as ChaveTexto);
    const h = id ? resolverHabilidade(ctx, id) : undefined;
    v.title = `${nomeVertice}: ${t(`alquimia.vertice.dica.${String(i)}` as ChaveTexto)}`;
    v.setAttribute('aria-label', h ? t('alquimia.tirar', { nome: h.nome }) : t('alquimia.verticeVazio', { vertice: nomeVertice }));
    if (h) {
      v.style.setProperty('--cor-elemento', corDe(id) ?? '#d8d0e8');
      v.append(gravura(h));
    }
    v.append(el('span', 'rotulo-vertice', nomeVertice));
    v.addEventListener('click', () => {
      if (!id) return;
      b.vertices[i] = null;
      redesenhar();
    });
    palco.append(v);
  });
  roda.append(palco);

  // 22/12/2026. Os encaixes herdados são fixos. A runa de repetição é independente dos elementais.
  const encaixes = el('div', 'encaixes-alquimia');
  const grupo = (tipo: 'material' | 'runa', rotulo: string, lista: string[], herdados: string[], capacidade: number) => {
    const caixa = el('div', 'grupo-encaixe');
    caixa.append(el('span', 'rotulo-encaixe', rotulo));
    for (let i = 0; i < Math.max(capacidade, herdados.length); i++) {
      const indice = i - herdados.length;
      const herdado = herdados[i];
      const itemId = herdado ?? bolsa.mochila.find(item => item.invId === lista[indice])?.itemId;
      const def = itemId && ctx.conteudo.itens.get(itemId);
      const e = el('button', `encaixe-alquimia${def ? ' ocupado' : ''}`);
      e.type = 'button';
      e.dataset.chave = `encaixe-${tipo}-${String(i)}`;
      if (def) {
        e.append(iconeDoItem(def), el('span', 'detalhe-item', def.nome));
      } else e.append(el('span', 'detalhe-item', t('alquimia.encaixeVazio')));
      if (herdado) {
        e.classList.add('herdado');
        e.disabled = true;
        e.append(el('span', 'marca-herdado', t('alquimia.herdado')));
      } else {
        e.dataset.indice = String(indice);
        tornarAlvo(e, e.dataset.chave, [tipo]);
        if (def) {
          e.title = t('alquimia.tirar', { nome: def.nome });
          e.setAttribute('aria-label', e.title);
          e.addEventListener('click', () => { lista.splice(indice, 1); redesenhar(); });
        } else {
          e.setAttribute('aria-label', t('alquimia.encaixeLivre', { rotulo, n: i + 1 }));
        }
      }
      caixa.append(e);
    }
    return caixa;
  };
  encaixes.append(
    grupo('material', t('alquimia.materiais', { n: heranca.materiais.length + b.materiais.length, total: MAX_MATERIAIS_FUSAO }), b.materiais, heranca.materiais, MAX_MATERIAIS_FUSAO),
    grupo('runa', t('alquimia.runas', { n: nRunas, s: nRunas > 1 ? 's' : '' }), b.runas, heranca.runas.map(id => 'runa_' + id), nRunas),
  );
  if (repetir) {
    const extra = el('div', 'encaixe-transmutacao');
    extra.append(iconeDoItem(ctx.conteudo.itens.get(ID_RUNA_TRANSMUTACAO), ID_RUNA_TRANSMUTACAO), el('span', runa ? 'linha-ressonante' : 'motivo-fusao',
      runa ? t('alquimia.runaAutomatica', { qtd: runa.qtd }) : t('habilidades.motivo.fusao_transmutacao')));
    encaixes.append(extra);
  }
  roda.append(encaixes);

  // Os botões.
  const acoes = el('div', 'acoes-alquimia');
  acoes.append(botao(t('alquimia.esvaziar'), 'esvaziar-circulo', () => {
    b.vertices = [null, null, null];
    b.runas = [];
    b.materiais = [];
    redesenhar();
  }));
  const pode = !!provisoria && montagem !== null && typeof montagem !== 'string' && !bolsa.estudo;
  const transmutar = botao(t('alquimia.transmutar'), 'transmutar', () => {
    if (!pode) return;
    if (transmutar.dataset.confirmar !== 'sim') {
      transmutar.dataset.confirmar = 'sim';
      transmutar.textContent = t('alquimia.confirmar');
      const cancelar = botao(t('alquimia.cancelar'), 'cancelar-mistura', () => {
        delete transmutar.dataset.confirmar;
        transmutar.textContent = t('alquimia.transmutar');
        cancelar.remove();
        transmutar.focus();
      }, 'botao-cabecalho');
      acoes.append(cancelar);
      return;
    }
    circulo.transmutar();
    transmutar.disabled = true;
    transmutar.textContent = t('alquimia.transmutando');
    // O pedido é uma cópia. Alterações na bancada durante o clarão não mudam a tentativa confirmada.
    setTimeout(() => { emitir(pedido); }, 700);
  }, 'botao-cabecalho botao-transmutar');
  const podeTransmutar = ctx.modo.comandosDeRede.includes('fundir');
  transmutar.disabled = !podeTransmutar || !pode;
  if (motivo) transmutar.title = t(`habilidades.motivo.${motivo}` as ChaveTexto);
  if (pode) {
    const pct = chanceDeFusao(bolsa, pedido.partes, j.atributos.inteligencia);
    acoes.append(el('span', 'detalhe-item', t('alquimia.chance', { pct: Math.floor(pct * 10) / 10 })));
    if (podeTransmutar) {
      acoes.append(el('span', 'detalhe-item', t('alquimia.sucesso')));
      if (pct < 100) acoes.append(el('strong', 'aviso-ferida', t('alquimia.risco')));
    }
  }
  acoes.append(transmutar);
  roda.append(acoes);

  mesa.append(grimorio, roda, desenharPrevia(ctx, j, provisoria, motivo));
  corpo.append(mesa);

  // A bandeja: as runas elementais e os materiais alquímicos da mochila.
  const bandeja = el('section', 'bandeja-alquimia');
  const ehRuna = (i: ItemNaMochila) => i.itemId === ID_RUNA_CURINGA || elementoDaRuna(i.itemId) !== null;
  const runas = bolsa.mochila.filter(ehRuna);
  const materiais = bolsa.mochila.filter((i) => ctx.conteudo.alquimia.materiais.has(i.itemId));
  const peca = (i: ItemNaMochila, tipo: 'runa' | 'material') => {
    const def = ctx.conteudo.itens.get(i.itemId);
    const lista = tipo === 'runa' ? b.runas : b.materiais;
    const vagas = tipo === 'runa' ? nRunas - heranca.runas.length : MAX_MATERIAIS_FUSAO - heranca.materiais.length;
    const usadas = lista.filter(x => x === i.invId).length;
    const p = el('button', `peca-alquimia peca-${tipo}${usadas >= i.qtd ? ' usada' : ''}`);
    p.type = 'button';
    p.dataset.chave = `peca-${i.invId}`;
    const elemento = elementoDaRuna(i.itemId);
    const cor = elemento ? ctx.conteudo.elementos.get(elemento)?.cor : undefined;
    if (cor) p.style.setProperty('--cor-elemento', cor);
    p.append(iconeDoItem(def, i.itemId), el('span', 'detalhe-item', `${def?.nome ?? i.itemId} ×${String(i.qtd - usadas)}`));
    p.disabled = usadas >= i.qtd || vagas <= 0;
    const texto = tipo === 'material' ? ctx.conteudo.alquimia.materiais.get(i.itemId)?.texto : def?.descricao;
    if (texto) p.title = texto;
    const por = (alvo?: HTMLElement) => {
      if (p.disabled) return;
      const indice = alvo ? Number(alvo.dataset.indice) : lista.length;
      lista[Math.min(indice, lista.length, vagas - 1)] = i.invId;
      redesenhar();
    };
    tornarArrastavel(p, { tipo, aoTocar: por, aoSoltar: por });
    return p;
  };
  const linhaRunas = el('div', 'linha-bandeja');
  linhaRunas.append(el('h4', 'subtitulo-modal', t('runa.bandeja')));
  if (runas.length) for (const i of runas) linhaRunas.append(peca(i, 'runa'));
  else linhaRunas.append(el('p', 'detalhe-item', t('alquimia.semRunas')));
  const linhaMateriais = el('div', 'linha-bandeja');
  linhaMateriais.append(el('h4', 'subtitulo-modal', t('alquimia.bandejaMateriais')));
  if (materiais.length) for (const i of materiais) linhaMateriais.append(peca(i, 'material'));
  else linhaMateriais.append(el('p', 'detalhe-item', t('alquimia.semMateriais')));
  bandeja.append(linhaRunas, linhaMateriais);
  grimorio.append(bandeja);
  corpo.append(desenharCaderno(ctx, j, emitir));
}
