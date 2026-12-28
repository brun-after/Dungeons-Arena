// Os GLB dos personagens, lidos uma vez cada um (24/12/2026, D-241). O Servo do ossuário e o Necromante são o mesmo arquivo
// (como os NPCs e as classes de que eles saem), e cada um lia o seu: duas leituras de 7 MB e 3.700 faixas de animação nos
// mesmos quadros, mais a coleta do lixo. Quem pede recebe uma cópia da cena, com o esqueleto dela; a geometria, os
// materiais e os clipes são divididos, como já eram entre os atores de um modelo só.

import type * as THREE from 'three';
import { GLTFLoader, type GLTFLoaderPlugin, type GLTFParser } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonarComEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { clipesComuns, clipesPedidos, escolherClipes } from './clipes-comuns';
import { dividirImagens } from './imagens-divididas';
import { respirar } from './montagem-em-fatias';

export interface ModeloLido {
  cena: THREE.Object3D;
  animacoes: THREE.AnimationClip[];
}

/** Lê uma animação por vez, e um quadro passa quando a fatia acaba. Sem isto, as 19 saem juntas numa tarefa só. */
export function animacoesEmFatias(parser: GLTFParser): GLTFLoaderPlugin {
  let anterior: Promise<unknown> = Promise.resolve();
  const plugin: GLTFLoaderPlugin & { loadAnimation: (i: number) => Promise<THREE.AnimationClip> } = {
    name: 'animacoes_em_fatias',
    loadAnimation: (i) => {
      const clipe = anterior.then(respirar).then(() => parser.loadAnimation(i));
      anterior = clipe;
      return clipe;
    },
  };
  return plugin;
}

export class ModelosGlb {
  private readonly lidos = new Map<string, Promise<ModeloLido>>();
  /** As imagens já lidas, pelo conteúdo: os modelos repetem várias (28/12/2026, D-258). */
  private readonly imagens = new Map<string, Promise<THREE.Texture>>();

  /** `deUmaVez`: sem fatias (o corpo de quem joga, atrás da tela de carregamento). */
  async ler(url: string, deUmaVez: boolean): Promise<ModeloLido> {
    let lido = this.lidos.get(url);
    if (!lido) {
      const leitor = new GLTFLoader();
      leitor.register(dividirImagens(this.imagens));
      if (!deUmaVez) leitor.register(animacoesEmFatias);
      // Só a cena e os clipes ficam: o leitor segura o arquivo inteiro.
      lido = leitor.loadAsync(url).then(async (g) => {
        const nomes = clipesPedidos(g);
        const animacoes = nomes ? escolherClipes(nomes, await clipesComuns(deUmaVez ? undefined : animacoesEmFatias)) : g.animations;
        return { cena: g.scene, animacoes };
      });
      this.lidos.set(url, lido);
      // Uma falha de rede não vale para o próximo modelo do mesmo arquivo.
      lido.catch(() => this.lidos.delete(url));
    }
    const { cena, animacoes } = await lido;
    return { cena: clonarComEsqueleto(cena), animacoes };
  }

  esquecer(): void {
    this.lidos.clear();
    this.imagens.clear();
  }
}
