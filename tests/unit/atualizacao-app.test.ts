// Marco 21 (23/10/2026, D-088): aviso de versão nova do app Android a partir da Release do GitHub.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { atualizacaoDisponivel, baixarAtualizacao, lerRelease, procurarAtualizacao, versaoDoApp } from '../../src/plataforma/atualizacao';

const get = vi.hoisted(() => vi.fn());
vi.mock('@capacitor/core', () => ({ CapacitorHttp: { get } }));

const URL_APK = 'https://github.com/brun-after/Dungeons-Arena/releases/download/android-v42/dungeons-arena.apk';
const release = (tag: string, url = URL_APK) => ({ tag_name: tag, assets: [{ name: 'notas.txt', browser_download_url: 'x' }, { name: 'dungeons-arena.apk', browser_download_url: url }] });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Release do app', () => {
  it('lê a versão da tag e o APK do próprio repositório', () => {
    expect(lerRelease(release('android-v42'))).toEqual({ versao: 42, urlApk: URL_APK });
  });

  it('aceita o salto da primeira release assinada para uma versão de quatro dígitos', async () => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    vi.stubEnv('VITE_VERSAO_APP', '770');
    const urlApk = URL_APK.replace('v42', 'v1068');
    const dados = { tag_name: 'android-v1068', assets: [{ name: 'dungeons-arena.apk', browser_download_url: urlApk, size: 496204486 }] };
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json(dados))));
    expect(await procurarAtualizacao()).toEqual({ versao: 1068, urlApk, bytes: 496204486 });
  });

  it('recusa tag de outro formato, APK de fora e resposta malformada', () => {
    expect(lerRelease(release('v42'))).toBeNull();
    expect(lerRelease(release('android-v42', 'https://exemplo.com/app.apk'))).toBeNull();
    expect(lerRelease({ tag_name: 'android-v1' })).toBeNull();
    expect(lerRelease(null)).toBeNull();
    expect(lerRelease('android-v1')).toBeNull();
  });

  it('exige o nome do APK, o caminho exato e a versão da mesma publicação', () => {
    expect(lerRelease(release('android-v43'))).toBeNull();
    expect(lerRelease(release('android-v42', URL_APK + '?redirect=1'))).toBeNull();
    expect(lerRelease(release('android-v42', URL_APK.replace('dungeons-arena.apk', 'outro.apk')))).toBeNull();
    expect(lerRelease(release('android-v2147483648', URL_APK.replace('v42', 'v2147483648')))).toBeNull();
    expect(lerRelease({ tag_name: 'android-v42', assets: [{ name: 'outro.apk', browser_download_url: URL_APK }] })).toBeNull();
  });

  it('não tenta instalar na web, em builds sem versão ou sem atualização', async () => {
    vi.stubEnv('VITE_VERSAO_APP', '41');
    await expect(baixarAtualizacao(42, vi.fn())).rejects.toThrow('Versão indisponível');
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    await expect(baixarAtualizacao(41, vi.fn())).rejects.toThrow('Versão indisponível');
    vi.stubEnv('VITE_VERSAO_APP', '');
    await expect(baixarAtualizacao(42, vi.fn())).rejects.toThrow('Versão indisponível');
  });

  it('só avisa quando a publicada é maior que a instalada (e o app tem versão)', () => {
    const p = { versao: 42, urlApk: URL_APK };
    expect(atualizacaoDisponivel(41, p)).toBe(p);
    expect(atualizacaoDisponivel(42, p)).toBeNull();
    expect(atualizacaoDisponivel(50, p)).toBeNull();
    expect(atualizacaoDisponivel(0, p)).toBeNull();
    expect(atualizacaoDisponivel(41, null)).toBeNull();
  });

  it('a versão do app vem do build; sem ela, 0', () => {
    vi.stubEnv('VITE_VERSAO_APP', '17');
    expect(versaoDoApp()).toBe(17);
    vi.stubEnv('VITE_VERSAO_APP', '');
    expect(versaoDoApp()).toBe(0);
  });

  it('fora do app não consulta o GitHub', async () => {
    const buscar = vi.fn();
    vi.stubGlobal('fetch', buscar);
    vi.stubEnv('VITE_VERSAO_APP', '1');
    expect(await procurarAtualizacao()).toBeNull();
    expect(buscar).not.toHaveBeenCalled();
  });

  it('no app, consulta novamente na mesma sessão e avisa da versão maior', async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v) });
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    vi.stubEnv('VITE_VERSAO_APP', '41');
    const buscar = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(release('android-v42')) }));
    vi.stubGlobal('fetch', buscar);
    vi.stubEnv('VITE_VERSAO_APP', '42');
    expect(await procurarAtualizacao()).toBeNull();
    const url43 = URL_APK.replace('v42', 'v43');
    buscar.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(release('android-v43', url43)) });
    expect(await procurarAtualizacao()).toEqual({ versao: 43, urlApk: url43 });
    expect(buscar).toHaveBeenCalledTimes(2);
  });

  it('usa o redirecionamento oficial quando a API limita a rede e rejeita outro domínio', async () => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    vi.stubEnv('VITE_VERSAO_APP', '41');
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 403 })));
    const resposta = { status: 302, data: '', url: '', headers: { Location: URL_APK.replace('download', 'tag').replace('/dungeons-arena.apk', '') } };
    get.mockResolvedValueOnce(resposta);
    expect(await procurarAtualizacao()).toEqual({ versao: 42, urlApk: URL_APK });
    get.mockResolvedValueOnce({ ...resposta, headers: { location: 'https://outro/tag/android-v42' } });
    expect(await procurarAtualizacao()).toBeUndefined();
  });

  it('consulta o endereço oficial se a resposta HTTP 200 ainda não inclui o APK', async () => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    vi.stubEnv('VITE_VERSAO_APP', '41');
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json({ tag_name: 'android-v42', assets: [] }))));
    get.mockResolvedValueOnce({ status: 302, headers: { location: 'https://github.com/brun-after/Dungeons-Arena/releases/tag/android-v42' } });
    expect(await procurarAtualizacao()).toEqual({ versao: 42, urlApk: URL_APK });
  });
});
