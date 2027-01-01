import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
import { janelaComZoom } from './zoom-mapa';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { camadasIniciais, lerSetas, menuDoMapa, type ReferenciasMapa } from './referencias-mapa';
import { mapaDoLugar, type OpcoesDoMapa } from './mapa-lugar';
import { estadoDaEntrada, mostrarProgresso, type HistoricoMapa } from './entradas-mapa';
import { atlasDoReino } from './mapa-reino';
import type { OrientacaoMundo } from './orientacao-mundo';
import { icone } from './icones';
// Os painéis do Mundo (marco 29, 30/10/2026, D-128): a faixa do lugar (nome, canal e o aviso de perigo), o diálogo
// do portal (as vilas descobertas, com o custo em ouro e o pergaminho de retorno) e o mapa do reino com névoa (só
// as regiões descobertas mostram o nome; a vila salva e o lugar atual ficam marcados). O quadro de missões, o banco
// e o mercado ficam em mundo-economia.ts; o chat, o grupo e a troca, em mundo-social.ts (marco 30).
// Texto sempre por `textContent` (nada de HTML montado à mão).

import { t, type ChaveTexto } from '../i18n';
import type { AvisoDoMundo } from '../mundo/avisos';
import { nomeDaEntrada, limitesDasCriaturas, territorioDoLugar, type Reino } from '../mundo/reino';
import { botao, dialogo, paragrafo } from './mundo-dialogos';
import { buscaNoMapa, buscaRegiao } from './busca-regiao';
import { niveisDoPortal } from './niveis-portal';
import { destinoDaPedra } from './pedras-party';

export function abrirRetorno(aviso: Extract<AvisoDoMundo, { tipo: 'destinosRetorno' }>, reino: Reino, viajar: (destino: string) => void): void {
  if (document.querySelector('dialog.escolher-retorno[open]')) return;
  const d = dialogo(t('mundo.retorno.botao'), undefined, 'retorno');
  d.el.classList.add('escolher-retorno');
  d.corpo.append(paragrafo('Escolha o destino. A viagem consome uma pedra de retorno.'));
  const opcao = (rotulo: string, destino: string) => {
    const linha = document.createElement('div');
    linha.className = 'acoes-slot';
    linha.append(botao(rotulo, () => { d.fechar(); viajar(destino); }));
    d.corpo.append(linha);
  };
  const cidade = (id: string) => {
    const r = reino.regioes.find(r => r.id === id);
    return r?.vila?.nome ?? r?.nome ?? id;
  };
  const mesma = aviso.central === aviso.salva;
  opcao((mesma ? 'Vila central · Último save em cidade' : 'Vila central') + ' · ' + cidade(aviso.central), aviso.central);
  if (!mesma) opcao('Último save em cidade · ' + cidade(aviso.salva), aviso.salva);
  for (const m of aviso.aliados ?? []) opcao('Ir até ' + m.nome + ' · ' + destinoDaPedra(reino, m.lugar), 'aliado:' + m.id);
  for (const a of aviso.acampamentos) {
    const regiao = reino.regioes.find(r => r.id === a.regiao);
    opcao((a.nome || (a.party ? 'Barraca da party' : 'Acampamento')) + ' · ' + (regiao?.nome ?? a.regiao), a.destino);
  }
  if (!aviso.acampamentos.length) d.corpo.append(paragrafo('Nenhum acampamento disponível.'));
}

