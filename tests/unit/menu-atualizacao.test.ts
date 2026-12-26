import { afterEach, expect, it, vi } from 'vitest';
import { mostrarMenu } from '../../src/ui/menu';
import { buscaDeAtualizacao, criarAvisoDeAtualizacao } from '../../src/ui/atualizacao-app';

vi.mock('../../src/ui/icones', () => ({ icone: vi.fn() }));
vi.mock('../../src/ui/servidor-menu', () => ({ criarCampoServidor: vi.fn() }));
const plugin = vi.hoisted(() => ({
  atualizar: vi.fn<(opcoes: { versao: number }) => Promise<void>>(),
  addListener: vi.fn<(evento: string, ouvir: (dados: { percentual?: number; bytesRede?: number }) => void) => Promise<{ remove: () => Promise<void> }>>(),
}));
vi.mock('@capacitor/core', () => ({ registerPlugin: (nome: string) => nome === 'AtualizacaoApp' ? plugin : undefined }));
const abrir = vi.hoisted(() => vi.fn<() => Promise<void>>());
vi.mock('@capacitor/browser', () => ({ Browser: { open: abrir } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function publicacao(versao: number) {
  return Response.json({
    tag_name: `android-v${versao}`,
    assets: [{ name: 'dungeons-arena.apk', browser_download_url: `https://github.com/brun-after/Dungeons-Arena/releases/download/android-v${versao}/dungeons-arena.apk` }],
  });
}

function prepararMenu() {
  // O ambiente de unidade é Node. Só precisamos dos textos e dos eventos do botão.
  const botoes: HTMLButtonElement[] = [];
  const textos: HTMLElement[] = [];
  const criar = (tag: string) => {
    const el = Object.assign(new EventTarget(), {
      textContent: '', disabled: false, isConnected: true, style: { setProperty: vi.fn() },
      setAttribute: vi.fn(), append: vi.fn(), prepend: vi.fn(), replaceChildren: vi.fn(),
    }) as unknown as HTMLElement;
    if (tag === 'button') botoes.push(el as HTMLButtonElement);
    if (tag === 'p' || tag === 'span') textos.push(el);
    return el;
  };
  const pagina = Object.assign(new EventTarget(), { createElement: criar, hidden: true });
  vi.stubGlobal('document', pagina);
  vi.stubGlobal('setInterval', vi.fn());
  vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
  vi.stubEnv('VITE_VERSAO_APP', '41');
  const buscar = vi.fn(() => Promise.resolve(publicacao(42)));
  vi.stubGlobal('fetch', buscar);
  const remove = vi.fn(() => Promise.resolve());
  plugin.addListener.mockResolvedValue({ remove });
  abrir.mockResolvedValue(undefined);
  return { pagina, botoes, textos, criar, buscar, remove };
}

it('o menu baixa pelo Android, mantém o progresso ao voltar e reconsulta a versão após falha', async () => {
  const { pagina, botoes, textos, criar, buscar, remove } = prepararMenu();
  let falhar!: () => void;
  plugin.atualizar.mockImplementationOnce(() => new Promise<void>((_, reject) => {
    falhar = () => { reject(Object.assign(new Error(), { code: 'DOWNLOAD' })); };
  })).mockResolvedValueOnce(undefined);

  mostrarMenu(criar('main'));
  expect(fetch).not.toHaveBeenCalled();
  pagina.hidden = false;
  pagina.dispatchEvent(new Event('visibilitychange'));
  const botao = await vi.waitUntil(() => botoes.find(e => e.textContent === 'Atualizar'));
  const navegador = await vi.waitUntil(() => botoes.find(e => e.className === 'apk-oficial'));
  expect(navegador.hidden).toBe(true);
  buscar.mockResolvedValueOnce(publicacao(125));
  pagina.dispatchEvent(new Event('visibilitychange'));
  await vi.waitFor(() => { expect(textos.some(t => t.textContent.includes('1.0.125'))).toBe(true); });
  expect(botoes.filter(e => e.textContent === 'Atualizar')).toHaveLength(1);
  expect(plugin.atualizar).not.toHaveBeenCalled();
  buscar.mockResolvedValueOnce(publicacao(987));
  botao.dispatchEvent(new Event('click'));
  await vi.waitFor(() => { expect(plugin.atualizar).toHaveBeenCalledWith({ versao: 987 }); });
  expect(botao.disabled).toBe(true);
  const ouvir = plugin.addListener.mock.calls.find(([evento]) => evento === 'progresso')?.[1];
  ouvir?.({ bytesRede: 3921540 });
  expect(textos.some(t => t.textContent.includes('4 MB do APK'))).toBe(true);
  ouvir?.({ percentual: 37 });
  pagina.dispatchEvent(new Event('visibilitychange'));
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(textos.some(t => t.textContent.includes('1.0.987'))).toBe(true);
  expect(botao.textContent).toContain('37%');

  falhar();
  await vi.waitFor(() => { expect(botao.disabled).toBe(false); });
  expect(botao.textContent).toBe('Tentar novamente');
  expect(navegador.hidden).toBe(false);
  expect(abrir).not.toHaveBeenCalled();
  navegador.dispatchEvent(new Event('click'));
  await vi.waitFor(() => { expect(abrir).toHaveBeenCalledWith({ url: 'https://github.com/brun-after/Dungeons-Arena/releases/latest/download/dungeons-arena.apk' }); });
  expect(remove).toHaveBeenCalledTimes(1);
  buscar.mockResolvedValueOnce(publicacao(1068));
  botao.dispatchEvent(new Event('click'));
  await vi.waitFor(() => { expect(botao.hidden).toBe(true); });
  expect(textos.some(t => t.textContent === 'Jogo atualizado.')).toBe(true);
  expect(remove).toHaveBeenCalledTimes(2);
  expect(plugin.atualizar).toHaveBeenCalledTimes(2);
  expect(plugin.atualizar).toHaveBeenLastCalledWith({ versao: 1068 });
});

it('preserva a versão conhecida ao reabrir o instalador mesmo sem conexão', async () => {
  const { botoes, buscar } = prepararMenu();
  buscar.mockRejectedValue(new Error('offline'));
  plugin.atualizar.mockRejectedValueOnce(Object.assign(new Error(), { code: 'CANCELADO' })).mockResolvedValueOnce(undefined);
  criarAvisoDeAtualizacao({ versao: 1068, urlApk: '' });
  const botao = await vi.waitUntil(() => botoes.find(e => e.textContent === 'Atualizar'));
  for (let i = 0; i < 2; i++) {
    botao.dispatchEvent(new Event('click'));
    await vi.waitFor(() => { expect(botao.disabled).toBe(false); });
    if (i === 0) expect(botao.textContent).toBe('Abrir instalador');
    expect(plugin.atualizar).toHaveBeenLastCalledWith({ versao: 1068 });
  }
  expect(plugin.atualizar).toHaveBeenCalledTimes(2);
});

it('oferece o APK oficial se a consulta manual falha, sem disparar download sozinho', async () => {
  const { botoes, buscar } = prepararMenu();
  buscar.mockRejectedValue(new Error('offline'));
  buscaDeAtualizacao();
  const navegador = await vi.waitUntil(() => botoes.find(e => e.className === 'apk-oficial'));
  expect(navegador.hidden).toBe(true);
  const verificar = await vi.waitUntil(() => botoes.find(e => e.textContent === 'Buscar por atualizações'));
  verificar.onclick?.(new Event('click') as PointerEvent);
  await vi.waitFor(() => { expect(navegador.hidden).toBe(false); });
  expect(plugin.atualizar).not.toHaveBeenCalled();
  expect(abrir).not.toHaveBeenCalled();
});

it('só baixa o APK completo após um segundo toque, específico para aquela versão', async () => {
  const { botoes } = prepararMenu();
  plugin.atualizar.mockRejectedValueOnce(Object.assign(new Error(), { code: 'COMPLETO' })).mockResolvedValueOnce(undefined);
  criarAvisoDeAtualizacao({ versao: 1068, urlApk: '' });
  const botao = await vi.waitUntil(() => botoes.find(e => e.textContent === 'Atualizar'));
  botao.dispatchEvent(new Event('click'));
  await vi.waitFor(() => { expect(botao.textContent).toBe('Baixar APK completo'); });
  expect(plugin.atualizar).toHaveBeenCalledTimes(1);
  expect(plugin.atualizar).toHaveBeenCalledWith({ versao: 1068 });
  botao.dispatchEvent(new Event('click'));
  await vi.waitFor(() => { expect(plugin.atualizar).toHaveBeenLastCalledWith({ versao: 1068, completo: true }); });
});

it.each([['ESPACO', 'Libere espaço'], ['ASSINATURA', 'assinatura'], ['INCOMPATIVEL', 'incompatível'],
  ['BLOQUEADO', 'bloqueou'], ['CONFLITO', 'conflito']])('explica %s sem induzir um segundo download', async (code, mensagem) => {
  const { botoes, textos } = prepararMenu();
  plugin.atualizar.mockRejectedValueOnce(Object.assign(new Error(), { code }));
  criarAvisoDeAtualizacao({ versao: 1068, urlApk: '', bytes: 496204486 });
  expect(textos.some(t => t.textContent.includes('497 MB'))).toBe(true);
  const botao = await vi.waitUntil(() => botoes.find(e => e.textContent === 'Atualizar'));
  botao.dispatchEvent(new Event('click'));
  await vi.waitFor(() => { expect(botao.disabled).toBe(false); });
  expect(plugin.atualizar).toHaveBeenCalledWith({ versao: 1068 });
  expect(textos.some(t => t.textContent.includes(mensagem))).toBe(true);
  expect(botoes.find(e => e.className === 'apk-oficial')?.hidden).toBe(true);
});
