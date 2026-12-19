import { ensaioDeCadencia } from './ensaio-cadencias';
import { Continuos } from './render/vfx/grimorio/continuos';
import { formatarChave } from './combat/chave-habilidade';
import { levaRuna } from './combat/encaixe-runa';
import { PONTAS_ELEMENTAIS, type PontaElemental } from './progression/vinculo';
import { ritmoDoCanal } from './combat/entrega/cadencias';
import { previaDeVoo } from './render/vfx/grimorio/previa';
import { corDe, ficha, prepararForma, resolver as resolverForma } from './render/vfx/grimorio/cena';
// Galeria de efeitos (marco 26, 29/10/2026, D-124): ?galeria=efeitos[&visao=iso]. Ferramenta para revisar as
// assinaturas das skills sem jogar: a lista por classe (com as ultimates), as gerais, as dos inimigos e uma gerada
// por elemento e forma; tocar numa skill solta o efeito de quem conjura (à esquerda) num boneco (à direita), na visão
// de cima ou isométrica. "Tocar todas" percorre a lista. Fora do ensaio de cadências, as fases da assinatura são chamadas
// direto, com as mesmas peças do jogo (partículas, pincel, marcas e deslize).

import { Graphics } from 'pixi.js';
import type { AssinaturaVisual } from './combat/assinaturas-visuais';
import { resolverHabilidade } from './combat/compilar-habilidade';
import type { Habilidade } from './combat/habilidades';
import { conteudoOficial } from './core/conteudo';
import { BALANCE_PADRAO } from './core/contexto';
import { CELULA_PX } from './render/camera-calculo';
import { desenharEstadoDoBestiario, sinalDoEstado } from './render/estados-bestiario';
import { ControladorImpacto } from './render/impacto';
import { prepararEfeitos } from './render/vfx/preparar';
import { SistemaParticulas } from './render/particulas';
import { centroDaCelula, criarProjecao, type Projecao } from './render/projecao';
import { criarPalco } from './render/stage';
import { ASSINATURAS } from './render/vfx/assinaturas';
import type { P } from './render/vfx/cena';
import { DiretorVfx } from './render/vfx/diretor';
import { PreviaFormaEspectral } from './render/previa-forma-espectral';
import { ehPosturaElemental } from './combat/posturas-elementais';
import { assinaturaDe, formaVfx } from './render/vfx/resolver';
import type { Ultimate } from './combat/ultimates';
import type { Estilo } from './progression/estilos';

const LARGURA = 14;
const ALTURA = 10;
const CONJURADOR: P = { x: 3, y: 5 };
const BONECO_INICIAL: P = { x: 8, y: 5 };
const INTERVALO_TODAS_MS = 1700;

interface Grupo {
  titulo: string;
  ids: string[];
}

/** As skills por grupo: cada classe (exclusivas e ultimates), as gerais, as dos inimigos e as geradas. */
const FORMAS = ['Comum', 'Épica', 'Lendária', 'Última'];

