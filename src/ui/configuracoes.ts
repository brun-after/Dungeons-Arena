// Configurações (§2.15). Marco 12 (14/10/2026). Gráficos, áudio, câmera, controles e acessibilidade, num
// modal acessível (<dialog>). Cada mudança vale na hora (`aoMudar`) e é gravada (preferencias.ts).
// Marco 13 (14/10/2026): a visão (de cima ou isométrica) e a aparência (imagem própria, sentido e tamanho).
// 19/11/2026 (D-187): as teclas de cada ação (ui/config-teclas.ts).

import { t, type ChaveTexto } from '../i18n';
import { gravarPreferencias, lerPreferencias, type Preferencias } from '../plataforma/preferencias';
import { linhasDasTeclas } from './config-teclas';
import { criarModal, type Modal } from './modal';

export interface Configuracoes {
  modal: Modal;
  abrir: () => void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

let proximo = 1;

export function criarConfiguracoes(o: { toque: boolean; direcional?: boolean; aoMudar: (p: Preferencias) => void; aoFechar?: () => void }): Configuracoes {
  const modal = criarModal({
    titulo: t('config.titulo'),
    rotuloFechar: t('config.fechar'),
    classe: 'configuracoes',
    aoAbrir: () => {
      desenhar();
    },
    ...(o.aoFechar && { aoFechar: o.aoFechar }),
  });

  const mudar = (parcial: Partial<Preferencias>) => {
    const p = { ...lerPreferencias(), ...parcial };
    gravarPreferencias(p);
    o.aoMudar(p);
  };

  const campo = (rotulo: string, controle: HTMLElement): HTMLElement => {
    const id = `config-${proximo++}`;
    controle.id = id;
    const linha = el('div', 'linha-config');
    const l = el('label', undefined, rotulo);
    l.htmlFor = id;
    linha.append(l, controle);
    return linha;
  };

  const escolha = <T extends string>(chave: string, atual: T, opcoes: readonly T[], prefixo: string, aplicar: (v: T) => void) => {
    const s = el('select');
    s.dataset.config = chave;
    for (const v of opcoes) {
      const op = el('option', undefined, t(`${prefixo}.${v}` as ChaveTexto));
      op.value = v;
      op.selected = v === atual;
      s.append(op);
    }
    s.addEventListener('change', () => {
      aplicar(s.value as T);
    });
    return s;
  };

  const marcador = (chave: string, atual: boolean, aplicar: (v: boolean) => void) => {
    const c = el('input');
    c.type = 'checkbox';
    c.checked = atual;
    c.dataset.config = chave;
    c.addEventListener('change', () => {
      aplicar(c.checked);
    });
    return c;
  };

  const faixa = (chave: string, atual: number, min: number, max: number, passo: number, aplicar: (v: number) => void) => {
    const r = el('input');
    r.type = 'range';
    r.min = String(min);
    r.max = String(max);
    r.step = String(passo);
    r.value = String(atual);
    r.dataset.config = chave;
    r.addEventListener('input', () => {
      aplicar(Number(r.value));
    });
    return r;
  };

  const desenhar = () => {
    const p = lerPreferencias();
    const corpo = modal.corpo;
    corpo.textContent = '';
    const secao = (titulo: string, ...linhas: HTMLElement[]) => {
      const f = el('fieldset', 'secao-config');
      f.append(el('legend', undefined, titulo), ...linhas);
      corpo.append(f);
    };
    secao(
      t('config.graficos'),
      campo(t('config.qualidade'), escolha('qualidade', p.qualidade, ['auto', 'minimo', 'baixo', 'medio', 'alto'] as const, 'qualidade', (v) => { mudar({ qualidade: v }); })),
      campo(t('config.fps'), escolha('fps', p.fps, ['auto', '60', '30'] as const, 'fps', (v) => { mudar({ fps: v }); })),
      campo(t('config.resolucao'), escolha('resolucao', p.resolucao, ['auto', 'alta', 'media', 'baixa'] as const, 'resolucao', (v) => { mudar({ resolucao: v }); })),
      campo(t('config.medidor'), marcador('medidor', p.medidor, (v) => { mudar({ medidor: v }); })),
      campo(t('config.relatorioDesempenho'), marcador('relatorioDesempenho', p.relatorioDesempenho, (v) => { mudar({ relatorioDesempenho: v }); })), // D-219
      campo(t('config.efeitosDeTela'), marcador('efeitosDeTela', p.efeitosDeTela, (v) => { mudar({ efeitosDeTela: v }); })),
      campo(t('config.areaExata'), marcador('areaExata', p.areaExata, (v) => { mudar({ areaExata: v }); })),
      campo(t('config.runaDaClasse'), marcador('runaDaClasse', p.runaDaClasse, (v) => { mudar({ runaDaClasse: v }); })),
      campo(t('config.iconeMonstruario'), marcador('iconeMonstruario', p.iconeMonstruario, (v) => { mudar({ iconeMonstruario: v }); })),
      campo(t('config.estiloNasGeradas'), marcador('estiloNasGeradas', p.estiloNasGeradas, (v) => { mudar({ estiloNasGeradas: v }); })),
    );
    secao(
      t('config.numerosCombate'),
      campo(t('config.numerosDano'), marcador('numerosDano', p.numerosDano, (v) => { mudar({ numerosDano: v }); })),
      campo(t('config.numerosCriticos'), marcador('numerosCriticos', p.numerosCriticos, (v) => { mudar({ numerosCriticos: v }); })),
      campo(t('config.numerosCura'), marcador('numerosCura', p.numerosCura, (v) => { mudar({ numerosCura: v }); })),
    );
    const creditosAudio = el('a', undefined, t('config.creditosAudio'));
    creditosAudio.href = `${import.meta.env.BASE_URL}audio/index.html`;
    creditosAudio.target = '_blank';
    creditosAudio.rel = 'noopener';
    secao(
      t('config.audio'),
      campo(t('config.volumeMusica'), faixa('volumeMusica', Math.round(p.volumeMusica * 100), 0, 100, 5, (v) => { mudar({ volumeMusica: v / 100 }); })),
      campo(t('config.volumeEfeitos'), faixa('volumeEfeitos', Math.round(p.volumeEfeitos * 100), 0, 100, 5, (v) => { mudar({ volumeEfeitos: v / 100 }); })),
      campo(t('config.mudo'), marcador('mudo', p.mudo, (v) => { mudar({ mudo: v }); })),
      creditosAudio,
    );
    secao(
      t('config.camera'),
      campo(t('mundo.party.visao'), marcador('visaoParty', p.visaoParty, v => { mudar({ visaoParty: v }); })),
      campo(t('config.modoCamera'), escolha('camera', p.camera, ['janela', 'centralizada'] as const, 'modoCamera', (v) => { mudar({ camera: v }); })),
      campo(t('config.enquadrarDois'), marcador('enquadrarDois', p.enquadrarDois, (v) => { mudar({ enquadrarDois: v }); })),
      // Marco 53 (22/11/2026, D-203): a sensibilidade do zoom (a pinça do touchpad era rápida demais) e o olhar do mouse.
      campo(t('config.sensibilidadeZoom'), faixa('sensibilidadeZoom', Math.round(p.sensibilidadeZoom * 100), 25, 200, 25, (v) => { mudar({ sensibilidadeZoom: v / 100 }); })),
      ...(o.toque ? [] : [
        campo(t('config.cameraNoMouse'), marcador('cameraNoMouse', p.cameraNoMouse, (v) => { mudar({ cameraNoMouse: v }); })),
        campo(t('config.cameraNaBorda'), marcador('cameraNaBorda', p.cameraNaBorda, (v) => { mudar({ cameraNaBorda: v }); })),
      ]),
    );
    // Marco 26 (D-107): as teclas valem em qualquer aparelho; o tipo do direcional, só onde ele aparece.
    const teclas = campo(t('config.teclas'), escolha('teclasMovimento', p.teclasMovimento, ['wasd', 'ewas'] as const, 'teclasMovimento', (v) => { mudar({ teclasMovimento: v }); }));
    // Marco 26 (D-121): seguir alvo, em qualquer aparelho.
    const seguir = campo(t('config.seguirAlvo'), marcador('seguirAlvo', p.seguirAlvo, (v) => { mudar({ seguirAlvo: v }); }));
    // 28/12/2026 (D-259): a interface clássica ou a em arco, só onde há botões na tela.
    const interfaceToque = o.toque ? [campo(t('config.interfaceToque'), escolha('interfaceToque', p.interfaceToque, ['classica', 'arco'] as const, 'interfaceToque', (v) => { mudar({ interfaceToque: v }); }))] : [];
    if (o.direcional ?? o.toque) {
      secao(t('config.controles'), ...interfaceToque, campo(t('config.controle'), escolha('controle', p.controle, ['joystick', 'dpad'] as const, 'tipoControle', (v) => { mudar({ controle: v }); })), teclas, seguir);
    } else {
      secao(t('config.controles'), ...interfaceToque, teclas, seguir);
    }
    // 19/11/2026 (D-187): a tecla de cada ação (menos os direcionais), onde há teclado.
    if (!o.toque) secao(t('config.atalhos'), ...linhasDasTeclas({ atual: () => lerPreferencias().atalhos, mudar: (atalhos) => { mudar({ atalhos }); } }));
    secao(
      t('config.acessibilidade'),
      campo(t('config.escala'), faixa('escalaInterface', Math.round(p.escalaInterface * 100), 80, 150, 10, (v) => { mudar({ escalaInterface: v / 100 }); })),
      campo(t('config.movimentoReduzido'), escolha('movimentoReduzido', p.movimentoReduzido, ['sistema', 'sempre', 'nunca'] as const, 'movimento', (v) => { mudar({ movimentoReduzido: v }); })),
    );
  };

  // 15/11/2026 (D-179): a escolha e o código das skins saíram daqui para as telas de seleção (ui/seletor-skin.ts).

  return { modal, abrir: modal.abrir };
}
