import { relacao } from '../modos/relacao';
import { etapaNoAtlas } from '../mundo/orientacao-atlas';
import { pontosDoMapa } from './pontos-mapa';
import { criarFundoDoMapa, janelaDoMapa } from './terreno-mapa';
import { aliadoDaParty, camadasIniciais, cidadesDoMapa, grupoDoMarco, referenciasVivas, type Camadas, type ReferenciasMapa } from './referencias-mapa';
import { desenharIndicador, indicadores, marcarJogador } from './indicadores-mapa';
import { ligarArrastoDoMapa } from './zoom-mapa';
import { marcadorDaEntidade } from './minimapa';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { t } from '../i18n';
import { nomeDaEntrada, portaDa, reinoDoConteudo } from '../mundo/reino';
import { proximaEtapa } from '../mundo/orientacao';
import { tipoEm } from '../world/fase';
import { cartografia, rosaDosVentos } from './cartografia';
import { lapideAtiva, type OrientacaoMundo } from './orientacao-mundo';
import { desenharMarco, marcosDaFase, marcosDoEstado, type MarcoDoMapa, type TipoDeMarco } from './marcos-do-mapa';
import { FONTE_DO_JOGO } from './runa-texto';
import { lerLugar } from '../mundo/lugares';

/** 09/11/2026 (D-143): o modo de escolher um ponto (o destino do Portal temporário), no lugar de marcar. */
export interface EscolhaNoMapa {
  escolher: (c: { x: number; y: number }) => void;
  escolhido: () => { x: number; y: number } | null;
}

export interface OpcoesDoMapa {
  referencias?: ReferenciasMapa | undefined;
  camadas: Camadas;
  distante: boolean;
  ampliar?: (zoom: number) => void;
  centralizar?: () => void;
  repintar?: () => void;
  atualizarLocais?: () => void;
}

