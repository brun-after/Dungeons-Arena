// Ilustrações vetoriais da oficina. A miniatura é criada uma única vez por obra e reaproveitada.
import { afinidades, tintas } from '../data/paleta-oficios';
const cache=new Map<string,string>();
type Espaco=[number,number,number];
type Desenho=[string,string,Espaco];
const armas:Desenho[]=[
  ['M6 54L18 38 13 27 25 31 42 10 58 5 51 21 32 39 37 50 26 46 10 60Z','M20 37L29 43M26 34L54 9 33 34M10 53L18 45',[24,39,5]],
  ['M10 54L23 38Q10 38 10 24L25 32Q45 24 55 4C58 27 41 38 32 41L34 53 26 45 14 60Z','M20 35Q44 34 53 13M14 55L24 43',[26,39,5]],
  ['M6 54L25 36 13 25 37 9 42 14 54 4 59 19 46 35 37 47 31 41 13 61Z','M17 26L33 22 29 32 43 27 55 9M36 42L47 31',[29,35,6]],
  ['M6 52L19 40 12 21 26 26 40 9 60 3 55 22 38 40 44 54 26 46 14 61Z','M17 28L28 40 40 49M29 31L53 10 43 24 50 21 35 36',[29,37,8]],
];
const tipos:Desenho[]=[
  ['','',[32,32,6]],
  ['M7 58Q1 18 23 16L21 6 32 12Q45 3 59 6L45 16 39 15 26 27 21 40 15 38Z','M8 55L17 29 30 17 54 7M9 56L57 7M16 11L51 48 49 40 55 53 42 49',[25,22,6]],
  ['M7 13L45 4 57 12 58 51 19 60 7 51Z','M8 15L19 22 56 13M19 22V57M12 45L16 49M23 26L51 19 52 46 23 53Z',[37,36,9]],
  ['M7 55L33 28 26 13 37 20 37 6 47 11 58 5 54 18 61 25 49 24 53 36 39 32 13 61Z','M13 55L37 30M30 18L37 27 47 31M40 14L52 18',[44,21,8]],
  ['M9 52L25 32 18 26 58 5 37 45 31 39 12 59Z','M12 55L51 12 32 34M22 27L36 42',[29,34,5]],
  ['M6 47L17 24 32 8 27 26 42 10 39 24 56 9 48 31 37 48 22 58Z','M13 42L25 25M22 46L37 26M30 48L46 29',[23,43,7]],
  ['M5 42Q5 7 36 7L41 16 53 19 60 44 49 57 20 50Z','M9 37Q15 15 33 13L36 22 49 24 54 42M17 44L46 51 53 46M28 10L25 47',[38,35,9]],
  ['M20 6H44L47 15 58 20 59 41 49 46 43 58 20 57 14 48 5 43 6 20 16 15Z','M32 11L50 21 51 42 32 53 13 42 13 22Z M10 32H54M32 10V54',[32,32,14]],
  ['M6 13L32 4 58 13 54 40 45 52 32 61 17 50 10 39Z','M12 18L32 10 52 18 48 39 32 53 17 39Z M13 20L32 36 51 19M32 11V52',[32,30,9]],
  ['M8 51L13 35Q5 10 32 6Q59 10 51 35L56 52 37 58 40 38 47 31 35 33 32 49 29 33 17 31 23 38 26 58Z','M13 26L32 30 51 26M25 13L32 22 39 13M17 40L20 49M47 40L44 49',[32,21,6]],
  ['M4 25L9 9 23 5Q32 17 41 5L55 9 61 25 51 30 48 55 32 60 16 55 13 30Z','M15 12L19 30 32 40 45 30 49 12M16 43L32 49 48 43M6 23L15 26M49 26L58 23',[32,29,8]],
  ['M9 26L13 16 17 22 17 9 24 6 27 18 29 4 36 5 37 18 42 8 49 12 47 29 56 24 59 33 46 44 47 56 21 60 17 43Z','M17 27L42 23M21 47L46 43M23 53L44 50M17 30L21 40',[33,35,8]],
  ['M13 6H51L54 27 49 56 36 60 31 32 25 60 10 55 8 30Z','M14 15H50M13 28L23 34 13 42M50 28L41 34 50 42M13 48L24 52M37 51L48 47',[32,15,6]],
  ['M10 7L38 10 33 36 46 41 55 42 60 53 55 58 33 58 22 53 20 58 7 56 8 43 15 36Z','M14 15L34 18M17 24L33 27M13 41L29 35 36 46M10 49L20 47 35 53H54',[24,32,7]],
  ['M5 55L15 29Q11 9 32 5Q53 9 49 29L60 55 42 50 31 60 22 51Z','M18 24Q32 2 46 24L32 29Z M16 46L26 28M48 46L38 28M32 32V54',[32,27,6]],
  ['M10 36A22 22 0 1 0 54 36A22 22 0 1 0 10 36 M19 36A13 13 0 1 1 45 36A13 13 0 1 1 19 36 M14 9L32 14 50 9 44 23 32 30 20 23Z','M14 38Q25 64 48 43M20 12L32 23 45 12',[32,17,10]],
  ['M8 8L18 5 32 24 46 5 56 8 39 27 50 39 32 61 14 39 25 27Z','M14 10L31 29 51 10M18 40L32 54 46 40',[32,39,11]],
];
const especiais:Record<number,Desenho>={
  18:['M7 54L33 23 26 9 33 4 54 14Q61 29 49 42L39 30 15 60Z','M12 54L37 24M39 11L49 22 47 32',[38,21,6]],
  19:['M8 54L40 21 28 20 55 5 47 36 44 25 14 60Z','M14 55L51 11M18 50Q39 58 34 39',[29,39,5]],
  20:['M5 32A27 27 0 1 0 59 32A27 27 0 1 0 5 32 M16 32A16 16 0 1 1 48 32A16 16 0 1 1 16 32','M9 32Q12 10 32 9M55 32Q52 54 32 55',[32,11,5]],
  34:['M8 54L24 18 28 21 32 6 43 4 40 18 54 6 59 15 43 27 46 31 20 60Z','M13 53L39 10M20 53L54 14M24 22L42 31',[26,39,7]],
  35:['M12 55L24 37C4 7 55-12 58 19Q59 43 32 41L20 61Z','M19 55L30 36M30 26L42 11M36 30L49 15',[38,23,13]],
  39:['M5 12L22 26 31 6 44 26 59 12 52 48 31 56 11 48Z','M9 24L18 40 31 47 47 40 54 24M15 46L31 51 49 46',[31,32,8]],
};
const glifos=['M0-7L5 0 0 7-5 0Z','M5-5A7 7 0 1 0 6 4Q-6 6 5-5Z','M-7 0Q0-9 7 0Q0 9-7 0ZM-2 0A2 2 0 1 0 2 0A2 2 0 1 0-2 0','M0-8L2-2 8 0 2 2 0 8-2 2-8 0-2-2Z'];
export function arteDaObra(id:string) {
  const pronta=cache.get(id);
  if (pronta) return pronta;
  if (!/^F(?:0[1-9]|[1-5]\d|60)$/.test(id)) return undefined;
  const n=Number(id.slice(1));
  const grupo=n<=32?Math.floor((n-1)/4):n<=36?8:9+Math.floor((n-37)/3);
  const desenho=especiais[n]??(n<=4?armas[n-1]:tipos[grupo]);
  if (!desenho) return undefined;
  const [forma,vinco,[x,y,r]]=desenho;
  const cor='#'+(tintas[afinidades[n-1]??0]??'ffc064');
  const sinal=glifos[(n-1)%4]??'';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="96" height="96">
  <defs>
    <linearGradient id="aco" x1="0" y1="0" x2=".58" y2="1"><stop stop-color="#fff2c8"/><stop offset=".24" stop-color="#725441"/><stop offset=".48" stop-color="${cor}"/><stop offset=".54" stop-color="#433149"/><stop offset=".75" stop-color="#222032"/><stop offset=".92" stop-color="#9e8160"/><stop offset="1" stop-color="#332634"/></linearGradient>
    <radialGradient id="gema" cx=".33" cy=".24" r=".76"><stop stop-color="white"/><stop offset=".4" stop-color="${cor}"/><stop offset="1" stop-color="#211931"/></radialGradient>
    <radialGradient id="luz"><stop stop-color="${cor}" stop-opacity=".55"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="32" cy="32" r="32" fill="url(#luz)"/>
  <g stroke-linejoin="round" stroke-linecap="round" fill-rule="evenodd">
    <path d="${forma}" stroke="#150e1d" stroke-width="4"/>
    <path d="${forma}" fill="url(#aco)" stroke="#efc38c" stroke-width="1.25"/>
    <path d="${vinco}" stroke="#2a1e26" stroke-width="3.6" fill="none"/>
    <path d="${vinco}" stroke="#ffe4a8" stroke-width="1.25" fill="none"/>
    <g transform="translate(${String(x)} ${String(y)}) scale(${String(r/8)})">
      <circle r="10" fill="#271626" stroke="#bc8249" stroke-width="1.5"/>
      <circle r="8" fill="url(#gema)" stroke="#ffe1ad"/>
      <path d="${sinal}" fill="#fffcdb" fill-rule="evenodd" stroke="#51354f" stroke-width=".55"/>
    </g>
  </g></svg>`;
  const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  cache.set(id,url);
  return url;
}
