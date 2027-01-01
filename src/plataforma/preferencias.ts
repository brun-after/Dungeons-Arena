// Preferências locais do jogador. Marco 6B (13/10/2026): passam do localStorage para o store
// `perfil` do IndexedDB (§3.5, fecha a D-015). A leitura é síncrona, de um cache carregado no
// início por `prepararPreferencias`. Sem IndexedDB, continuam no localStorage; sem nenhum dos
// dois, valem só nesta sessão. Falha de armazenamento nunca quebra o jogo.
// Marco 12 (14/10/2026): gráficos, áudio, câmera e acessibilidade, sempre normalizados (valor fora do
// esperado volta ao padrão).
// Marco 13 (14/10/2026): visão (de cima ou isométrica). 06/12/2026: a imagem própria do personagem (D-058) saiu com o
// desenho 2D.
// Marco 20 (21/10/2026, D-087): modo de desempenho (teto de fps, escala da resolução, medidor) e o servidor da rede
// local escolhido neste aparelho (o app Android não tem barra de endereço para o `?servidor=`).

import { skinPorId, skinValida } from '../entities/skins';
import { normalizarTeclas, TECLAS_PADRAO, type MapaTeclas } from '../input/atalhos';
import { lerOpcao, perfilConectado, revisaoDoPerfil, salvarOpcao } from './perfil-da-conta';
import { gravarNoBanco, lerDoBanco } from './banco';

export type TipoControle = 'joystick' | 'dpad';
/** 28/12/2026 (D-259): os botões na tela de toque: os de sempre ou as skills em arco em volta da ultimate. */
export type InterfaceToque = 'classica' | 'arco';
export type ModoCamera = 'janela' | 'centralizada';
export type NivelQualidade = 'minimo' | 'baixo' | 'medio' | 'alto';
/** `auto`: começa pelo padrão do aparelho e desce sozinho se o fps cair (§4.10). */
export type EscolhaQualidade = 'auto' | NivelQualidade;
export type MovimentoReduzido = 'sistema' | 'sempre' | 'nunca';
/** Teto de quadros por segundo; `auto`: 60, e 30 se a qualidade automática chegar ao mínimo. */
export type EscolhaFps = 'auto' | '60' | '30';
/** Escala da resolução do palco; `auto`: média no toque, alta no desktop. */
export type EscolhaResolucao = 'auto' | 'alta' | 'media' | 'baixa';

/** Marco 26 (D-107): WASD (direções de tela) ou EWAS (a inclinação do isométrico). */
export type TeclasMovimento = 'wasd' | 'ewas';

export interface Preferencias {
  visaoParty: boolean;
  controle: TipoControle;
  interfaceToque: InterfaceToque;
  teclasMovimento: TeclasMovimento;
  /** 19/11/2026 (D-187): a tecla de cada ação (input/atalhos.ts); os direcionais ficam fora, fixos. */
  atalhos: MapaTeclas;
  camera: ModoCamera;
  qualidade: EscolhaQualidade;
  /** Tremor, flash, congelamento e soco de zoom (§2.4). */
  efeitosDeTela: boolean;
  numerosDano: boolean;
  numerosCriticos: boolean;
  numerosCura: boolean;
  /** Enquadrar atacante e alvo (§2.4, só campanha). */
  enquadrarDois: boolean;
  /** Volumes de 0 a 1 (§2.14: música 0,45 e efeitos 0,75 por padrão). */
  volumeMusica: number;
  volumeEfeitos: number;
  mudo: boolean;
  /** Escala da interface, de 0,8 a 1,5 (§5.4). */
  escalaInterface: number;
  movimentoReduzido: MovimentoReduzido;
  /** Ajuste de 15/10/2026 (D-060): desenhar as células exatas das áreas por cima da mancha. */
  areaExata: boolean;
  /** Marco 11A (D-066): as fases geradas seguem o estilo aprendido no editor deste aparelho (opcional). */
  estiloNasGeradas: boolean;
  fps: EscolhaFps;
  resolucao: EscolhaResolucao;
  /** Medidor de desempenho no canto (fps, p95 e pausas longas), para medir no aparelho. */
  medidor: boolean;
  /** 08/12/2026 (D-219): o relatório de desempenho por fase, como o `?perf=1` (o app instalado não tem barra de endereço). */
  relatorioDesempenho: boolean;
  /** Servidor escolhido neste aparelho (ws:// ou wss://); vazio = o do build. */
  servidor: string;
  /** Marco 26 (28/10/2026, D-121): o personagem anda atrás do alvo selecionado para mantê-lo no alcance. */
  seguirAlvo: boolean;
  /** Marco 26 (28/10/2026, D-116): a runa da classe sobre a cabeça dos jogadores. */
  runaDaClasse: boolean;
  /** Atalho do Monstruário sobre cada inimigo no mapa. */
  iconeMonstruario: boolean;
  /** 06/11/2026: as skins liberadas por código na conta ou no perfil local sem login (ids de entities/skins.ts). */
  skinsLiberadas: string[];
  /** Marco 53 (22/11/2026, D-203): a sensibilidade do zoom (roda, pinça do touchpad e dos dedos), de 0,25 a 2. */
  sensibilidadeZoom: number;
  /** Marco 53 (D-203): a câmera olha para onde o mouse aponta. */
  cameraNoMouse: boolean;
  /** Marco 53 (D-203): no modo janela, o cursor na borda da tela desliza a câmera. */
  cameraNaBorda: boolean;
  /** A skin vestida em cada classe (classe -> id); sem entrada = o visual do equipamento. */
  skinsEscolhidas: Record<string, string>;
}

