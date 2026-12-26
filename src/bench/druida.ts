// A página de conferência das formas do Druida (marco 61, 12/12/2026, D-223):
//   ?bench=druida[&corpo=<animal>][&estado=parado|andar|golpe|conjurar|...][&fracao=0.5][&giro=-0.42][&lado=180][&vestir=N][&magico|&orango][&so=forma|gigante|quimera|rosto][&poses=golpe:0.3,golpe:0.45]
// Mostra no palco vivo de verdade (o mesmo do jogo) o Druida humano com as garras, as sete formas animais, os sete
// gigantes da Forma Primordial e as 42 quimeras (o corpo na linha, o doador na coluna). `corpo` mostra só as daquele
// corpo; `estado` troca a animação; `poses` põe cada modelo em vários instantes, um ao lado do outro (com `giros`, também). Só leitura: nada de simulação.

import { ANIMAIS, type Animal } from '../combat/druida/dados';
import type { AparenciaEquipada } from '../entities/aparencia-equipada';
import { PERFIL_PADRAO, progressoDoGolpe, type EstadoPersonagem } from '../render/quadros-personagem';
import { SUFIXO_MAGICO } from '../render/vivos/druida/cartola';
import { SKIN_ORANGO, SUFIXO_ORANGO } from '../render/vivos/druida/orango/skin';
import { chaveDaQuimera } from '../render/vivos/druida/quimera';
import { PalcoVivo } from '../render/vivos/palco-vivo';
import type { PedidoVivo } from '../render/vivos/classes-vivas';
import { pedidoVivo } from '../render/vivos/pedido-vivo';
import { equipamento3d } from '../render/adornos';
import { existeArma3d, existeAtlas } from '../render/personagens-3d';
import { GRAUS } from '../progression/graus';
import { mostrarRosto } from './rosto-orango';

/** O pedido que põe o golpe na fração `f` do clipe (a conta do jogo, ao contrário, por busca). */
function golpeEm(f: number, variacao: number): NonNullable<PedidoVivo['golpe']> {
  const antes = f <= PERFIL_PADRAO.impacto;
  const em = (t: number) => (antes ? progressoDoGolpe(PERFIL_PADRAO, t, null) : progressoDoGolpe(PERFIL_PADRAO, null, t));
  let a = 0, b = antes ? 1 : 1500;
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (em(m) < f) a = m; else b = m; }
  return antes ? { preparo: a, desdeMs: null, comPreparo: true, variacao } : { preparo: null, desdeMs: a, comPreparo: true, variacao };
}

interface Vaga { id: string; modelo: string; rotulo: string; gigante?: boolean }

function vagas(corpo: Animal | null, sufixo: string, so: string | null): Vaga[][] {
  const lista: Vaga[][] = [];
  const animais = corpo ? [corpo] : [...ANIMAIS];
  lista.push([
    { id: 'humano', modelo: sufixo === SUFIXO_ORANGO ? `skin:${SKIN_ORANGO}` : 'aventureiro', rotulo: 'Druida' },
    ...animais.map((a) => ({ id: `forma-${a}`, modelo: `forma:${a}${sufixo}`, rotulo: a })),
  ]);
  for (const c of animais) {
    lista.push([
      { id: `gigante-${c}`, modelo: chaveDaQuimera(c, null) + sufixo, rotulo: `${c} primordial`, gigante: true },
      ...ANIMAIS.filter((d) => d !== c).map((d) => ({ id: `q-${c}-${d}`, modelo: chaveDaQuimera(c, d) + sufixo, rotulo: `${c}+${d}` })),
    ]);
  }
  return so ? lista.map((l) => l.filter((v) => (v.id === 'humano' ? 'humano' : v.id.startsWith('q-') ? 'quimera' : v.id.split('-')[0]) === so)).filter((l) => l.length > 0) : lista;
}

export async function iniciarBenchDruida(raiz: HTMLElement, params: URLSearchParams): Promise<void> {
  const corpoPedido = params.get('corpo');
  const corpo = (ANIMAIS as readonly string[]).includes(corpoPedido ?? '') ? (corpoPedido as Animal) : null;
  const estado = (params.get('estado') ?? 'parado') as EstadoPersonagem;
  const fracao = Math.min(1, Math.max(0, Number(params.get('fracao') ?? 0.5)));
  const giro = Number(params.get('giro') ?? -0.42);
  const giros = (params.get('giros') ?? '').split(',').filter(Boolean).map(Number);
  // `poses=golpe:0.3,golpe:0.45` e `giros=0,2.4`: cada modelo em todas as combinações.
  const poses = (params.get('poses') ?? `${estado}:${String(fracao)}`).split(',').flatMap((p) => {
    const [est = 'parado', f = '0.5'] = p.split(':');
    return (giros.length ? giros : [giro]).map((g) => [est as EstadoPersonagem, Number(f), g] as const);
  });
  const lado = Math.min(1000, Math.max(80, Number(params.get('lado')) || 180));
  const grau = Math.min(5, Math.max(0, Number(params.get('vestir') ?? 2)));
  const raridade = GRAUS[grau] ?? 'raro';
  const aparencia: AparenciaEquipada = {
    arma: params.get('arma') ?? 'garras', secundaria: null, formaArma: null, elementoArma: null, formaMaxima: null, raridadeArma: raridade,
    corpo: raridade, cabeca: params.has('vestir') ? raridade : null, maos: raridade, pernas: raridade, pes: raridade, capa: null,
  };
  const equipamento = equipamento3d('aventureiro', aparencia, existeArma3d, existeAtlas);
  if (params.get('so') === 'rosto') {
    mostrarRosto(raiz, lado);
    document.body.dataset.bench = 'pronto';
    return;
  }
  raiz.textContent = '';
  raiz.style.cssText = 'background:#2a2830;color:#ddd;font:11px monospace;padding:8px;overflow:auto;height:100vh;box-sizing:border-box';
  // O retrato do palco (o mesmo dos menus): uma imagem por modelo, em sequência (o palco tem um renderizador só).
  const palco = new PalcoVivo(1, params.has('jogo') ? undefined : 1);
  for (const linha of vagas(corpo, params.has('orango') ? SUFIXO_ORANGO : params.has('magico') ? SUFIXO_MAGICO : '', params.get('so'))) {
    const fila = document.createElement('div');
    fila.style.cssText = 'display:flex;gap:6px;margin-bottom:6px';
    raiz.append(fila);
    for (const v of linha) {
      const celula = document.createElement('figure');
      celula.style.cssText = 'margin:0;text-align:center';
      const rotulo = document.createElement('figcaption');
      rotulo.textContent = v.rotulo;
      const alto = Math.round(lado * (v.gigante ? 1.25 : 1));
      for (const [est, f, g] of poses) {
        // `golpe2` e `golpe3`: as variações do golpe da forma.
        const n = /^golpe([23])$/.exec(est)?.[1];
        const canvas = await palco.retrato(pedidoVivo(`b:${v.id}`, v.modelo, aparencia, equipamento, n ? 'golpe' : est, f * 1000, f, Math.PI / 2, n ? golpeEm(f, Number(n) - 1) : undefined), lado, alto, g);
        if (!canvas) continue;
        const copia = document.createElement('canvas');
        copia.width = canvas.width;
        copia.height = canvas.height;
        copia.getContext('2d')?.drawImage(canvas, 0, 0);
        celula.append(copia);
      }
      celula.append(rotulo);
      fila.append(celula);
    }
  }
  document.body.dataset.bench = 'pronto';
}
