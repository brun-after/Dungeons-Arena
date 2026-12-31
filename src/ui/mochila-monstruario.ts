import { leituraPercepcao } from '../entities/percepcao';
import { catalogoLoot, familiasEmPortugues, temaDe } from '../progression/origens-loot';
import { lootPctEm } from '../modos/regras-por-zona';
import { recompensaDaNoite } from '../mundo/noite';
import { habilidadesDoNivel } from '../entities/fabrica';
import { funcoes, notasTaticas } from './taticas-monstruario';
import { defesaDaCriatura, dicaPenetracao } from './defesa';
import { descreverHabilidade } from './descrever';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { especieDoMonstruario, segredosDaEspecie } from '../combat/segredos-especie';
import { catalogoNpcs, paginaDoNpc, type FichaNpc } from './ficha-npc';
import carvalho from '../assets/cenario/carvalho_1.webp';
import { acao } from './menu-acessivel';
import type { VerGolpe } from './treino/janela';
// Marco 45 (16/11/2026, D-182): o monstruário de Filo, a última parte do diário. Agrupa as criaturas pelas nove
// dimensões (cada grupo com a cor da fenda e a contagem de descobertas). A criatura que ainda não foi vista é sombra; vista,
// mostra o nome e o desenho pré-renderizado; derrotada, a lore, a faixa de nível, a dica de luta, o que faz no terreno
// e os golpes liberados nos níveis encontrados. Só lê o estado; todo texto entra por textContent.
// Marco 47 (20/11/2026, D-190): vista, a criatura já mostra a ficha (vida, XP, elemento, resistências) e o loot: a
// chance de item e de peça de armadura, o elemento que a peça puxa, as peças do chefe e os materiais do lugar.

import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import type { PresetInimigo } from '../entities/presets';
import { formaDeChefe } from '../entities/criaturas/generais';
import { t, tOu, type ChaveTexto } from '../i18n';
import { retrato3d } from '../render/retrato';
import { lootDaCriatura } from '../progression/loot-pecas';

type CriaturaVista = { criatura: string; nivel: number; chefe: boolean };
export type Inspecao = CriaturaVista | { npc: FichaNpc };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/**
 * O desenho da criatura (o quadro parado, de frente). A que ainda não foi vista é só a sombra de uma silhueta: o atlas
 * não é carregado (os dos dragões passam de 7000 px; abrir todos de uma vez travava a página).
 */
function desenho(preset: PresetInimigo, vista: boolean): HTMLElement {
  const caixa = el('div', vista ? 'desenho-monstro' : 'desenho-monstro sombra');
  if (!vista) {
    caixa.append(el('span', 'silhueta-monstro'));
    return caixa;
  }
  if (preset.id === 'arvore_viva') {
    const arvore = el('img');
    arvore.alt = '';
    arvore.src = carvalho;
    caixa.append(arvore);
    return caixa;
  }
  const r = retrato3d(preset.modelo);
  if (r) caixa.append(r.canvas);
  return caixa;
}

const nomeDoElemento = (el: string) => tOu(`elemento.${el}`, el);

function segredos(preset: PresetInimigo, ctx: ContextoSimulacao) {
  const dados = segredosDaEspecie(ctx, preset, nomeDoElemento);
  const secao = el('section', 'segredos-especie');
  secao.append(el('strong', '', 'Segredos da espécie · dano recebido'));
  for (const [tipo, titulo, sinal] of [['fraquezas', 'Fraquezas', '+'], ['resistencias', 'Resistências', '−']] as const) {
    const grupo = el('div', tipo);
    grupo.append(el('strong', '', titulo));
    for (const { nome, pct } of dados[tipo]) {
      const linha = el('span', '', nome);
      linha.append(el('b', '', `${sinal}${pct}%`));
      grupo.append(linha);
    }
    secao.append(grupo);
  }
  return secao;
}

