// 22/12/2026. A mesma gota facetada identifica a família de itens. O glifo interno
// distingue as essências mesmo sem cor, inclusive nos tamanhos pequenos da mochila.
function gota(sombra: string, cor: string, luz: string, glifo: string): string {
  return `<g stroke-linejoin="round" stroke-linecap="round">
    <path d="M12 1C10 4 3 8 3 14a9 9 0 0 0 18 0c0-6-7-10-9-13Z" fill="${sombra}" stroke="#1c1527" stroke-width="1.4"/>
    <path d="M12 2.1 18 9l2 5-2.2 5.3-5.8 2.8-5.8-2.8L4 14l2-5Z" fill="${cor}" stroke="${luz}" stroke-width=".9"/>
    <path d="m12 2.1-1.7 5L6 9l2.2 1.2L4 14l2-5Z" fill="#fff" opacity=".68" stroke="none"/>
    <path d="M4 14 8 17l4 5.1 5.8-2.8L20 14l-4-6-4-2-4 4Z" fill="${sombra}" opacity=".72" stroke="none"/>
    <path d="m6.2 19.3 5.8.4 5.8-.4-5.8 2.8Z" fill="${luz}" opacity=".65" stroke="none"/>
    <g stroke="${luz}" stroke-width="1.45" fill="none">${glifo}</g>
  </g>`;
}

export const ICONES_DE_ESSENCIA = {
  essencia_fogo: gota('#8e1e28', '#ff6029', '#fff3ab',
    '<path d="M11 18c-3-1-4-4-2-7l1 2c2-2 3-3 2-6 4 4 6 8 1 11l-.4-4Z" fill="#ffbe39" stroke-width="1.1"/>'),
  essencia_gelo: gota('#164898', '#29c5ff', '#eaffff',
    '<path d="M12 7v11M7.4 10l9.2 5.5M7.4 15.5l9.2-5.5M10 8.5l2 1.4 2-1.4M10 17l2-1.4 2 1.4"/>'),
  essencia_raio: gota('#715018', '#ecb12c', '#ffffcb',
    '<path d="m14 6.5-6 7h4L10 19l6.3-7.5h-4Z" fill="#fff5a0" stroke-width="1.2"/>'),
  essencia_veneno: gota('#204922', '#8bd133', '#ecff9e',
    '<path d="M10 17v-2a4 4 0 1 1 4 0v2Z" fill="#dfff87"/><path d="m10.2 12 .4.3m3.2-.3-.4.3M12 17v-1" stroke="#204922"/>'),
  essencia_terra: gota('#633330', '#c57842', '#ffe1a2',
    '<path d="m7 15 4.2-6 2.5 3.5 1.3-1.7 2.2 4.2ZM9.5 18h5"/>'),
  essencia_sombra: gota('#221441', '#743db7', '#e9caff',
    '<path d="M14 8a5 5 0 1 0 2.8 7.5C12 17 10 10 14 8Z" fill="#b290ff"/><path d="M16 10v2m-1-1h2"/>'),
  essencia_sagrado: gota('#a1572b', '#ffc55a', '#fffad4',
    '<path d="M12 7v11M7 12.5h10M8 8.5l1 1m7-1-1 1m-7 7 1-1m7 1-1-1"/><circle cx="12" cy="12.5" r="2.3" fill="#fffad4"/>'),
  essencia_psiquico: gota('#7d1d70', '#ef55ab', '#ffe5fc',
    '<path d="M6.7 13q5.3-7 10.6 0-5.3 7-10.6 0ZM12 7v.8M12 18v.5"/><circle cx="12" cy="13" r="1.2" fill="#ffe5fc"/>'),
  essencia_vento: gota('#116270', '#4ad6ce', '#e6fffb',
    '<path d="M7 11.4h6a1.8 1.8 0 1 0-1.8-1.8M6.8 14h9a1.5 1.5 0 0 0 0-3M9 16.5h4l-1 1.5"/>'),
  essencia_tecnica: gota('#26334c', '#8aa5c7', '#fff2da',
    '<path d="M8 17 15 9l1.5-.5-.4 2-7.5 7M8 14l3.5 3.5M8 9l8 8m-3.5.5L16 14"/>'),
  essencia_arcana: gota('#2e276e', '#6969f5', '#eff2ff',
    '<path d="m12 7 1.4 4 4 1.5-4 1.5-1.4 4-1.4-4-4-1.5 4-1.5Z" fill="#9cb6ff"/><path d="m8 9 .2.2M16 16l.2.2"/>'),
  essencia_suporte: gota('#096053', '#31b676', '#deffea',
    '<path d="M10.5 8h3v3.5H17v3h-3.5V18h-3v-3.5H7v-3h3.5Z" fill="#deffea"/>'),
  runa_de_transmutacao: `<g stroke-linejoin="round" stroke-linecap="round">
    <path d="m12 1 9.5 5.5v11L12 23l-9.5-5.5v-11Z" fill="#946039" stroke="#201928" stroke-width="1.5"/>
    <path d="m12 2 8.6 5-2.4 9-6.2 5L3.4 7Z" fill="#ecbe77" stroke="none"/>
    <path d="m12 4 7 4v8l-7 4-7-4V8Z" fill="#352b54" stroke="#ffe5a5" stroke-width="1.1"/>
    <path d="m12 6.2 5.2 9H6.8Z" stroke="#ffce70" stroke-width="1.35" fill="none"/>
    <path d="m12 18 5-8.9H7Z" stroke="#79ffee" stroke-width="1.35" fill="none"/>
    <circle cx="12" cy="12" r="1.45" fill="#fff5cb" stroke="none"/>
  </g>`,
} as const;
