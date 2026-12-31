import type { Comando } from '../core/comandos';
import type { Entidade } from '../entities/entidade';
import { favoritas, PERFIS_HORDA } from '../combat/composicao-horda';
import { FORMACOES, mestre, nomeFormacao } from '../combat/dominio-mortos';

const SEGURAR = 300;
const DUPLO = 300;
export function setorDaHorda(dx: number, dy: number, raio: number) {
  if (Math.hypot(dx,dy) < raio * 0.28) return -1;
  return (Math.round(Math.atan2(dx,-dy) * 4 / Math.PI) + 8) % 8;
}

/** O dedo aponta para o setor visível, inclusive quando a roda se desloca na borda. */
export function criarRodaHorda(botao: HTMLButtonElement, jogador: () => Entidade | undefined,
  emitir: (cmd: Comando) => void, abrir: () => void, bloqueado: () => boolean) {
  const vida = new AbortController();
  const opcoes = {signal:vida.signal};
  let inicio: {x:number; y:number; id?:number; quando?:number} | undefined;
  let roda: HTMLDivElement | undefined;
  let espera: number | undefined, toque: number | undefined;
  let escolhido = -1, raio = 0, ignorarClique = 0, cx = 0, cy = 0;
  const habilitado = () => {
    const j = jogador();
    return j && mestre(j) && j.hp > 0 && !bloqueado() ? j : undefined;
  };
  const apontar = (ev: PointerEvent) => {
    if (!roda || !inicio || (inicio.id !== undefined && ev.pointerId !== inicio.id)) return;
    const parado = inicio.id !== undefined && Math.hypot(ev.clientX-inicio.x,ev.clientY-inicio.y) < 10;
    escolhido = parado ? -1 : setorDaHorda(ev.clientX-cx,ev.clientY-cy,raio);
    roda.querySelectorAll('.setor-horda').forEach((item,i)=>item.classList.toggle('escolhido',i===escolhido));
    const centro = roda.querySelector('.centro-horda');
    if (centro) centro.textContent = escolhido < 0 ? 'Cancelar' : escolhido < 4 ? 'Composição' : 'Formação';
  };
  const mostrar = () => {
    const j = habilitado();
    if (!inicio || !j) return;
    raio = Math.min(202,innerWidth/2-6,innerHeight/2-6);
    roda = document.createElement('div');
    roda.className = 'roda-horda';
    roda.setAttribute('role','group');
    roda.setAttribute('aria-label','Ordens da horda');
    const centro = document.createElement('span');
    centro.className = 'centro-horda';
    centro.textContent = 'Cancelar';
    roda.append(centro);
    roda.style.width = String(raio*2)+'px';
    cx = Math.min(innerWidth-raio-3,Math.max(raio+3,inicio.x));
    cy = Math.min(innerHeight-raio-3,Math.max(raio+3,inicio.y));
    roda.style.left = String(cx)+'px';
    roda.style.top = String(cy)+'px';
    const perfis = favoritas(j);
    const textos = [...PERFIS_HORDA.map((nome,i) => nome+'\n'+String(perfis[i])+'F · '+String(6-(perfis[i] ?? 0))+'C'),
      ...FORMACOES.map(f=>nomeFormacao[f])];
    textos.forEach((nome,i) => {
      const item = document.createElement('span');
      item.className = 'setor-horda';
      item.textContent = nome;
      item.dataset.tipo = i < 4 ? 'perfil' : 'ordem';
      item.classList.toggle('ativa',i<4 ? j.composicaoHorda===i : FORMACOES[i-4]===(j.formacaoHorda ?? 'livre'));
      item.style.left = String(50+Math.sin(i*Math.PI/4)*37.6)+'%';
      item.style.top = String(50-Math.cos(i*Math.PI/4)*37.6)+'%';
      roda?.append(item);
    });
    document.body.append(roda);
  };
  const fechar = () => {
    window.clearTimeout(espera);
    roda?.remove();
    roda = inicio = undefined;
    escolhido = -1;
  };
  const cancelar = () => {
    window.clearTimeout(toque);
    toque = undefined;
    fechar();
  };
  const soltar = (cancelado = false) => {
    if (!inicio || cancelado || !habilitado()) { cancelar(); return; }
    const celular = inicio.id !== undefined;
    const visivel = !!roda, setor = escolhido;
    fechar();
    if (visivel) {
      const modo = FORMACOES[setor-4];
      if (modo) emitir({t:'formacaoHorda',modo});
      else if (setor >= 0 && setor < 4) emitir({t:'composicaoHorda',indice:setor});
    } else if (!celular || toque !== undefined) {
      cancelar();
      emitir({t:'composicaoHorda',indice:'alternar'});
    } else toque = window.setTimeout(()=>{ toque=undefined; if (habilitado()) abrir(); },DUPLO);
  };
  const teclado = () => {
    if (!habilitado() || inicio) return;
    cancelar();
    inicio = {x:innerWidth/2,y:innerHeight/2};
    espera = window.setTimeout(mostrar,SEGURAR);
    return soltar;
  };
  botao.addEventListener('pointerdown', ev=>{
    if (ev.pointerType==='mouse' || !habilitado() || inicio) return;
    if (toque !== undefined) window.clearTimeout(toque);
    inicio = {x:ev.clientX,y:ev.clientY,id:ev.pointerId,quando:ev.timeStamp};
    botao.setPointerCapture(ev.pointerId);
    espera = window.setTimeout(mostrar,SEGURAR);
  },opcoes);
  botao.addEventListener('pointerup',ev=>{
    if (ev.pointerId !== inicio?.id) return;
    ignorarClique = performance.now() + 600;
    // Um quadro lento pode entregar o fim de um toque curto após o temporizador.
    if (roda && ev.timeStamp-(inicio.quando ?? 0)<SEGURAR) {
      roda.remove();
      roda = undefined;
    }
    apontar(ev);
    soltar();
  },opcoes);
  botao.addEventListener('pointercancel',ev=>{ if (ev.pointerId===inicio?.id) cancelar(); },opcoes);
  botao.addEventListener('click',ev=>{ if (!ev.detail || performance.now()>=ignorarClique) abrir(); },opcoes);
  botao.addEventListener('contextmenu',ev=>{ if (inicio) ev.preventDefault(); },opcoes);
  window.addEventListener('pointermove',apontar,opcoes);
  window.addEventListener('blur',cancelar,opcoes);
  document.addEventListener('visibilitychange',cancelar,opcoes);
  return {teclado, destruir:()=>{ cancelar(); vida.abort(); }};
}
