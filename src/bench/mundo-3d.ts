// O protótipo da cena inteira em three.js (09/12/2026, D-220): `?bench=mundo&cena=3d&regiao=<id>` monta a mesma
// região de `?bench=mundo` (bench/mundo-base.ts: a mesma geração, o mesmo jogador, a mesma simulação, o mesmo passeio)
// e a desenha com render/cena3d/ no lugar do Pixi. `&sombra=0` desliga a sombra do sol; `&zoom=`, `&passeio=1`,
// `&tocha=1`, `&hora=N`, `&segundos=N` e `&finish=1` como na cena 2D, para a medida sair na mesma régua
// (bench/medida-quadro.ts). Sem HUD nem efeitos: é a cena só.

import { temaDaFase } from '../combat/clima';
import { iniciarLaco } from '../plataforma/laco-navegador';
import { lerPreferencias } from '../plataforma/preferencias';
import { PRESETS_QUALIDADE } from '../render/qualidade';
import { Interpolador } from '../render/interpolacao';
import { criarCena3d } from '../render/cena3d/cena3d';
import { agoraDoMundo } from '../ui/hora-do-mundo';
import { MedidorDaCena, nomeDaGpu, type MedidaDaCena } from './medida-quadro';
import { prepararMundoLocal } from './mundo-base';

export async function iniciarMundo3d(raiz: HTMLElement, params: URLSearchParams, aoMedir: (m: MedidaDaCena) => void): Promise<void> {
  const local = prepararMundoLocal(params);
  if (!local) return;
  const { ctx, estado, jogador } = local;
  raiz.textContent = '';
  const host = document.createElement('div');
  host.className = 'palco palco-3d-host';
  host.style.position = 'fixed';
  host.style.inset = '0';
  const ui = document.createElement('div');
  ui.className = 'camada-ui';
  raiz.append(host, ui);
  const zoom = Number(params.get('zoom') ?? 0) || 1;
  const sombras = params.get('sombra') !== '0';
  const escolha = lerPreferencias().qualidade;
  const qualidade = PRESETS_QUALIDADE[escolha === 'auto' ? 'alto' : escolha];
  const cena = criarCena3d({ host, ctx, tema: temaDaFase(ctx), escalaSolo: qualidade.soloEscala, zoom, sombras });
  // Só no desenvolvimento: a cena à mão no console.
  if (import.meta.env.DEV) (globalThis as { cena3d?: unknown; mundo3d?: unknown }).cena3d = cena;
  if (import.meta.env.DEV) (globalThis as { mundo3d?: unknown }).mundo3d = local;
  const interp = new Interpolador();
  const segundos = Number(params.get('segundos') ?? 0);
  const finish = params.get('finish') === '1';
  // A medida só começa com o chão à vista assado (como a cena 2D espera o chão antes de aparecer).
  await new Promise<void>((pronto) => {
    const inicio = performance.now();
    const passo = () => {
      cena.quadro(estado, (e) => interp.posicao(e, 1), agoraDoMundo(), { x: jogador.px, y: jogador.py });
      if (cena.pronto() || performance.now() - inicio > 8000) pronto();
      else requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
  const medidor = new MedidorDaCena(2000, segundos);
  const gpu = nomeDaGpu(cena.palco.gl);
  iniciarLaco({
    simular: (dtMs) => {
      interp.registrarAntesDoTick(estado);
      local.passo(dtMs, () => undefined);
    },
    renderizar: (alpha) => {
      const t0 = performance.now();
      const foco = interp.posicao(jogador, alpha);
      cena.quadro(estado, (e) => interp.posicao(e, alpha), agoraDoMundo(), foco);
      const t1 = performance.now();
      let comGpu: number | null = null;
      if (finish) {
        cena.palco.gl.finish();
        comGpu = performance.now() - t0;
      }
      medidor.quadro(t1 - t0, comGpu);
      const r = medidor.terminar({
        modo: '3d', regiao: local.regiao, zoom, sombra: sombras, passeio: params.get('passeio') === '1', tocha: params.get('tocha') === '1',
        hora: Number(params.get('hora') ?? 0), largura: innerWidth, altura: innerHeight, dpr: devicePixelRatio, gpu,
        contagens: { entidades: estado.entidades.length, ...cena.contagem() },
      });
      if (r) aoMedir(r);
    },
  });
}