/** ws(s)://host[:porta], sem caminho: o único formato aceito para o servidor (URL ou preferência). */
export function enderecoDeServidorValido(v: string): boolean {
  return /^wss?:\/\/[\w.-]+(:\d+)?$/.test(v);
}

export const QUALIDADES: readonly NivelQualidade[] = ['minimo', 'baixo', 'medio', 'alto'];

const CHAVE_LOCAL = 'dungeons-arena:preferencias';
const CHAVE_PERFIL = 'preferencias';
export const PREFERENCIAS_PADRAO: Preferencias = {
  visaoParty: false,
  controle: 'joystick',
  interfaceToque: 'classica',
  teclasMovimento: 'wasd',
  atalhos: { ...TECLAS_PADRAO },
  camera: 'janela',
  qualidade: 'auto',
  efeitosDeTela: true,
  numerosDano: false,
  numerosCriticos: true,
  numerosCura: true,
  enquadrarDois: true,
  volumeMusica: 0.45,
  volumeEfeitos: 0.75,
  mudo: false,
  escalaInterface: 1,
  movimentoReduzido: 'sistema',
  areaExata: false,
  estiloNasGeradas: false,
  fps: 'auto',
  resolucao: 'auto',
  medidor: false,
  relatorioDesempenho: false,
  servidor: '',
  seguirAlvo: true,
  runaDaClasse: true,
  iconeMonstruario: false,
  skinsLiberadas: [],
  skinsEscolhidas: {},
  sensibilidadeZoom: 1,
  cameraNoMouse: true,
  cameraNaBorda: true,
};
const PADRAO = PREFERENCIAS_PADRAO;

