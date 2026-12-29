import { painelMaestria } from './maestria-classe';
import { subclasseDe } from '../progression/subclasses';
import { TECNICAS } from '../progression/tecnicas';
import { tempoDePreparo } from '../combat/preparo';
import { leituraHabilidade, linhasAvancadas } from './leitura-habilidade';
import { resumoHabilidade } from './resumo-habilidade';
import { indexarHabilidade, montarFiltros, type CartasDoFiltro } from './filtros-habilidades';
import type { VerGolpe } from './treino/janela';
import { catalogoCombos } from './combos';
// Aba "Habilidades" da mochila (D-057, D-059). Marco 14 (14/10/2026). Só lê o estado e emite comandos.
// - Pontos de habilidade (1 por nível) e as 4 teclas (pôr e tirar habilidades);
// - as conhecidas, com o rank, o que fazem (descrição gerada) e "Subir rank" — nos ranks de evolução, os
//   caminhos aparecem como cartões e a escolha é definitiva;
// - as passivas e o que a classe ainda pode aprender. Botão desabilitado diz o motivo (o mesmo da simulação).
// Marco 18 (17/10/2026, D-068): cada carta mostra o grau ("Rank B/A/S"); aprender vira estudar (com o tempo já
// encurtado pela Inteligência). D-075: mostra velocidade e tempo restante; evolução aceita pontos ou essências.
// Ajuste de 16/10/2026 (D-067): pôr na tecla ficou direto — as 4 teclas são blocos com o ícone no topo e cada
// carta de habilidade ativa tem os botões 1 2 3 4 (a tecla atual marcada; tocar nela de novo tira).

