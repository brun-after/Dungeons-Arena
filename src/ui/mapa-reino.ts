import { limitesDasCriaturas, type Reino } from '../mundo/reino';
import { t } from '../i18n';
import { AZUL_BARRACA, TRACADO_BARRACA } from './marcos-do-mapa';
import { cartografia } from './cartografia';

/** Atlas vetorial: os eixos seguem a mesma projeção do terreno local. */
export function atlasDoReino(reino: Reino, lugar: string, descobertas: readonly string[], escolher: (id: string, nome: string) => void, acampamentos: readonly import('./mundo-continuo-tela').PontoDeAcampamento[] = []): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 550');
  svg.setAttribute('aria-label', t('mundo.mapa.atlas'));
  svg.classList.add('atlas-reino');
  const mapa = cartografia(reino.largura, reino.altura, 1000, 550, 50);
  const marcadores = document.createDocumentFragment();
  for (const r of reino.regioes) {
    const vista = descobertas.includes(`regiao:${r.id}`);
    const grupo = document.createElementNS(ns, 'g');
    grupo.dataset.atual = String(lugar === `regiao:${r.id}` || r.estruturas.some(e => lugar === `${e.destino.tipo}:${e.destino.id}`));
    grupo.dataset.perigo = vista ? r.perigo : 'desconhecido';
    const poligono = document.createElementNS(ns, 'polygon');
    poligono.setAttribute('points', [[r.gx, r.gy], [r.gx + 1, r.gy], [r.gx + 1, r.gy + 1], [r.gx, r.gy + 1]].map(([x, y]) => { const p = mapa.ponto((x ?? 0) - .5, (y ?? 0) - .5); return `${p.x},${p.y}`; }).join(' '));
    grupo.append(poligono);
    const p = mapa.ponto(r.gx, r.gy);
    const texto = document.createElementNS(ns, 'text');
    texto.setAttribute('x', String(p.x)); texto.setAttribute('y', String(p.y - 4));
    texto.textContent = vista ? r.nome : t('mundo.mapa.desconhecida');
    const detalhe = document.createElementNS(ns, 'text');
    detalhe.setAttribute('x', String(p.x)); detalhe.setAttribute('y', String(p.y + 17)); detalhe.classList.add('atlas-detalhe');
    const [min, max] = limitesDasCriaturas(reino, r);
    detalhe.textContent = vista ? t('mundo.mapa.niveis', { min, max }) : '· · ·';
    grupo.append(texto, detalhe);
    const locais = acampamentos.filter(a => a.regiao === r.id);
    for (const [i, a] of locais.entries()) {
      const barraca = document.createElementNS(ns, 'path');
      barraca.setAttribute('d', TRACADO_BARRACA);
      barraca.setAttribute('transform', `translate(${p.x + (i - (locais.length - 1) / 2) * 55} ${p.y - 28})`);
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
