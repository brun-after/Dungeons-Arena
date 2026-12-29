import { painelDeProjetos } from './forja/projetos';
import { poderesDisponiveis } from '../progression/ativas-equipamento';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Comando } from '../core/comandos';
import { alcanceDaBigorna, bancadaMaisProxima, nomeDaBase } from '../progression/estacoes';
import { obrasAtivas } from '../progression/bigorna';
import { obras } from '../progression/obras-forja';
import { bigorna } from './forja/bigorna';
import { seloFerreiro } from './insignia';
import type { Bolsa, Entidade } from '../entities/entidade';
import { maestria, profissoesDisponiveis } from '../progression/profissoes';
import { acao, elemento as el } from './menu-acessivel';
import './profissoes.css';

const selecoes = new WeakMap<(cmd: Comando) => void, { aberta: boolean; base: string }>();

const titulos = ['Inexperiente', 'I · Aprendiz', 'II · Artesão', 'III · Especialista', 'IV · Mestre', 'V · Grão-Mestre'];
const nomes = { ferraria: 'Ferraria', pocoes: 'Preparo de poções', transmutacao: 'Transmutação' };
const dicas = {
  ferraria: 'Vá à ferraria da vila. Fabrique equipamentos, use moldes ou faça fusões elementais.',
  pocoes: 'Reúna três ervas curativas e prepare uma poção de vida fora de combate.',
  transmutacao: 'A chance depende da compreensão e da Inteligência. Na falha, as runas são gastas e as habilidades usadas ficam feridas. O grau II libera a escrita de receitas e o III, livros de criações próprias com 100% de compreensão.',
};

export function livroDeProfissoes(pai: HTMLElement, b: Bolsa, pocoes: () => void, magias: () => void, marcar: (valor: boolean) => void,
  local: { ctx: ContextoSimulacao; estado: EstadoJogo | undefined; j: Entidade; emitir: (cmd: Comando) => void }) {
  const livro = el('section', 'livro-profissoes');
  livro.append(el('h3', 'subtitulo-modal', 'Profissões'), el('p', 'detalhe-item', 'O primeiro trabalho abre o nível 1. Variar receitas acelera o aprendizado. Cada ofício evolui até o nível 100.'));
  const grade = el('div', 'oficios-filo');
  for (const p of profissoesDisponiveis) {
    const m = maestria(b, p);
    const card = el('article', 'oficio-filo');
    const titulo = nomes[p];
    const progresso = el('progress');
    progresso.setAttribute('aria-label', 'Progresso em ' + titulo);
    progresso.max = m.proximo ? m.proximo - m.inicio : 1;
    progresso.value = m.proximo ? m.xp - m.inicio : m.nivel ? 1 : 0;
    card.append(el('h4', '', titulo), el('strong', '', (titulos[m.grau] ?? '') + ' · Nível ' + String(m.nivel)), progresso,
      el('span', 'detalhe-item', m.proximo ? String(m.xp - m.inicio) + ' / ' + String(progresso.max) + ' XP' : m.nivel ? 'Maestria máxima' : 'Primeiro trabalho pendente'),
      el('p','', dicas[p]));
    if (p !== 'ferraria') card.append(acao(p === 'pocoes' ? 'Preparar poções' : 'Transmutar', 'oficio-' + p, p === 'pocoes' ? pocoes : magias));
    if (p === 'ferraria') card.append(acao('Catálogo da forja', 'atlas-forja', () => {
      const anterior = livro.querySelector('.obras-forja');
      if (anterior) { anterior.remove(); return; }
      const painel = el('section', 'obras-forja');
      livro.append(painel);
      void import('./forja/atlas').then(mod => {
        if (painel.isConnected) mod.atlas(painel, b);
      }).catch(() => { painel.textContent = 'Não foi possível abrir o catálogo. Feche e tente novamente.'; });
    }));
    if (p === 'ferraria' && m.grau) {
      const exibir = acao(b.exibirFerraria ? 'Ocultar insígnia' : 'Exibir insígnia', 'insignia', () => { marcar(!b.exibirFerraria); });
      exibir.append(seloFerreiro(m.grau));
      exibir.setAttribute('aria-pressed', String(!!b.exibirFerraria));
      card.append(exibir, el('small', '', 'Mostra seu grau de ferreiro junto ao nome no grupo e ao selecionar seu personagem.'));
    }
    grade.append(card);
  }
  livro.append(grade);
  painelDeProjetos(livro,b,local.ctx,local.emitir);
  const disponiveis = poderesDisponiveis(local.j,local.ctx);
  if (disponiveis.length) {
    livro.append(el('h4','','Poderes dos equipamentos'),el('p','detalhe-item','A página Itens usa os três primeiros poderes. Colocar um em primeiro lugar preserva a recarga.'));
    const lista = el('div','oficios-filo');
    for (const [i,p] of disponiveis.entries()) {
      const card = el('article','oficio-filo');
      card.append(el('strong','',(i<3 ? String(i+1)+' · ' : 'Reserva · ')+p.nome),el('small','',p.item.nome+' · '+String(p.recarga/1000)+' s'));
      if (i>0) card.append(acao('Colocar em primeiro','priorizar-'+p.id,() => { local.emitir({t:'priorizarItem',poder:p.id}); }));
      lista.append(card);
    }
    livro.append(lista);
  }
  if (local.estado && local.ctx.modo.id === 'mundo') {
    const perto = bancadaMaisProxima(local.estado, local.j);
    if (perto) {
      livro.append(el('h4', '', perto.nome + ' · ' + String(perto.distancia) + ' casas'));
      livro.append(el('p', '', 'Posição ' + String(perto.x) + ', ' + String(perto.y) + ' · Aproxime-se a até duas casas, fora de combate.'));
      if (perto.numero) {
        for (const id of obrasAtivas) {
          const p = obras.get(id);
          if (p && p.estacao === perto.numero) livro.append(el('p', '', p.nome + ' · Escolha uma base ' + nomeDaBase(p.grau) + ' sem engastes ou inscrições. ' + p.receita));
        }
      }
      if (perto.distancia <= alcanceDaBigorna) {
        const selecao = selecoes.get(local.emitir) ?? { aberta: false, base: '' };
        selecoes.set(local.emitir, selecao);
        bigorna(livro, b, local.ctx, local.emitir, selecao, perto.numero);
      }
    }
  }
  pai.append(livro);
}