/** O exterior usa o atlas de colisão da cena. Interiores e a seleção de portal conservam a fase local. */
export function mapaDoLugar(ctx: ContextoSimulacao, estado: () => EstadoJogo | null, idLocal: string, lugar: string, descobertas: readonly string[], orientacao?: OrientacaoMundo, escolha?: EscolhaNoMapa, andar?: (ponto: { x: number; y: number }) => void, indice?: HTMLElement, opcoes?: OpcoesDoMapa): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.className = 'mapa-terreno'; c.width = 1000; c.height = 520; c.tabIndex = 0;
  c.setAttribute('aria-label', t('mundo.mapa.pontos'));
  const g = c.getContext('2d');
  if (!g) return c;
  const fase = ctx.fase;
  const refs = opcoes?.referencias;
  const atlas = refs?.atlas ?? null;
  const camadas = opcoes?.camadas ?? camadasIniciais();
  const reino = reinoDoConteudo(ctx.conteudo);
  const cidades = refs ? cidadesDoMapa(reino, refs) : [];
  const estrelas = pontosDoMapa(atlas, fase, lugar);
  const terreno = criarFundoDoMapa(fase);
  const area = atlas?.atlas.areas.get(lugar.slice('regiao:'.length));
  const inicial = area ? { x: area.x + area.largura / 2, y: area.y + area.altura / 2 } : { x: fase.largura / 2, y: fase.altura / 2 };
  let foco = opcoes?.distante ? inicial : null;
  let escala = 1;
  let mapa = cartografia(fase.largura, fase.altura, c.width, c.height, 30);
  let sinais: ReturnType<typeof indicadores> = [];
  let destinos: MarcoDoMapa[] = [];
  let anterior: typeof fase.ambientes | null = null;
  const atualizarMarcos = () => {
    if (anterior === fase.ambientes) return;
    anterior = fase.ambientes;
    destinos = marcosDaFase(fase, nomeDoDestino);
    for (const r of reino.regioes) {
      const reg = atlas?.regioes.get(r.id);
      if (atlas ? !reg : lugar !== 'regiao:' + r.id) continue;
      const e0 = r.estruturas[0], f0 = fase.estruturas?.[0];
      const dx = reg ? reg.area.x + reg.area.dx : e0 && f0 ? f0.x - e0.x : 0;
      const dy = reg ? reg.area.y + reg.area.dy : e0 && f0 ? f0.y - e0.y : 0;
      for (const e of r.estruturas) {
        if (e.escondida && !descobertas.includes(e.destino.tipo + ':' + e.destino.id)) continue;
        const p = portaDa(e).frente;
        destinos.push({ tipo: 'masmorra', x: p.x + dx, y: p.y + dy, rotulo: nomeDaEntrada(reino, e, ctx.conteudo.dimensoes) });
      }
    }
    if (indice) {
      const abertos = Array.from(indice.querySelectorAll('details[open] summary'), el => el.textContent);
      const novo = !indice.childElementCount;
      indice.replaceChildren();
      const locais = destinos.filter(m => !atlas || estrelas.local(m).lugar === lugar);
      preencherIndice(indice, locais, seguir);
      if (!novo) for (const el of indice.querySelectorAll('details')) el.open = abertos.includes(el.querySelector('summary')?.textContent ?? '');
    }
  };
  const nomeDoDestino = (id: string) => {
    if (!descobertas.includes(id)) {
      const lado = fase.passagens?.find(p => p.destino === id)?.lado;
      return lado ? t('mundo.mapa.travessia', { lado: t(`mundo.mapa.${lado}`) }) : t('mundo.mapa.desconhecida');
    }
    const l = lerLugar(reino, id);
    return l?.tipo === 'regiao' ? l.regiao.nome : null;
  };
  const seguir = (marco: MarcoDoMapa) => {
    if (!marco.rotulo) return;
    const ponto = { x: Math.floor(marco.x), y: Math.floor(marco.y) };
    orientacao?.definir({ ...estrelas.local(ponto), nome: marco.rotulo });
    andar?.(ponto);
    desenhar();
  };
  let cursor = inicial;
  let mostrarCursor = false;
  // O rótulo tenta acima, abaixo e mais acima do marco; com as três posições ocupadas, fica sem rótulo.
  const ocupados: { x: number; y: number; largura: number }[] = [];
  const rotulo = (nome: string, x: number, y: number, cor = '#fff0c9') => {
    if (x < 0 || x > c.width || y < 0 || y > c.height) return;
    g.font = `600 16px "${FONTE_DO_JOGO}", Georgia, serif`;
    const largura = Math.min(220, g.measureText(nome).width + 16);
    const esquerda = Math.max(20, Math.min(c.width - largura - 20, x - largura / 2));
    for (const topo of [y - 39, y + 17, y - 62, y + 40]) {
      if (topo < 20 || topo + 22 > c.height - 20 ||
        ocupados.some(r => topo < r.y + 25 && topo + 25 > r.y && esquerda < r.x + r.largura + 4 && esquerda + largura + 4 > r.x)) continue;
      ocupados.push({ x: esquerda, y: topo, largura });
      g.save();
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#201710dc';
      g.strokeText(nome, esquerda + largura / 2, topo + 16, largura - 10);
      g.fillStyle = cor;
      g.fillText(nome, esquerda + largura / 2, topo + 16, largura - 10);
      g.restore();
      break;
    }
  };
  const desenhar = () => {
    // Em retrato sobra altura e falta largura para ler os nomes. A matriz e os cliques
    // acompanham a rotação sem esticar o terreno nem encolher os ícones.
    const retrato = atlas && window.innerWidth < 620 && window.innerHeight > window.innerWidth;
    const largura = retrato ? 600 : 1000;
    if (c.width !== largura) {
      c.width = largura;
      c.height = retrato ? 600 : 520;
    }
    g.clearRect(0, 0, c.width, c.height);
    ocupados.length = 0;
    atualizarMarcos();
    opcoes?.atualizarLocais?.();
    const atual = estado(), eu = atual?.entidades.find(e => e.id === idLocal);
    const centro = foco ?? eu ?? inicial;
    if (atlas) {
      if (foco) refs?.observarMapa?.(foco);
      mapa = janelaDoMapa(centro, c.width, c.height, 2.55 * escala);
    }
    if (!mostrarCursor) cursor = mapa.celula(c.width / 2, c.height / 2);
    terreno(g, mapa, c.width, c.height);
    const cx = c.width / 2, cy = c.height / 2;
    const sombra = g.createRadialGradient(cx, cy, 160, cx, cy, Math.hypot(cx, cy));
    sombra.addColorStop(0, '#160e0900'); sombra.addColorStop(1, '#160e0999');
    g.fillStyle = sombra; g.fillRect(0, 0, c.width, c.height);
    const destino = orientacao?.destino;
    const etapa = !destino ? null : atlas ? etapaNoAtlas(reino, atlas.atlas, refs?.lugar() ?? lugar, destino) : proximaEtapa(reino, lugar, destino, fase);
    if (etapa?.ponto) {
      const b = mapa.ponto(etapa.ponto.x, etapa.ponto.y);
      g.strokeStyle = '#f6ce78'; g.lineWidth = 2; g.setLineDash([7, 6]);
      if (eu) {
        const a = mapa.ponto(eu.x, eu.y);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      g.setLineDash([]);
      g.strokeRect(b.x - 7, b.y - 7, 14, 14);
    }
    const visivel = (m: MarcoDoMapa) => {
      const p = mapa.ponto(m.x, m.y);
      return p.x >= 0 && p.x <= c.width && p.y >= 0 && p.y <= c.height && camadas[grupoDoMarco(m.tipo)];
    };
    const vivos = atual ? marcosDoEstado(atual).filter(m => m.tipo !== 'masmorra' && m.tipo !== 'acampamento'
      && m.tipo !== 'noturno' && m.tipo !== 'mercador') : [];
    const marcos = [...destinos, ...vivos].filter(visivel);
    const pontos = refs ? referenciasVivas(refs, atual, eu, cidades).filter(p => camadas[p.tipo]) : [];
    sinais = indicadores(pontos, mapa.ponto, eu ?? centro, c.width, c.height);
    for (const p of sinais) ocupados.push({ x: p.x - 13, y: p.y - 13, largura: 26 });
    for (const m of marcos) {
      if (m.tipo === 'casa') continue;
      const p = mapa.ponto(m.x, m.y);
      ocupados.push({ x: p.x - 9, y: p.y - 11, largura: 18 });
    }
    for (const p of sinais) {
      if (!p.borda || p.alvo.tipo === 'aliado') rotulo(p.alvo.nome, p.x, p.y, p.alvo.cor);
    }
    for (const m of marcos) {
      if (m.tipo === 'casa') continue;
      const p = mapa.ponto(m.x, m.y);
      desenharMarco(g, m.tipo, p.x, p.y, 18);
    }
    // Só os lugares de passagem, de caça e os ninhos levam rótulo no papel; os serviços ficam no índice.
    for (const m of marcos) {
      if (!m.rotulo || !COM_ROTULO.has(m.tipo)) continue;
      const p = mapa.ponto(m.x, m.y);
      rotulo(m.rotulo, p.x, p.y, m.tipo === 'saida' ? '#c6ffdb' : m.tipo === 'ninho' ? '#ffcfa1' : undefined);
    }
    if (camadas.marcas) for (const p of estrelas.visiveis()) {
      const q = mapa.ponto(p.x, p.y);
      g.fillStyle = '#ffe0a0'; g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, raio = i % 2 ? 4 : 10;
        const x = q.x + Math.cos(a) * raio, y = q.y + Math.sin(a) * raio;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.fill();
    }
    const chefes: MarcoDoMapa[] = [];
    for (const entidade of atual?.entidades ?? []) {
      if (entidade.id === idLocal || (refs && aliadoDaParty(eu, entidade))) continue;
      const marcador = marcadorDaEntidade(ctx, idLocal, entidade, eu, atual ?? undefined);
      if (!marcador || (!camadas.inimigos && eu && relacao(eu, entidade, ctx.modo) === 'hostil')) continue;
      const p = mapa.ponto(entidade.x, entidade.y);
      if (marcador.chefe) {
        chefes.push({ tipo: 'chefe', x: p.x, y: p.y, rotulo: t('mapa.marco.chefe', { nome: entidade.nome, nivel: entidade.nivel }) });
        continue;
      }
      g.fillStyle = marcador.cor;
      g.beginPath();
      g.arc(p.x, p.y, marcador.r * 1.8, 0, Math.PI * 2);
      g.fill();
    }
    for (const p of chefes) {
      desenharMarco(g, 'chefe', p.x, p.y - 10, 24);
      if (p.rotulo) rotulo(p.rotulo, p.x, p.y - 20, '#ffdc9e');
    }
    for (const p of sinais) desenharIndicador(g, p);
    if (eu) marcarJogador(g, mapa.ponto(eu.x, eu.y), 7);
    if (!sinais.some(p => p.x < 98 && p.y < 78)) rosaDosVentos(g, 53, 37, 29);
    // 09/11/2026 (D-143): a lápide de quem morreu (5 min) e o ponto escolhido para o portal.
    const lapide = lapideAtiva(orientacao, Date.now());
    if (lapide && (lapide.lugar === lugar || (atlas && lapide.lugar.startsWith('regiao:')))) {
      const p = estrelas.global(lapide.lugar, lapide.ponto);
      const q = mapa.ponto(p.x, p.y);
      g.fillStyle = '#d9d4ff'; g.strokeStyle = '#1b1530'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(q.x - 6, q.y - 12, 12, 16, [6, 6, 1, 1]); g.fill(); g.stroke();
      g.strokeStyle = '#1b1530'; g.beginPath(); g.moveTo(q.x, q.y - 9); g.lineTo(q.x, q.y); g.moveTo(q.x - 3, q.y - 6); g.lineTo(q.x + 3, q.y - 6); g.stroke();
      rotulo(t('mundo.lapide.nome'), q.x, q.y, '#d9d4ff');
    }
    const alvo = escolha?.escolhido();
    if (alvo) {
      const q = mapa.ponto(alvo.x, alvo.y);
      g.strokeStyle = '#5ce1ff'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(q.x, q.y, 11, 6, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(q.x, q.y - 12, 6, 11, 0, 0, Math.PI * 2); g.stroke();
    }
    if (mostrarCursor) { const p = mapa.ponto(cursor.x, cursor.y); g.strokeStyle = '#ffffff'; g.strokeRect(p.x - 8, p.y - 8, 16, 16); }
  };
  const marcar = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= fase.largura || y >= fase.altura) return;
    if (atlas && tipoEm(fase, x, y) === 'vazio') return;
    if (escolha) {
      escolha.escolher({ x, y });
      desenhar();
      return;
    }
    const q = mapa.ponto(x, y);
    const destino = destinos.find((m) => {
      if (!m.rotulo || m.tipo === 'casa' || !camadas[grupoDoMarco(m.tipo)]) return false;
      const p = mapa.ponto(m.x, m.y);
      return Math.hypot(p.x - q.x, p.y - q.y) < 13;
    });
    if (destino?.rotulo && orientacao) {
      seguir(destino);
      return;
    }
    const perto = camadas.marcas && estrelas.visiveis().find(p => {
      const a = mapa.ponto(p.x, p.y);
      return Math.hypot(a.x - q.x, a.y - q.y) < 14;
    });
    const ponto = perto || { x, y };
    const local = estrelas.local(ponto);
    const ativo = orientacao?.destino;
    if (perto && (!orientacao || (ativo?.lugar === local.lugar && ativo.ponto?.x === local.ponto.x && ativo.ponto.y === local.ponto.y))) {
      estrelas.alterar(ponto, true);
      orientacao?.definir(null);
    } else if (perto || estrelas.alterar(ponto, false)) {
      orientacao?.definir({ ...local, nome: t('mundo.mapa.ponto', local.ponto) });
      andar?.(ponto);
    }
    desenhar();
  };
  if (opcoes) {
    opcoes.repintar = desenhar;
    if (atlas) {
      opcoes.ampliar = valor => { escala = valor; c.dataset.escala = String(escala); desenhar(); };
      opcoes.centralizar = () => { foco = null; refs?.observarMapa?.(null); desenhar(); };
      ligarArrastoDoMapa(c, () => true, (dx, dy) => {
        const base = foco ?? estado()?.entidades.find(e => e.id === idLocal) ?? inicial;
        const q = { x: base.x - (dy + dx / 2) / mapa.matriz.a, y: base.y - (dy - dx / 2) / mapa.matriz.a };
        if (atlas.regiaoEm(q.x, q.y)) { foco = q; desenhar(); }
      });
    }
  }
  c.addEventListener('click', e => {
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * c.width, y = (e.clientY - r.top) / r.height * c.height;
    for (const a of sinais) {
      if (a.alvo.abrir && Math.hypot(a.x - x, a.y - y) < a.lado * .68) { a.alvo.abrir(); return; }
    }
    const p = mapa.celula(x, y);
    marcar(p.x, p.y);
  });
  c.addEventListener('keydown', e => {
    const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (delta) { e.preventDefault(); mostrarCursor = true; cursor = { x: Math.max(0, Math.min(fase.largura - 1, cursor.x + (delta[0] ?? 0))), y: Math.max(0, Math.min(fase.altura - 1, cursor.y + (delta[1] ?? 0))) }; desenhar(); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); marcar(cursor.x, cursor.y); }
  });

  desenhar();
  // Escondido (outra aba do painel), o mapa não redesenha.
  const timer = window.setInterval(() => {
    if (!c.isConnected) clearInterval(timer);
    else if (!c.closest('[hidden]')) desenhar();
  }, 250);
  return c;
}

