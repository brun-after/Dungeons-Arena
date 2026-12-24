import { Palco, trocarRuna, type Estado, type Quem } from './cena';
import { repintarCirculo } from './obras';
import { DURA, OBRAS, VIDAS } from './obras-textos';
import { PARES, pintarRunas, versoes } from './selos';
import { caminho, lados, NOME_DA_RUNA, PECAS, PORCA, type Peca, type Versao } from './runas-tecnomagia';

interface Ficha { nome: string; papel: string; sobre: string; vestido: string; plantado: string; fim: string }
const FIM = 'Bate em quem está em volta e deixa 5 destroços no chão.';
const FIM_DUPLO = 'Cada tecla desmonta a sua peça e deixa 5 destroços. As duas juntas deixam 10.';
const FICHAS: Record<string, Ficha> = {
  canhao: { nome: 'Canhão de Pulso', papel: 'dano', sobre: 'Um cano curto em três partes soltas, presas pela luz da runa. No braço, cobre a mão inteira.', vestido: 'O básico vira um tiro pesado, com alcance de 7 células.', plantado: 'Atira sozinho no inimigo mais perto.', fim: FIM },
  barreira: { nome: 'Barreira Dobrável', papel: 'defesa', sobre: 'Placas de ferro com borda de latão. As mesmas placas cercam o peito ou se abrem em muro.', vestido: 'Bloqueia os projéteis que vêm pela frente.', plantado: 'Uma parede de 3 células. Os tiros dos aliados passam; os dos inimigos, não.', fim: FIM },
  bobina: { nome: 'Bobina de Ruído', papel: 'controle', sobre: 'Anéis de cobre em volta de uma haste de luz, com uma forquilha que vibra na ponta.', vestido: 'A cada quatro golpes básicos, um raio interrompe quem está conjurando.', plantado: 'Em 3 células, os inimigos atacam 20% mais devagar e os tiros deles perdem metade da velocidade.', fim: FIM },
  fole: { nome: 'Fole Vital', papel: 'cura', sobre: 'Um fole de couro que respira e empurra a luz por canos de cobre. Nas costas, vira mochila.', vestido: 'Cada acerto do básico conserta suas peças e também cura você.', plantado: 'Cura os aliados e conserta os construtos em 3 células.', fim: FIM },
  braco: { nome: 'Braço de Colosso', papel: 'corpo a corpo', sobre: 'Um braço mecânico quase do tamanho dele, com um punho maior que a cabeça. É pesado e feito para bater.', vestido: 'O básico vira um soco lento e forte, que alcança 2 células. O terceiro bate no chão e fere em volta.', plantado: 'Fica cravado pelo ombro e esmaga quem chega a até 2 células.', fim: FIM },
  serra: { nome: 'Serra Orbital', papel: 'área', sobre: 'Três discos pequenos em volta do corpo, ou um disco grande preso a um fio de luz.', vestido: 'As lâminas giram em volta de você e ferem quem encosta.', plantado: 'A serra vai e volta entre o ponto plantado e você, cortando quem está no caminho.', fim: FIM },
  lente: { nome: 'Lente de Foco', papel: 'marca', sobre: 'Uma lente de latão com aro dentado. Flutua na frente do olho ou fica de pé no campo.', vestido: 'Mais 2 células de alcance. O alvo marcado recebe 12% a mais dos seus construtos.', plantado: 'Tiros e destroços que passam por ela se dividem em três, com 40% da força cada.', fim: FIM },
  bastiao: { nome: 'Bastião de Cerco', papel: 'Canhão + Barreira', sobre: 'As placas se abrem em volta do cano como um escudo com boca de fogo.', vestido: 'Cada tiro bloqueado carrega o próximo disparo, até 60% a mais.', plantado: 'O mesmo golpe, sozinho: segura os tiros e devolve um disparo pesado.', fim: FIM_DUPLO },
  bate_estaca: { nome: 'Bate-Estaca', papel: 'Canhão + Braço', sobre: 'O cano entra no antebraço e dispara o próprio punho.', vestido: 'O soco carrega e dispara no contato. O tiro atravessa mais 3 células atrás do alvo.', plantado: 'O punho sobe e cai sem parar. Cada batida corre pelo chão até o inimigo mais perto.', fim: FIM_DUPLO },
  domo: { nome: 'Domo de Ruído', papel: 'Barreira + Bobina', sobre: 'As placas flutuam em roda e a bobina enche o espaço entre elas.', vestido: 'O tiro inimigo que entra para no ar e cai como destroço, até 6 de cada vez.', plantado: 'A mesma cúpula, maior e parada: quem está dentro fica protegido e com munição no chão.', fim: FIM_DUPLO },
  caleidoscopio: { nome: 'Caleidoscópio', papel: 'Serra + Lente', sobre: 'A lente divide a serra em três, cada uma no seu anel.', vestido: 'Três serras menores giram em anéis diferentes em volta de você.', plantado: 'Os três anéis giram em volta da lente e fecham uma passagem.', fim: FIM_DUPLO },
};
const MOVIMENTOS: Record<string, { tecla: string; nome: string; papel: string; texto: string; sobre: string; linhas: [string, string][] }> = {
  mov_deslize: { tecla: 'Shift', nome: 'Deslize de Engate', papel: 'fuga curta', texto: 'O Núcleo vira uma prancha e ele desliza 4 células. Se passar por um construto plantado, veste sem parar.', sobre: 'É o principal: escapa do golpe e já sai armado.', linhas: [['Alcance', '4 células, com 5 s de recarga.'], ['Vestir na passagem', 'Se os dois construtos estão no caminho, ele veste os dois, já encaixados.'], ['Com o nível', 'Segunda carga no 30 e terceira no 90, como a Arremetida do Guerreiro.']] },
  mov_roda: { tecla: 'V', nome: 'Monorroda', papel: 'viagem', texto: 'O Núcleo abre numa roda e ele viaja sentado dentro dela. Os construtos plantados por perto se dobram e vão junto.', sobre: 'Para atravessar o Mundo sem deixar nada para trás.', linhas: [['Alcance', 'De 10 células no nível 1 a 20 no nível 100, com 6 s de recarga.'], ['Limite', 'O mesmo das outras viagens: atacar ou ser atingido tira o bônus de velocidade.'], ['Na chegada', 'Os construtos que foram junto descem onde ele parar, sem gastar recarga.']] },
  mov_remanejar: { tecla: 'X', nome: 'Remanejar', papel: 'tática', texto: 'Os construtos plantados voam até a mira. Se chegam juntos, as runas se fecham e eles encaixam.', sobre: 'Muda a estratégia no meio da luta: de lado a lado para encaixe.', linhas: [['Alcance', 'Até 8 células, com 10 s de recarga.'], ['No corpo', 'Peça vestida não vai junto. Serve só para as plantadas.'], ['Com o nível', 'No 30, os construtos chegam com 10% da integridade de volta.']] },
  salto_frente: { tecla: 'Shift', nome: 'Salto à frente', papel: 'entrada', texto: 'Salta 5 células para a frente e passa por cima dos inimigos.', sobre: 'Quem veste a máquina usa este salto no lugar do movimento principal da classe dele.', linhas: [['Alcance', '5 células, com 4 s de recarga.'], ['No ar', 'Passa por cima de inimigos e obstáculos baixos.'], ['Quem usa', 'O Artífice, o aliado ou a própria máquina, quando está vazia.']] },
  salto_tras: { tecla: 'V', nome: 'Salto para trás', papel: 'fuga', texto: 'Recua 4 células sem tirar os olhos do inimigo.', sobre: 'Sai da confusão e continua de frente para a mira.', linhas: [['Alcance', '4 células, com 4 s de recarga.'], ['Na chegada', 'A máquina continua virada para a frente e pode atacar na hora.'], ['Quem usa', 'O Artífice, o aliado ou a própria máquina, quando está vazia.']] },
  salto_parado: { tecla: 'X', nome: 'Salto parado', papel: 'empurrão', texto: 'Sobe, cai no mesmo lugar e empurra os inimigos 3 células.', sobre: 'Abre espaço em volta quando a máquina está cercada.', linhas: [['Alcance', 'Pega quem está a até 2 células, com 6 s de recarga.'], ['Empurrão', '3 células para longe do ponto da queda.'], ['Quem usa', 'O Artífice, o aliado ou a própria máquina, quando está vazia.']] },
};
const ENCAIXES: Record<string, string> = { 'canhao+barreira': 'Bastião de Cerco', 'canhao+bobina': 'Canhão de Ruído', 'canhao+fole': 'Canhão de Solda', 'canhao+braco': 'Bate-Estaca', 'canhao+serra': 'Lança-Serras', 'canhao+lente': 'Canhão de Feixe', 'barreira+bobina': 'Domo de Ruído', 'barreira+fole': 'Abrigo', 'barreira+braco': 'Aríete', 'barreira+serra': 'Muro Dentado', 'barreira+lente': 'Espelho Tático', 'bobina+fole': 'Estabilizador', 'bobina+braco': 'Martelo de Ruído', 'bobina+serra': 'Serra Estática', 'bobina+lente': 'Farol de Ruído', 'fole+braco': 'Punho a Vapor', 'fole+serra': 'Reciclador', 'fole+lente': 'Lente Vital', 'braco+serra': 'Garra Dentada', 'braco+lente': 'Punho Longo', 'serra+lente': 'Caleidoscópio' };
const SETE = ['canhao', 'barreira', 'bobina', 'fole', 'braco', 'serra', 'lente'], QUATRO = ['bastiao', 'bate_estaca', 'domo', 'caleidoscopio'];
const ARREMESSO = 'Junta 5 destroços no ar e joga no alvo. Cinco peças dão 120% do dano, o máximo da skill.', ARREMESSO_DUPLO = 'Os 10 destroços dão dois arremessos cheios, um em cada alvo.';
const SEQUENCIAS: { nome: string; quem: string; passos: [string, string, string, Estado][] }[] = [
  { nome: 'No soco', quem: 'Para quem luta de perto', passos: [['1', 'Veste o Braço e entra batendo', 'braco', 'vestido'], ['2', 'Veste o Canhão: vira Bate-Estaca', 'bate_estaca', 'vestido'], ['1 2', 'Desmonta as duas, com golpe em volta', 'bate_estaca', 'desmontado'], ['3', 'Arremessa ao recuar', 'bate_estaca', 'arremesso']] },
  { nome: 'Gastar o canhão', quem: 'Para quem quer dano rápido', passos: [['1', 'Veste o Canhão e atira de longe', 'canhao', 'vestido'], ['1', 'Planta, e ele atira sozinho', 'canhao', 'plantado'], ['1', 'Desmonta em cima do inimigo', 'canhao', 'desmontado'], ['3', 'Arremessa os destroços', 'canhao', 'arremesso']] },
  { nome: 'Segurar um ponto', quem: 'Para quem joga em grupo', passos: [['2', 'Planta a Barreira na frente do grupo', 'barreira', 'plantado'], ['1', 'Encosta a Bobina: vira Domo de Ruído', 'domo', 'plantado'], ['1 2', 'Desmonta as duas quando o domo enche', 'domo', 'desmontado'], ['3', 'Joga de volta o que caiu', 'domo', 'arremesso']] },
  { nome: 'Tudo no corpo', quem: 'Para quem luta no meio deles', passos: [['1', 'Veste a Serra e entra no meio deles', 'serra', 'vestido'], ['2', 'Veste a Lente: vira Caleidoscópio', 'caleidoscopio', 'vestido'], ['1 2', 'Desmonta as duas, com golpe em volta', 'caleidoscopio', 'desmontado'], ['3', 'Arremessa ao recuar', 'caleidoscopio', 'arremesso']] },
];