const numeroEntre = (v: unknown, min: number, max: number, padrao: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : padrao;
const booleano = (v: unknown, padrao: boolean): boolean => (typeof v === 'boolean' ? v : padrao);
const opcao = <T extends string>(v: unknown, validas: readonly T[], padrao: T): T =>
  typeof v === 'string' && (validas as readonly string[]).includes(v) ? (v as T) : padrao;

let cache: Preferencias = { ...PADRAO };
let usarBanco = false;

export function normalizarPreferencias(dados: unknown): Preferencias {
  const d = typeof dados === 'object' && dados !== null ? (dados as Partial<Record<keyof Preferencias, unknown>>) : {};
  return {
    visaoParty: booleano(d.visaoParty, false),
    controle: d.controle === 'dpad' ? 'dpad' : 'joystick',
    interfaceToque: opcao(d.interfaceToque, ['classica', 'arco'] as const, PADRAO.interfaceToque),
    teclasMovimento: opcao(d.teclasMovimento, ['wasd', 'ewas'] as const, PADRAO.teclasMovimento),
    atalhos: normalizarTeclas(d.atalhos),
    camera: d.camera === 'centralizada' ? 'centralizada' : 'janela',
    qualidade: opcao(d.qualidade, ['auto', ...QUALIDADES], PADRAO.qualidade),
    efeitosDeTela: booleano(d.efeitosDeTela, PADRAO.efeitosDeTela),
    numerosDano: booleano(d.numerosDano, PADRAO.numerosDano),
    numerosCriticos: booleano(d.numerosCriticos, PADRAO.numerosCriticos),
    numerosCura: booleano(d.numerosCura, PADRAO.numerosCura),
    enquadrarDois: booleano(d.enquadrarDois, PADRAO.enquadrarDois),
    volumeMusica: numeroEntre(d.volumeMusica, 0, 1, PADRAO.volumeMusica),
    volumeEfeitos: numeroEntre(d.volumeEfeitos, 0, 1, PADRAO.volumeEfeitos),
    mudo: booleano(d.mudo, PADRAO.mudo),
    escalaInterface: numeroEntre(d.escalaInterface, 0.8, 1.5, PADRAO.escalaInterface),
    movimentoReduzido: opcao(d.movimentoReduzido, ['sistema', 'sempre', 'nunca'] as const, PADRAO.movimentoReduzido),
    areaExata: booleano(d.areaExata, PADRAO.areaExata),
    estiloNasGeradas: booleano(d.estiloNasGeradas, PADRAO.estiloNasGeradas),
    sensibilidadeZoom: numeroEntre(d.sensibilidadeZoom, 0.25, 2, PADRAO.sensibilidadeZoom),
    cameraNoMouse: booleano(d.cameraNoMouse, PADRAO.cameraNoMouse),
    cameraNaBorda: booleano(d.cameraNaBorda, PADRAO.cameraNaBorda),
    fps: opcao(d.fps, ['auto', '60', '30'] as const, PADRAO.fps),
    resolucao: opcao(d.resolucao, ['auto', 'alta', 'media', 'baixa'] as const, PADRAO.resolucao),
    medidor: booleano(d.medidor, PADRAO.medidor),
    relatorioDesempenho: booleano(d.relatorioDesempenho, PADRAO.relatorioDesempenho),
    servidor: typeof d.servidor === 'string' && enderecoDeServidorValido(d.servidor.trim()) ? d.servidor.trim() : PADRAO.servidor,
    seguirAlvo: booleano(d.seguirAlvo, PADRAO.seguirAlvo),
    runaDaClasse: booleano(d.runaDaClasse, PADRAO.runaDaClasse),
    iconeMonstruario: booleano(d.iconeMonstruario, PADRAO.iconeMonstruario),
    ...normalizarSkins(d.skinsLiberadas, d.skinsEscolhidas),
  };
}

/** Só ids que existem; só escolhe a skin liberada e da classe (nada de skin de outra classe ou não liberada). */
function normalizarSkins(liberadas: unknown, escolhidas: unknown): Pick<Preferencias, 'skinsLiberadas' | 'skinsEscolhidas'> {
  const ids = Array.isArray(liberadas) ? liberadas.filter((x): x is string => typeof x === 'string' && skinPorId(x) !== null) : [];
  const skinsLiberadas = [...new Set(ids)];
  const skinsEscolhidas: Record<string, string> = {};
  if (typeof escolhidas === 'object' && escolhidas !== null) {
    for (const [classe, id] of Object.entries(escolhidas)) {
      if (typeof id === 'string' && skinsLiberadas.includes(id) && skinValida(classe, id)) skinsEscolhidas[classe] = id;
    }
  }
  return { skinsLiberadas, skinsEscolhidas };
}

function lerLocal(): Preferencias | null {
  try {
    const bruto = localStorage.getItem(CHAVE_LOCAL);
    return bruto ? normalizarPreferencias(JSON.parse(bruto)) : null;
  } catch {
    return null;
  }
}

/** Carrega o cache. Na primeira vez com IndexedDB, migra o que estava no localStorage. */
export async function prepararPreferencias(): Promise<void> {
  try {
    const registro = await lerDoBanco('perfil', CHAVE_PERFIL);
    usarBanco = true;
    if (registro !== undefined) {
      cache = normalizarPreferencias((registro as { valor?: unknown }).valor);
      return;
    }
    const antigas = lerLocal();
    if (antigas) {
      cache = antigas;
      await gravarNoBanco('perfil', { chave: CHAVE_PERFIL, valor: antigas });
      try {
        localStorage.removeItem(CHAVE_LOCAL);
      } catch {
        // Sem localStorage: nada a limpar.
      }
    }
  } catch {
    usarBanco = false;
    cache = lerLocal() ?? { ...PADRAO };
  }
}

let revisaoLida = -1;
let daConta: Preferencias = { ...PADRAO };
export function lerPreferencias(): Preferencias {
  if (perfilConectado()) {
    if (revisaoDoPerfil() === revisaoLida) return { ...daConta, servidor: cache.servidor, atalhos: { ...daConta.atalhos } };
    const dados: Record<string, unknown> = {};
    for (const chave of Object.keys(PADRAO)) {
      const valor = lerOpcao('config:' + chave);
      if (valor !== null) {
        try { dados[chave] = JSON.parse(valor) as unknown; } catch { /* Usa o padrão deste campo. */ }
      }
    }
    daConta = normalizarPreferencias(dados);
    revisaoLida = revisaoDoPerfil();
    return { ...daConta, servidor: cache.servidor, atalhos: { ...daConta.atalhos } };
  }
  return { ...cache, atalhos: { ...cache.atalhos } };
}

export function gravarPreferencias(p: Preferencias): void {
  if (perfilConectado()) {
    const anterior = lerPreferencias();
    for (const chave of Object.keys(PADRAO) as (keyof Preferencias)[]) {
      if (chave !== 'servidor' && JSON.stringify(anterior[chave]) !== JSON.stringify(p[chave])) salvarOpcao('config:' + chave, JSON.stringify(p[chave]));
    }
    p = { ...cache, servidor: p.servidor };
  }
  cache = { ...p, atalhos: { ...p.atalhos } };
  if (usarBanco) {
    gravarNoBanco('perfil', { chave: CHAVE_PERFIL, valor: cache }).catch(() => {
      // Falhou: a preferência vale só nesta sessão.
    });
    return;
  }
  try {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(p));
  } catch {
    // Armazenamento indisponível: a preferência vale só nesta sessão.
  }
}