/** Os demais destinos do portal exigem ouro, mesmo com a pedra na mochila. */
export function abrirPortal(aviso: Extract<AvisoDoMundo, { tipo: 'portais' }>, horaDaSala: () => number, viajar: (destino: string, pagamento: 'ouro' | 'pergaminho') => void): void {
  const d = dialogo(t('mundo.portal.titulo'));
  d.corpo.append(paragrafo(t('mundo.portal.texto')));
  if (aviso.destinos.length === 0) d.corpo.append(paragrafo(t('mundo.portal.vazio')));
  const recarga = paragrafo('');
  d.corpo.append(recarga);
  const pagos: HTMLButtonElement[] = [];
  const linhas = [];
  for (const destino of aviso.destinos) {
    const linha = document.createElement('div');
    linha.className = 'acoes-slot';
    const ouro = document.createElement('button');
    ouro.type = 'button';
    ouro.className = 'botao-menu';
    ouro.textContent = (destino.preferida ? 'Preferencial · ' : '') + t('mundo.portal.ouro', { nome: destino.nome, custo: destino.custo }) + (destino.vila === false ? '' : ` · ${t(destino.fechada ? 'mundo.portal.fechada' : 'mundo.portal.aberta')}`);
    if (destino.niveis) ouro.textContent += ' · ' + niveisDoPortal(destino.niveis);
    if (destino.fechada) ouro.title = t('mundo.portal.fechadaDica');
    pagos.push(ouro);
    ouro.addEventListener('click', () => {
      d.fechar();
      viajar(destino.regiao, 'ouro');
    });
    linha.append(ouro);
    if (aviso.temPergaminho && destino.aceitaPedra) {
      const perg = document.createElement('button');
      perg.type = 'button';
      perg.className = 'botao-menu';
      perg.textContent = t('mundo.portal.pergaminho');
      perg.addEventListener('click', () => {
        d.fechar();
        viajar(destino.regiao, 'pergaminho');
      });
      linha.append(perg);
    }
    linhas.push({ nome: destino.nome, el: linha });
  }
  if (linhas.length) {
    const { campo, vazio } = buscaRegiao(linhas);
    d.corpo.append(campo, vazio);
    for (const { el } of linhas) d.corpo.append(el);
  }

  // Só as viagens pagas aguardam a recarga. Releia a hora da sala ao voltar de uma aba em segundo plano.
  let timer: ReturnType<typeof setTimeout>;
  const atualizar = () => {
    if (!d.el.isConnected) return;
    const restante = aviso.livreEm - horaDaSala();
    for (const b of pagos) b.disabled = restante > 0;
    if (restante <= 0) { recarga.remove(); return; }
    recarga.textContent = t('mundo.portal.recarga', { s: Math.ceil(restante / 1000) });
    timer = setTimeout(atualizar, restante % 1000 || 1000);
  };
  d.el.addEventListener('close', () => { clearTimeout(timer); }, { once: true });
  atualizar();
}

/** O texto do aviso de perigo do lugar. */
export function textoDoPerigo(aviso: Extract<AvisoDoMundo, { tipo: 'lugar' }>): string {
  return t(`mundo.perigo.${aviso.perigo}` as ChaveTexto);
}

/** O nome do lugar no topo (com o canal quando não é o 1) e a borda vermelha nas regiões com PvP. */
export function criarFaixaDoLugar(): { elemento: HTMLElement; mostrar: (aviso: Extract<AvisoDoMundo, { tipo: 'lugar' }>) => void } {
  const el = document.createElement('div');
  el.className = 'faixa-lugar';
  el.hidden = true;
  el.setAttribute('role', 'status');
  const nome = document.createElement('strong');
  const perigo = document.createElement('span');
  el.append(nome, perigo);
  let lugarAnterior: string | null = null;
  let sumir: number | undefined;
  return {
    elemento: el,
    mostrar: (a) => {
      // Marco 56 (27/11/2026, D-209): cada andar mostra a faixa de novo, com o andar.
      const chave = `${a.lugar}:${String(a.andar?.numero ?? 0)}`;
      if (lugarAnterior === chave) return;
      lugarAnterior = chave;
      window.clearTimeout(sumir);
      el.hidden = false;
      el.getAnimations().forEach(animacao => { animacao.cancel(); });
      el.style.opacity = '1';
      const duracao = a.pvp && document.body.classList.contains('toque') ? 6000 : 5000;
      const animacao = el.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: a.pvp ? 0.85 : 0.4 }, { opacity: 0, offset: 1 }], { duration: duracao, fill: 'forwards' });
      // Finaliza também por tempo de apresentação quando o navegador reduz os quadros.
      sumir = window.setTimeout(() => { animacao.cancel(); el.style.opacity = '0'; el.hidden = true; }, duracao);
      const nomeDoLugar = a.andar ? `${a.nome} · ${t('mundo.andar', { numero: a.andar.numero, total: a.andar.total })}` : a.nome;
      nome.textContent = a.canal > 1 ? t('mundo.lugarCanal', { nome: nomeDoLugar, canal: a.canal }) : t('mundo.lugar', { nome: nomeDoLugar });
      perigo.textContent = textoDoPerigo(a);
      el.dataset.pvp = a.pvp ? '1' : '0';
    },
  };
}