/** A ficha e o loot da criatura vista (números do conteúdo e do modo do lugar). */
function fichaDaCriatura(preset: PresetInimigo, ctx: ContextoSimulacao, j: Entidade, nivel: number): HTMLElement[] {
  const linha = (texto: string) => el('span', 'linha-diario ficha-monstro', texto);
  const chefe = preset.arquetipo === 'boss';
  const loot = lootDaCriatura(ctx, preset);
  const linhas = [linha(t('monstro.ficha', { hp: preset.hpBase, xp: preset.xp })),
    linha(defesaDaCriatura(ctx,preset.defesa,nivel,chefe)), linha(leituraPercepcao(preset, nivel))];
  if (loot.elemento) linhas.push(linha(t('monstro.elemento', { elemento: nomeDoElemento(loot.elemento) })));
  linhas.push(segredos(preset, ctx));
  if (preset.id.startsWith('sino_')) return linhas;
  const tema=temaDe(preset.id);
  const natural = j.bolsa && ctx.conteudo.armas.naturalDaClasse.get(j.bolsa.classeId);
  if (natural && ctx.modo.sobrevivencia.estudoAvanca) {
    const chance = !tema ? 16.875 : tema.familias.includes(natural) ? 21.375 : 15.375;
    linhas.push(linha(familiasEmPortugues[natural]+' entre as armas · '+String(chance).replace('.',',')+'%'));
    if (natural==='cajado') linhas.push(linha('Seus servos mantêm vida e dano com qualquer arma.'));
  }
  const covil = [...ctx.conteudo.reinos.values()].flatMap(r=>r.covis).find(c=>c.boss===preset.id);
  if (preset.id==='necromante_ancestral') {
    linhas.push(linha('Primeira vitória · Breu líquido'),linha('Molde de Cajado do Ossuário · '+
      (j.bolsa?.desafiosCovil?.includes(preset.id)?'Desafio concluído':'Vença sem deixar servos vivos')));
  }
  if(covil){
    const tarefa = preset.id==='rei_goblin'?'Nenhum participante pode cair':preset.id==='bruxa_do_pantano'?
      'Vença sem usar poções ou elixires':preset.id==='dragao_das_ruinas'?'Evite o golpe Chamar pedras':'Vença sem cair';
    linhas.push(linha(covil.nome+' · '+(ctx.conteudo.itens.get(covil.dropExclusivo)?.nome ?? covil.dropExclusivo)+' · '+String(covil.chanceDropPct)+'% com 10% do dano'),
      linha('Troféus no ferreiro · '+String(j.bolsa?.trofeus?.[covil.dropExclusivo] ?? 0)+'/6 · '+(j.bolsa?.desafiosCovil?.includes(covil.id)?'Desafio concluído':tarefa+' (+1 na primeira conclusão sem exclusivo)')));
  }
  const mult=Math.min(2.5,lootPctEm(ctx.modo,j.x,j.y)*recompensaDaNoite(ctx)/100);
  const pct=(p:number)=>String(Math.round(p*mult*10)/10).replace('.',',')+'%';
  if (chefe) linhas.push(linha('1 arma garantida · '+t('monstro.lootPecasChefe',{n:loot.pecasDoChefe})));
  else linhas.push(linha('Primeiro abate na sua zona · Arma '+pct(ctx.balance.drops.chanceItem*100)+' · Armadura '+pct(ctx.conteudo.sorteio.loot.chancePorAbatePct)+' · Livro '+pct(2)),
    linha('Elite · Arma '+pct(12)+' · Armadura '+pct(18)+' · Livro '+pct(6)));
  if(tema) linhas.push(linha('Favorece '+tema.familias.map(f=>familiasEmPortugues[f]).join(' e ')+' · Livros de '+tema.escola));
  if (loot.elemento) linhas.push(linha(t('monstro.lootElemento', { pct: loot.elementoPct, elemento: nomeDoElemento(loot.elemento) })));
  if (loot.primeiraVitoria && loot.elemento) linhas.push(linha(t('monstro.lootPrimeira', { elemento: nomeDoElemento(loot.elemento) })));
  const materiais = ctx.modo.materiaisDeInimigos?.[preset.id] ?? [];
  if (materiais.length > 0) linhas.push(linha(t('monstro.lootMateriais', { lista: materiais.map((m) => `${ctx.conteudo.itens.get(m.itemId)?.nome ?? m.itemId} ${m.chancePct}%`).join(', ') })));
  return linhas;
}

