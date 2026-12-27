import type { ContextoSimulacao } from '../../core/contexto';
import { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { resolverHabilidade } from '../../combat/compilar-habilidade';
import { lerPreferencias } from '../../plataforma/preferencias';
import { Camera } from '../../render/camera';
import { criarProjecao } from '../../render/projecao';
import { criarPalco } from '../../render/stage';
import { prepararAmbiente } from '../../render/cena3d/ambiente3d';
import { AtlasDePersonagens } from '../../render/personagens-3d';
import { CamadaEntidades, prepararPersonagens } from '../../render/sprites';
import { CamadaFluxo } from '../../render/fluxo';
import { CamadaTelegrafia } from '../../render/telegrafia';
import { prepararEfeitos } from '../../render/vfx/preparar';
import { SistemaParticulas } from '../../render/particulas';
import { DiretorVfx } from '../../render/vfx/diretor';
import { ControladorImpacto } from '../../render/impacto';
import { EfeitosDeHabilidade } from '../../render/efeitos-habilidade';
import { EntregaNaTela } from '../../render/entrega-tela';
import type { PresetQualidade } from '../../render/qualidade';
import { montarCena3dNoJogo } from '../cena-3d-no-jogo';
import { desenhaNo3d } from '../../render/voo-no-3d';
import { contextoTreino, prepararGolpe, type Demonstracao, type Golpe } from './simulacao';

export interface OpcoesSala {
  qualidade: () => PresetQualidade;
  reduzido: () => boolean;
}

/** O palco é compartilhado por todas as fichas desta mochila, inclusive o Monstruário. */
export async function criarSala(host: HTMLElement, origem: ContextoSimulacao, op: OpcoesSala) {
  const ctx = contextoTreino(origem);
  const { qualidade, reduzido } = op;
  await prepararAmbiente();
  const palco = await criarPalco(host, true);
  const soltar = [palco.destruir];
  const destruir = () => { while (soltar.length) soltar.pop()?.(); };
  try {
    const camera = new Camera(criarProjecao('iso', ctx.fase.largura, ctx.fase.altura), lerPreferencias().camera, false);
    const projecao = () => camera.projecaoAtual;
    palco.definirMatrizPlano(projecao().matriz);
    let mostraSelo = false;
    const ajustar = () => {
      camera.definirVista({ largura: palco.largura(), altura: palco.altura() });
      camera.zoom = mostraSelo ? 1.16 : 1.54;
      camera.centralizar(mostraSelo ? { x: 3.95, y: 4.9 } : { x: 4.58, y: 5.35 });
    };
    ajustar();
    palco.aoRedimensionar(ajustar);
    const escuro = { ambiente: 1, nivel: 0 };
    const tres = montarCena3dNoJogo({
      host, palco, camera, ctx, atlas: null, escalaSolo: qualidade().soloEscala,
      resolucao: () => 1, sombras: qualidade().luz,
    });
    soltar.push(tres.destruir);
    const personagens = new AtlasDePersonagens();
    soltar.push(() => { personagens.destruir(); });
    const particulas = new SistemaParticulas(palco.efeitos, palco.app.renderer, projecao);
    soltar.push(() => { particulas.destruir(); });
    const preferencias = () => {
      particulas.limite = qualidade().particulas;
      particulas.reduzido = reduzido();
    };
    preferencias();
    const impacto = new ControladorImpacto(() => false);
    const diretor = new DiretorVfx({ efeitos: palco.efeitos, chao: palco.chao, particulas, impacto, reduzido, no3d: (h, fase) => desenhaNo3d(ctx, h, fase) });
    prepararEfeitos(palco.app, particulas, diretor);
    const habilidades = (chave: string) => resolverHabilidade(ctx, chave);
    const entrega = new EntregaNaTela({ vooNoGrimorio: true, chao: palco.marcas, ar: palco.efeitos, particulas, habilidades, reduzido, projecao, no3d: () => true });
    const avisos = new CamadaTelegrafia(palco.marcas, palco.voo, projecao, () => true, particulas, true, true);
    const fluxo = new CamadaFluxo(palco.chao, () => particulas.limite > 0, undefined, undefined,
      { camada: palco.entidades, projecao }, habilidades);
    soltar.push(() => { fluxo.destruir(); });
    const idLocal = 'autor';
    const sprites = new CamadaEntidades(palco.entidades, {
      idLocal, rotulos: palco.rotulos, personagens, vivos: tres.cena.vivos, placas: tres.cena.placas,
      projecao, reduzido, runaDaClasse: () => false,
    });
    soltar.push(() => { diretor.destruir(); }, () => { entrega.destruir(); }, () => { avisos.destruir(); }, () => { sprites.destruir(); });
    let agora = 0;
    let geracao = 0;
    function recolher() {
      geracao++;
      diretor.limpar();
      particulas.limpar();
    }
    function quadro(g: Golpe, ms: number, dt: number, bus: Barramento<EventosDaSimulacao>, efeitos: EfeitosDeHabilidade) {
      agora += dt;
      diretor.relogio(agora);
      const info = g.avancar(ms, ev => { bus.emitir(ev.t, ev); });
      const posicao = (e: typeof g.autor) => diretor.ponto(e.id, { x: e.px, y: e.py });
      efeitos.quadro(g.estado, agora, posicao);
      entrega.quadro(g.estado, agora, posicao, () => true);
      fluxo.desenhar(g.estado, idLocal, reduzido(), posicao);
      avisos.desenhar(g.estado, ctx, idLocal, 1);
      particulas.atualizar(dt);
      camera.aplicar(palco.mundo);
      sprites.desenhar(g.estado, ctx, posicao, 1, agora);
      palco.renderizar();
      tres.quadro(g.estado, agora, camera.retanguloVisivel(palco.altura()), g.autor, [], escuro);
      return info;
    }
    async function selecionar(pedido: Demonstracao) {
      mostraSelo = !!pedido.selo;
      ajustar();
      recolher();
      const versao = geracao;
      preferencias();
      const golpe = prepararGolpe(ctx, pedido);
      await prepararPersonagens(personagens, golpe.estado, ctx, idLocal, tres.cena.vivos);
      if (versao !== geracao) return;
      // Os IDs de ações e projéteis recomeçam em um. Cada execução recebe um barramento vazio.
      const bus = new Barramento<EventosDaSimulacao>();
      tres.cena.voos.ligar(bus);
      const efeitos = new EfeitosDeHabilidade({ particulas, impacto, habilidades, idLocal, qualidade, fase: ctx.fase, diretor, visivel: () => true });
      efeitos.ligar(bus, () => golpe.estado, () => agora);
      const desenhar = (ms: number, dt: number) => quadro(golpe, ms, dt, bus, efeitos);
      for (let i = 0; i < 120; i++) {
        desenhar(0, 16);
        if (tres.cena.pronto()) break;
        await new Promise(requestAnimationFrame);
        if (versao !== geracao) return;
      }
      return { desenhar, golpe };
    }
    return { selecionar, recolher, destruir: () => { recolher(); destruir(); } };
  } catch (erro) {
    destruir();
    throw erro;
  }
}
