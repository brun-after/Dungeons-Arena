// O símbolo no corte do tronco distingue o uso de cada madeira mesmo sem a cor.
function tora(casca: string, veio: string, corte: string, marca: string): string {
  return `<g stroke="#221923" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3.8 10.8 13.5 2.5Q17 .2 21 4.6q3.2 4 .6 7.7l-9 8.5Z" fill="${casca}"/>
    <path d="m6.6 10 8-6m-3.3 8.2 4-3.9L18 7m-4 9 6-5.5" fill="none" stroke="${veio}"/>
    <circle cx="8" cy="16" r="6.7" fill="${corte}"/>
    <circle cx="8" cy="16" r="5.2" fill="none" stroke="${casca}" stroke-width=".8"/>
    <path d="${marca}" stroke-width="1.65" fill="none"/>
  </g>`;
}

export const ICONES_DE_MADEIRA = {
  madeira_antiga: tora('#74442e', '#ffc459', '#ffdb94', 'm5 15 3-2 3 2m-6 3 3-2 3 2'),
  madeira_murcha: tora('#52336a', '#b791ff', '#e2c3ff', 'M8 12.8V19m-3-3 3 3 3-3'),
  madeira_lunar: tora('#265979', '#88eaff', '#c9f5ff', 'M8.2 12.9a3.2 3.2 0 1 0 2.6 5.1 3.7 3.7 0 0 1-2.6-5.1Z'),
  madeira_cantante: tora('#892a33', '#ff6354', '#ffb7a0', 'M8 18v-5l2.5 1M8 18a1.4 1 0 1 1-2.8 0 1.4 1 0 1 1 2.8 0'),
};
