import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { curvaDeXp, xpParaProximo } from '../progression/nivel';
import { caminhosDoRank, motivoParaNaoSubir } from '../progression/habilidades-personagem';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { icone } from './icones';
import { t } from '../i18n';
import { retratoPersonagem } from './retrato-personagem';
import { atalhosDaClasse, nomeCurtoDaTecla } from '../input/atalhos';
import { lerPreferencias } from '../plataforma/preferencias';
import { medalhaoNoArco } from './interface-toque';
import './menu-acessivel.css';
import './atalhos-jornada.css';

export type Aba = 'inicio' | 'ficha' | 'equipamentos' | 'itens' | 'habilidades' | 'alquimia' | 'diario' | 'desafios' | 'monstruario' | 'preferencias' | 'horda' | 'profissoes';
export const LEITURAS = ['Básico', 'Intermediário', 'Avançado'] as const;
export interface Leitura {
  tamanho: number;
  nivel: number;
  dicas: boolean;
  objetivo: string;
}
const chave = 'dungeons.mochila.leitura.v1';

export function lerLeitura(personagem: string): Leitura {
  const opcoes = { tamanho: 0, nivel: 0, dicas: true, objetivo: '' };
  try {
    const salvo = JSON.parse(lerOpcao(chave) ?? '{}') as Partial<Leitura>;
    if (salvo.tamanho === 1 || salvo.tamanho === 2) opcoes.tamanho = salvo.tamanho;
    if (salvo.nivel === 1 || salvo.nivel === 2) opcoes.nivel = salvo.nivel;
    opcoes.dicas = salvo.dicas !== false;
    opcoes.objetivo = lerOpcao(chave + '.' + personagem) ?? '';
  } catch { /* O navegador pode bloquear o armazenamento. */ }
  return opcoes;
}

export function salvarLeitura(p: Leitura, personagem: string) {
  try {
    salvarOpcao(chave, JSON.stringify({ tamanho: p.tamanho, nivel: p.nivel, dicas: p.dicas }));
    salvarOpcao(chave + '.' + personagem, p.objetivo);
  } catch { /* As preferências continuam valendo nesta sessão. */ }
}

export function elemento<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto = '') {
  const e = document.createElement(tag);
  e.className = classe;
  e.textContent = texto;
  return e;
}

export function acao(texto: string, id: string, executar: () => void, marcado?: boolean) {
  const b = elemento('button', 'botao-cabecalho', texto);
  b.type = 'button';
  b.dataset.chave = id;
  b.onclick = executar;
  if (marcado !== undefined) b.setAttribute('aria-pressed', String(marcado));
  return b;
}

export function botoesDaMochila(abrir: () => void, ficha: () => void) {
  const botao = acao('', 'abrir-mochila', abrir);
  botao.classList.add('botao-mochila');
  medalhaoNoArco(botao, 'mochila', t('medalhao.mochila'));
  const botaoAtributos = acao('', 'atributos-livres', ficha);
  botaoAtributos.classList.add('botao-atributos');
  medalhaoNoArco(botaoAtributos, 'seta_cima', t('medalhao.pontos'));
  botaoAtributos.hidden = true;
  botaoAtributos.title = t('mochila.distribuirAtributos');
  botaoAtributos.setAttribute('aria-label', botaoAtributos.title);
  let anterior = '';
  function atualizar(j: Entidade | undefined | null) {
    if (!j?.bolsa) {
      botao.hidden = botaoAtributos.hidden = true;
      return;
    }
    botao.hidden = false;
    botaoAtributos.hidden = j.bolsa.pontosAtributo <= 0;
    const pontos = j.bolsa.pontosAtributo > 0 || j.bolsa.pontosHabilidade > 0;
    const chave = [j.nivel, j.bolsa.ouro, pontos].join('/');
    if (chave === anterior) return;
    anterior = chave;
    const nivel = elemento('span', '', t('mochila.nivelCurto', { nivel: j.nivel }) + ' · ');
    const ouro = elemento('span', '', t('mochila.ouro', { ouro: j.bolsa.ouro }) + (pontos ? ' •' : ''));
    botao.replaceChildren(icone('mochila'), nivel, icone('ouro', 'icone icone-ouro'), ouro);
    botao.setAttribute('aria-label', pontos ? t('mochila.abrirComPontos') : t('mochila.abrir'));
    botao.classList.toggle('com-pontos', pontos);
  }
  return { botao, botaoAtributos, atualizar };
}

