// Aviso de versão nova do app Android (marco 21, 23/10/2026, D-088). O APK leva o número da execução do workflow
// (VITE_VERSAO_APP); a Release mais recente do GitHub se chama `android-vN` e traz o APK. Ao abrir o menu, o app
// consulta a API pública do GitHub (sem conta, sem dado do jogador) e, se houver versão maior, mostra o
// aviso. O plugin nativo baixa e valida o APK. O jogador também pode abrir o link oficial no navegador.

import type { PluginListenerHandle } from '@capacitor/core';
import { ehAppNativo } from './nativo';

const API_ULTIMA = 'https://api.github.com/repos/brun-after/Dungeons-Arena/releases/latest';
const RELEASES = 'https://github.com/brun-after/Dungeons-Arena/releases/';

export interface VersaoPublicada {
  versao: number;
  urlApk: string;
}

/** A versão deste APK (0 fora do app ou num build local sem número). */
export function versaoDoApp(): number {
  const v = Number(import.meta.env.VITE_VERSAO_APP);
  return Number.isInteger(v) && v > 0 ? v : 0;
}

function lerTag(tag: unknown): VersaoPublicada | null {
  const m = typeof tag === 'string' ? /^android-v([1-9]\d{0,9})$/.exec(tag) : null;
  if (!m) return null;
  const versao = Number(m[1]);
  if (versao > 2147483647) return null;
  return { versao, urlApk: `${RELEASES}download/android-v${versao}/dungeons-arena.apk` };
}

/** Lê a resposta da API (dado de fora: confere cada campo). Só aceita APK hospedado no próprio GitHub. */
export function lerRelease(json: unknown): VersaoPublicada | null {
  if (typeof json !== 'object' || json === null) return null;
  const r = json as { tag_name?: unknown; assets?: unknown };
  const publicada = lerTag(r.tag_name);
  if (!publicada || !Array.isArray(r.assets)) return null;
  for (const a of r.assets as unknown[]) {
    if (typeof a !== 'object' || a === null) continue;
    const { name, browser_download_url: url } = a as { name?: unknown; browser_download_url?: unknown };
    if (name === 'dungeons-arena.apk' && url === publicada.urlApk) return publicada;
  }
  return null;
}

/** Há versão maior que a instalada? (null: não há, não é o app, ou não deu para saber.) */
export function atualizacaoDisponivel(atual: number, publicada: VersaoPublicada | null): VersaoPublicada | null {
  return atual > 0 && publicada && publicada.versao > atual ? publicada : null;
}

// O redirecionamento público continua disponível quando a API anônima atinge a cota da rede.
async function consultarPublicacao(): Promise<VersaoPublicada | null> {
  try {
    const resposta = await fetch(API_ULTIMA, {
      cache: 'no-store', signal: AbortSignal.timeout(5000), headers: { Accept: 'application/vnd.github+json' },
    });
    if (resposta.ok) {
      const publicada = lerRelease(await resposta.json());
      if (publicada) return publicada;
    }
  } catch { /* Tenta o endereço público pelo Android. */ }
  const { CapacitorHttp } = await import('@capacitor/core');
  const { status, headers } = await CapacitorHttp.get({
    url: RELEASES + 'latest', disableRedirects: true, connectTimeout: 5000, readTimeout: 5000,
    headers: { 'Cache-Control': 'no-cache' },
  });
  const destino = Object.entries(headers).find(([nome]) => nome.toLowerCase() === 'location')?.[1];
  if (status !== 302 || !destino?.startsWith(RELEASES + 'tag/')) return null;
  const tag = destino.slice((RELEASES + 'tag/').length);
  return lerTag(tag);
}

export async function procurarAtualizacao(): Promise<VersaoPublicada | null | undefined> {
  if (!ehAppNativo() || versaoDoApp() === 0) return null;
  const publicada = await consultarPublicacao().catch(() => null);
  if (!publicada) return undefined;
  return atualizacaoDisponivel(versaoDoApp(), publicada);
}

/** Mesmo link estável do QR. Nunca usa uma URL recebida da API como destino do navegador. */
export async function abrirApkOficial(): Promise<void> {
  if (!ehAppNativo() || !versaoDoApp()) throw new Error('App indisponível');
  const { Browser } = await import('@capacitor/browser');
  await Browser.open({ url: RELEASES + 'latest/download/dungeons-arena.apk' });
}

interface AtualizacaoApp {
  estimar(opcoes: { versao: number }): Promise<{ bytesRede?: number }>;
  atualizar(opcoes: { versao: number; completo?: boolean }): Promise<void>;
  addListener(evento: 'progresso', aoProgredir: (dados: { percentual?: number; bytesRede?: number }) => void): Promise<PluginListenerHandle>;
}

let plugin: AtualizacaoApp | undefined;

/** A ponte recebe só a versão. O destino e a validação do pacote ficam no Android. */
async function atualizador(versao: number): Promise<{ app: AtualizacaoApp }> {
  if (!ehAppNativo() || !Number.isInteger(versao) || versao <= versaoDoApp() || versaoDoApp() === 0) {
    throw new Error('Versão indisponível');
  }
  const { registerPlugin } = await import('@capacitor/core');
  plugin ??= registerPlugin<AtualizacaoApp>('AtualizacaoApp');
  // O proxy do Capacitor também intercepta "then". Não resolva a Promise com o proxy diretamente.
  return { app: plugin };
}

export async function estimarDownload(versao: number): Promise<number | undefined> {
  try {
    const { app } = await atualizador(versao);
    return (await app.estimar({ versao })).bytesRede;
  } catch {
    return undefined; // A prévia é opcional e nunca impede a atualização.
  }
}

export async function baixarAtualizacao(versao: number, aoProgredir: (percentual: number) => void,
  aoDimensionar?: (bytes: number) => void, completo = false): Promise<void> {
  const { app } = await atualizador(versao);
  const evento = await app.addListener('progresso', ({ percentual, bytesRede }) => {
    if (bytesRede !== undefined) aoDimensionar?.(bytesRede);
    if (percentual !== undefined) aoProgredir(percentual);
  });
  try {
    await app.atualizar(completo ? { versao, completo } : { versao });
  } finally {
    await evento.remove().catch(() => undefined);
  }
}