export function golpesAvistados(p: PresetInimigo, nivel: number) {
  return [...new Set([p.ataqueBasico, ...p.habilidades, ...habilidadesDoNivel(p, nivel)])];
}

function tecnicas(p: PresetInimigo, nivel: number, j: Entidade, ctx: ContextoSimulacao, ver: VerGolpe, caiu: boolean) {
  const bloco = el('section', 'golpes-avistados');
  bloco.append(el('strong', '', nivel ? p.nome + ' · visto até o nível ' + String(nivel) : 'Golpes básicos · aviste novamente para registrar o nível'));
  const { sinais, respostas } = notasTaticas(p, nivel, caiu, ctx.balance.veteranos.leitura);
  if (sinais.length) {
    if (nivel > 20 && caiu) respostas.push(dicaPenetracao(ctx, j.bolsa?.classeId));
    const taticas = el('details', 'taticas-monstro');
    taticas.append(el('summary', '', 'Táticas de combate · Nv. ' + String(nivel)));
    for (const texto of sinais) taticas.append(el('p', 'linha-diario', texto));
    if (respostas.length) {
      taticas.append(el('strong', '', 'Como reagir'));
      for (const texto of respostas) taticas.append(el('p', 'linha-diario', texto));
    } else taticas.append(el('small', '', 'Derrote a espécie para revelar como reagir.'));
    bloco.append(taticas);
  }
  for (const id of golpesAvistados(p, nivel)) {
    const h = resolverHabilidade(ctx,id);
    if (!h) continue;
    const ficha = el('details','golpe-monstro');
    ficha.append(el('summary', '', h.nome));
    for (const linha of descreverHabilidade(h)) ficha.append(el('p', 'linha-diario', linha));
    if (!h.passiva) ficha.append(acao('Ver em ação', 'ver-' + p.id + '-' + p.arquetipo + '-' + id,
      () => { ver({ id, jogador: j, criatura: { preset: p, nivel: nivel || p.nivelMin } }); }));
    bloco.append(ficha);
  }
  return bloco;
}

