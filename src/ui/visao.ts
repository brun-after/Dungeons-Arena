// Visão da cena (§2.16, §4.5). Marco 13 (14/10/2026), D-058: de cima ou isométrica; os modelos de criatura do atlas
// e a imagem do personagem. Marco 31 (31/10/2026, D-130): o jogo é só isométrico; a montagem segue a projeção da
// câmera (de cima, só sem as peças em pé).
// A simulação nunca sabe a visão: só a câmera, as camadas e a entrada mudam.

import { ImageSource, Texture, type TextureSource } from 'pixi.js';
import type { Balance } from '../core/contexto';
import type { RegrasDaCamuflagem } from '../world/camuflagem';
import { criarPenhascosIso, type PenhascosIso } from '../render/relevo-iso';
import { criarDescidasIso, type DescidasIso } from '../render/descidas-iso';
import { criarEscadariasIso, type EscadariasIso } from '../render/escadarias-iso';
import { criarCenarioIso, type CenarioIso } from '../render/cenario-iso';
import { aoMudarImagemToken, lerImagemToken } from '../plataforma/token';
import type { Camera } from '../render/camera';
import { criarDecoracaoIso, type DecoracaoIso } from '../render/decoracao-iso';
import { criarParedesIso, type ParedesIso } from '../render/paredes-iso';
import { criarEstruturasIso, type EstruturasIso } from '../render/estruturas-iso';
import { criarTelhados, type Telhados } from '../render/telhados-iso';
import type { PintorDeDesenhos } from '../render/pintura';
import type { ObjetosPreRenderizados } from '../render/objetos-3d';
import type { Projecao } from '../render/projecao';
import type { Palco } from '../render/stage';
import { carregarBiblioteca, destruirFonte, fontesDoToken, type BibliotecaCriaturas, type FonteToken } from '../render/texturas-criaturas';
import { prepararToken } from '../render/token-imagem';
import { paletaDe, type Terreno } from '../render/terreno';
import type { Fase } from '../world/fase';
import type { Tema } from '../world/temas';

export interface OpcoesVisao {
  palco: Palco;
  camera: Camera;
  fase: Fase;
  /** Marco 11A: a cor da parede do tileset do jogador (os prismas do isométrico); null usa a paleta da fase. */
  corParede?: number | null;
  /** Marco 26 (D-109): o terreno e o tema, para os enfeites e pilares em pé no isométrico. */
  terreno?: Terreno;
  tema?: Tema | null;
  /** Depois de trocar o token: as camadas refazem o que depende disso. */
  aoTrocar: () => void;
  /** Marco 26 (D-113): os tipos de enfeite que vêm do estado (os quebráveis); o terreno e o isométrico os pulam. */
  quebraveis?: ReadonlySet<string>;
  /** Marco 31 (D-130): a altura e o esmaecimento das paredes, e a pedra das faces (chega depois; refaz as paredes). */
  paredeIso: Balance['visual']['paredeIso'];
  /** Marco 44 (D-178): a sombra maior das árvores na mata fechada (world/camuflagem.ts). */
  camuflagem?: RegrasDaCamuflagem;
  /** Marco 31 (D-130): os enfeites e pilares repintados (render/pintura.ts). */
  pintor?: PintorDeDesenhos | null;
  /** Ajuste de 31/10/2026 (D-130): os enfeites e pilares que têm modelo 3D pré-renderizado. */
  modelos3d?: ObjetosPreRenderizados | null;
  pedraParede?: Promise<ImageBitmap | null>;
}

export interface TokenProprio {
  emPe: FonteToken;
  cima: FonteToken;
}

export interface ControleVisao {
  projecao: () => Projecao;
  isometrico: () => boolean;
  biblioteca: () => BibliotecaCriaturas | null;
  tokenProprio: () => TokenProprio | null;
  /** Marco 31 (D-130): a parede da frente e os telhados esmaecem perto do jogador (posição em células). */
  esmaecer: (jogador: { x: number; y: number } | null, dtMs: number) => void;
  /** Marco 31 (D-130): quem está em (x, y) fica escondido sob um telhado `dentro` fechado. */
  oculto: (x: number, y: number) => boolean;
  destruir: () => void;
}

