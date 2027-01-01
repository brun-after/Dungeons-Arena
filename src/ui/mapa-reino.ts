import { limitesDasCriaturas, vizinha, type Reino } from '../mundo/reino';
import { t } from '../i18n';
import { AZUL_BARRACA, TRACADO_BARRACA } from './marcos-do-mapa';

/** Rede de estradas em vista geográfica, com o norte para cima. O terreno e o minimapa seguem a câmera. */
export function atlasDoReino(reino: Reino, lugar: string, descobertas: readonly string[], escolher: (id: string, nome: string) => void, acampamentos: readonly import('./mundo-continuo-tela').PontoDeAcampamento[] = [], membros: readonly import('../mundo/avisos').MembroVisto[] = [], abrirAliado?: import('./pedras-party').AbrirAliado): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 550');
  svg.setAttribute('aria-label', t('mundo.mapa.atlas'));
  svg.classList.add('atlas-reino');
  const mapa = {
    ponto: (gx: number, gy: number) => ({
      x: 105 + gx * 790 / Math.max(1, reino.largura - 1) + (reino.largura === 1 ? 395 : 0),
      y: 57 + gy * 426 / Math.max(1, reino.altura - 1) + (reino.altura === 1 ? 213 : 0),
    }),
  };
  const norte = document.createElementNS(ns, 'text');
  norte.setAttribute('x', '32'); norte.setAttribute('y', '31');
  norte.textContent = 'N';
  const agulha = document.createElementNS(ns, 'path');
  agulha.setAttribute('d', 'M32 37 L40 64 L32 58 L24 64 Z');
  agulha.setAttribute('fill', 'var(--ouro-claro)');
  svg.append(norte, agulha);
  // Esta vista resume os caminhos do reino. As ligações respeitam as passagens abertas.
  const marcadores = document.createDocumentFragment();
  for (const r of reino.regioes) {
    for (const lado of ['leste', 'sul'] as const) {
      const outra = vizinha(reino, r, lado);
      if (!outra) continue;
      const a = mapa.ponto(r.gx, r.gy), b = mapa.ponto(outra.gx, outra.gy);
      const via = document.createElementNS(ns, 'path');
      const curva = (r.semente % 2 === 0 ? 1 : -1) * (lado === 'sul' ? 36 : 14);
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const controle = lado === 'sul' ? `${cx + curva} ${cy}` : `${cx} ${cy + curva}`;
      via.setAttribute('d', `M${a.x} ${a.y} Q${controle} ${b.x} ${b.y}`);
      via.setAttribute('fill', 'none');
      via.setAttribute('stroke', '#83aaa2');
      via.setAttribute('stroke-width', '2');
      if (!descobertas.includes('regiao:' + r.id) || !descobertas.includes('regiao:' + outra.id)) {
        via.setAttribute('stroke-dasharray', '3 5');
        via.setAttribute('opacity', '.46');
      }
      svg.append(via);
    }
  }
  for (const r of reino.regioes) {
    const vista = descobertas.includes(`regiao:${r.id}`);
    const grupo = document.createElementNS(ns, 'g');
    grupo.dataset.atual = String(lugar === `regiao:${r.id}` || r.estruturas.some(e => lugar === `${e.destino.tipo}:${e.destino.id}`));
    grupo.dataset.perigo = vista ? r.perigo : 'desconhecido';
    const p = mapa.ponto(r.gx, r.gy);
    const sinal = document.createElementNS(ns, 'circle');
    sinal.classList.add('posto-atlas');
    sinal.setAttribute('cx', String(p.x));
    sinal.setAttribute('cy', String(p.y));
    sinal.setAttribute('r', vista ? '12' : '7');
    grupo.append(sinal);
    const alvo = document.createElementNS(ns, 'rect');
    alvo.setAttribute('x', String(p.x - 72)); alvo.setAttribute('y', String(p.y - 18));
    alvo.setAttribute('width', '144'); alvo.setAttribute('height', '58'); alvo.setAttribute('fill', 'transparent');
    grupo.append(alvo);
    const texto = document.createElementNS(ns, 'text');
    texto.setAttribute('x', String(p.x)); texto.setAttribute('y', String(p.y + 24));
    texto.textContent = vista ? r.nome : t('mundo.mapa.desconhecida');
    const detalhe = document.createElementNS(ns, 'text');
    detalhe.setAttribute('x', String(p.x)); detalhe.setAttribute('y', String(p.y + 40)); detalhe.classList.add('atlas-detalhe');
    const [min, max] = limitesDasCriaturas(reino, r);
    detalhe.textContent = vista ? t('mundo.mapa.niveis', { min, max }) : '· · ·';
    if (vista) grupo.append(texto, detalhe);
    else {
      const oculto = document.createElementNS(ns, 'title');
      oculto.textContent = texto.textContent;
      grupo.append(oculto);
    }
    const aliados = membros.filter(m => !m.eu && (m.lugar === 'regiao:' + r.id ||
      r.estruturas.some(e => m.lugar === e.destino.tipo + ':' + e.destino.id)));
    if (aliados.length) {
      const marca = document.createElementNS(ns, 'text');
      marca.setAttribute('x', String(p.x)); marca.setAttribute('y', String(p.y + 54));
      marca.style.fill = '#83dcfe'; marca.style.fontSize = '12px';
      for (const [i, m] of aliados.entries()) {
        const nome = document.createElementNS(ns, 'tspan');
        if (i) marca.append(' · ');
        nome.textContent = m.nome;
        if (abrirAliado && m.personagemId) {
          nome.style.pointerEvents = 'all';
          nome.style.cursor = 'pointer';
          nome.setAttribute('role', 'button');
          nome.setAttribute('tabindex', '0');
          nome.addEventListener('click', () => { abrirAliado(m); });
          nome.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirAliado(m); }
          });
        }
        marca.append(nome);
      }
      marcadores.append(marca);
    }
    const locais = acampamentos.filter(a => a.regiao === r.id);
    for (const [i, a] of locais.entries()) {
      const barraca = document.createElementNS(ns, 'path');
      barraca.setAttribute('d', TRACADO_BARRACA);
      barraca.setAttribute('transform', `translate(${p.x + (i - (locais.length - 1) / 2) * 55} ${p.y - 28}) scale(${a.barraca ? .88 : 1.25})`);
      barraca.setAttribute('fill', a.cor ?? AZUL_BARRACA);
      barraca.style.pointerEvents = 'all';
      barraca.style.cursor = 'pointer';
      barraca.addEventListener('click', e => { e.stopPropagation(); a.abrir?.(); });
      barraca.setAttribute('stroke', '#162438');
      const titulo = document.createElementNS(ns, 'title');
      titulo.textContent = [t('mapa.marco.acampamento'), a.nomeParty, a.criador].filter(Boolean).join(' · ');
      barraca.append(titulo);
      barraca.setAttribute('aria-label', titulo.textContent);
      barraca.setAttribute('role', 'button');
      barraca.setAttribute('tabindex', '0');
      barraca.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.abrir?.(); }
      });
      const nome = document.createElementNS(ns, 'text');
      nome.setAttribute('x', String(p.x+(i-(locais.length-1)/2)*55));
      nome.setAttribute('y', String(p.y-46));
      nome.setAttribute('text-anchor','middle');
      nome.style.cssText = 'font-size:12px;fill:#fff;stroke:#14243b;paint-order:stroke;stroke-width:3px;pointer-events:none';
      nome.textContent = a.barraca ? a.criador ?? 'Party' : 'Meu';
      marcadores.append(barraca,nome);
    }
    if (vista) {
      grupo.setAttribute('role', 'button'); grupo.setAttribute('tabindex', '0');
      grupo.setAttribute('aria-label', t('mundo.mapa.abrirRegiao', { nome: r.nome }));
      const selecionar = () => { escolher(`regiao:${r.id}`, r.nome); };
      grupo.addEventListener('click', selecionar);
      grupo.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selecionar(); } });
    }
    svg.append(grupo);
  }
  svg.append(marcadores);
  return svg;
}