const COM_ROTULO: ReadonlySet<TipoDeMarco> = new Set<TipoDeMarco>(['saida', 'portao', 'masmorra', 'ninho']);

const GRUPOS_DO_INDICE: readonly { nome: 'mundo.mapa.indice.entradas' | 'mundo.mapa.indice.ninhos' | 'mundo.mapa.indice.servicos'; tipos: readonly TipoDeMarco[] }[] = [
  { nome: 'mundo.mapa.indice.entradas', tipos: ['masmorra', 'portao', 'saida'] },
  { nome: 'mundo.mapa.indice.ninhos', tipos: ['ninho'] },
  { nome: 'mundo.mapa.indice.servicos', tipos: ['banco', 'ferreiro', 'mercado', 'taverna', 'alquimista'] },
];

/** O índice ao lado do mapa: os pontos com nome, por grupo; um clique segue o ponto como o clique no marco. */
function preencherIndice(indice: HTMLElement, marcos: readonly MarcoDoMapa[], seguir: (marco: MarcoDoMapa) => void): void {
  for (const [i, grupo] of GRUPOS_DO_INDICE.entries()) {
    const pontos = marcos.filter(m => m.rotulo && grupo.tipos.includes(m.tipo));
    if (pontos.length === 0) continue;
    const secao = document.createElement('details');
    secao.open = i === 0;
    const titulo = document.createElement('summary');
    titulo.textContent = t(grupo.nome);
    secao.append(titulo);
    for (const marco of pontos) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.marco = marco.tipo;
      b.textContent = marco.rotulo ?? '';
      b.addEventListener('click', () => { seguir(marco); });
      secao.append(b);
    }
    indice.append(secao);
  }
}
