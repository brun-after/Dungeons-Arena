import { t } from '../i18n';
import { faixaSuperior } from './aviso';
import { botao } from './mundo-dialogos';

interface Convite {
  texto: string;
  rotulo: string;
  aceitar: (fechar: () => void) => void;
  ignorar?: () => void;
  duracaoMs?: number;
}

/** No toque, cada tipo de convite ocupa uma única linha da própria cena, sem capturar o foco. */
export function criarConviteHud(origem: HTMLElement) {
  let atual: HTMLElement | null = null;
  let prazo: number | undefined;
  function fechar() {
    window.clearTimeout(prazo);
    atual?.remove();
    atual = null;
  }
  function mostrar(convite: Convite): boolean {
    // O painel social é criado antes da cena e anexado antes da entrega dos avisos.
    const ui = origem.closest<HTMLElement>('body.toque .camada-ui');
    if (!ui) return false;
    fechar();
    const linha = document.createElement('div');
    linha.className = 'convite-hud';
    const texto = document.createElement('span');
    texto.setAttribute('role', 'status');
    texto.textContent = convite.texto;
    linha.append(
      texto,
      botao(convite.rotulo, () => { convite.aceitar(fechar); }, false, 'botao-cabecalho'),
      botao(t('mundo.grupo.ignorar'), () => { fechar(); convite.ignorar?.(); }, false, 'botao-cabecalho'),
    );
    faixaSuperior(ui).append(linha);
    atual = linha;
    if (convite.duracaoMs !== undefined) prazo = window.setTimeout(fechar, convite.duracaoMs);
    return true;
  }
  return { mostrar, fechar };
}