function grupos(): { grupos: Grupo[]; habilidade: (id: string) => Habilidade | undefined; ultimate: (id: string) => Ultimate | undefined; estilosDa: (classe: string) => readonly Estilo[] } {
  const c = conteudoOficial();
  const ctx = { conteudo: c, balance: BALANCE_PADRAO };
  // Marco 27 (D-126): `id#n` é o básico de uma arma na forma n (Comum 0 a Última 3).
  const habilidade = (id: string) => {
    const base = id.split('#')[0] ?? id;
    return resolverHabilidade(ctx, base) ?? c.habilidades.get(base);
  };
  const usados = new Set<string>();
  const lista: Grupo[] = [];
  for (const classe of c.classes.values()) {
    const ids = [classe.ataqueBasico, ...classe.exclusivas].filter((id): id is string => !!id && !!habilidade(id));
    lista.push({ titulo: classe.nome, ids });
    for (const id of ids) usados.add(id);
  }
  // Marco 59 (06/12/2026, D-214): as ultimates de cada classe (uma por par de skills); as etapas não aparecem sozinhas.
  for (const classe of c.classes.values()) {
    const ids = [...c.ultimates.values()].filter((u) => u.classe === classe.id).map((u) => u.id);
    if (ids.length) lista.push({ titulo: `Ultimates · ${classe.nome}`, ids });
  }
  const ults = [...c.ultimates.keys()];
  for (const id of c.habilidades.keys()) if (ults.some((u) => id === u || (id.startsWith(`${u}_`) && /_\d+$/.test(id)))) usados.add(id);
  const resto = [...c.habilidades.values()].filter((h) => !usados.has(h.id) && !h.passiva).map((h) => h.id);
  lista.push({ titulo: 'Gerais e inimigos', ids: resto });
  // Uma gerada por elemento e forma (as sementes que cobrem as combinações).
  const geradas = new Map<string, string>();
  for (let semente = 1; semente < 3000 && geradas.size < 48; semente++) {
    const id = `g_${semente}_1`;
    const h = habilidade(id);
    if (h?.elemento) {
      const k = `${h.elemento}:${formaVfx(h)}`;
      if (!geradas.has(k)) geradas.set(k, id);
    }
  }
  lista.push({ titulo: 'Geradas (elemento e forma)', ids: [...geradas.values()] });
  // Marco 27 (D-126): o básico de cada arma de classe nas 4 formas (o efeito cresce com a raridade).
  const basicos = [...new Set([...c.armas.armas.values()].map((a) => a.basico))];
  lista.push({ titulo: 'Armas (Comum, Épica, Lendária, Última)', ids: basicos.flatMap((b) => [0, 1, 2, 3].map((t) => `${b}#${String(t)}`)) });
  return { grupos: lista, habilidade, ultimate: (id) => c.ultimates.get(id), estilosDa: (classe) => c.estilos.get(classe) ?? [] };
}

/** As células da área (sem paredes: a galeria é um chão liso). */
function celulasDe(h: Habilidade, origem: P, mira: P): P[] {
  const r = Math.max(1, h.raioArea);
  const saida: P[] = [];
  const dx = mira.x - origem.x;
  const dy = mira.y - origem.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  for (let x = 0; x < LARGURA; x++) {
    for (let y = 0; y < ALTURA; y++) {
      const ox = x - origem.x;
      const oy = y - origem.y;
      const t = (ox * dx + oy * dy) / (dist * dist);
      const ang = Math.abs(Math.atan2(oy, ox) - Math.atan2(dy, dx));
      const dentro =
        h.tipoArea === 'ao_redor'
          ? Math.max(Math.abs(ox), Math.abs(oy)) <= r && (ox !== 0 || oy !== 0)
          : h.tipoArea === 'linha'
            ? t > 0 && t * dist <= Math.max(r, h.alcanceCelulas, 5) && Math.abs(ox * dy - oy * dx) / dist < 0.6
            : h.tipoArea === 'cone'
              ? Math.hypot(ox, oy) <= Math.max(r, 3) && Math.hypot(ox, oy) > 0 && Math.min(ang, Math.PI * 2 - ang) <= 0.6
              : Math.max(Math.abs(x - mira.x), Math.abs(y - mira.y)) <= r;
      if (dentro) saida.push({ x, y });
    }
  }
  return saida;
}