/** O mapa do reino: a grade das regiões, com névoa nas que o personagem ainda não viu. */
export function abrirMapa(reino: Reino, lugar: string, historico: HistoricoMapa, vilaSalva: string, terreno?: { abrirCidades: () => void; referenciasMapa?: ReferenciasMapa; acampamentos?: readonly import('./mundo-continuo-tela').PontoDeAcampamento[]; ctxDe?: (id: string) => Promise<ContextoSimulacao | null>; ctx: ContextoSimulacao; estado: () => EstadoJogo | null; idLocal: string; membros?: readonly import('../mundo/avisos').MembroVisto[]; orientacao?: OrientacaoMundo; andar?: (ponto: { x: number; y: number }) => void }): void {
  const { descobertas } = historico;
  if (document.querySelector('.mapa-expandido')) return;
  const camadas = camadasIniciais();
  const d = dialogo(t('mundo.mapa.titulo'), undefined, 'mapa');
  const originais = terreno?.referenciasMapa;
  const abrirAliado = originais?.abrirAliado;
  const refs = abrirAliado ? { ...originais, abrirAliado: (m: import('../mundo/avisos').MembroVisto) => { abrirAliado(m, d.fechar); } } : originais;
  d.el.classList.add('mapa-expandido');
  const atual = [...reino.regioes, ...reino.masmorras, ...reino.covis].find(x => lugar.endsWith(`:${x.id}`));
  // 09/11/2026 (D-143): as instruções e a bússola recolhidas (no celular, tomavam meia tela antes do mapa).
  const ajuda = document.createElement('details'); ajuda.className = 'ajuda-mapa';
  // D-205 (25/11/2026): o lugar fica à vista; a ajuda recolhida vai para baixo do mapa do terreno.
  const busca = buscaNoMapa(reino, descobertas, (territorio, id, nome) => {
    territorioAtual = territorio;
    void abrirRegiao(id, nome);
  });
  const topoMapa = document.createElement('div');
  topoMapa.className = 'topo-cartografia';
  topoMapa.append(paragrafo(t('mundo.mapa.lugar', { nome: atual?.nome ?? lugar }), 'localizacao-cartografia'), busca.campo);
  if (terreno) {
    const cidades = botao(t('mundo.mapa.cidades'), () => {
      d.fechar();
      terreno.abrirCidades();
    }, false, 'botao-cabecalho');
    cidades.title = t('mundo.mapa.cidadesDica');
    topoMapa.append(cidades);
  }
  d.corpo.append(topoMapa, busca.vazio, busca.resultados);
  const resumo = document.createElement('summary'); resumo.textContent = t('mundo.mapa.comoUsar');
  ajuda.append(resumo, paragrafo(t('mundo.mapa.instrucoes')));
  const bussola = document.createElement('div'); bussola.className = 'bussola-mapa';
  for (const [direcao, seta] of [['norte', 'seta_ne'], ['leste', 'seta_se'], ['sul', 'seta_so'], ['oeste', 'seta_no']] as const) {
    const eixo = document.createElement('span'); eixo.append(icone(seta), t(`mundo.mapa.${direcao}`)); bussola.append(eixo);
  }
  ajuda.append(bussola);
  if (!terreno) d.corpo.append(ajuda);
  const destinoAtivo = terreno?.orientacao?.destino;
  const statusDestino = paragrafo(destinoAtivo ? t('mundo.mapa.destino', { nome: destinoAtivo.nome }) : '', 'destino-mapa');
  statusDestino.setAttribute('role', 'status');
  const selecionar = (id: string, nome: string) => {
    terreno?.orientacao?.definir({ lugar: id, nome });
    statusDestino.textContent = t('mundo.mapa.destino', { nome });
  };
  d.corpo.append(statusDestino);
  const locais = document.createElement('div');
  locais.className = 'legenda-acampamentos';
  let anteriores: ReturnType<ReferenciasMapa['acampamentos']> | undefined;
  let ultimoDestino = destinoAtivo;
  const atualizarLocais = () => {
    const destino = terreno?.orientacao?.destino;
    if (destino !== ultimoDestino) {
      statusDestino.textContent = destino ? t('mundo.mapa.destino', { nome: destino.nome }) : '';
      ultimoDestino = destino;
    }
    const atuais = refs?.acampamentos() ?? terreno?.acampamentos;
    if (atuais === anteriores) return;
    anteriores = atuais;
    locais.replaceChildren();
    for (const a of atuais ?? []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = [a.nomeParty, a.criador, reino.regioes.find(r => r.id === a.regiao)?.nome ?? a.regiao].filter(Boolean).join(' · ');
      b.dataset.camada = a.barraca ? 'party' : 'meu';
      b.hidden = !(a.barraca ? camadas.party : camadas.meu);
      if (a.cor) b.style.borderLeft = '4px solid ' + a.cor;
      if (a.abrir) b.addEventListener('click', a.abrir);
      locais.append(b);
    }
    locais.setAttribute('aria-label', 'Acampamentos');
  };
  atualizarLocais();
  const chave = `mapa:${reino.id}:marcas`;
  let marcasSalvas: string[] = [];
  try {
    const valor: unknown = JSON.parse(lerOpcao(chave) ?? '[]');
    if (Array.isArray(valor)) marcasSalvas = valor.filter((x): x is string => typeof x === 'string');
  } catch { /* Armazenamento indisponível: marcas funcionam nesta abertura. */ }
  const marcar = (b: HTMLButtonElement, id: string, nome: string) => {
    const atualizar = () => { b.setAttribute('aria-pressed', String(marcasSalvas.includes(id))); };
    atualizar();
    b.addEventListener('click', () => {
      marcasSalvas = marcasSalvas.includes(id) ? marcasSalvas.filter(x => x !== id) : [...marcasSalvas, id];
      atualizar();
      if (marcasSalvas.includes(id)) selecionar(id, nome);
      else if (terreno?.orientacao?.destino?.lugar === id) { terreno.orientacao.definir(null); statusDestino.textContent = ''; }
      try { salvarOpcao(chave, JSON.stringify(marcasSalvas)); } catch { /* sem persistência local */ }
    });
  };
  const grade = document.createElement('div');
  grade.className = 'mapa-reino';
  const atlas = document.createElement('div');
  const botoesReinos = new Map<string,HTMLButtonElement>();
  let territorioAtual = territorioDoLugar(reino,atual?.id??reino.inicio);
  const acampamentosVisiveis = () => (refs?.acampamentos() ?? terreno?.acampamentos ?? []).filter(a => a.barraca ? camadas.party : camadas.meu);
  const desenharReino = (mapa: Reino) => {
  territorioAtual = mapa;
  grade.textContent='';
  atlas.replaceChildren(atlasDoReino(mapa, lugar, descobertas, (id, nome) => { void abrirRegiao(id, nome); }, acampamentosVisiveis(), refs?.membros() ?? [], refs?.abrirAliado));
  for(const [id,b] of botoesReinos)b.setAttribute('aria-pressed',String(id===mapa.id));
  grade.style.gridTemplateColumns = `repeat(${String(mapa.largura)}, 1fr)`;
  for (let gy = 0; gy < mapa.altura; gy++) {
    for (let gx = 0; gx < mapa.largura; gx++) {
      const r = mapa.regioes.find((x) => x.gx === gx && x.gy === gy);
      const celula = document.createElement('div');
      celula.className = 'regiao-mapa';
      if (!r) {
        grade.append(celula);
        continue;
      }
      const vista = descobertas.includes(`regiao:${r.id}`);
      celula.dataset.vista = vista ? '1' : '0';
      celula.dataset.perigo = vista ? r.perigo : 'desconhecido';
      const nome = document.createElement('span');
      nome.textContent = vista ? r.nome : t('mundo.mapa.desconhecida');
      celula.append(nome);
      const marcas: string[] = [];
      for (const m of terreno?.membros ?? []) if (m.lugar === `regiao:${r.id}` || r.estruturas.some(e => m.lugar === `${e.destino.tipo}:${e.destino.id}`)) marcas.push(m.nome);
      if (lugar === `regiao:${r.id}`) marcas.push(t('mundo.mapa.aqui'));
      if (acampamentosVisiveis().some(a => a.regiao === r.id)) marcas.push(t('mapa.marco.acampamento'));
      if (vilaSalva === r.id) marcas.push(t('mundo.mapa.vila'));
      if (vista) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'marcar-lugar';
        b.textContent = t('mundo.mapa.abrirRegiao', { nome: r.nome });
        b.addEventListener('click', () => { void abrirRegiao(`regiao:${r.id}`, r.nome); });
        const [min, max] = limitesDasCriaturas(mapa, r);
        marcas.push(t('mundo.mapa.niveis', { min, max }));
        celula.append(b);
        // As estruturas descobertas (as escondidas só depois de achadas).
        for (const e of r.estruturas) if (!e.escondida || descobertas.includes(`${e.destino.tipo}:${e.destino.id}`)) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'marcar-lugar';
          const nome = nomeDaEntrada(mapa, e, terreno?.ctx.conteudo.dimensoes);
          b.textContent = t('mundo.mapa.marcar', { nome });
          mostrarProgresso(b, estadoDaEntrada(e, historico));
          marcar(b, `${e.destino.tipo}:${e.destino.id}`, nome);
          celula.append(b);
        }
      }
      if (marcas.length > 0) {
        const extra = document.createElement('small');
        extra.textContent = marcas.join(' · ');
        celula.append(extra);
      }
      grade.append(celula);
    }
  }
  };
  const escolhas=document.createElement('div');escolhas.className='acoes-slot';
  for(const territorio of reino.territorios??[reino]) {
    const b=document.createElement('button');b.type='button';b.className='botao-cabecalho';
    const membros=(terreno?.membros??[]).filter(m=>[...territorio.regioes,...territorio.masmorras,...territorio.covis].some(l=>m.lugar?.endsWith(`:${l.id}`)));
    b.textContent=territorio.nome+(membros.length?` · ${membros.map(m=>m.nome).join(', ')}`:'');
    b.addEventListener('click',()=>{desenharReino(territorio);});botoesReinos.set(territorio.id,b);escolhas.append(b);
  }
  desenharReino(territorioAtual);
  const local = document.createElement('section');
  const geografia = document.createElement('section');
  const lista = document.createElement('section');
  local.className = 'painel-cartografia'; geografia.className = 'painel-cartografia'; lista.className = 'painel-cartografia';
  geografia.append(atlas); lista.append(grade);
  const abas = document.createElement('div'); abas.className = 'abas-cartografia';
  const opcoes = [
    ...(terreno ? [{ nome: t('mundo.mapa.terreno'), painel: local }] : []),
    { nome: t('mundo.mapa.atlas'), painel: geografia },
    { nome: t('mundo.mapa.lista'), painel: lista },
  ];
  const botoes = opcoes.map(opcao => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'botao-cabecalho'; b.textContent = opcao.nome;
    b.addEventListener('click', () => { mostrar(opcao.painel); });
    abas.append(b); return b;
  });
  const mostrar = (painel: HTMLElement) => {
    opcoes.forEach((opcao, i) => { opcao.painel.hidden = opcao.painel !== painel; botoes[i]?.setAttribute('aria-pressed', String(opcao.painel === painel)); });
    escolhas.hidden = painel === local;
    if (painel !== local) desenharReino(territorioAtual);
  };
  let consulta = 0;
  async function abrirRegiao(id: string, nome: string) {
    if (!terreno) { selecionar(id, nome); return; }
    const vez = ++consulta;
    mostrar(local);
    d.el.dataset.zoom = '0';
    local.replaceChildren(paragrafo(t('mundo.mapa.carregando')));
    if (id === lugar) refs?.observarMapa?.(null);
    const contexto = id === lugar ? terreno.ctx : await terreno.ctxDe?.(id);
    if (vez !== consulta || !d.el.isConnected) return;
    if (contexto) desenharLocal(contexto, id, nome);
    else local.replaceChildren(paragrafo(t('mundo.portalT.semMapa')));
  }
  function desenharLocal(contexto: ContextoSimulacao, id: string, nome: string) {
    if (!terreno) return;
    const indice = document.createElement('aside');
    indice.className = 'indice-cartografia';
    indice.setAttribute('aria-label', t('mundo.mapa.pontosTerreno'));
    const continuo = !!refs?.atlas && id.startsWith('regiao:');
    const opcoes: OpcoesDoMapa = { atualizarLocais, referencias: continuo || id === lugar ? refs : undefined, camadas, distante: id !== lugar };
    const canvas = mapaDoLugar(continuo ? terreno.ctx : contexto, continuo || id === lugar ? terreno.estado : () => null,
      terreno.idLocal, id, historico, terreno.orientacao, undefined, continuo || id === lugar ? terreno.andar : undefined, indice, opcoes);
    const { janela, zoom } = janelaComZoom(canvas, d.el, { reduzir: t('mundo.mapa.reduzir'), ampliar: t('mundo.mapa.ampliar') }, opcoes.ampliar);
    if (opcoes.centralizar) {
      canvas.classList.add('mapa-continuo');
      const centro = document.createElement('button');
      centro.type = 'button'; centro.className = 'botao-cabecalho';
      centro.textContent = 'Centralizar';
      centro.addEventListener('click', opcoes.centralizar);
      zoom.append(centro);
    }
    const filtros = menuDoMapa(refs?.setas ?? lerSetas(), camadas, () => {
      for (const b of locais.querySelectorAll('button')) b.hidden = !(b.dataset.camada === 'party' ? camadas.party : camadas.meu);
      opcoes.repintar?.();
    });
    // D-205 (25/11/2026): o mapa e o índice dos pontos lado a lado; a chave curta dos símbolos acima.
    const prancha = document.createElement('div');
    prancha.className = 'prancha-cartografia';
    prancha.append(janela);
    const legenda = document.createElement('ul');
    legenda.className = 'chaves-cartografia';
    for (const simbolo of ['eu', 'acampamento', 'saida', 'portao', 'ninho', 'chefe', 'ponto'] as const) {
      const item = document.createElement('li');
      item.dataset.simbolo = simbolo;
      item.textContent = t(`mundo.mapa.chave.${simbolo}`);
      legenda.append(item);
    }
    zoom.prepend(legenda);
    const regiao = reino.regioes.find(r => id === `regiao:${r.id}`);
    let titulo = nome;
    if (regiao && descobertas.includes(id)) {
      const [min, max] = limitesDasCriaturas(reino, regiao);
      titulo += ' · ' + t('mundo.mapa.niveis', { min, max });
    }
    const lateral = document.createElement('div');
    lateral.className = 'opcoes-cartografia';
    lateral.append(filtros, indice);
    prancha.append(lateral);
    local.replaceChildren(zoom, prancha, locais, paragrafo(titulo), ajuda);
  }
  if (terreno) desenharLocal(terreno.ctx, lugar, atual?.nome ?? lugar);
  d.corpo.append(abas, escolhas, local, geografia, lista);
  const topo = d.el.querySelector('.modal-topo');
  const ajustarAbas = () => {
    if (topo && window.innerHeight <= 510 && window.innerWidth >= 620) topo.insertBefore(abas, topo.lastElementChild);
    else d.corpo.insertBefore(abas, escolhas);
  };
  ajustarAbas();
  window.addEventListener('resize', ajustarAbas);
  d.el.addEventListener('close', () => {
    window.removeEventListener('resize', ajustarAbas);
    refs?.observarMapa?.(null);
  });
  mostrar(terreno ? local : geografia);
}