import { resolverHabilidade } from '../combat/compilar-habilidade';
import type { Habilidade } from '../combat/habilidades';
import { afinidadesNoNivel, chaveDoAtor } from '../combat/perfil';
import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { MotivoHabilidade } from '../core/eventos-simulacao';
import { SLOTS_BARRA, type Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { DT_MS } from '../core/loop';
import { aprendiveisDa, caminhosDoRank, motivoParaNaoSubir, reaprendivel, nivelParaRank, ticksDeEstudo, ticksRestantesDoEstudo, velocidadeDoEstudo } from '../progression/habilidades-personagem';
import { definicaoDe } from '../combat/compilar-habilidade';
import { familiasDeEssencia } from '../progression/itens-progressao';
import { duracaoLegivel } from './tempo';
import { descreverBonus, descreverCaminho, descreverHabilidade, nomeDoElemento } from './descrever';
import { contagemPorPasta, organizar, type SkillParaOrganizar } from './grimorio-organizacao';
import { carregarOrganizacao, desenharOrganizador, gravarOrganizacao, rotuloDoGrupo, seletorDePasta, type EstadoDoOrganizador } from './grimorio-pastas';
import { icone, iconeDoItem } from './icones';
import { efeitoDaEssencia } from './bonus-habilidade';
import { gravura } from './gravuras/icone';
import { classeDaHabilidade, comRuna } from './runa-dom';
import { desenharPassivasGerais, desenharSintonia } from './painel-sintonia';
import { parDaUltimate, ultimateDe } from '../combat/carga-ultimate';
import { compreensaoDe, fundivel } from '../progression/alquimia';
import { ehFusao } from '../combat/fusao/receita';
import { seletorDeRuna } from './seletor-runa';
import { listaDeLeituras } from './leituras-skill';
import { blocoDaHistoria } from './historia-skill';
import { botoesDeTecla } from './botoes-de-tecla';
import { teclaRecusa } from '../progression/habilidades-classe';
import { desenharMovimentos } from './movimentos-grimorio';

export interface EstadoAbaHabilidades {
  padrao?: number;
  niveis?: Map<string, number>;
  ver?: VerGolpe;
  combinar?: (id: string) => void;
  /** Mantido para a mochila (D-067: a escolha agora é direta, pelos botões 1 2 3 4 da carta). */
  escolhendo: string | null;
  essenciaInvId?: string | null;
  editarBarra?: boolean;
  aberta?: string | null;
  organizar?: boolean;
  secoesAbertas?: Set<string>;
  /** 04/12/2026: a busca e a pasta em edição do organizador; os grupos fechados (por chave). */
  organizador?: EstadoDoOrganizador;
  gruposFechados?: Set<string>;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function botao(texto: string, chave: string, aoClicar: () => void): HTMLButtonElement {
  const b = el('button', 'botao-cabecalho', texto);
  b.type = 'button';
  b.dataset.chave = chave;
  b.addEventListener('click', aoClicar);
  return b;
}

function textoDoMotivo(m: MotivoHabilidade, ctx: ContextoSimulacao, id: string, rank: number): string {
  return t(`habilidades.motivo.${m}` as ChaveTexto, { nivel: nivelParaRank(ctx, id, rank) });
}

export function atualizarFeridas(corpo: HTMLElement, feridas: Record<string, number>): void {
  for (const aviso of corpo.querySelectorAll<HTMLElement>('[data-ferida]')) {
    const ticks = feridas[aviso.dataset.ferida ?? ''];
    if (!ticks) continue;
    const texto = t('habilidades.ferida', { tempo: duracaoLegivel(ticks * DT_MS) });
    if (aviso.textContent !== texto) aviso.textContent = texto;
  }
}

export function desenharHabilidades(
  corpo: HTMLElement,
  j: Entidade,
  ctx: ContextoSimulacao,
  emitir: (cmd: Comando) => void,
  ui: EstadoAbaHabilidades,
  redesenhar: () => void,
  /** Marco 24: o tick, para a encarnação e a dupla no painel da Sintonia. */
  tick = 0,
): void {
  const bolsa = j.bolsa;
  if (!bolsa) return;
  const podeTrocar = ctx.modo.comandosDeRede.includes('equiparHabilidade');
  const podeEvoluir = ctx.modo.comandosDeRede.includes('subirRank');
  const rankMax = ctx.balance.habilidades.rankMax;
  const compilada = (id: string): Habilidade | undefined => resolverHabilidade(ctx, chaveDoAtor(ctx, j, id, tick));
  const pontos = el('p', 'linha-pontos', t('habilidades.pontos', { n: bolsa.pontosHabilidade }));
  pontos.dataset.pontosHabilidade = String(bolsa.pontosHabilidade);
  corpo.append(pontos);
  const essenciaSelecionada = ui.essenciaInvId ? bolsa.mochila.find((i) => i.invId === ui.essenciaInvId) : undefined;
  const familiaSelecionada = essenciaSelecionada ? ctx.conteudo.itens.get(essenciaSelecionada.itemId)?.progressao : undefined;
  if (ui.essenciaInvId) {
    corpo.append(el('p', 'detalhe-item', t('progressao.selecionarHabilidade')));
    corpo.append(botao(t('progressao.cancelar'), 'cancelar-essencia', () => { ui.essenciaInvId = null; redesenhar(); }));
  }

  if (!podeTrocar) corpo.append(el('p', 'detalhe-item', 'Na arena, você pode consultar e testar habilidades. Para mudar a barra, volte à campanha.'));
  if (!podeEvoluir) corpo.append(el('p', 'detalhe-item', 'Evolua seus ranks e continue os estudos na campanha.'));

  // A barra continua disponível para consulta mesmo quando a sala não permite trocas.
  // D-205 (25/11/2026): a barra do grimório aceita arrastar (entre teclas e dos cartões), com os botões ainda valendo;
  // a ultimate, a sintonia e os combos ficam recolhidos abaixo dos cartões.
  const barra = el('section', 'grimorio-barra');
  if (podeTrocar) barra.append(el('p', 'grimorio-dica', 'Abra uma habilidade para testar ou trocar de tecla. As duas primeiras são da classe.'));
  const status = el('p', 'grimorio-status');
  status.setAttribute('role', 'status');
  let arrastando: string | null = null;
  const arrastar = (elemento: HTMLElement, id: string) => {
    if (!podeTrocar) return;
    elemento.draggable = true;
    elemento.addEventListener('dragstart', (ev) => {
      if (!ev.dataTransfer) return;
      arrastando = id;
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', id);
      barra.classList.add('arrastando');
    });
    elemento.addEventListener('dragend', () => {
      arrastando = null;
      barra.classList.remove('arrastando');
      barra.querySelectorAll('.destino-skill').forEach((destino) => { destino.classList.remove('destino-skill'); });
    });
  };
  const teclas = el('ul', 'teclas-habilidade');
  for (let slot = 0; slot < SLOTS_BARRA; slot++) {
    const id = bolsa.barra[slot] ?? null;
    const h = id ? compilada(id) : undefined;
    const li = el('li', h ? 'bloco-tecla' : 'bloco-tecla vazio');
    li.dataset.tecla = String(slot + 1);
    li.addEventListener('dragover', (ev) => {
      if (!podeTrocar || !arrastando) return;
      ev.preventDefault();
      const valido = !teclaRecusa(ctx, bolsa, slot, arrastando);
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = valido ? 'move' : 'none';
      li.classList.toggle('destino-skill', valido);
    });
    li.addEventListener('dragleave', (ev) => {
      if (!(ev.relatedTarget instanceof Node) || !li.contains(ev.relatedTarget)) li.classList.remove('destino-skill');
    });
    li.addEventListener('drop', (ev) => {
      if (!podeTrocar || !arrastando) return;
      ev.preventDefault();
      li.classList.remove('destino-skill');
      if (teclaRecusa(ctx, bolsa, slot, arrastando)) {
        status.textContent = t('habilidades.teclaRecusada');
        return;
      }
      if (id !== arrastando) emitir({ t: 'equiparHabilidade', id: arrastando, slot });
    });
    li.append(el('span', 'numero-tecla', String(slot + 1)), h ? gravura(h) : el('span', 'icone-vazio'), el('span', 'nome-tecla', h ? h.nome : t('habilidades.livre')));
    li.setAttribute('aria-label', h ? t('habilidades.tecla', { n: slot + 1 }) + `: ${h.nome}` : t('habilidades.teclaVazia', { n: slot + 1 }));
    if (id) {
      arrastar(li, id);
      const consultar = botao(h?.nome ?? id, 'consultar-' + id, () => {
        ui.aberta = ui.aberta === id ? null : id;
        ui.organizador = { busca: '', editando: null };
        ui.gruposFechados?.clear();
        redesenhar();
        document.querySelector<HTMLButtonElement>('dialog.mochila[open] [data-chave="abrir-' + CSS.escape(id) + '"]')?.focus();
      });
      consultar.className = 'consultar-tecla';
      consultar.setAttribute('aria-label', 'Consultar ' + (h?.nome ?? id));
      li.querySelector('.nome-tecla')?.replaceChildren(consultar);
      if (podeTrocar) {
        const tirar = botao('', `limpar-${slot}`, () => { emitir({ t: 'equiparHabilidade', id: null, slot }); });
        tirar.append(icone('fechar'));
        tirar.setAttribute('aria-label', t('habilidades.tirarDaTecla', { n: slot + 1 }));
        li.append(tirar);
      }
    }
    teclas.append(li);
  }
  barra.append(teclas, status);
  if (!ui.essenciaInvId) {
    const editar = el('details','apoio-menu editar-barra');
    editar.open = !!ui.editarBarra;
    editar.ontoggle = () => { if (editar.isConnected) ui.editarBarra = editar.open; };
    editar.append(el('summary','',podeTrocar ? 'Reorganizar a barra de atalhos' : 'Consultar a barra de atalhos'),barra);
    const titulo = el('div','titulo-habilidades');
    titulo.append(el('h3','subtitulo-modal','Em uso'),pontos);
    corpo.append(titulo,editar);
  }
  const avancado = el('details', 'grimorio-secao');
  avancado.append(el('summary', undefined, t('habilidades.avancado')));
  if (!ui.essenciaInvId) desenharUltimate(avancado, j, ctx, tick, emitir, redesenhar, ui.ver);
  // 06/12/2026: os movimentos da classe, com o que cada um faz.
  if (!ui.essenciaInvId) desenharMovimentos(avancado, j, ctx);
  // Marco 24 (D-095): a Sintonia das gerais de tecla e as passivas gerais ligadas.
  desenharSintonia(avancado, j, ctx, tick);
  desenharPassivasGerais(avancado, j, ctx, emitir, redesenhar);
  avancado.append(catalogoCombos(ctx, j));
  // Marco 26 (26/10/2026, D-110): os números da classe (que saíram da escolha) e as afinidades, num bloco dobrável.
  const classe = ctx.conteudo.classes.get(j.classeId ?? bolsa.classeId);
  if (classe) {
    const dom = el('details', 'dom-classe');
    dom.append(el('summary', undefined, t('classe.domTitulo')), el('p', 'detalhe-item', t(`classe.${classe.id}.dom` as ChaveTexto)));
    const afinidades = afinidadesNoNivel(ctx, classe.id, j.nivel).flatMap((a) => descreverBonus(a));
    if (afinidades.length > 0) dom.append(el('p', 'detalhe-item', t('escolhaClasse.afinidades', { lista: afinidades.join('; ') })));
    avancado.append(dom);
  }
  // 04/12/2026: as pastas, o agrupamento e a ordem, por personagem (grimorio-pastas.ts).
  const personagem = bolsa.personagemId || j.nome || 'local';
  const org = carregarOrganizacao(personagem);
  const mudouOrg = () => { gravarOrganizacao(personagem, org); redesenhar(); };
  const cartas: CartasDoFiltro = new Map();
  const cartao = (id: string, conhecida: { rank: number; caminhos: string[] } | null): HTMLLIElement | null => {
    const h = conhecida ? compilada(id) : resolverHabilidade(ctx, id);
    if (!h) return null;
    // Marco 53 (D-203): a carta compacta mostra o nome, o grau, a 1ª linha e as teclas; o clique no nome a abre.
    const aberta = ui.aberta === id;
    const li = el('li', `linha-item cartao-habilidade${aberta ? ' aberta' : ' compacta'}`);
    li.dataset.habilidade = id;
    const textos = el('div', 'textos-item');
    if (h.passiva) textos.classList.add('skill-passiva');
    const cor = h.elemento ? ctx.conteudo.elementos.get(h.elemento)?.cor : undefined;
    const titulo = el('strong', 'nome-item');
    titulo.append(gravura(h, aberta), ` ${h.nome}`);
    const ferida = bolsa.feridas?.[id];
    if (conhecida && !ferida && !h.passiva && !ui.essenciaInvId) arrastar(titulo, id);
    if (conhecida) titulo.append(el('span', 'grimorio-rank', t('habilidades.rank', { n: conhecida.rank })));
    if (cor) titulo.style.color = cor;
    // Marco 26 (28/10/2026, D-116): a skill de classe leva a runa no nome e no começo da descrição.
    const classeDona = classeDaHabilidade(ctx.conteudo, id);
    comRuna(titulo, classeDona);
    const grau = el('span', `grau-habilidade grau-${h.grau}`, t('habilidades.grau', { grau: h.grau }));
    grau.title = t('habilidades.grauDica', { grau: h.grau, min: Math.round((ticksDeEstudo(ctx, j, id) * DT_MS) / 60000) });
    titulo.append(' ', grau);
    const abrir = el('button', 'abrir-carta', aberta ? '−' : '+');
    abrir.type = 'button';
    abrir.dataset.chave = `abrir-${id}`;
    abrir.setAttribute('aria-expanded', String(aberta));
    abrir.setAttribute('aria-label', t(aberta ? 'habilidades.fecharCarta' : 'habilidades.abrirCarta', { nome: h.nome }));
    const alternar = () => {
      ui.aberta = aberta ? null : id;
      redesenhar();
      if (!aberta) document.querySelector<HTMLElement>('dialog.mochila[open] [data-chave="abrir-' + CSS.escape(id) + '"]')?.closest('li')?.scrollIntoView({ block: 'start' });
    };
    abrir.addEventListener('click', alternar);
    titulo.addEventListener('click', ev => { if (!(ev.target instanceof Node && abrir.contains(ev.target))) alternar(); });
    titulo.append(abrir);
    textos.append(titulo);
    if (ferida) {
      const aviso = el('strong', 'aviso-ferida', t('habilidades.ferida', { tempo: duracaoLegivel(ferida * DT_MS) }));
      aviso.dataset.ferida = id;
      textos.append(aviso);
    }
    const dados = resumoHabilidade(ctx, j, h, tick);
    leituraHabilidade(textos,h,j,ctx,ui,aberta,redesenhar,dados);
    if (!ui.essenciaInvId) cartas.set(li, indexarHabilidade(ctx, h, dados, conhecida?.rank));
    const posicao = bolsa.barra.indexOf(id);
    if (posicao >= 0) titulo.prepend(el('span', 'numero-em-uso', String(posicao + 1)));
    if (conhecida?.caminhos.length) {
      const nomes = conhecida.caminhos.map(c => ctx.conteudo.caminhos.get(c)?.nome ?? c).join(', ');
      textos.append(el('span','caminho-atual', nomes));
    }
    li.append(textos);
    if (!aberta && bolsa.estudo?.id !== id && !h.passiva) return li;
    if (aberta && conhecida && !ferida && !ui.essenciaInvId) {
      const painel = painelMaestria(ctx, j, id, emitir);
      if (painel) textos.append(painel);
    }
    const via = conhecida && !ferida && !h.passiva ? subclasseDe(ctx, j) : null;
    const tecnica = via && TECNICAS[via.estilo.id];
    if (via && tecnica && via.grau >= 65) {
      const usa = bolsa.variantes?.[id] === via.estilo.id;
      textos.append(el('p', 'detalhe-item', (usa ? 'Ativa · ' : 'Variante · ') + tecnica.variante + ' · ' + tecnica.efeito),
        botao(usa ? 'Restaurar original' : 'Usar ' + tecnica.variante, 'variante-' + id, () => {
          emitir({ t: 'tecnicaEstilo', acao: usa ? 'original' : 'variante', habilidade: id });
          redesenhar();
        }));
    }
    if (via?.estilo.id === 'pergaminhista' && via.grau >= 45) {
      const pagina = bolsa.paginas?.indexOf(id) ?? -1;
      const gravar = botao(pagina >= 0 ? 'Remover página ' + String(pagina + 1) : 'Gravar no códice', 'pagina-' + id, () => {
        emitir({ t: 'tecnicaEstilo', acao: 'gravar', habilidade: id });
        redesenhar();
      });
      gravar.disabled = pagina < 0 && (posicao < 0 || (bolsa.paginas?.length ?? 0) >= 3);
      textos.append(gravar);
    }
    if (textos.dataset.nivel === '2' || h.passiva) {
      const historia = blocoDaHistoria(ctx, j, id, tick);
      if (historia) textos.append(historia);
      const linhas = linhasAvancadas(ctx, j, h);
      const desc = el('ul', 'descricao-habilidade');
      for (const linha of linhas) desc.append(el('li', undefined, linha));
      const primeira = desc.firstElementChild;
      if (primeira instanceof HTMLElement) comRuna(primeira, classeDona, 12);
      textos.append(desc);
      // Marco 50 (21/11/2026, D-196): a fusão mostra as partes de que nasceu; a skill que pode entrar numa fórmula, a
      // compreensão (o sigilo que se completa com os acertos).
      const partes = definicaoDe(ctx, id)?.fusao;
      if (partes) textos.append(el('p', 'detalhe-item receita-fusao', receitaDaFusao(ctx, partes)));
      if (conhecida && fundivel(ctx, id)) {
        textos.append(sigiloDeCompreensao(compreensaoDe(bolsa, id)));
        textos.append(el('p', 'detalhe-item', 'O custo extra de mana cai de 20% a zero com a compreensão. O arredondamento a mais fica como crédito para o próximo uso desta habilidade.'));
        if (aberta && !ferida && textos.dataset.nivel === '2' && ui.combinar) textos.append(botao('Simular transmutação', 'combinar-' + id, () => ui.combinar?.(id)));
      } else if (aberta && classeDona && textos.dataset.nivel === '2') {
        textos.append(el('p','detalhe-item','Habilidades de classe formam a ultimate e não entram na transmutação.'));
      }
      // Marco 18 (D-068): os marcos de nível (o do 2 e o do 4); os já alcançados aparecem acesos.
      const marcos = definicaoDe(ctx, id)?.marcos ?? {};
      const listaMarcos = Object.entries(marcos);
      if (listaMarcos.length > 0) {
        const ul = el('ul', 'marcos-habilidade');
        for (const [n, m] of listaMarcos) {
          const li = el('li', (conhecida?.rank ?? 0) >= Number(n) ? 'marco alcancado' : 'marco', t('habilidades.marco', { n, texto: m.texto }));
          ul.append(li);
        }
        textos.append(ul);
      }
      // Marco 40 (D-159): o que cada estilo da classe faz nesta skill.
      const leituras = listaDeLeituras(ctx, j, id);
      if (leituras) textos.append(leituras);
      // Marco 39 (D-151): o encaixe de runa das skills de classe conhecidas.
      const runa = conhecida ? seletorDeRuna(ctx, j, id, tick, emitir, redesenhar) : null;
      if (runa) textos.append(runa);
    }
    if (ferida) {
      textos.append(el('p', 'detalhe-item', 'Após a recuperação, equipe novamente com 0% de compreensão. O rank e as evoluções foram preservados.'));
      return li;
    }
    if (!aberta && bolsa.estudo?.id !== id) return li;

    const acoes = el('div', 'acoes-habilidade');
    const proximo = (conhecida?.rank ?? 0) + 1;
    const opcoes = caminhosDoRank(ctx, id, proximo);
    if (!conhecida && bolsa.estudo?.id === id) {
      const falta = el('span', 'detalhe-item estudo-restante');
      falta.dataset.estudoRestante = id;
      falta.textContent = t('habilidades.estudando', { tempo: duracaoLegivel(ticksRestantesDoEstudo(bolsa.estudo) * DT_MS) });
      // Marco 25 (D-103): a aceleração corta o tempo; a velocidade só aparece em saves antigos acelerados.
      const velocidade = velocidadeDoEstudo(bolsa.estudo);
      acoes.append(falta, el('span', 'detalhe-item', velocidade > 1 ? t('progressao.velocidadeEstudo', { n: Math.round(velocidade * 100) / 100 }) : t('progressao.acelerarEstudo')));
    } else if (podeEvoluir && proximo <= rankMax) {
      const essencias = conhecida ? bolsa.mochila.filter((i) => {
        const p = ctx.conteudo.itens.get(i.itemId)?.progressao;
        return i.qtd > 0 && p?.tipo === 'rank' && familiasDeEssencia(ctx, id).includes(p.familia) && (!ui.essenciaInvId || ui.essenciaInvId === i.invId);
      }) : [];
      const pagamentos: (string | undefined)[] = ui.essenciaInvId ? essencias.map((i) => i.invId) : [undefined, ...essencias.map((i) => i.invId)];
      for (const invId of pagamentos) {
        const entrada = invId ? bolsa.mochila.find((i) => i.invId === invId) : undefined;
        const rotulo = entrada ? t('progressao.usarEssencia', { nome: ctx.conteudo.itens.get(entrada.itemId)?.nome ?? '', rank: proximo })
          : conhecida ? t('progressao.usarPonto', { rank: proximo }) : reaprendivel(bolsa, id) ? t('habilidades.reaprender') : t('habilidades.estudar', { tempo: duracaoLegivel(ticksDeEstudo(ctx, j, id) * DT_MS) });
        const emitirSubida = (caminho?: string) => {
          emitir({ t: 'subirRank', id, rankEsperado: proximo, ...(caminho ? { caminho } : {}), ...(invId ? { invId } : {}) });
          ui.essenciaInvId = null;
        };
        const motivo = motivoParaNaoSubir(ctx, j, id, undefined, invId);
        const essencia = entrada && ctx.conteudo.itens.get(entrada.itemId);
        if (essencia) {
          const extra = !fundivel(ctx, id) || bolsa.compreensaoAcelerada?.includes(id) ? 0
            : Math.min(100 - compreensaoDe(bolsa, id), ctx.balance.alquimia.compreensao.essenciaPct);
          const previsao = el('div', 'previsao-essencia');
          previsao.append(iconeDoItem(essencia), ' ', el('strong', '', essencia.nome),
            ' · ', efeitoDaEssencia(ctx, h, proximo, extra));
          acoes.append(previsao);
        }
        if (motivo === 'caminho_invalido' && opcoes.length > 0) {
          acoes.append(el('p', 'detalhe-item', rotulo), el('p', 'detalhe-item', t('habilidades.caminhos', { rank: proximo })));
          const grade = el('div', 'caminhos');
          const escolha = el('div','confirmar-caminho');
          for (const cid of opcoes) {
            const c = ctx.conteudo.caminhos.get(cid);
            if (!c) continue;
            const cartaoCaminho = el('div', 'cartao-caminho');
            const nomeCaminho = el('strong');
            nomeCaminho.append(icone(c.icone), ` ${c.nome}`);
            cartaoCaminho.append(nomeCaminho);
            const lista = el('ul');
            for (const linha of descreverCaminho(c)) lista.append(el('li', undefined, linha));
            const escolher = botao(t('habilidades.escolherCaminho', { nome: c.nome }), 'caminho-' + id + '-' + cid + (invId ? '-' + invId : ''), () => {
              const confirmar = botao('Confirmar ' + c.nome, 'confirmar-' + cid, () => { confirmar.disabled = true; emitirSubida(cid); });
              const cancelar = botao('Cancelar', 'cancelar-' + cid, () => { escolha.replaceChildren(); escolher.focus(); });
              escolha.replaceChildren(el('strong', '', 'Escolha permanente · ' + c.nome), confirmar, cancelar);
              confirmar.focus();
            });
            cartaoCaminho.append(lista, escolher);
            grade.append(cartaoCaminho);
          }
          acoes.append(grade, escolha);
        } else {
          const b = botao(rotulo, `subir-${id}${invId ? '-' + invId : ''}`, () => { emitirSubida(); });
          b.disabled = motivo !== null;
          if (motivo) { b.title = textoDoMotivo(motivo, ctx, id, proximo); acoes.append(el('span', 'detalhe-item motivo', b.title)); }
          acoes.append(b);
        }
      }
    }
    if (podeTrocar && conhecida && !h.passiva) acoes.append(botoesDeTecla(ctx, bolsa, id, h.nome, emitir));
    const pasta = conhecida && !ui.essenciaInvId ? seletorDePasta(org, id, h.nome, mudouOrg) : null;
    if (pasta) acoes.append(pasta);
    li.append(acoes);
    return li;
  };

  const conhecidasVisiveis = bolsa.conhecidas.filter((c) => !ui.essenciaInvId || (familiaSelecionada?.tipo === 'rank' && familiasDeEssencia(ctx, c.id).includes(familiaSelecionada.familia)));
  if (ui.essenciaInvId && conhecidasVisiveis.length === 0) corpo.append(el('p', 'detalhe-item', t('progressao.semCompativeis')));
  const ativas = conhecidasVisiveis.filter((c) => !resolverHabilidade(ctx, c.id)?.passiva);
  const passivas = conhecidasVisiveis.filter((c) => resolverHabilidade(ctx, c.id)?.passiva);
  const equipadas = bolsa.barra;
  function desenharConhecidasOrganizadas(): void {
    const estado = (ui.organizador ??= { busca: '', editando: null });
    const skills: SkillParaOrganizar[] = [];
    for (const c of conhecidasVisiveis) {
      const h = compilada(c.id);
      if (!h) continue;
      const classe = classeDaHabilidade(ctx.conteudo, c.id);
      skills.push({
        id: c.id, nome: h.nome, passiva: !!h.passiva, rank: c.rank, grau: h.grau,
        elemento: h.elemento ? { id: h.elemento, nome: nomeDoElemento(h.elemento) } : null,
        classe: classe ? { id: classe, nome: ctx.conteudo.classes.get(classe)?.nome ?? classe } : null,
      });
    }
    const bloco = el('div', 'grimorio-conhecidas');
    bloco.dataset.listaHabilidades = '';
    const porId = new Map(conhecidasVisiveis.map(c => [c.id, c]));
    const emUso = new Set(equipadas.filter((id): id is string => !!id && porId.has(id)));
    const usadas = el('ul', 'lista-itens cartas-em-uso');
    usadas.dataset.listaHabilidades = '';
    for (const id of emUso) {
      const li = cartao(id, porId.get(id) ?? null);
      if (li) usadas.append(li);
    }
    if (usadas.childElementCount) corpo.querySelector('.editar-barra')?.before(usadas);
    else if (podeTrocar) corpo.append(el('p', 'detalhe-item', 'Sua barra está vazia. Abra uma habilidade conhecida e escolha uma tecla.'));
    const ferramentas = el('details', 'apoio-menu ferramentas-grimorio');
    ferramentas.open = !!ui.organizar || !!org.filtro;
    ferramentas.ontoggle = () => { if (ferramentas.isConnected) ui.organizar = ferramentas.open; };
    ferramentas.append(el('summary', '', 'Organizar habilidades e pastas'), desenharOrganizador({
      org, estado, total: skills.length, contagem: contagemPorPasta(skills, org), conhecidas: new Set(skills.map((x) => x.id)),
      mudou: mudouOrg, redesenhar,
    }));
    corpo.append(ferramentas);
    // As equipadas têm lugar fixo, mesmo com uma pasta selecionada. Sem duplicar os cartões.
    const reserva = skills.filter(s => !emUso.has(s.id));
    if (!reserva.length) return;
    corpo.append(el('h3', 'subtitulo-modal', 'Na reserva e passivas'));
    const grupos = organizar(reserva, org);
    const fechados = (ui.gruposFechados ??= new Set(['tipo:passiva']));
    if (grupos.length === 0) bloco.append(el('p', 'detalhe-item', t('grimorio.nada')));
    for (const g of grupos) {
      const ul = el('ul', 'lista-itens');
      for (const id of g.ids) {
        const c = porId.get(id);
        const li = c ? cartao(id, c) : null;
        if (li) ul.append(li);
      }
      const det = el('details', 'grimorio-secao grupo-grimorio');
      det.dataset.grupo = g.chave;
      det.open = !fechados.has(g.chave);
      det.addEventListener('toggle', () => {
        if (det.hasAttribute('data-filtrando')) return;
        if (det.open) fechados.delete(g.chave); else fechados.add(g.chave);
      });
      const titulo = el('summary', undefined, rotuloDoGrupo(g));
      titulo.append(el('span', 'total-grupo', ` (${g.ids.length})`));
      det.append(titulo, ul);
      bloco.append(det);
    }
    corpo.append(bloco);
  }
  const secao = (titulo: string, itens: (HTMLLIElement | null)[], recolher = false) => {
    const presentes = itens.filter((x): x is HTMLLIElement => x !== null);
    if (presentes.length === 0) return;
    const ul = el('ul', 'lista-itens');
    ul.append(...presentes);
    if (!recolher) {
      ul.dataset.listaHabilidades = '';
      corpo.append(el('h3', 'subtitulo-modal', titulo), ul);
      return;
    }
    const grupos = (ui.secoesAbertas ??= new Set());
    const bloco = el('details', 'grimorio-secao grupo-grimorio');
    bloco.open = grupos.has(titulo);
    bloco.addEventListener('toggle', () => {
      if (bloco.hasAttribute('data-filtrando')) return;
      if (bloco.open) grupos.add(titulo); else grupos.delete(titulo);
    });
    const cabecalho = el('summary', undefined, titulo);
    cabecalho.append(el('span', 'total-grupo', ` (${presentes.length})`));
    bloco.append(cabecalho, ul);
    corpo.append(bloco);
  };
  if (ui.essenciaInvId) {
    if (ui.aberta === undefined && conhecidasVisiveis.length === 1) ui.aberta = conhecidasVisiveis[0]?.id ?? null;
    secao(t('habilidades.conhecidas'), ativas.map((c) => cartao(c.id, c)));
    secao(t('habilidades.passivas'), passivas.map((c) => cartao(c.id, c)));
  } else desenharConhecidasOrganizadas();
  const novas = (ui.essenciaInvId ? [] : aprendiveisDa(ctx, bolsa)).filter((id) => !bolsa.conhecidas.some((c) => c.id === id));
  secao(t('habilidades.aprendiveis'), novas.map((id) => cartao(id, null)), !bolsa.estudo);
  // Marco 50 (D-196): a fusão em estudo aparece aqui; as novas se fazem na aba Alquimia.
  const estudo = bolsa.estudo;
  if (estudo && ehFusao(estudo.id) && !ui.essenciaInvId) secao(t('habilidades.fusoes'), [cartao(estudo.id, null)]);
  if (!ui.essenciaInvId && ui.organizador) {
    corpo.querySelector('.titulo-habilidades')?.before(montarFiltros(corpo, ui.organizador, cartas, rankMax));
    corpo.append(avancado);
  }
}

/** Marco 50 (D-196): as partes de que a fusão nasceu, na ordem núcleo, forma e eco. */
function receitaDaFusao(ctx: ContextoSimulacao, partes: readonly string[]): string {
  return t('alquimia.receita', { partes: partes.map((p) => resolverHabilidade(ctx, p)?.nome ?? p).join(' + ') });
}

/** Marco 50 (D-196): o sigilo da compreensão, um anel que se completa (com o número ao lado). */
function sigiloDeCompreensao(pct: number): HTMLElement {
  const caixa = el('div', `sigilo-compreensao${pct >= 100 ? ' completo' : ''}`);
  caixa.style.setProperty('--compreensao', `${String(pct)}%`);
  caixa.append(el('span', 'anel-compreensao'), el('span', 'detalhe-item', t(pct >= 100 ? 'alquimia.compreendida' : 'alquimia.compreensao', { pct })));
  return caixa;
}

/** 08/11/2026: a ultimate de agora no topo da aba, como a carta de uma skill (o texto, o que faz e o par). */
function desenharUltimate(corpo: HTMLElement, j: Entidade, ctx: ContextoSimulacao, tick: number, emitir: (cmd: Comando) => void, redesenhar: () => void, ver?: VerGolpe): void {
  corpo.append(el('h3', 'subtitulo-modal', t('habilidades.ultimate')));
  const u = ultimateDe(ctx, j);
  const h = u ? resolverHabilidade(ctx, chaveDoAtor(ctx, j, u.id, tick)) : undefined;
  if (!u || !h) {
    corpo.append(el('p', 'detalhe-item', t('habilidades.semUltimate')));
    return;
  }
  const ul = el('ul', 'lista-itens');
  const li = el('li', 'linha-item cartao-habilidade cartao-ultimate');
  li.dataset.habilidade = u.id;
  li.dataset.testid = 'cartao-ultimate';
  const textos = el('div', 'textos-item');
  const titulo = el('strong', 'nome-item');
  titulo.append(gravura(h), ` ${h.nome}`);
  const cor = h.elemento ? ctx.conteudo.elementos.get(h.elemento)?.cor : undefined;
  if (cor) titulo.style.color = cor;
  textos.append(titulo, el('p', 'detalhe-item', u.texto));
  if (ver) textos.append(botao('Ver em ação','simular-' + u.id,() => { ver({id: u.id, jogador:j}); }));
  const historia = blocoDaHistoria(ctx, j, u.id, tick);
  if (historia) textos.append(historia);
  const desc = el('ul', 'descricao-habilidade');
  const nome = (id: string) => resolverHabilidade(ctx, id)?.nome ?? id;
  // Marco 40 (D-160): a família vem das duas skills das teclas 1 e 2.
  const par = parDaUltimate(j);
  for (const linha of [...descreverHabilidade(h, { preparoMs: tempoDePreparo(ctx, j, h, 1, true) }), ...(par ? [t('habilidades.ultimatePar', { a: nome(par[0]), b: nome(par[1]) })] : []), t('habilidades.ultimateCarga')]) desc.append(el('li', undefined, linha));
  textos.append(desc);
  const runa = seletorDeRuna(ctx, j, u.id, tick, emitir, redesenhar);
  if (runa) textos.append(runa);
  li.append(textos);
  ul.append(li);
  corpo.append(ul);
}
