import { ehObjeto } from '../core/validar';
import type { SupabaseClient } from '@supabase/supabase-js';

const tabela = 'preferencias_jogador';
const chaveLegada = /^(?:dungeons-arena:(?:filtro-loot:|grimorio:|mundo-silenciados$)|dungeons\.mochila\.leitura\.v1|mapa:|loja:protegidos:)/;
const liberadas = 'config:skinsLiberadas';
const marcaSkin = 'skin:';
function ids(valor: string | null): string[] {
  try {
    const lista: unknown = JSON.parse(valor ?? '[]');
    return Array.isArray(lista) ? lista.filter((id): id is string => typeof id === 'string' && /^[a-z0-9_-]{1,128}$/.test(id)) : [];
  } catch { return []; }
}

let concluirEnvio: (() => Promise<void>) | undefined;
export async function enviarAntesDeSair(): Promise<void> {
  await concluirEnvio?.();
}

let prefixo = '';
let revisao = 0;
export function revisaoDoPerfil(): number { return revisao; }
let enviar: (() => void) | undefined;

export function lerOpcao(chave: string): string | null {
  return localStorage.getItem(prefixo + chave);
}

export function salvarOpcao(chave: string, valor: string): void {
  if (lerOpcao(chave) === valor) return;
  if (prefixo) localStorage.setItem(prefixo + 'pendente:' + chave, valor);
  localStorage.setItem(prefixo + chave, valor);
  // Uma linha por desbloqueio impede que dois aparelhos substituam a lista um do outro.
  if (prefixo && chave === liberadas) {
    for (const id of ids(valor)) salvarOpcao(marcaSkin + id, '1');
  }
  revisao++;
  enviar?.();
}

export function perfilConectado(): boolean { return !!prefixo; }

/** Uma linha por preferência. Escritas offline ficam na fila da própria conta. */
export async function conectarPerfil(cliente: SupabaseClient, iniciais: Record<string, string>): Promise<void> {
  const { data } = await cliente.auth.getSession();
  const conta = data.session?.user.id;
  if (!conta) return;
  const migracao = 'perfil-conta:migracao';
  const migrar = !localStorage.getItem(migracao);
  prefixo = 'perfil-conta:' + conta + ':';
  const fila = prefixo + 'pendente:';
  const chavesLocais = () => Object.keys(localStorage);
  const antigas = migrar ? { ...iniciais } : {};
  if (migrar) {
    for (const chave of chavesLocais().filter(k => chaveLegada.test(k))) antigas[chave] = localStorage.getItem(chave) ?? '';
    for (const [chave, valor] of Object.entries(antigas)) {
      if (lerOpcao(chave) === null) localStorage.setItem(prefixo + chave, valor);
    }
    revisao++;
  }
  let emCurso: Promise<void> | undefined;
  let carregado = false;
  const executar = async () => {
    if (!carregado) {
      const { data: linhas, error } = await cliente.from(tabela).select('chave,valor').eq('conta', conta).abortSignal(AbortSignal.timeout(4000));
      if (error) return;
      const existentes = new Set<string>();
      const skins = new Set<string>();
      const locais = ids(lerOpcao(liberadas));
      const registros: readonly unknown[] = linhas;
      for (const linha of registros) {
        if (!ehObjeto(linha)) continue;
        const { chave, valor } = linha;
        if (typeof chave !== 'string' || typeof valor !== 'string') continue;
        existentes.add(chave);
        if (chave === liberadas) for (const id of ids(valor)) skins.add(id);
        if (chave.startsWith(marcaSkin) && valor === '1') skins.add(chave.slice(marcaSkin.length));
        if (localStorage.getItem(fila + chave) === null) localStorage.setItem(prefixo + chave, valor);
      }
      if (migrar) {
        for (const [chave, valor] of Object.entries(antigas)) {
          if (!existentes.has(chave) && localStorage.getItem(fila + chave) === null) localStorage.setItem(fila + chave, lerOpcao(chave) ?? valor);
        }
        localStorage.setItem(migracao, conta);
      }
      revisao++;
      for (const id of locais) skins.add(id);
      if (skins.size) {
        const lista = ids(JSON.stringify([...skins]));
        salvarOpcao(liberadas, JSON.stringify(lista));
        for (const id of lista) if (!existentes.has(marcaSkin + id)) {
          localStorage.setItem(fila + marcaSkin + id, '1');
          localStorage.setItem(prefixo + marcaSkin + id, '1');
        }
      }
      carregado = true;
    }
    const lote = chavesLocais().filter(k => k.startsWith(fila)).map(k => ({ conta, chave: k.slice(fila.length), valor: localStorage.getItem(k) ?? '' }));
    if (!lote.length) return;
    const { error } = await cliente.from(tabela).upsert(lote).abortSignal(AbortSignal.timeout(5000));
    if (error) return;
    for (const { chave, valor } of lote) if (localStorage.getItem(fila + chave) === valor) localStorage.removeItem(fila + chave);
  };
  const sincronizar = () => {
    emCurso ??= executar().finally(() => { emCurso = undefined; });
    return emCurso;
  };
  concluirEnvio = async () => {
    await emCurso;
    await sincronizar();
  };
  let temporizador: ReturnType<typeof setTimeout>;
  enviar = () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { void sincronizar().catch(() => undefined); }, 250);
  };
  window.addEventListener('online', enviar);
  window.addEventListener('pagehide', () => { void enviarAntesDeSair().catch(() => undefined); });
  setInterval(() => { if (!carregado || chavesLocais().some(k => k.startsWith(fila))) enviar?.(); }, 15000);
  cliente.auth.onAuthStateChange((_evento, sessao) => {
    if (sessao?.user.id !== conta) location.reload();
  });
  await sincronizar();
}
