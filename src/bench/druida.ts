// A página de conferência das formas do Druida (marco 61, 12/12/2026, D-222):
//   ?bench=druida[&corpo=<animal>][&estado=parado|andar|correr|golpe|conjurar|morte][&escala=2][&vestir=N]
// Mostra no palco vivo de verdade (o mesmo do jogo) o Druida humano com as garras, as sete formas animais, os sete
// gigantes da Forma Primordial e as 42 quimeras (o corpo na linha, o doador na coluna). `corpo` mostra só as daquele
// corpo; `estado` troca a animação. Só leitura: nada de simulação.

import { Application, Container, Sprite, Text } from 'pixi.js';
import { ANIMAIS, type Animal } from '../combat/druida/dados';
import type { AparenciaEquipada } from '../entities/aparencia-equipada';
import type { EstadoPersonagem } from '../render/quadros-personagem';
import { chaveDaQuimera } from '../render/vivos/druida/quimera';
import { PalcoVivo } from '../render/vivos/palco-vivo';
import { pedidoVivo } from '../render/vivos/pedido-vivo';
import { equipamento3d } from '../render/adornos';
import { existeArma3d, existeAtlas } from '../render/personagens-3d';
import { GRAUS } from '../progression/graus';

const CELULA = 48;

interface Vaga { id: string; modelo: string; rotulo: string; gigante?: boolean }

function vagas(corpo: Animal | null): Vaga[][] {
  const lista: Vaga[][] = [];
  const animais = corpo ? [corpo] : [...ANIMAIS];
  lista.push([
    { id: 'humano', modelo: 'aventureiro', rotulo: 'Druida' },
    ...animais.map((a) => ({ id: `forma-${a}`, modelo: `forma:${a}`, rotulo: a })),
  ]);
  for (const c of animais) {
    lista.push([
      { id: `gigante-${c}`, modelo: chaveDaQuimera(c, null), rotulo: `${c} primordial`, gigante: true },
      ...ANIMAIS.filter((d) => d !== c).map((d) => ({ id: `q-${c}-${d}`, modelo: chaveDaQuimera(c, d), rotulo: `${c}+${d}` })),
    ]);
  }
  return lista;
}

export async function iniciarBenchDruida(raiz: HTMLElement, params: URLSearchParams): Promise<void> {
  const corpoPedido = params.get('corpo');
  const corpo = (ANIMAIS as readonly string[]).includes(corpoPedido ?? '') ? (corpoPedido as Animal) : null;
  const estado = (params.get('estado') ?? 'parado') as EstadoPersonagem;
  const escala = Math.min(4, Math.max(1, Number(params.get('escala')) || 2));
  const grau = Math.min(5, Math.max(0, Number(params.get('vestir') ?? 2)));
  raiz.textContent = '';
  const app = new Application();
  await app.init({ resizeTo: window, background: '#2a2830', antialias: false, resolution: devicePixelRatio || 1, autoDensity: true });
  raiz.append(app.canvas);
  const palco = new PalcoVivo((devicePixelRatio || 1) * escala, 0.6);
  const mundo = new Container();
  app.stage.addChild(mundo);
  const raridade = GRAUS[grau] ?? 'raro';
  const aparencia: AparenciaEquipada = {
    arma: params.get('arma') ?? 'garras', secundaria: null, formaArma: null, elementoArma: null, formaMaxima: null, raridadeArma: raridade,
    corpo: raridade, cabeca: raridade, maos: raridade, pernas: raridade, pes: raridade, capa: null,
  };
  const equipamento = equipamento3d('aventureiro', aparencia, existeArma3d, existeAtlas);
  const passo = CELULA * escala * 1.9;
  const atores: { v: Vaga; s: Sprite }[] = [];
  vagas(corpo).forEach((linha, y) => { linha.forEach((v, x) => {
    const s = new Sprite();
    s.position.set(60 + x * passo + passo / 2, 40 + (y + 1) * passo * 1.15);
    const t = new Text({ text: v.rotulo, style: { fill: 0xdddddd, fontSize: 11, fontFamily: 'monospace' } });
    t.anchor.set(0.5, 0);
    t.position.set(s.position.x, s.position.y + 6);
    mundo.addChild(s, t);
    atores.push({ v, s });
  }); });
  const inicio = performance.now();
  app.ticker.add(() => {
    const agora = performance.now() - inicio;
    const fracao = (agora % 1200) / 1200;
    const pedido = (v: Vaga) => pedidoVivo(v.id, v.modelo, aparencia, equipamento, estado, agora, fracao, Math.PI / 4);
    // O atlas cresce durante os pedidos e refaz as texturas: pede todos antes e só então põe as texturas.
    for (const { v } of atores) palco.pedir(pedido(v));
    for (const { v, s } of atores) {
      const q = palco.pedir(pedido(v));
      if (!q) continue;
      s.texture = q.textura;
      s.anchor.set(q.ancoraX, q.ancoraY);
      s.scale.set(q.escala * escala * (v.gigante ? 1.4 : 1));
    }
    palco.desenhar();
  });
  document.body.dataset.bench = 'pronto';
}
