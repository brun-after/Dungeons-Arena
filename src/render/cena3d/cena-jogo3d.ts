import { Arqueiro3d } from './arqueiro3d';
import { Guerreiro3d } from './guerreiro3d';
import { Voos3d } from './voos3d';
import { Encantos3d } from './encantos3d';
import { Extraordinarias3d } from './extraordinarias3d';
import { Destrocos3d } from './destrocos3d';
import { Retorta3d, type MiraAlquimica } from '../vfx/ultimates/retorta3d';
import { espacoDo } from '../vfx/grimorio/espaco';
import { Lente3d } from './lente3d';
import { Materia3d } from './materia3d';
// A cena 3D do jogo (10/12/2026, D-221): o mundo em three.js embaixo da cena 2D. O que é do mundo (o chão com relevo,
// o cenário, as paredes, as fachadas, os telhados, os personagens vivos e a luz) é desenhado aqui, com profundidade
// de verdade; o Pixi, transparente por cima, continua com o que é de tela e de efeito (a telegrafia, os projéteis, as
// partículas, os números, as barras, os rótulos, os objetos, as portas, as escadarias). A câmera desta cena segue a
// do Pixi a cada quadro (`alinhar`): o mesmo ponto, o mesmo zoom, o mesmo tremor, para as duas camadas casarem.
// O protótipo (cena3d.ts, D-220) mediu o ganho; esta é a mesma montagem servindo ao jogo.