export const destinos = [
  ['ficha', 'Ficha', 'Atributos e pontos', 'escudo'],
  ['itens', 'Itens', 'Usar, aprender e equipar', 'mochila'],
  ['habilidades', 'Habilidades', 'Barra, treino e evolução', 'estrela'],
  ['alquimia', 'Criar', 'Poções, portais e transmutação', 'pocao'],
  ['diario', 'Diário', 'Descobertas e Monstruário', 'livro'],
] as const;
export type Destino = (typeof destinos)[number][0];
const personagem = [['itens', 'Mochila'], ['equipamentos', 'Equipamentos']] as const;
const diario = [['diario', 'Descobertas'], ['monstruario', 'Monstruário']] as const;
type Ir = (pagina: Aba) => void;

export function navegacao(aba: Aba, ir: Ir) {
  const nav = elemento('nav','navegacao-mochila');
  nav.setAttribute('aria-label', 'Seções da mochila');
  const barra = elemento('div','abas-modal');
  const criar = [['alquimia', 'Bancada'], ['profissoes', 'Profissões']] as const;
  const sub = personagem.some(([k]) => k === aba) ? personagem : diario.some(([k]) => k === aba) ? diario : criar.some(([k]) => k === aba) ? criar : null;
  if (aba !== 'inicio') {
    const inicio = acao('Início','aba-inicio', () => { ir('inicio'); });
    inicio.prepend(icone('mochila'));
    barra.append(inicio);
    for (const [id, nome] of destinos) barra.append(acao(nome, 'aba-' + id, () => { ir(id); }, (sub?.[0][0] ?? aba) === id));
    nav.append(barra);
  }
  if (sub && aba !== 'alquimia') {
    const links = elemento('div','atalhos-menu');
    for (const [id, nome] of sub) links.append(acao(nome,'secao-' + id, () => { ir(id); }, aba === id));
    nav.append(links);
  }
  return nav;
}

export function preferenciasMenu(pai: HTMLElement, p: Leitura, salvar: () => void) {
  const grupo = (titulo: string, nomes: readonly string[], valor: 'tamanho' | 'nivel') => {
    const field = elemento('fieldset','opcoes-menu');
    field.append(elemento('legend','',titulo));
    nomes.forEach((nome,i) => { field.append(acao(nome, valor + String(i), () => {
      p[valor] = i;
      salvar();
    }, p[valor] === i)); });
    pai.append(field);
  };
  grupo('Tamanho do texto', ['Padrão', 'Grande', 'Maior'], 'tamanho');
  pai.append(elemento('p','amostra-leitura','Mire no chão entre os inimigos para atingir o grupo.'));
  grupo('Ao abrir uma habilidade, começar em', LEITURAS, 'nivel');
  const rotulo = elemento('label','opcoes-menu','Mostrar sugestões na mochila');
  const caixa = elemento('input','');
  caixa.type = 'checkbox';
  caixa.dataset.chave = 'dicas';
  caixa.checked = p.dicas;
  caixa.onchange = () => { p.dicas = caixa.checked; salvar(); };
  rotulo.prepend(caixa);
  pai.append(rotulo);
}

export function progresso(j: Entidade, id: string) {
  return Math.max(0, ...Object.entries(j.bolsa?.missoes ?? {}).filter(([k]) => k === id || k.startsWith(id + '@')).map(([, n]) => n));
}