function pagina(preset: PresetInimigo, j: Entidade, vistas: ReadonlySet<string>, ctx: ContextoSimulacao, ver: VerGolpe, foco?: CriaturaVista): HTMLElement {
  const id = `criatura:${preset.id}`;
  // A cena já mostra esse indivíduo mesmo antes da próxima anotação do diário pelo servidor.
  const vista = !!foco || vistas.has(id);
  const caiu = vistas.has(`${id}:caiu`);
  const chefe = preset.arquetipo === 'boss';
  const li = el('li', vista ? 'pagina-monstro vista' : 'pagina-monstro silhueta');
  li.dataset.entrada = id;
  li.append(desenho(preset, vista));
  const textos = el('div', 'textos-monstro');
  li.append(textos);
  if (!vista) {
    textos.append(el('strong', undefined, t('monstro.silhueta')));
    return li;
  }
  const forma = foco?.chefe ? formaDeChefe(preset) : preset;
  const titulo = el('strong', 'nome-monstro', forma.nome);
  if (forma !== preset) titulo.append(' · ' + preset.nome);
  if (forma.arquetipo === 'boss') titulo.append(' ', el('span', 'marca-chefe', t('monstro.chefe')));
  if (forma.apoio) titulo.append(' · ' + funcoes[forma.apoio]);
  const registro = j.bolsa?.encontros?.[preset.id];
  const visto = foco?.nivel ?? (forma === preset ? registro?.nivel : registro?.general) ?? 0;
  textos.append(titulo, ...fichaDaCriatura(forma, ctx, j, visto));
  textos.append(el('span', 'linha-diario mortes-especie', 'Mortes causadas por esta espécie · ' + (registro ? String(registro.mortes) : 'Sem registro')));
  const nivel = Math.max(registro?.nivel ?? 0, forma === preset ? foco?.nivel ?? 0 : 0);
  const grau = Math.max(registro?.general ?? 0, forma !== preset ? foco?.nivel ?? 0 : 0);
  if (nivel || !grau) textos.append(tecnicas(preset, nivel, j, ctx, ver, caiu));
  if (grau) textos.append(tecnicas(formaDeChefe(preset), grau, j, ctx, ver, (j.bolsa?.vitorias?.[preset.id] ?? 0) > 0));
  if (!caiu) {
    textos.append(el('span', 'linha-diario', t('monstro.derrote')));
    return li;
  }
  const chave = (k: string) => `monstro.${preset.id}.${k}` as ChaveTexto;
  textos.append(el('span', 'lore-monstro', t(chave('lore'))));
  const tecnica = (texto: string) => el('span', 'linha-diario', texto);
  const classe = el('div', 'tecnica-monstro');
  const descricao = tOu(chave('tecnica'), '');
  if (descricao) classe.append(tecnica(descricao));
  textos.append(classe);
  const general = preset.general;
  if (general) {
    const locais = new Set([...ctx.conteudo.reinos.values()].flatMap(r => [...r.masmorras, ...r.covis].filter(d => d.boss === preset.id).map(d => d.nome)));
    if (locais.size) {
      const forma = formaDeChefe(preset);
      const bloco = el('details', 'general-monstro');
      bloco.append(el('summary', undefined, general.nome),
        tecnica(t('monstro.atributosGeneral', { hp: forma.hpBase, xp: forma.xp })),
        tecnica(defesaDaCriatura(ctx,forma.defesa,grau,true)),
        tecnica(t('monstro.guarda', { lista: [...locais].join(' · ') })));
      textos.append(bloco);
    }
  }
  if (!chefe) {
    const nivel = preset.nivelPico === null ? t('monstro.nivelSemPico', { min: preset.nivelMin }) : t('monstro.nivel', { min: preset.nivelMin, max: preset.nivelPico });
    textos.append(el('span', 'linha-diario', nivel));
  }
  textos.append(el('span', 'linha-diario dica-monstro', `${t('monstro.dica')} · ${t(chave('dica'))}`));
  if (!chefe) textos.append(el('span', 'linha-diario', `${t('monstro.fenda')} · ${t(chave('fenda'))}`));
  return li;
}