import type { Container } from 'pixi.js';
import type { Balance, ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import { CELULA_PX } from '../camera-calculo';
import type { PontoDeLuz } from '../luz';
import { alcancaVista, TOCHA_ACENDE } from '../fontes-visiveis';
import type { Projecao } from '../projecao';
import * as THREE from 'three';
import { centroNoChao, COS_ELEVACAO, direcaoDaCamera } from './escala';
import { criarLuz3d, type FonteDeLuz } from './luz3d';
import { prepararCombate } from './preparo-combate';
import { prepararProgramas3d } from './programas3d';
import { Acampamentos3d } from './acampamentos3d';
import { Arvores3d } from './arvores3d';
import { criarPalco3d, type Palco3d } from './palco3d';
import { criarRegioes3d, type FonteDaRegiao } from './regioes3d';
import { Portais3d } from './portais3d';
import { Vivos3d } from './vivos3d';
import { Placas3d } from './placas3d';
import { areasDosCampos, ChaosElementais3d, type AreaNoChao3d } from './chao-elemental3d';
import { Zonas3d } from './zonas3d';
import type { Solo } from '../../combat/solos';
import type { MateriaDoChao } from '../chao-elemental';
import { ehFungo } from '../bestiario-chao';

const PRETO = new THREE.Color(0x030305);

export interface OpcoesCenaJogo3d {
  fontesOcultas?: import('../fontes-ocultas').FontesOcultas | undefined;
  host: HTMLElement;
  ctx: ContextoSimulacao;
  balance: Balance;
  /** As fases a desenhar (uma, ou as regiões do Mundo contínuo). */
  regioes: () => Iterable<FonteDaRegiao>;
  /** A projeção da câmera 2D (a altura do chão em cada ponto, a mesma das duas camadas). */
  projecao: () => Projecao;
  escalaSolo: number;
  resolucao?: () => number;
  reduzido?: () => boolean;
  sombras: boolean;
  quebraveis: ReadonlySet<string>;
  /** 14/12/2026 (D-226): a matéria do chão que a entrega deixa (a chuva ácida, a brasa), pela skill do solo. */
  materiaDoSolo?: (s: Solo) => MateriaDoChao | null;
}

export interface QuadroJogo3d {
  miraAlquimica?: MiraAlquimica | undefined;
  estado: EstadoJogo;
  agoraMs: number;
  /** O container do mundo do Pixi, já com a câmera aplicada (escala e posição). */
  mundo: Container;
  largura: number;
  altura: number;
  /** O retângulo visível em px de plano (o de `Camera.retanguloVisivel`). */
  vista: readonly [number, number, number, number];
  /** O jogador local (células), para o telhado que some e o contorno através do que o cobre. */
  jogador: { id: string; x: number; y: number } | null;
  luzes: readonly PontoDeLuz[];
  escuro: { ambiente: number; nivel: number };
  /** 12/12/2026: o que fica montado (px de plano), quando é mais que a vista (os painéis da party juntos). */
  alcance?: readonly [number, number, number, number];
}

export interface CenaJogo3d {
  palco: Palco3d;
  programasProntos: Promise<void>;
  prepararCombate: ReturnType<typeof prepararCombate>;
  /** Quem desenha os personagens vivos (a camada das entidades pede a ela no lugar do atlas). */
  vivos: Vivos3d;
  destrocos: Destrocos3d;
  portais: Portais3d;
  /** 27/12/2026 (D-255): quem a monta liga os eventos da simulação aqui. */
  voos: Pick<Voos3d, 'ligar'>;
  /** 12/12/2026: os monstros comuns do atlas, em placas no mundo 3D (placas3d.ts). */
  placas: Placas3d;
  quadro: (q: QuadroJogo3d) => void;
  pronto: () => boolean;
  /** 12/12/2026: quem está em (x, y) fica escondido (sob o telhado de uma casa fechada), como na cena 2D. */
  oculto: (x: number, y: number) => boolean;
  contagem: () => Record<string, number>;
  destruir: () => void;
}

/** Os campos e as marcas das entregas (o fungo tem desenho próprio, de pé). */
function areasDoChao(campos: Parameters<typeof areasDosCampos>[0], tick: number, solos: readonly Solo[], materia: OpcoesCenaJogo3d['materiaDoSolo']): AreaNoChao3d[] {
  const areas = areasDosCampos(campos, tick);
  if (!materia) return areas;
  for (const s of solos) {
    if (!s.entrega || ehFungo(s.habilidadeId)) continue;
    const m = materia(s);
    if (m) areas.push({ chave: `s${s.id}`, semente: s.id, x: s.x, y: s.y, raio: s.raio, materia: m, quadrada: false, faltaMs: Infinity });
  }
  return areas;
}

export function criarCenaJogo3d(o: OpcoesCenaJogo3d): CenaJogo3d {
  const palco = criarPalco3d(o.host, 1, true);
  palco.renderer.shadowMap.enabled = o.sombras;
  // A cor de fundo é a do Pixi (o vazio fora do mapa fica igual).
  palco.renderer.setClearColor(0x14121a, 1);
  // As contagens somam o quadro e o contorno (zeradas no começo de cada quadro).
  palco.renderer.info.autoReset = false;
  /** O chão em unidades no ponto (células; o centro da célula é o inteiro + 0,5): o relevo da projeção 2D. */
  const altura = (x: number, y: number): number => o.projecao().alturaDoChao((x + 0.5) * CELULA_PX, (y + 0.5) * CELULA_PX) / (CELULA_PX * COS_ELEVACAO);
  const extraordinarias = new Extraordinarias3d(palco.cena, altura);
  const destrocos = new Destrocos3d(palco.cena, altura);
  const acampamentos = new Acampamentos3d(palco.cena, altura);
  const materia = new Materia3d(palco.cena, altura);
  const lente = new Lente3d();
  lente.preparar(palco.renderer);
  const portais = new Portais3d(palco.cena, altura);
  const vivos = new Vivos3d(palco.renderer, palco.cena, palco.camera, altura, o.sombras, o.reduzido);
  const retorta = new Retorta3d(palco.cena, altura, e => vivos.pes(e.id));
  // 26/12/2026 (D-251): a mira, os tiros e a aura das armas do Arqueiro.
  const arqueiro = new Arqueiro3d(palco.cena, altura, o.ctx, id => vivos.pes(id), (id, esquerda) => vivos.armaNaMao(id, esquerda));
  // 26/12/2026 (D-254): as posturas, o rastro no ar e os golpes de classe do Guerreiro.
  const corpo = { pes: (id: string) => vivos.pes(id), osso: (id: string, nome: string, saida: THREE.Vector3) => vivos.osso(id, nome, saida), armaNaMao: (id: string, esquerda: boolean) => vivos.armaNaMao(id, esquerda) };
  const guerreiro = new Guerreiro3d(palco.cena, altura, o.ctx, corpo, destrocos);
  const placas = new Placas3d(palco.cena, palco.camera, altura);
  // 27/12/2026 (D-255): as skills que voam e a Lança Errante do Mago; acertam também os monstros em placa.
  const voos = new Voos3d(palco.cena, altura, o.ctx, { ...corpo, pes: id => vivos.pes(id) ?? placas.pes(id) }, destrocos);
  // 14/12/2026 (D-226): o chão tomado pelos elementos (campos táticos e o chão amaldiçoado) no mundo, não no Pixi.
  const chaos = new ChaosElementais3d(palco.cena, altura);
  const zonas = new Zonas3d(palco.cena, altura);
  const encantos = new Encantos3d(palco.cena,altura,chaos,id => vivos.costasDoGolem(id));
  const vis = o.balance.visual.luz;
  const regioes = criarRegioes3d(palco.cena, { fontesOcultas: o.fontesOcultas, balance: o.balance, escalaSolo: o.escalaSolo, sombras: o.sombras, raioTocha: vis.raioTocha * 1.4, quebraveis: o.quebraveis }, o.regioes);
  const luz = criarLuz3d(palco.cena, null, o.sombras);
  const arvores = new Arvores3d(palco.cena, regioes.modelo, altura, o.sombras);
  // A luz de frente (do lado da câmera): a do palco vivo deixava o personagem claro; com só o sol do alto, o couro e o
  // metal ficavam escuros. Fraca, para o chão quase não mudar; mais forte à noite (quem joga se vê).
  const frente = new THREE.DirectionalLight(0xffe2c4, 0.5);
  palco.cena.add(frente, frente.target);
  // O número de luzes é parte da chave de compilação: todas já estão na cena aqui (o sol, a luz frontal e as tochas), e
  // nenhuma sai dela depois, em hora nenhuma (24/12/2026, D-242).
  const programas = prepararProgramas3d(palco.renderer, palco.cena, palco.camera);
  // 24/12/2026 (D-240): a transformação do Mago e o resto do que se desenha por cima dos corpos, já sem segurar a entrada.
  // Alguns drivers deixam a compilação pendente quando perdem o contexto.
  // Liberar a montagem para que o Mundo possa entrar em 2D.
  const programasProntos = new Promise<void>(resolve => {
    const concluir = () => {
      palco.canvas.removeEventListener('webglcontextlost', concluir);
      resolve();
    };
    if (palco.gl.isContextLost()) concluir();
    else {
      palco.canvas.addEventListener('webglcontextlost', concluir);
      void programas.pronto.then(concluir);
    }
  });
  void programasProntos.then(() => { if (!palco.gl.isContextLost()) vivos.aquecerPassadas(); });
  const fontes: FonteDeLuz[] = [];
  const moveis: FonteDeLuz[] = [];
  let fundoAtual = -1;
  const corDoFundo = new THREE.Color();
  return {
    palco,
    programasProntos,
    prepararCombate: prepararCombate(palco, vivos, retorta, materia, encantos),
    portais,
    voos,
    vivos,
    destrocos,
    placas,
    quadro: (q) => {
      palco.renderer.info.reset();
      palco.dimensionar(q.largura, q.altura, o.resolucao?.());
      // O ponto do chão (nível zero) no centro da tela, desfazendo a câmera e a projeção iso do Pixi.
      const zoom = q.mundo.scale.x || 1;
      const { x: cx, y: cy } = centroNoChao(zoom, q.mundo.position.x, q.mundo.position.y, q.largura, q.altura, o.projecao().matriz.tx);
      palco.alinhar(cx, cy, zoom, q.largura / 2, q.altura / 2);
      const a = q.alcance ?? q.vista;
      regioes.atualizar([Math.min(a[0], q.vista[0]) / CELULA_PX - 2, Math.min(a[1], q.vista[1]) / CELULA_PX - 2, Math.max(a[2], q.vista[2]) / CELULA_PX + 2, Math.max(a[3], q.vista[3]) / CELULA_PX + 4], q.jogador, q.agoraMs);
      const foco = q.jogador ?? { x: cx, y: cy };
      const h = altura(foco.x, foco.y);
      fontes.length = 0;
      const acesas = q.escuro.nivel > TOCHA_ACENDE[0];
      if (acesas) regioes.juntarLuzes(fontes);
      let i = 0;
      for (const p of q.luzes) {
        // Cada painel usa sua própria vista. Margem para altura, zoom e tremor.
        const raio = Math.max(2, (p.raio ?? vis.raioObjeto) * 1.5);
        if (!alcancaVista((p.x + 0.5) * CELULA_PX, (p.y + 0.5) * CELULA_PX, (raio + 4) * CELULA_PX, q.vista)) continue;
        // A intensidade da cena 2D é a força no mapa de luz (0 a 1); aqui é candela, com a queda física da distância.
        const forca = Math.min(5, (p.intensidade ?? 1) * 4);
        const fonte = moveis[i++] ??= { x: 0, y: 0, z: 0, cor: 0, forca: 0, raio: 0 };
        fonte.x = p.x + 0.5;
        fonte.y = p.y + 0.5;
        fonte.z = altura(p.x, p.y) + (p.jogador ? 1.3 : 0.7);
        fonte.cor = p.cor;
        fonte.forca = forca;
        fonte.raio = raio;
        fontes.push(fonte);
      }
      const espaco = espacoDo(q.mundo);
      const vista = q.vista.map(v => v / CELULA_PX);
      extraordinarias.quadro(espaco.extraordinarias, vista);
      materia.quadro(espaco.frentes, acesas ? fontes : null, q.estado.camposTaticos, q.estado.tick, vista);
      const meia = Math.max(q.largura, q.altura) / 2 / (CELULA_PX * zoom);
      luz.atualizar(q.agoraMs, foco.x + 0.5, foco.y + 0.5, h, meia, fontes, q.escuro);
      const dir = direcaoDaCamera();
      frente.target.position.set(foco.x + 0.5, h, foco.y + 0.5);
      frente.position.set(foco.x + 0.5 + dir.x * 20, h + dir.y * 20, foco.y + 0.5 + dir.z * 20);
      frente.intensity = 0.45 + 0.35 * q.escuro.nivel;
      // O vazio fora do mapa escurece com o lugar (a cena 2D o cobria com o escuro).
      const fundo = Math.round(q.escuro.nivel * 200) / 200;
      if (fundo !== fundoAtual) {
        fundoAtual = fundo;
        palco.renderer.setClearColor(corDoFundo.setHex(0x14121a).lerp(PRETO, fundo * 0.75), 1);
      }
      const areas = areasDoChao(q.estado.camposTaticos ?? [], q.estado.tick, q.estado.solos ?? [], o.materiaDoSolo);
      encantos.quadro(q.estado, vista, o.reduzido?.() ?? false, areas);
      zonas.quadro(q.estado, vista, o.reduzido?.() ?? false, areas);
      chaos.quadro(areas, q.agoraMs, q.escuro.nivel);
      guerreiro.quadro(q.estado, q.agoraMs, vista, o.reduzido?.() ?? false, q.escuro.nivel);
      voos.quadro(q.estado, q.agoraMs, vista, o.reduzido?.() ?? false, q.escuro.nivel);
      destrocos.finalizar();
      retorta.quadro(q.estado, q.agoraMs, vista, q.jogador, q.miraAlquimica, o.reduzido?.() ?? false);
      arqueiro.quadro(q.estado, q.agoraMs, vista, q.jogador?.id ?? null, o.reduzido?.() ?? false);
      vivos.antesDoQuadro(q.escuro.nivel, foco);
      placas.antesDoQuadro();
      acampamentos.quadro(q.estado, a, q.agoraMs);
      arvores.quadro(q.estado, vista, q.agoraMs, q.alcance);
      palco.desenhar();
      vivos.depoisDoQuadro();
      // O contorno é um desenho a mais do jogador inteiro: só quando há algo alto na frente dele.
      if (q.jogador && (regioes.cobre(q.jogador.x, q.jogador.y) || arvores.cobre(q.jogador.x, q.jogador.y))) vivos.contornar(q.jogador.id);
      lente.desenhar(palco.renderer, q.mundo, espaco.lentes);
    },
    pronto: () => !palco.gl.isContextLost() && regioes.pronto(),
    oculto: regioes.oculto,
    contagem: () => {
      const info = palco.renderer.info;
      const r = regioes.contagem();
      return { chamadas: info.render.calls, triangulos: info.render.triangles, ...r, vivos: vivos.contagem(), ...vivos.preparo(), tecnomagia: vivos.artifice.contagem(), placas: placas.contagem(), chaos: chaos.contagem() };
    },
    destruir: () => {
      encantos.destruir();
      extraordinarias.destruir();
      destrocos.destruir();
      arqueiro.destruir();
      guerreiro.destruir();
      voos.destruir();
      retorta.destruir();
      acampamentos.destruir();
      arvores.destruir();
      materia.destruir();
      lente.destruir();
      portais.destruir();
      vivos.destruir();
      placas.destruir();
      zonas.destruir();
      chaos.destruir();
      luz.destruir();
      palco.cena.remove(frente, frente.target);
      regioes.destruir();
      programas.destruir();
      palco.destruir();
    },
  };
}