/** A runa em SVG: metade de cada peça e a porca no meio. */
const NS = 'http://www.w3.org/2000/svg';
function runaSvg(e: Peca, d: Peca, v: Readonly<Record<Peca, Versao>> = versoes): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'), l = lados(e, d, v);
  s.setAttribute('viewBox', '-2 -2 104 104');
  s.setAttribute('aria-hidden', 'true');
  for (const [formas, classe] of [[l.esq, 'e1'], [l.dir, e === d ? 'e1' : 'e2'], [PORCA, 'porca']] as const) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', caminho(formas)); p.setAttribute('class', classe); s.append(p); }
  return s;
}
const eMov = (k: string): boolean => k in MOVIMENTOS;
const MOVS = Object.keys(MOVIMENTOS).filter((k) => k.startsWith('mov_')), SALTOS = Object.keys(MOVIMENTOS).filter((k) => k.startsWith('salto_'));
const NO_ALIADO = 'Ele encosta na peça plantada e veste. O efeito é o mesmo do seu corpo, só que com os golpes dele.';
const eObra = (k: string): boolean => k in OBRAS;
const eSalto = (k: string): boolean => k.startsWith('salto_');
const DUPLO = (k: string): boolean => QUATRO.includes(k) || eObra(k) || eSalto(k);
const TODAS_AS_OBRAS = Object.keys(OBRAS);
const nomeDe = (k: string): string => FICHAS[k]?.nome ?? OBRAS[k]?.nome ?? MOVIMENTOS[k]?.nome ?? '';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const tela = $<HTMLCanvasElement>('tela'), aviso = $('aviso'), dica = $('dica');
const fotos = new URLSearchParams(location.search).has('fotos');
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
let palco: Palco;
let id = 'ob_canhao_braco', estado: Estado = 'obra', quem: Quem = 'ele', devagar = false, base: 'vestido' | 'plantado' | 'aliado' = 'vestido', olhar: 'luta' | 'perto' | 'jogo' = 'luta';

