import { elementoDoEstado } from '../combat/estado-do-golpe';
import { GRAUS, type Habilidade } from '../combat/habilidades';
import type { ContextoSimulacao } from '../core/contexto';
import { t } from '../i18n';
import { nomeDoEfeito, nomeDoElemento } from './descrever';
import type { EstadoDoOrganizador } from './grimorio-pastas';
import { acao, elemento } from './menu-acessivel';
import type { ResumoHabilidade } from './resumo-habilidade';

export type FiltrosHabilidades = Partial<Record<'elemento' | 'alvo' | 'grau' | 'rank' | 'efeito' | 'alcance', string>>;

function normalizar(texto: string) {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function termosDaBusca(busca: string) {
  return normalizar(busca).replace(/\b(?:rank|grau)\s*([abs]|\d+)\b/g, 'rank-$1')
    .split(/[\s,+]+/).filter(t => t && !['em', 'de', 'com', 'e'].includes(t));
}

// A névoa aplica veneno mesmo sem elemento próprio. Campos de outros elementos
// podem reutilizar o mesmo mecanismo com um estado interno no lugar do veneno.
export function indexarHabilidade(ctx: ContextoSimulacao, h: Habilidade, dados: ResumoHabilidade, rank?: number) {
  const elementos = new Set<string>();
  if (h.elemento) elementos.add(nomeDoElemento(h.elemento));
  for (const el of h.elementosFusao ?? []) elementos.add(el === 'fisico' ? 'Físico' : nomeDoElemento(el));
  const efeitos = new Set<string>();
  for (const efeito of [...h.efeitos, ...h.estouro?.efeitos ?? []]) {
    for (let e: typeof efeito | null = efeito; e; e = e.interno) {
      if (e.tipo === 'campo_veneno' && e.interno) continue;
      efeitos.add(nomeDoEfeito(e.tipo));
      const el = e.tipo === 'campo_veneno' ? 'veneno' : elementoDoEstado(ctx, e.tipo);
      if (el) elementos.add(nomeDoElemento(el));
    }
  }
  const texto = normalizar([h.nome, ...elementos, ...efeitos, dados.alvo, 'rank-' + h.grau,
    rank ? 'rank-' + String(rank) : 'a aprender', h.passiva ? 'passiva' : 'ativa',
    h.formulaCura ? 'cura' : '', dados.dano.startsWith('Dano') ? 'dano' : ''].join(' '));
  return { elementos, efeitos, texto, alvo: dados.alvo, alcance: dados.alcance, grau: h.grau, rank: rank ? String(rank) : '' };
}

type Indice = ReturnType<typeof indexarHabilidade>;
export function corresponde(h: Indice, termos: string[], f: FiltrosHabilidades): boolean {
  return (!f.elemento || h.elementos.has(f.elemento)) && (!f.efeito || h.efeitos.has(f.efeito))
    && (!f.alvo || h.alvo === f.alvo) && (!f.grau || h.grau === f.grau)
    && (!f.rank || h.rank === f.rank) && (!f.alcance || h.alcance >= Number(f.alcance))
    && termos.every(t => t.startsWith('rank-') ? h.texto.split(' ').includes(t) : h.texto.includes(t));
}

export type CartasDoFiltro = Map<HTMLLIElement, Indice>;

// Mantém o foco, as cartas abertas e a posição das pastas ao digitar.
export function montarFiltros(corpo: HTMLElement, estado: EstadoDoOrganizador, cartas: CartasDoFiltro, rankMax: number) {
  let filtros = estado.filtros ??= {};
  const painel = elemento('section', 'filtros-habilidades');
  painel.setAttribute('aria-label', 'Buscar e filtrar habilidades');
  const linha = elemento('div', 'busca-habilidades');
  const busca = elemento('input');
  busca.type = 'search';
  busca.placeholder = 'Nome ou características';
  busca.setAttribute('aria-label', t('grimorio.buscar'));
  busca.dataset.chave = 'grimorio-busca';
  busca.value = estado.busca;
  busca.oninput = () => { estado.busca = busca.value; atualizar(); };
  const opcoes = elemento('div', 'criterios-habilidades');
  opcoes.hidden = !estado.mostrarFiltros;
  const abrir = acao('Filtros', 'grimorio-filtros', () => {
    opcoes.hidden = !opcoes.hidden;
    estado.mostrarFiltros = !opcoes.hidden;
    abrir.setAttribute('aria-expanded', String(!opcoes.hidden));
  });
  abrir.setAttribute('aria-expanded', String(!opcoes.hidden));
  const limpar = acao('Limpar', 'grimorio-limpar', () => {
    busca.value = estado.busca = '';
    for (const s of opcoes.querySelectorAll('select')) s.value = '';
    filtros = estado.filtros = {};
    atualizar();
    busca.focus();
  });
  const status = elemento('span', 'resultado-habilidades');
  status.setAttribute('role', 'status');
  linha.append(busca, abrir, limpar);
  painel.append(linha, opcoes, status);

  const lista = [...cartas.values()];
  const unicos = (valores: string[]) => [...new Set(valores)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  function adicionar(chave: keyof FiltrosHabilidades, titulo: string, valores: readonly string[]) {
    const label = elemento('label', '', titulo);
    const select = elemento('select');
    select.dataset.chave = 'filtro-' + chave;
    const atual = filtros[chave] ?? '';
    for (const v of new Set(['', ...valores, atual])) {
      const op = elemento('option', '', v || 'Qualquer');
      op.value = v;
      op.selected = v === atual;
      select.append(op);
    }
    select.onchange = () => { filtros[chave] = select.value; atualizar(); };
    label.append(select);
    opcoes.append(label);
  }
  adicionar('elemento', 'Elemento', unicos(lista.flatMap(h => [...h.elementos])));
  adicionar('alvo', 'Alvo', unicos(lista.map(h => h.alvo)));
  adicionar('grau', 'Rank (letra)', GRAUS);
  adicionar('rank', 'Rank atual', Array.from({ length: rankMax }, (_, i) => String(i + 1)));
  adicionar('efeito', 'Efeito', unicos(lista.flatMap(h => [...h.efeitos])));
  adicionar('alcance', 'Alcance mínimo', [...new Set(lista.map(h => h.alcance))].filter(n => n > 0).sort((a, b) => a - b).map(String));

  const ferramentas = [...corpo.querySelectorAll<HTMLElement>('.editar-barra,.ferramentas-grimorio')];
  const lugar = document.createComment('organização');
  ferramentas[0]?.before(lugar);
  const grupos = [...corpo.querySelectorAll<HTMLDetailsElement>('details.grupo-grimorio')].map(bloco => ({
    bloco, aberto: bloco.open, contador: bloco.querySelector('.total-grupo'),
  }));
  function atualizar() {
    const termos = termosDaBusca(estado.busca);
    const n = Object.values(filtros).filter(Boolean).length;
    const ativo = !!termos.length || n > 0;
    if (ativo !== painel.hasAttribute('data-filtrando')) {
      painel.toggleAttribute('data-filtrando', ativo);
      if (ativo) corpo.append(...ferramentas);
      else lugar.after(...ferramentas);
    }
    abrir.textContent = n ? `Filtros (${n})` : 'Filtros';
    limpar.hidden = !estado.busca && !n;
    let total = 0;
    for (const [li, h] of cartas) {
      li.hidden = !corresponde(h, termos, filtros);
      if (!li.hidden) total++;
    }
    for (const g of grupos) {
      const qtd = g.bloco.querySelectorAll('li[data-habilidade]:not([hidden])').length;
      g.bloco.hidden = !qtd;
      if (g.contador) g.contador.textContent = ` (${qtd})`;
      if (!g.bloco.hasAttribute('data-filtrando')) g.aberto = g.bloco.open;
      g.bloco.toggleAttribute('data-filtrando', ativo);
      g.bloco.open = ativo ? !!qtd : g.aberto;
    }
    for (const secao of corpo.querySelectorAll<HTMLElement>('[data-lista-habilidades]')) {
      const vazia = ativo && !secao.querySelector('li[data-habilidade]:not([hidden])');
      secao.hidden = vazia;
      const titulo = secao.previousElementSibling;
      if (titulo instanceof HTMLElement && titulo.matches('.subtitulo-modal,.titulo-habilidades')) {
        const cabecalho = titulo.querySelector('h3') ?? titulo;
        cabecalho.hidden = vazia;
      }
    }
    status.hidden = !ativo;
    status.textContent = total ? `${total} de ${cartas.size} habilidades` : 'Nenhuma habilidade encontrada. Tente outro filtro.';
  }
  atualizar();
  return painel;
}