export function desenharMonstruario(corpo: HTMLElement, j: Entidade, ctx: ContextoSimulacao, ver: VerGolpe, foco: Inspecao | null, voltar: () => void): void {
  const bolsa = j.bolsa;
  const vistas = new Set(bolsa?.diario);
  const topo = el('div', 'topo-monstruario');
  topo.append(el('h3', 'subtitulo-modal', t('monstro.titulo')));
  corpo.append(topo);
  if (foco) {
    const lista = el('ul', 'paginas-monstro inspecao');
    if ('npc' in foco) lista.append(paginaDoNpc(foco.npc));
    else {
      const preset = ctx.conteudo.presets.get(foco.criatura);
      if (preset) lista.append(pagina(preset, j, vistas, ctx, ver, foco));
    }
    if (bolsa) topo.append(acao('Ver índice', 'indice-monstruario', voltar));
    corpo.append(lista);
    return;
  }
  if (!bolsa) return;
  corpo.append(el('p', 'dica-inspecao', 'Clique ou toque duas vezes em uma criatura ou personagem para abrir a ficha. O ponto ao lado da vida também abre o Monstruário.'));
  const pessoas = el('details', 'grupo-diario grupo-npcs');
  const fichas = catalogoNpcs(ctx);
  pessoas.append(el('summary', undefined, `Personagens de Filo (${fichas.length})`));
  pessoas.addEventListener('toggle', () => {
    const lista = el('ul', 'paginas-monstro');
    for (const ficha of fichas) lista.append(paginaDoNpc(ficha));
    pessoas.append(lista);
  }, { once: true });
  corpo.append(pessoas);
  // Marco 47 (D-190): a garantia contra azar do loot de armadura, com o contador de quem lê.
  const g = ctx.conteudo.sorteio.loot.garantia;
  corpo.append(el('p','linha-diario garantia-loot','Sem arma · '+String(Math.floor(bolsa.semArma ?? 0))+'/20 · Sem livro fixo · '+String(Math.floor(bolsa.semLivro ?? 0))+'/80 · 5% das armas favorecem sua classe.'));
  const azar = bolsa.azarDePeca ?? { semPeca: 0, semRara: 0 };
  corpo.append(el('p', 'linha-diario garantia-loot', t('monstro.garantia', { semPeca: Math.floor(azar.semPeca), tetoPeca: g.abatesSemPeca, semRara: Math.floor(azar.semRara), tetoRara: g.abatesSemRara })));
  const busca=el('input','buscar-banca');
  busca.type='search';
  busca.placeholder='Buscar criatura descoberta, família ou livro';
  busca.setAttribute('aria-label',busca.placeholder);
  const fontes=el('ul','paginas-monstro');
  const normalizar=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  busca.oninput=()=>{
    fontes.replaceChildren();
    const termo=normalizar(busca.value.trim());
    if (!termo) return;
    const {escolas}=catalogoLoot(ctx);
    for (const preset of ctx.conteudo.presets.values()) {
      if (!vistas.has('criatura:'+preset.id) || preset.id.startsWith('sino_')) continue;
      const tema=temaDe(preset.id);
      const familias=tema?.familias.map(f=>familiasEmPortugues[f]).join(' e ') ?? '';
      const livros=escolas.get(tema?.escola ?? '');
      if (!normalizar([preset.nome,familias,tema?.escola].join(' ')).includes(termo) &&
          !livros?.some(i=>normalizar(i.nome).includes(termo))) continue;
      fontes.append(el('li','linha-diario',[preset.nome,familias,tema?.escola].filter(Boolean).join(' · ')));
    }
    if (!fontes.childElementCount) fontes.append(el('li','linha-diario','Nenhuma fonte favorecida descoberta. O sorteio geral continua disponível.'));
  };
  corpo.append(busca,fontes);
  for (const secao of [...ctx.conteudo.dimensoes.values(), null, 'sino' as const]) {
    const campanha=secao==='sino';
    const d=campanha?null:secao;
    const lista = [...ctx.conteudo.presets.values()].filter(p => especieDoMonstruario(p) && p.id.startsWith('sino_')===campanha && p.dimensao === (d?.id ?? null)).sort((a, b) => Number(a.arquetipo === 'boss') - Number(b.arquetipo === 'boss') || a.nivelMin - b.nivelMin);
    if (lista.length === 0) continue;
    const grupo = el('details', 'grupo-diario grupo-monstruario');
    grupo.dataset.dimensao = campanha?'sino':d?.id ?? 'especiais';
    if (d) grupo.style.setProperty('--cor-fenda', d.fenda.cor);
    const n = lista.filter((p) => vistas.has(`criatura:${p.id}`)).length;
    const dimensao = campanha?'O Último Sino':d ? t(`dimensao.${d.id}.nome` as ChaveTexto) : 'Encontros especiais';
    grupo.append(el('summary', undefined, t('monstro.grupo', { dimensao, n, total: lista.length })));
    if (d) grupo.append(el('p', 'sotaque-dimensao', t(`dimensao.${d.id}.sotaque` as ChaveTexto)));
    const ul = el('ul', 'paginas-monstro');
    // O desenho só é pedido ao abrir o grupo (são até seis atlas por dimensão).
    let aberto = false;
    grupo.addEventListener('toggle', () => {
      if (aberto || !grupo.open) return;
      aberto = true;
      for (const p of lista) ul.append(pagina(p, j, vistas, ctx, ver));
    });
    grupo.append(ul);
    corpo.append(grupo);
  }
}