function cartao(k: string): HTMLLIElement {
  const li = document.createElement('li'), b = document.createElement('button'), f = FICHAS[k] as Ficha;
  b.dataset.id = k;
  const img = new Image();
  img.src = `img/${k}.webp`; img.alt = ''; img.loading = 'lazy'; img.width = 360; img.height = 360;
  const s = document.createElement('span'), p = document.createElement('small');
  s.textContent = f.nome; p.textContent = f.papel; s.append(p);
  b.append(img, s);
  b.onclick = () => { ir(k, base); document.querySelector('.palco')?.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'start' }); };
  li.append(b);
  return li;
}
function ficha(): void {
  const f = FICHAS[id], mv = MOVIMENTOS[id], ob = OBRAS[id];
  $('nome').textContent = nomeDe(id);
  $('sobre').textContent = f?.sobre ?? ob?.sobre ?? mv?.sobre ?? '';
  $('modos').hidden = !!ob || eSalto(id);
  $('passar').hidden = !ob;
  $('veste').hidden = !ob && !eSalto(id);
  document.querySelectorAll<HTMLButtonElement>('#veste button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.quem === quem)));
  $<HTMLSelectElement>('qual').value = id;
  const par = PARES[id];
  $('emblema').replaceChildren(...(par ? [runaSvg(par[0], par[1])] : []));
  $('emblema').hidden = !par;
  const linhas: [string, string, string][] = f ? [['No corpo', f.vestido, 'vestido'], ['No aliado', NO_ALIADO, 'aliado'], ['Plantado', f.plantado, 'plantado'], ['Ao desmontar', f.fim, 'desmontado'], ['Arremesso', QUATRO.includes(id) ? ARREMESSO_DUPLO : ARREMESSO, 'arremesso']] : ob ? [['Na luta', ob.cena, ''], ...ob.golpes.map((t, i): [string, string, string] => { const q = ob.par[i] as Peca; return [`Tecla d${ARTIGO[q]} ${CURTO[q]}`, t, '']; }), ['Básico', ob.basico, ''], ['Vazia', ob.sozinha, quem === 'ninguem' ? 'obra' : ''], ['Dura', `${DURA} s. Vida ${ob.vida}: ${VIDAS[ob.vida]}% da vida do Artífice.`, ''], [`No ${ob.estilo[0]}`, ob.estilo[1], '']] : [['O que faz', mv?.texto ?? '', 'movimento'], ...(mv?.linhas ?? []).map(([a, b]): [string, string, string] => [a, b, ''])];
  $('usos').replaceChildren(...linhas.map(([t, d, e]) => { const x = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = t; dd.textContent = d; if (e === estado) x.dataset.vivo = ''; x.append(dt, dd); return x; }));
  document.querySelectorAll<HTMLButtonElement>('.grade button, .combina button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  document.querySelectorAll<HTMLButtonElement>('#modos button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.estado === estado)); });
  document.querySelectorAll<HTMLButtonElement>('.passos button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id && (b.dataset.estado ?? estado) === estado)));
  const duplo = par && par[0] !== par[1];
  $('segundo').hidden = !duplo;
  $('rotulo1').textContent = duplo ? CURTO[par[0]] : 'Elemento';
  if (duplo) $('rotulo2').textContent = CURTO[par[1]];
  pintarElementos();
}
const CURTO: Record<Peca, string> = { canhao: 'Canhão', barreira: 'Barreira', bobina: 'Bobina', fole: 'Fole', braco: 'Braço', serra: 'Serra', lente: 'Lente' };
const ARTIGO: Record<Peca, string> = { canhao: 'o', barreira: 'a', bobina: 'a', fole: 'o', braco: 'o', serra: 'a', lente: 'a' };
/** As runas da página: a escolha entre A e B e as 21 combinações. */
function runas(): void {
  $('pares').replaceChildren(...PECAS.map((p) => {
    const li = document.createElement('li'), t = document.createElement('p'), n = document.createElement('small'), d = document.createElement('div');
    t.textContent = CURTO[p]; n.textContent = NOME_DA_RUNA[p]; t.append(n);
    d.setAttribute('role', 'group'); d.setAttribute('aria-label', `Runa: ${CURTO[p]}`);
    for (const v of ['a', 'b'] as const) { const b = document.createElement('button'), l = document.createElement('span'); l.textContent = v.toUpperCase(); b.setAttribute('aria-pressed', String(versoes[p] === v)); b.setAttribute('aria-label', `${CURTO[p]}, versão ${v.toUpperCase()}`); b.append(runaSvg(p, p, { ...versoes, [p]: v }), l); b.onclick = () => { versoes[p] = v; guardar(); runas(); ficha(); $('pares').querySelectorAll<HTMLButtonElement>('button')[PECAS.indexOf(p) * 2 + (v === 'b' ? 1 : 0)]?.focus({ preventScroll: true }); }; d.append(b); }
    li.append(t, d);
    return li;
  }));
  $('escolha').textContent = `Sua escolha: ${escolhaEmTexto()}`;
  const prontos: Record<string, string> = Object.fromEntries(QUATRO.map((k) => [(PARES[k] as readonly Peca[]).join('+'), k]));
  $('combina').replaceChildren(...PECAS.flatMap((a, i) => PECAS.slice(i + 1).map((b) => {
    const li = document.createElement('li'), k = `${a}+${b}`, em3d = prontos[k], c = document.createElement(em3d ? 'button' : 'div'), q = document.createElement('span'), n = document.createElement('small');
    q.textContent = ENCAIXES[k] ?? ''; n.textContent = `${CURTO[a]} + ${CURTO[b]}`; q.append(n);
    c.append(runaSvg(a, b), q);
    if (em3d) { c.dataset.id = em3d; c.onclick = () => { ir(em3d, base); mostrarPalco(); }; }
    li.append(c);
    return li;
  })));
}
const escolhaEmTexto = (): string => PECAS.map((p) => `${CURTO[p]} ${versoes[p].toUpperCase()}`).join(', ');
function guardar(): void { try { localStorage.setItem('artifice-runas', JSON.stringify(versoes)); } catch { /* sem armazenamento: a escolha vale só nesta visita */ } }
try { const g = JSON.parse(localStorage.getItem('artifice-runas') ?? '{}') as Record<string, string>; for (const p of PECAS) if (g[p] === 'a' || g[p] === 'b') versoes[p] = g[p]; } catch { /* escolha antiga ilegível */ }
const mostrarPalco = (): void => { document.querySelector('.palco')?.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'start' }); };
/** A cor vem do elemento da skill; no encaixe, cada metade guarda o da sua peça. */
function pintarElementos(): void {
  const a = $<HTMLSelectElement>('elemento').value, b = $<HTMLSelectElement>('elemento2').value || a, duplo = DUPLO(id);
  pintarRunas(a, duplo ? b : a);
  trocarRuna(parseInt(a.slice(1), 16), parseInt((duplo ? b : a).slice(1), 16));
  if (eObra(id)) repintarCirculo(id);
  document.documentElement.style.setProperty('--e1', a);
  document.documentElement.style.setProperty('--e2', b);
}
let volta = 0;
function ir(k: string, e: Estado): void {
  if (!palco) return;
  if (eMov(k)) e = 'movimento';
  else if (eObra(k)) e = 'obra';
  else if (e === 'movimento' || e === 'obra') e = base;
  clearTimeout(volta);
  // Desmontar pede uma peça de pé; arremessar pede os destroços dela no chão.
  const espera = (e === 'desmontado' || e === 'arremesso') && (palco.id !== k || palco.estado === 'arremesso' || palco.estado === 'guardado');
  id = k; estado = e;
  if (e === 'vestido' || e === 'plantado' || e === 'aliado') base = e;
  palco.quem = quem;
  ficha();
  dica.hidden = false;
  dica.textContent = e === 'desmontado' ? `Os ${QUATRO.includes(k) ? 10 : 5} destroços ficam no chão por 20 s` : e === 'arremesso' ? (QUATRO.includes(k) ? 'Dois arremessos seguidos, 120% do dano cada' : 'Arremesso em Massa: 5 destroços, 120% do dano') : eMov(k) ? `${MOVIMENTOS[k]?.tecla}: ${MOVIMENTOS[k]?.nome}` : eObra(k) ? `Ultimate ${TODAS_AS_OBRAS.indexOf(k) + 1} de 21: ${nomeDe(k)}, ${{ ele: 'com o Artífice dentro', aliado: 'com um aliado dentro', ninguem: 'vazia, lutando sozinha' }[quem]}` : olhar === 'jogo' ? 'Câmera do jogo' : 'Arraste para girar';
  const seguir = (): void => {
    if (e === 'arremesso' && palco.estado !== 'desmontado') { palco.ir(k, 'desmontado'); volta = window.setTimeout(() => palco.ir(k, 'arremesso'), 1300); } else palco.ir(k, e);
  };
  if (espera) { palco.ir(k, base); volta = window.setTimeout(seguir, 1100); } else seguir();
}
/** Aparelho mais fraco: a imagem perde um pouco de nitidez para a cena não engasgar. */
let nitidez = 1, soma = 0, quadros = 0;
function folegoDaTela(dt: number): void {
  if (dt > 0.12) return;
  soma += dt; quadros++;
  if (quadros < 50) return;
  if (soma / quadros > 0.03 && nitidez > 0.6) { nitidez -= 0.14; medir(); }
  soma = quadros = 0;
}
function medir(): void {
  const w = tela.clientWidth, h = tela.clientHeight, r = Math.min(devicePixelRatio, 2);
  palco.renderer.setPixelRatio(r * nitidez);
  palco.renderer.setSize(w, h, false);
}
const LARGO: Record<string, number> = { bate_estaca: 6.4 };
const foco = palcoFoco();
function palcoFoco() { return { x: 0.85, y: 0.36, z: 0, l: 5.7 }; }
function camera(): void {
  const w = tela.clientWidth, h = tela.clientHeight, a = palco.art.position, m = palco.montado?.c.raiz.position;
  let alvo = { x: 0.85, y: 0.36, z: 0, l: LARGO[id] ?? 5.7 };
  if (estado === 'movimento') alvo = id === 'mov_roda' ? { x: a.x, y: 0.5, z: 0, l: 4.6 } : { x: 0.6, y: 0.4, z: 0, l: 6.6 };
  const ob = palco.obra?.foco();
  if (ob) alvo = { x: ob[0], y: ob[1], z: ob[2], l: ob[3] };
  if (olhar === 'perto' && ob) alvo.l *= 0.74;
  else if (olhar === 'perto') alvo = estado === 'movimento' ? { x: a.x, y: 0.6, z: 0, l: 3.2 } : estado === 'vestido' || estado === 'aliado' || !m ? { x: a.x, y: 0.62, z: a.z, l: ['domo', 'caleidoscopio', 'serra', 'braco', 'bate_estaca'].includes(id) ? 3.1 : 2.5 } : { x: m.x, y: 0.55, z: m.z, l: id === 'bate_estaca' ? 4.6 : id === 'braco' ? 3.8 : 3.3 };
  // No jogo o Artífice tem cerca de 48 px de altura: a largura da tela mostra mais células.
  if (olhar === 'jogo') { palco.girar = Math.PI / 4; palco.alto = Math.PI / 6; alvo.x = 0.6; alvo.l = Math.min(w / 43, h / 43 / 0.58); }
  for (const k of ['x', 'y', 'z', 'l'] as const) foco[k] += (alvo[k] - foco[k]) * (fotos ? 1 : 0.09);
  // A câmera do jogo quase não tem perspectiva.
  palco.camera.fov = olhar === 'jogo' ? 8 : 26;
  palco.foco.set(foco.x, foco.y, foco.z);
  palco.enquadrar(w, h, foco.l);
}
const girar = { ativo: false, x: 0, y: 0 };
tela.addEventListener('pointerdown', (e) => { girar.ativo = true; girar.x = e.clientX; girar.y = e.clientY; tela.setPointerCapture(e.pointerId); });
tela.addEventListener('pointermove', (e) => {
  if (!girar.ativo || olhar === 'jogo') return;
  palco.girar -= (e.clientX - girar.x) * 0.008;
  if (e.pointerType === 'mouse') palco.alto = Math.min(1.2, Math.max(0.08, palco.alto + (e.clientY - girar.y) * 0.005));
  girar.x = e.clientX; girar.y = e.clientY;
});
for (const t of ['pointerup', 'pointercancel'] as const) tela.addEventListener(t, () => { girar.ativo = false; });

for (const [rotulo, ids] of [['Ultimates', TODAS_AS_OBRAS], ['Construtos', SETE], ['Encaixes', QUATRO], ['Saltos da máquina', SALTOS], ['Movimentos', MOVS]] as const) {
  const g = document.createElement('optgroup');
  g.label = rotulo;
  g.append(...ids.map((k) => new Option(nomeDe(k), k)));
  $('qual').append(g);
}
$<HTMLSelectElement>('qual').onchange = (e) => ir((e.target as HTMLSelectElement).value, base);
const ELEMENTOS: [string, string][] = [['#e07adf', 'Psíquico'], ['#ff7b39', 'Fogo'], ['#74b9ff', 'Gelo'], ['#ffd84a', 'Raio'], ['#58d68d', 'Veneno'], ['#c99a6c', 'Terra'], ['#9d6be8', 'Trevas'], ['#fff0a0', 'Sagrado'], ['#cfe8f2', 'Vento']];
for (const [k, o] of [['elemento', '#e07adf'], ['elemento2', '#74b9ff']] as const) { $(k).append(...ELEMENTOS.map(([v, n]) => new Option(n, v))); $<HTMLSelectElement>(k).value = o; }
$('obras').append(...TODAS_AS_OBRAS.map((k) => {
  const o = OBRAS[k] as (typeof OBRAS)[string], li = document.createElement('li'), b = document.createElement('button'), q = document.createElement('div'), s = document.createElement('span'), p = document.createElement('small'), img = new Image();
  b.dataset.id = k;
  img.src = `img/${k}.webp`; img.alt = ''; img.loading = 'lazy'; img.width = 400; img.height = 400;
  q.className = 'foto'; q.append(img);
  s.textContent = o.nome; p.textContent = `${CURTO[o.par[0]]} + ${CURTO[o.par[1]]}`; s.append(p);
  if (o.exo) { const e = document.createElement('em'); e.textContent = 'Exoesqueleto'; s.append(e); }
  b.append(q, s);
  b.onclick = () => { ir(k, 'obra'); mostrarPalco(); };
  li.append(b);
  return li;
}));
const passar = (n: number): void => ir(TODAS_AS_OBRAS[(TODAS_AS_OBRAS.indexOf(id) + n + TODAS_AS_OBRAS.length) % TODAS_AS_OBRAS.length] as string, 'obra');
document.querySelectorAll<HTMLButtonElement>('#veste button').forEach((b) => { b.onclick = () => { quem = b.dataset.quem as Quem; ir(id, estado); }; });
$('antes').onclick = () => passar(-1);
$('depois').onclick = () => passar(1);
$('devagar').onclick = () => { devagar = !devagar; $('devagar').setAttribute('aria-pressed', String(devagar)); };
$('sete').append(...SETE.map(cartao));
$('quatro').append(...QUATRO.map(cartao));
$('sequencias').append(...SEQUENCIAS.map((s) => {
  const d = document.createElement('div'), t = document.createElement('div'), h = document.createElement('h3'), q = document.createElement('p'), ol = document.createElement('ol');
  d.className = 'sequencia'; q.className = 'quem'; ol.className = 'passos';
  h.textContent = s.nome; q.textContent = s.quem;
  for (const [tecla, texto, k, e] of s.passos) { const li = document.createElement('li'), b = document.createElement('button'), kb = document.createElement('kbd'), sp = document.createElement('span'); kb.textContent = tecla; sp.textContent = texto; b.dataset.id = k; b.dataset.estado = e; b.append(kb, sp); b.onclick = () => { ir(k, e); document.querySelector('.palco')?.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'nearest' }); }; li.append(b); ol.append(li); }
  t.append(h, q); d.append(t, ol);
  return d;
}));
document.querySelectorAll<HTMLButtonElement>('#modos button').forEach((b) => { b.onclick = () => ir(eMov(id) ? 'canhao' : id, b.dataset.estado as Estado); });
$<HTMLSelectElement>('camera').onchange = (e) => { const antes = olhar; olhar = (e.target as HTMLSelectElement).value as typeof olhar; if (antes === 'jogo') { palco.girar = 0.62; palco.alto = 0.42; } dica.textContent = olhar === 'jogo' ? 'Câmera do jogo' : 'Arraste para girar'; };
for (const k of ['elemento', 'elemento2']) $<HTMLSelectElement>(k).onchange = () => { pintarElementos(); if (eObra(id)) palco?.ir(id, 'obra'); };
for (const [lista, ids] of [['movs', MOVS], ['saltos', SALTOS]] as const) $(lista).append(...ids.map((k) => {
  const m = MOVIMENTOS[k] as (typeof MOVIMENTOS)[string];
  const li = document.createElement('li'), b = document.createElement('button'), kb = document.createElement('kbd'), d = document.createElement('span'), n = document.createElement('strong'), p = document.createElement('small'), t = document.createElement('span');
  b.dataset.id = k; kb.textContent = m.tecla; n.textContent = m.nome; p.textContent = m.papel; t.textContent = m.texto; d.append(n, p, t);
  b.append(kb, d);
  b.onclick = () => { ir(k, 'movimento'); mostrarPalco(); };
  li.append(b);
  return li;
}));
$('copiar').onclick = () => { void navigator.clipboard?.writeText(`Runas da tecnomagia: ${escolhaEmTexto()}`).then(() => { $('copiar').textContent = 'Copiado'; }, () => { $('copiar').textContent = 'Selecione o texto ao lado'; }); };
runas();
ficha();