/** O texto do aviso curto (o que não abre diálogo); null quando o aviso não é para a faixa de avisos. */
export function textoDoAviso(a: AvisoDoMundo): string | null {
  switch (a.tipo) {
    case 'perdaReputacao': return 'NPC morto em ' + a.regiao + ' · −1 reputação' + (a.vila ? ' em ' + a.vila : '');
    case 'ajudaNpc': return 'Ajuda em combate · +' + a.pontos.toLocaleString('pt-BR') + ' de reputação em ' + a.vila;
    case 'encontroMissao': return `${a.nome} pede ajuda em ${a.regiao}. Há ${a.vagas} vaga(s) até ${new Date(a.ate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`;
    case 'salvo':
      return t('mundo.salvo');
    case 'descoberta':
      return t('mundo.descoberta', { nome: a.nome });
    case 'recompensa': {
      // Marco 30 (D-129): a recompensa da missão diz o ouro e a XP.
      const extras = [a.ouro ? t('mundo.quadro.ouro', { ouro: a.ouro }) : '', a.xp ? t('mundo.quadro.xp', { xp: a.xp }) : ''].filter((x) => x !== '');
      if (a.reputacao) extras.push('+1 reputação em ' + a.reputacao);
      return extras.length > 0 ? t('mundo.recompensaCom', { nome: a.nome, extras: extras.join(' · ') }) : t('mundo.recompensa', { nome: a.nome });
    }
    case 'recusa':
      return t(`mundo.recusa.${a.motivo}` as ChaveTexto);
    // Marco 38 (D-142): a conjuração da Pedra de retorno.
    case 'retorno':
      return t(`mundo.retorno.${a.fim ?? 'inicio'}` as ChaveTexto);
    default:
      return null;
  }
}