export async function montarVisao(o: OpcoesVisao): Promise<ControleVisao> {
  const { palco, camera, fase } = o;
  let paredes: ParedesIso | null = null;
  let estruturas: EstruturasIso | null = null;
  let enfeites: DecoracaoIso | null = null;
  let pedra: Texture | null = null;
  let telhados: Telhados | null = null;
  // Marco 42 (15/11/2026, D-176): as faces de penhasco do relevo.
  let penhascos: PenhascosIso | null = null;
  // Marco 57 (28/11/2026, D-210): os degraus e os corrimãos das escadarias.
  let escadarias: EscadariasIso | null = null;
  let descidas: DescidasIso | null = null;
  // Marco 43 (15/11/2026, D-177): as árvores, as rochas e os objetos em pé do exterior.
  let cenario: CenarioIso | null = null;
  const corParede = o.corParede ?? paletaDe(fase.matizGraus).paredeTopo;
  const criarParedes = (p: Projecao) =>
    criarParedesIso(palco.entidades, fase, p, { cor: corParede, textura: pedra, altura: o.paredeIso.altura, alcanceSala: o.paredeIso.alcanceSala, alphaFade: o.paredeIso.alphaFade });
  const aplicar = () => {
    const p = camera.projecaoAtual;
    const iso = p.visao === 'iso';
    palco.definirMatrizPlano(p.matriz);
    paredes?.destruir();
    enfeites?.destruir();
    estruturas?.destruir();
    penhascos?.destruir();
    escadarias?.destruir();
    descidas?.destruir();
    cenario?.destruir();
    paredes = iso ? criarParedes(p) : null;
    cenario = iso ? criarCenarioIso(palco.entidades, palco.terreno, fase, p, fase.cenario ?? [], o.camuflagem) : null;
    penhascos = iso ? criarPenhascosIso(palco.entidades, fase, p) : null;
    escadarias = iso ? criarEscadariasIso(palco.entidades, fase, p) : null;
    descidas = iso ? criarDescidasIso(palco.entidades, fase, p) : null;
    // Marco 31 (D-130): os telhados das casas.
    telhados?.destruir();
    telhados = fase.telhados?.length ? criarTelhados(palco.entidades, fase, p, { altura: o.paredeIso.altura, perto: o.paredeIso.telhadoPerto }) : null;
    // Marco 29 (D-128): as fachadas altas das estruturas do Mundo.
    estruturas = iso ? criarEstruturasIso(palco.entidades, fase, p, pedra) : null;
    enfeites = iso ? criarDecoracaoIso(palco.entidades, fase, o.tema ?? null, p, o.quebraveis, o.pintor ?? null, o.modelos3d ?? null) : null;
    o.terreno?.definirVisao(iso);
    document.body.dataset.visao = p.visao;
  };
  aplicar();
  let destruida = false;
  void o.pedraParede?.then((img) => {
    if (!img || destruida) return;
    // Marco 41 (D-169): uma textura só desta cena (a imagem é guardada entre as cenas; `Texture.from` daria a mesma
    // textura às duas, e a cena que sai a destruiria debaixo da outra).
    pedra = new Texture({ source: new ImageSource({ resource: img, addressMode: 'repeat' }) });
    if (camera.projecaoAtual.visao !== 'iso') return;
    paredes?.destruir();
    paredes = criarParedes(camera.projecaoAtual);
    estruturas?.destruir();
    estruturas = criarEstruturasIso(palco.entidades, fase, camera.projecaoAtual, pedra);
  });

  const biblioteca = await carregarBiblioteca();
  let token: (TokenProprio & { source: TextureSource }) | null = null;
  const carregarToken = async () => {
    const arquivo = await lerImagemToken();
    const r = arquivo ? await prepararToken(arquivo) : null;
    const anterior = token;
    token = r?.ok ? fontesDoToken(r.imagem) : null;
    document.body.dataset.token = token ? 'imagem' : 'modelo';
    o.aoTrocar();
    if (anterior) {
      destruirFonte(anterior.emPe);
      destruirFonte(anterior.cima);
      anterior.source.destroy();
    }
  };
  await carregarToken();
  const desligarToken = aoMudarImagemToken(() => {
    void carregarToken();
  });

  return {
    projecao: () => camera.projecaoAtual,
    isometrico: () => camera.projecaoAtual.visao === 'iso',
    biblioteca: () => biblioteca,
    tokenProprio: () => token,
    esmaecer: (jogador, dtMs) => {
      paredes?.esmaecer(jogador, dtMs);
      const vista = camera.retanguloVisivel(palco.altura());
      cenario?.atualizar(vista, jogador, dtMs);
      penhascos?.atualizar(vista);
      telhados?.atualizar(jogador, dtMs);
      descidas?.atualizar(jogador, dtMs);
    },
    oculto: (x, y) => telhados?.oculto(x, y) ?? false,
    destruir: () => {
      destruida = true;
      desligarToken();
      paredes?.destruir();
      enfeites?.destruir();
      estruturas?.destruir();
      telhados?.destruir();
      penhascos?.destruir();
      escadarias?.destruir();
      descidas?.destruir();
      cenario?.destruir();
      pedra?.destroy(true);
    },
  };
}