async function abrir(): Promise<void> {
  palco = new Palco(tela, fotos);
  medir();
  new ResizeObserver(medir).observe(tela);
  await palco.carregar('artifice.glb', (k) => { aviso.textContent = `Carregando o Artífice… ${Math.round(k * 100)}%`; });
  aviso.hidden = true;
  aviso.style.display = 'none';
  Object.assign(window, { palco, camera });
  if (fotos) return;
  palco.firme = calmo;
  const pedida = location.hash.slice(1);
  ir(nomeDe(pedida) ? pedida : id, base);
  let antes = performance.now(), visivel = true;
  new IntersectionObserver((e) => { visivel = !!e[0]?.isIntersecting; }).observe(tela);
  const quadro = (agora: number): void => {
    const dt = Math.min(0.05, (agora - antes) / 1000);
    if (visivel) folegoDaTela((agora - antes) / 1000);
    antes = agora;
    if (visivel) { palco.passo(dt * (calmo ? 0.5 : 1) * (devagar && (palco.estado === 'obra' || eSalto(palco.id)) ? 0.35 : 1)); camera(); palco.desenhar(); }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
abrir().catch((e: unknown) => { console.error(e); aviso.hidden = false; aviso.textContent = 'O 3D não abriu neste navegador. As imagens e os textos abaixo mostram os construtos.'; });
