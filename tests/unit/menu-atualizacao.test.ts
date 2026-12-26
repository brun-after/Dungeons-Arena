import { afterEach, expect, it, vi } from 'vitest';
import { mostrarMenu } from '../../src/ui/menu';

vi.mock('../../src/ui/icones', () => ({ icone: vi.fn() }));
vi.mock('../../src/ui/servidor-menu', () => ({ criarCampoServidor: vi.fn() }));
const plugin = vi.hoisted(() => ({
  atualizar: vi.fn<(opcoes: { versao: number }) => Promise<void>>(),
  addListener: vi.fn<(evento: string, ouvir: (dados: { percentual: number }) => void) => Promise<{ remove: () => Promise<void> }>>(),
}));
vi.mock('@capacitor/core', () => ({ registerPlugin: (nome: string) => nome === 'AtualizacaoApp' ? plugin : undefined }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('o menu baixa pelo Android, mostra o progresso e permite tentar novamente após falha', async () => {
  // O ambiente de unidade é Node. Só precisamos dos textos e dos eventos do botão.
  const botoes: HTMLButtonElement[] = [];
  const criar = (tag: string) => {
    const el = Object.assign(new EventTarget(), {
      textContent: '', disabled: false, style: { setProperty: vi.fn() },
      setAttribute: vi.fn(), append: vi.fn(), prepend: vi.fn(),
    }) as unknown as HTMLElement;
    if (tag === 'button') botoes.push(el as HTMLButtonElement);
    return el;
  };
  const pagina = Object.assign(new EventTarget(), { createElement: criar, hidden: true });
  vi.stubGlobal('document', pagina);
  vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
  vi.stubEnv('VITE_VERSAO_APP', '41');
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json({
    tag_name: 'android-v42',
    assets: [{ name: 'dungeons-arena.apk', browser_download_url: 'https://github.com/brun-after/Dungeons-Arena/releases/download/android-v42/dungeons-arena.apk' }],
  }))));
  const remove = vi.fn(() => Promise.resolve());
  plugin.addListener.mockResolvedValue({ remove });
  let falhar!: () => void;
  plugin.atualizar.mockImplementationOnce(() => new Promise<void>((_, reject) => {
    falhar = () => { reject(Object.assign(new Error(), { code: 'DOWNLOAD' })); };
  })).mockResolvedValueOnce(undefined);

  mostrarMenu(criar('main'));
  expect(fetch).not.toHaveBeenCalled();
  pagina.hidden = false;
  pagina.dispatchEvent(new Event('visibilitychange'));
  const botao = await vi.waitUntil(() => botoes.find(e => e.textContent === 'Atualizar'));
  pagina.dispatchEvent(new Event('visibilitychange'));
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(plugin.atualizar).not.toHaveBeenCalled();
  botao.dispatchEvent(new Event('click'));
  await vi.waitFor(() => { expect(plugin.atualizar).toHaveBeenCalledWith({ versao: 42 }); });
  expect(botao.disabled).toBe(true);
  const ouvir = plugin.addListener.mock.calls.find(([evento]) => evento === 'progresso')?.[1];
  ouvir?.({ percentual: 37 });
  expect(botao.textContent).toContain('37%');

  falhar();
  await vi.waitFor(() => { expect(botao.disabled).toBe(false); });
  expect(botao.textContent).toBe('Tentar novamente');
  expect(remove).toHaveBeenCalledTimes(1);
  botao.dispatchEvent(new Event('click'));
  await vi.waitFor(() => { expect(botao.textContent).toBe('Abrir instalador'); });
  expect(remove).toHaveBeenCalledTimes(2);
  expect(plugin.atualizar).toHaveBeenCalledTimes(2);
});
