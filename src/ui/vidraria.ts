import type { Formula, Preparo } from '../combat/alquimista/tipos';
import { TINTA } from '../render/vfx/ultimates/retorta-visual';

export const corDaFormula = (f: Formula) => '#' + TINTA[f].toString(16).padStart(6,'0');

const silhuetas: Record<Formula,string> = {
  resina:'M10 24 Q18 21 24 24 T38 24 A14 14 0 1 1 10 24',
  eter:'M9 22 L39 22 Q39 36 24 42 Q9 36 9 22',
  fulminato:'M14 21 H34 L37 35 L32 41 H16 L11 35 Z',
  cristal:'M7 22 H41 L24 43 Z',
  mercurio:'M10 26 Q18 20 24 25 T38 25 C47 44 1 44 10 26',
  oleo:'M12 21 H36 V37 L31 41 H17 L12 37 Z',
  enxofre:'M16 21 H32 L40 38 Q40 41 36 41 H12 Q8 41 8 38 Z',
};

export function desenhoDaRetorta(p: Preparo, acao = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 48 48');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('vidraria');
  const linha = (d: string, fill: string, stroke = 'none', largura = 1.5) => {
    const path = document.createElementNS(svg.namespaceURI,'path');
    for (const [k,v] of Object.entries({d,fill,stroke,'stroke-width':String(largura),'stroke-linejoin':'round','stroke-linecap':'round'})) path.setAttribute(k,v);
    svg.append(path);
  };
  const cor = corDaFormula(p.a);
  if (acao === 'Implodir') {
    linha('M10 24 A14 14 0 1 0 38 24 A14 14 0 1 0 10 24','#090517',cor,3);
    linha('M12 15 Q-2 28 4 32 T37 26 Q46 22 43 16 L38 15','none','#f8d39a',3);
  } else if (acao === 'Detonar') {
    linha('M24 3 L29 15 L40 9 L34 21 L46 26 L32 29 L36 41 L25 34 L16 46 L16 32 L2 33 L13 23 L5 13 L19 17 Z','#da481b','#ffb654');
    linha('M24 12 L27 22 L34 26 L26 28 L22 36 L20 27 L14 25 L21 22 Z','#fff3ac');
  } else if (acao === 'Atrair' || acao === 'Repelir') {
    const puxar = acao === 'Atrair';
    linha('M18 24 A6 6 0 1 0 30 24 A6 6 0 1 0 18 24',cor,'#fff8df');
    for (const angulo of [0,90,180,270]) {
      linha(puxar ? 'M24 2 V14 M18 8 L24 14 L30 8' : 'M24 14 V2 M18 8 L24 2 L30 8','none','#fff8df',3);
      svg.lastElementChild?.setAttribute('transform','rotate(' + String(angulo) + ' 24 24)');
    }
  } else {
    if (acao !== 'Beber') linha('M18 3 H30 L29 11 H19 Z','#c99553','#f5d697');
    linha('M16 9 H32 V13 H29 V18 L36 22 H12 L19 18 V13 H16 Z','#375161','#c8e7f3');
    linha(silhuetas[p.a],cor,'#e3f3ff',1.8);
    if (p.b) linha('M13 28 L32 26 L24 39 Z',corDaFormula(p.b),'#fffbd6');
    if (p.a === 'eter' && !p.b) linha('M30 29 A6 6 0 1 1 23 24 Q16 32 26 30 Z','#372158');
    linha('M15 24 L19 24 M17 27 L18 31','none','#fffde9',2.4);
    if (acao === 'Beber') {
      svg.style.transform = 'rotate(-110deg) scale(.84) translateY(4px)';
      linha('M17 6 Q11 1 9 6 Q9 10 17 6','#adffd8');
    }
  }
  return svg;
}
