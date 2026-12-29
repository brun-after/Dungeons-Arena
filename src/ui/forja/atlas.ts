import { arteDaObra } from '../arte-oficios';
import { desafio } from '../../progression/desafios-oficios';
import type { Bolsa } from '../../entities/entidade';
import { segredos, lembrada } from '../../progression/ligas';
import { limites, obrasAtivas } from '../../progression/bigorna';
import dados from '../../data/obras-forja.json';
import { acao, elemento as el } from '../menu-acessivel';

const romano = ['I', 'II', 'III', 'IV', 'V'];
const normal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
type Ficha = { id?:string; nome: string; grupo: string; slot?: number; linhas: string[] };
function progresso(b:Bolsa,id:string) {
  const d=desafio(b,id);
  if (d.concluido) return 'Evolução desbloqueada';
  const a=b.desafiosForja?.[id+'a']??0;
  return id==='F19' || id==='F28' ? String(a)+'/10 e '+String(d.atual-a)+'/10' : 'Desafio · '+String(d.atual)+'/'+String(d.meta);
}
function paginas(b: Bolsa): Ficha[][] {
  const pecas = dados.pecas.map(p => ({
    id:p.id, nome: p.nome, grupo: (obrasAtivas.includes(p.id) ? 'Na bigorna · ' : 'Em preparação · ') + p.categoria + ' · ' + (romano[p.grau - 1] ?? '') + ' · ' + p.tipo + (p.recarga ? ' · ' + String(p.recarga) + ' s' : ''), slot: p.slot,
    linhas: [p.efeito, p.visual, segredos.includes(p.id) && !lembrada(b,p.id) ? 'Técnica secreta · Experimente uma liga na bigorna.' : p.receita, dados.estacoes[p.estacao - 1]?.nome ?? 'Ferraria da vila', progresso(b,p.id) + ' · ' + p.desafio + ' · ' + p.evolucao],
  }));
  const familias = dados.familias.flatMap((f, i) => f.encantos.map((c, slot) => ({
    nome: c.nome, grupo: f.nome + ' · ' + (dados.slots[slot] ?? '') + ' · ' + (limites[slot]?.[i] ? 'Até grau ' + (romano[limites[slot][i] - 1] ?? '') : 'Em preparação'), slot,
    linhas: [...c.efeitos.map((texto, i) => (romano[i] ?? '') + ' · ' + texto), f.visual],
  })));
  const pares = dados.ressonancias.map(r => ({ nome: r.nome, grupo: 'Na arma · ' + r.familias.join(' + '), linhas: [r.efeito] }));
  const lugares = dados.estacoes.map(e => ({ nome: e.nome, grupo: e.lugar, linhas: [e.afinidades.join(' · '), e.desafio] }));
  return [pecas, familias, pares, lugares];
}

export function atlas(pai: HTMLElement, b: Bolsa) {
  const abas = paginas(b);
  const topo = el('div', 'filtros-obras');
  const busca = el('input');
  busca.type = 'search';
  busca.placeholder = 'Nome, efeito ou material';
  busca.setAttribute('aria-label', 'Buscar no catálogo da forja');
  const secao = el('select');
  secao.setAttribute('aria-label', 'Categoria do catálogo');
  for (const nome of ['Peças', 'Encantamentos', 'Ressonâncias', 'Forjas']) secao.append(el('option', '', nome));
  const slot = el('select');
  slot.setAttribute('aria-label', 'Tipo de equipamento');
  for (const nome of ['Todos os tipos', ...dados.slots]) slot.append(el('option', '', nome));
  const contador = el('small', 'detalhe-item');
  contador.setAttribute('aria-live', 'polite');
  const grade = el('div', 'oficios-filo atlas-obras');
  const desenhar = (quantidade = 12) => {
    const termos = normal(busca.value.trim()).split(/\s+/);
    slot.hidden = secao.selectedIndex > 1;
    const lista = (abas[secao.selectedIndex] ?? []).filter(f => {
      if (!slot.hidden && slot.selectedIndex && f.slot !== slot.selectedIndex - 1) return false;
      const texto = normal([f.nome, f.grupo, ...f.linhas].join(' '));
      return termos.every(t => texto.includes(t));
    });
    contador.textContent = lista.length ? String(Math.min(quantidade, lista.length)) + ' de ' + String(lista.length) : 'Nenhum resultado. Experimente outro termo ou tipo.';
    grade.replaceChildren();
    for (const f of lista.slice(0, quantidade)) {
      const card = el('details', 'oficio-filo');
      const cabecalho = el('summary', '', f.nome);
      const arte=f.id && arteDaObra(f.id);
      if (arte) {
        const imagem=el('img','mini-obra');
        imagem.alt='';
        imagem.width=48;
        imagem.height=48;
        imagem.src=arte;
        cabecalho.prepend(imagem);
      }
      cabecalho.append(el('small', '', f.grupo));
      card.append(cabecalho);
      for (const linha of f.linhas) card.append(el('p', '', linha));
      grade.append(card);
    }
    if (lista.length > quantidade) grade.append(acao('Mais resultados', 'mais-obras', () => { desenhar(quantidade + 12); }));
  };
  for (const campo of [busca, secao, slot]) campo.addEventListener('input', () => { desenhar(); });
  topo.append(secao, slot, busca);
  pai.append(el('h3', 'subtitulo-modal', 'Catálogo da forja'), el('p', 'detalhe-item', 'Acompanhe a evolução de cada peça. Na bigorna, escolha uma peça da mochila para gravar ou substituir um encantamento.'), topo, contador, grade);
  desenhar();
  busca.focus();
}