export async function iniciarGaleria(raiz: HTMLElement, params: URLSearchParams): Promise<void> {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, texto = ''): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    e.className = classe;
    e.textContent = texto;
    return e;
  };
  const tela = el('div', 'galeria-efeitos');
  const host = el('div', 'galeria-palco');
  const lateral = el('aside', 'galeria-lista');
  const topo = el('header', '');
  const rotulo = el('label', '');
  const iso = el('input', 'galeria-iso');
  iso.type = 'checkbox';
  iso.checked = params.get('visao') === 'iso';
  rotulo.append(iso, ' isométrico');
  const botaoTodas = el('button', 'galeria-todas', 'Tocar todas');
  botaoTodas.type = 'button';
  const atual = el('output', 'galeria-atual');
  const runas: readonly PontaElemental[] = PONTAS_ELEMENTAIS;
  const seletor = el('select', 'galeria-runa');
  seletor.setAttribute('aria-label', 'Runa da habilidade de classe');
  const opcoes = { fisico: 'Físico', fogo: 'Fogo', gelo: 'Gelo', raio: 'Raio', veneno: 'Veneno',
    psiquico: 'Psíquico', terra: 'Terra', trevas: 'Trevas', sagrado: 'Sagrado', vento: 'Vento' };
  seletor.add(new Option('Sem troca', ''));
  for (const r of runas) seletor.add(new Option(opcoes[r], r));
  const inicial = runas.find(r => r === params.get('runa'));
  if (inicial) seletor.value = inicial;
  const legenda = el('label', '', 'Runa de classe ');
  legenda.append(seletor);
  const movimento = el('select', 'galeria-percurso');
  movimento.add(new Option('Parado', 'parado'));
  movimento.add(new Option('Sair da marca', 'sair'));
  movimento.add(new Option('Inverter direção', 'voltar'));
  if (['sair', 'voltar'].includes(params.get('percurso') ?? '')) movimento.value = params.get('percurso') ?? 'parado';
  const controle = el('label', '', 'Alvo ');
  controle.append(movimento);
  controle.hidden = true;
  topo.append(el('strong', '', 'Galeria de efeitos'), rotulo, botaoTodas, legenda, controle, atual);
  const listaEl = el('div', 'galeria-grupos');
  lateral.append(topo, listaEl);
  tela.append(host, lateral);
  raiz.replaceChildren(tela);
  const palco = await criarPalco(host);
  let projecao: Projecao = criarProjecao(iso.checked ? 'iso' : 'cima', LARGURA, ALTURA);
  const particulas = new SistemaParticulas(palco.efeitos, palco.app.renderer, () => projecao);
  particulas.limite = 600;
  const impacto = new ControladorImpacto(() => true);
  const diretor = new DiretorVfx({ efeitos: palco.efeitos, chao: palco.chao, particulas, impacto, reduzido: () => false });
  prepararEfeitos(palco.app, particulas, diretor);
  const chao = new Graphics();
  const corpos = new Graphics();
  palco.terreno.addChild(chao);
  palco.entidades.addChild(corpos);
  const espectral = new PreviaFormaEspectral();
  espectral.selecionar(false);
  palco.entidades.addChild(espectral.corpo);
  let boneco: P = { ...BONECO_INICIAL };

  const posicoes = (id: string): P | null => (id === 'conjurador' ? diretor.ponto('conjurador', CONJURADOR) : id === 'boneco' ? diretor.ponto('boneco', boneco) : null);
  diretor.definirPosicoes(posicoes);

  const enquadrar = () => {
    const l = palco.largura();
    const a = palco.altura();
    const escala = Math.min(l / projecao.largura, a / projecao.altura) * 0.95;
    palco.mundo.scale.set(escala);
    palco.mundo.position.set((l - projecao.largura * escala) / 2, (a - projecao.altura * escala) / 2);
    chao.clear();
    for (let x = 0; x < LARGURA; x++) {
      for (let y = 0; y < ALTURA; y++) {
        const c = [projecao.projetar(x * CELULA_PX, y * CELULA_PX), projecao.projetar((x + 1) * CELULA_PX, y * CELULA_PX), projecao.projetar((x + 1) * CELULA_PX, (y + 1) * CELULA_PX), projecao.projetar(x * CELULA_PX, (y + 1) * CELULA_PX)];
        chao.poly(c.flatMap((p) => [p.x, p.y])).fill((x + y) % 2 === 0 ? 0x2b2f3a : 0x262a34);
      }
    }
  };
  enquadrar();
  palco.aoRedimensionar(enquadrar);
  iso.addEventListener('change', () => {
    projecao = criarProjecao(iso.checked ? 'iso' : 'cima', LARGURA, ALTURA);
    diretor.limpar();
    particulas.limpar();
    enquadrar();
  });

  // O relógio da galeria: anda com o real (dividido por `lento`), para na pausa e avança à mão (`avancar`), para
  // revisar quadro a quadro.
  const lento = Math.max(1, Math.min(20, Number(params.get('lento') ?? 1) || 1));
  let relogio = 0;
  let pausado = false;
  // As tarefas no tempo (a conjuração, o voo do projétil e o acerto), pelo relógio da galeria.
  const agenda: { em: number; fazer: (agora: number) => boolean | undefined }[] = [];
  const depois = (ms: number, fazer: (agora: number) => boolean | undefined) => agenda.push({ em: relogio + ms, fazer });
  const estados: { sinal: string; alvo: 'boneco' | 'conjurador'; fim: number }[] = [];

  const { grupos: gs, habilidade, ultimate: ultimateDe, estilosDa } = grupos();
  // Marco 59 (D-214): `rank` (1 a 5) e `estilo` (o id; vazio: nenhum) mudam o círculo da ultimate.
  const rankDaGaleria = Math.max(1, Math.min(5, Number(params.get('rank') ?? 3) || 3));
  const ctx = { conteudo: conteudoOficial(), balance: BALANCE_PADRAO };
  let ultima = '';
  const comRuna = (id: string) => {
    const base = habilidade(id);
    const runa = runas.find(r => r === seletor.value);
    if (!base || !runa || !levaRuna(ctx, base.id)) return base;
    const chave = formatarChave({ id: base.id, rank: base.rank, caminhos: [], mods: [], runa: { runa, faixa: 5 } });
    return resolverHabilidade(ctx, chave) ?? base;
  };
  let simular: ((agora: number) => void) | undefined;
  let continuos: Parameters<DiretorVfx['quadro']>[1];
  const tocar = (id: string) => {
    const h = comRuna(id);
    if (!h) return;
    ultima = id;
    agenda.length = 0;
    estados.length = 0;
    const postura = ehPosturaElemental(h.id);
    espectral.selecionar(postura || h.id === 'postura_trevas');
    diretor.limpar();
    particulas.limpar();
    const nome: AssinaturaVisual = assinaturaDe(h);
    const def = ASSINATURAS[nome];
    const tier = Number(id.split('#')[1] ?? 0) || 0;
    atual.value = `${h.nome} › ${nome}${h.visual?.variante ? ` + ${h.visual.variante}` : ''}${id.includes('#') ? ` · ${FORMAS[tier] ?? ''}` : ''}`;
    if (h.runa) atual.value += ' · ' + opcoes[h.runa];
    else if (seletor.value) atual.value += ' · sem encaixe';
    simular = undefined;
    continuos = undefined;
    const ensaio = ensaioDeCadencia(h, CONJURADOR, movimento.value);
    controle.hidden = !ensaio;
    boneco = { ...ensaio?.mira ?? BONECO_INICIAL };
    const u = ultimateDe(h.id);
    const conjuraMs = ensaio || u || postura || h.id === 'postura_trevas' ? h.conjuracaoMs : 360;
    const forma = formaVfx(h);
    const emSi = forma === 'proprio' || h.tipoArea === 'ao_redor';
    const c = diretor.cena();
    const alvo = () => emSi ? CONJURADOR : boneco;
    const pedido = params.get('estilo');
    const estilo = u && estilosDa(u.classe).find(e => pedido === null || e.id === pedido);
    prepararForma(c, u ? { ...h, rank: rankDaGaleria } : h, conjuraMs, () => CONJURADOR, alvo, undefined, estilo?.id);
    const resolverNo = (etapa: Habilidade, ponto = boneco) => {
      const mira = etapa.tipoArea === 'ao_redor' || etapa.politicaImpacto === 'proprio' ? CONJURADOR : ponto;
      const celulas = etapa.politicaImpacto === 'area' ? celulasDe(etapa, CONJURADOR, mira) : [];
      resolverForma(c, ficha(etapa), CONJURADOR, mira, corDe(etapa), etapa.raioArea, celulas, tier, etapa.politicaImpacto === 'projetil' || etapa.entrega?.cadencia === 'feixe');
    };
    const mostrarEstados = () => {
      if (postura) espectral.aplicarPostura(h.id, h.efeitos, relogio);
      for (const ef of h.efeitos) {
        const formaEspectral = h.id === 'postura_trevas' && ef.tipo === 'fantasma';
        if (formaEspectral) espectral.aplicar(relogio, ef.duracaoMs);
        const sinal = formaEspectral ? 'forma_espectral' : sinalDoEstado({ tipo: ef.tipo, habilidadeId: h.id });
        if (!sinal || ef.duracaoMs <= 0) continue;
        const alvo = ef.em === 'alvo' && forma !== 'proprio' ? 'boneco' : 'conjurador';
        estados.push({ sinal, alvo, fim: relogio + ef.duracaoMs });
      }
    };
    const acerto = () => {
      resolverNo(h);
      mostrarEstados();
      if (def.camera) impacto.pedir(def.camera, relogio);
      // O puxão e o empurrão deslizam o boneco (a corrente espera o gancho chegar).
      const tipos = h.efeitos.map((e) => e.tipo);
      if (tipos.includes('puxao')) {
        const para = { x: CONJURADOR.x + 1, y: CONJURADOR.y };
        diretor.deslocado('boneco', boneco, para, 'puxao', nome);
        boneco = para;
      } else if (tipos.includes('empurrao') || tipos.includes('arremessar')) {
        const para = { x: Math.min(LARGURA - 1, boneco.x + 2), y: boneco.y };
        diretor.deslocado('boneco', boneco, para, tipos.includes('arremessar') ? 'arremesso' : 'empurrao', nome);
        boneco = para;
      }
    };
    if (ensaio) {
      const inicio = relogio + conjuraMs;
      const efeitos = new Continuos();
      simular = agora => {
        if (agora < inicio) return;
        const passo = ensaio.avancar(agora - inicio);
        boneco = passo.boneco;
        for (const { ponto, tocou } of passo.impactos) {
          resolverNo(h, ponto);
          if (tocou) mostrarEstados();
          if (def.camera) impacto.pedir(def.camera, agora);
        }
        const texto = `${h.nome} · ${passo.acertos} de ${passo.total} contatos`;
        if (atual.value !== texto) atual.value = texto;
        continuos = (cena, pincel) => { efeitos.quadro(cena, pincel, ensaio.estado, habilidade); };
        if (agora - inicio >= 2500) { simular = undefined; continuos = undefined; }
      };
      return;
    }
    const viagem = previaDeVoo(c, h, CONJURADOR, alvo(), conjuraMs);
    const ritmo = ritmoDoCanal(h, ctx.balance.entrega);
    const n = h.id === 'fragmentos_fogo' ? 3 : ritmo?.quantidade ?? 1;
    for (let i = 0; i < n; i++) {
      depois(conjuraMs + viagem + i * (ritmo?.intervaloMs ?? 400), () => {
        if (i === 0) acerto();
        else resolverNo(h);
        return undefined;
      });
    }
    for (const ef of h.efeitos) {
      if (ef.tipo !== 'fase' || !ef.ref) continue;
      const etapa = comRuna(ef.ref);
      if (!etapa) continue;
      depois(conjuraMs + ef.duracaoMs, () => { resolverNo(etapa); return undefined; });
    }
  };

  movimento.addEventListener('change', () => { if (ultima) tocar(ultima); });
  seletor.addEventListener('change', () => { if (ultima) tocar(ultima); });
  const primeiro = params.get('skill');
  if (primeiro && gs.some(g => g.ids.includes(primeiro))) tocar(primeiro);
  for (const g of gs) {
    const secao = el('section', '');
    secao.append(el('h3', '', `${g.titulo} (${g.ids.length})`));
    for (const id of g.ids) {
      const h = habilidade(id);
      if (!h) continue;
      const b = el('button', '', id.includes('#') ? `${h.nome} · ${FORMAS[Number(id.split('#')[1])] ?? ''}` : h.nome);
      b.type = 'button';
      b.dataset.id = id;
      b.title = assinaturaDe(h);
      secao.append(b);
    }
    listaEl.append(secao);
  }
  listaEl.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-id]');
    if (b?.dataset.id) tocar(b.dataset.id);
  });
  const todos = gs.flatMap((g) => g.ids);
  let fila: ReturnType<typeof setInterval> | undefined;
  botaoTodas.addEventListener('click', () => {
    if (fila) {
      clearInterval(fila);
      fila = undefined;
      return;
    }
    let i = 0;
    fila = setInterval(() => {
      const id = todos[i++];
      if (!id) {
        clearInterval(fila);
        fila = undefined;
        return;
      }
      tocar(id);
    }, INTERVALO_TODAS_MS);
  });

  const passo = (dt: number) => {
    relogio += dt;
    const agora = relogio;
    for (let i = agenda.length - 1; i >= 0; i--) {
      const t = agenda[i];
      if (t && agora >= t.em && t.fazer(agora) !== false) agenda.splice(i, 1);
    }
    simular?.(agora);
    diretor.quadro(agora, continuos);
    particulas.atualizar(dt);
    desenhar(agora);
  };
  const desenhar = (agora: number) => {
    corpos.clear();
    const naTela = (p: P) => {
      const q = centroDaCelula(p.x, p.y);
      return projecao.projetar(q.x, q.y);
    };
    const conjurador = naTela(diretor.ponto('conjurador', CONJURADOR));
    const atingido = naTela(diretor.ponto('boneco', boneco));
    const temModelo = espectral.quadro(conjurador, iso.checked, agora);
    for (const [t, c] of [[conjurador, 0x5dade2], [atingido, 0xc0392b]] as const) {
      corpos.ellipse(t.x, t.y, 14, 7).fill({ color: 0x000000, alpha: 0.35 });
      if (temModelo && t === conjurador) continue;
      corpos.circle(t.x, t.y - (projecao.visao === 'iso' ? 18 : 0), 13).fill(c).stroke({ width: 2, color: 0xffffff, alpha: 0.6 });
    }
    for (const estado of estados) if (agora < estado.fim) {
      desenharEstadoDoBestiario(corpos, estado.sinal, estado.alvo === 'boneco' ? atingido : conjurador, conjurador, agora);
    }
    const q = impacto.quadro(agora);
    palco.mundo.pivot.set(-q.dx, -q.dy);
    palco.renderizar();
    document.body.dataset.galeria = 'pronta';
    document.body.dataset.particulas = String(particulas.quantidade);
  };
  let antes = performance.now();
  const quadro = (real: number) => {
    if (!pausado) passo(Math.min(100, real - antes) / lento);
    antes = real;
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
  // Para o e2e e para revisar: tocar, pausar e avançar o relógio em passos de 16 ms.
  (window as unknown as { __galeria?: unknown }).__galeria = {
    tocar,
    ids: todos,
    pausar: (sim: boolean) => {
      pausado = sim;
    },
    avancar: (ms: number) => {
      for (let t = 0; t < ms; t += 16) passo(Math.min(16, ms - t));
    },
    /** Onde o boneco aparece agora (em células, com o deslize). */
    boneco: () => diretor.ponto('boneco', boneco),
    animacoes: () => diretor.animacoes + estados.filter(e => relogio < e.fim).length,
    estados: () => estados.filter(e => relogio < e.fim).map(e => e.sinal),
    modeloEspectralPronto: () => espectral.pronta,
    pixelsDoModeloEspectral: () => {
      const { pixels } = palco.app.renderer.extract.pixels({ target: espectral.corpo });
      let visiveis = 0;
      for (let i = 3; i < pixels.length; i += 4) if ((pixels[i] ?? 0) > 63) visiveis++;
      return visiveis;
    },
  };
}
