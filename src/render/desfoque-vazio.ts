import { Assets, Rectangle, Sprite, Texture } from 'pixi.js';
import url from '../assets/animacoes/desfoque-vazio.webp?url';
import type { Marcador } from './marcador';
import { direcaoDoAngulo, quadroDoEstado, type EstadoPersonagem } from './quadros-personagem';
import { atlasDe } from './personagens-3d';

type Ponto = { x: number; y: number };
export interface Desfoque {
  imagem: Sprite;
  anterior: Ponto;
  ms: number;
}

// O desfoque já está na máscara da pose. Um único sprite, sem histórico de
// silhuetas, emissão de partículas ou filtros sobre o cenário e os rótulos.
const poses = ['andar', 'andarGolpe', 'andarConjurar'] as const;
const estados = atlasDe('necromante-vazio')?.estados;
const quadros: Texture[] = [];
let carregando = false;
export function prepararDesfoque(): void {
  if (carregando || typeof document === 'undefined') return;
  carregando = true;
  void Assets.load<Texture>(url).then(folha => {
    const h = folha.height/8, w = folha.width/colunas;
    for (let d=0; d<8; d++) for (let i=0; i<colunas; i++) {
      quadros.push(new Texture({ source: folha.source, frame: new Rectangle(i*w,d*h,w,h) }));
    }
  }, () => { carregando = false; });
}

const colunas = poses.reduce((s,e) => s + (estados?.[e]?.n ?? 0),0);
export function quadroDoDesfoque(estado: EstadoPersonagem, tempo: number, fracao: number, angulo: number): number {
  let inicio = direcaoDoAngulo(angulo)*colunas;
  for (const e of poses) {
    const n = estados?.[e]?.n ?? 0;
    if (e === estado && n) return inicio + quadroDoEstado(e,n,tempo,fracao);
    inicio += n;
  }
  return -1;
}

export function deslocarDesfoque(m: Pick<Marcador, 'raiz'|'desfoque'>, ativo: boolean, pe: Ponto, ms: number): void {
  if (!ativo) {
    m.desfoque?.imagem.destroy();
    delete m.desfoque;
    return;
  }
  if (!m.desfoque) {
    prepararDesfoque();
    const imagem = m.raiz.addChildAt(new Sprite({ label:'desfoque-vazio' }),1);
    imagem.anchor.set(.5,96/132);
    imagem.alpha = .52;
    imagem.visible = false;
    m.desfoque = { imagem, anterior:pe, ms };
    return;
  }
  const d = m.desfoque;
  const dx = d.anterior.x - pe.x, dy = d.anterior.y - pe.y;
  const distancia = Math.hypot(dx,dy);
  d.imagem.visible = false;
  if (distancia > 64 || ms-d.ms > 180) d.imagem.position.set(0,0);
  else if (distancia > .01) {
    const k = Math.min(2.5, distancia*32/Math.max(1,ms-d.ms))/distancia;
    d.imagem.position.set(dx*k,dy*k);
  } else if (ms-d.ms < 55) return;
  else d.imagem.position.set(0,0);
  d.anterior = pe;
  d.ms = ms;
}

export function mostrarDesfoque(d: Desfoque, indice: number, escala: number): void {
  const textura = quadros[indice];
  if (!textura || (!d.imagem.x && !d.imagem.y)) return;
  d.imagem.texture = textura;
  d.imagem.scale.set(escala);
  d.imagem.visible = true;
}