export function inicioMochila(pai: HTMLElement, ctx: ContextoSimulacao, j: Entidade, p: Leitura, ir: Ir, abrirSkill: (id: string) => void, dispensar: () => void, salvar: () => void, emitir: (cmd: import('../core/comandos').Comando) => void) {
  const b = j.bolsa;
  if (!b) return;
  pai.classList.add('inicio-mochila');
  const perfil = elemento('section','perfil-menu');
  const info = elemento('div','resumo-personagem');
  info.append(elemento('span','local-menu',ctx.fase.nome), elemento('h3','', j.nome),
    elemento('span','', (j.nome === ctx.conteudo.classes.get(b.classeId)?.nome ? '' : (ctx.conteudo.classes.get(b.classeId)?.nome ?? '') + ' · ') + 'Nível ' + String(j.nivel) + ' · ' + String(b.ouro) + ' de ouro'));
  for (const [id,nome,n,max] of [
    ['vida','Vida',j.hp,j.hpMax], ['mana','Mana',j.mana,j.manaMax], ['xp','EXP',j.xp,xpParaProximo(j.nivel,curvaDeXp(ctx))],
  ] as const) {
    const linha = elemento('label','medidor-menu',nome);
    const barra = elemento('progress',id);
    barra.max = Math.max(1,max);
    barra.value = n;
    const texto = elemento('span','',String(Math.ceil(n)) + ' / ' + String(max));
    texto.dataset.medidor = id;
    linha.append(barra, texto);
    info.append(linha);
  }
  const tocha = j.efeitos.find(f => f.tipo === 'tocha');
  if (tocha) {
    const luz = elemento('div', 'acoes-tocha');
    if (tocha.ref) luz.append(acao('Cessar magia da tocha', 'cessar-magia', () => { emitir({ t: 'apagarTocha', soMagia: true }); }));
    luz.append(acao('Apagar tocha', 'apagar-tocha', () => { emitir({ t: 'apagarTocha' }); }));
    info.append(luz);
  }
  perfil.append(info, retratoPersonagem(b.classeId,j));
  pai.append(perfil);
  const fixado = ctx.conteudo.missoes.get(p.objetivo);
  const pista = elemento('section','sugestao-menu');
  if (fixado) {
    const n = Math.min(progresso(j,fixado.id),fixado.meta);
    const status = b.missoesConcluidas.includes(fixado.id) ? 'Concluído' : String(n) + '/' + String(fixado.meta);
    pista.append(elemento('strong','',fixado.nome + ' · ' + status), elemento('span','',fixado.texto),
      acao('Ver objetivo','ver-objetivo',() => { ir('desafios'); }), acao('Desafixar','desafixar',() => { p.objetivo = ''; salvar(); }));
  } else if (p.dicas) {
    const proxima = b.conhecidas.find(c => caminhosDoRank(ctx,c.id,c.rank+1).length && motivoParaNaoSubir(ctx,j,c.id,undefined) === 'caminho_invalido');
    if (proxima && b.pontosHabilidade && ctx.modo.comandosDeRede.includes('subirRank')) {
      pista.append(elemento('strong','',(resolverHabilidade(ctx,proxima.id)?.nome ?? 'Uma habilidade') + ' pode evoluir'),
        acao('Comparar caminhos','comparar', () => { abrirSkill(proxima.id); }));
    } else if (b.pontosAtributo) {
      pista.append(elemento('strong','','Você tem pontos de atributo disponíveis.'), acao('Ver ficha','pontos',() => { ir('ficha'); }));
    } else {
      pista.append(elemento('span','','Veja como um golpe afeta o chão e o alvo antes de usá-lo.'), acao('Ver golpes','ir-golpes',() => { ir('habilidades'); }));
    }
    pista.append(acao('Dispensar','dispensar',dispensar));
  }
  pista.append(acao('Desafios do personagem','desafios',() => { ir('desafios'); }));
  pai.append(pista);
  const opcoes = elemento('nav','destinos-menu');
  opcoes.setAttribute('aria-label','Destinos da mochila');
  const teclas = atalhosDaClasse(lerPreferencias().atalhos, b.classeId);
  const horda = ['horda', 'Horda', 'Front, Caster e dispensa', 'caveira'] as const;
  for (const [id, nome, desc, ic] of b.classeId === 'necromante' ? [...destinos, horda] : destinos) {
    const destino = acao('', 'aba-' + id, () => { ir(id); });
    destino.className = 'destino-menu';
    destino.setAttribute('aria-label',nome);
    const texto = elemento('span','');
    texto.append(elemento('strong','',nome), elemento('span','',id === 'alquimia' && ctx.modo.id !== 'mundo' ? 'Poções e transmutação' : desc));
    const pontos = id === 'ficha' ? b.pontosAtributo : id === 'habilidades' ? b.pontosHabilidade : 0;
    if (pontos) texto.append(elemento('small','',pontos === 1 ? '1 ponto disponível' : String(pontos) + ' pontos disponíveis'));
    const tecla = teclas[id === 'horda' ? 'dispensar' : id];
    destino.append(icone(ic), texto);
    if (tecla) destino.append(elemento('kbd', 'tecla-menu', nomeCurtoDaTecla(tecla)));
    opcoes.append(destino);
  }
  pai.append(opcoes);
}
