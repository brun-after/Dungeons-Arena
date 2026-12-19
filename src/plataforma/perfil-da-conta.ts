import { ehObjeto } from '../core/validar';
import type { SupabaseClient } from '@supabase/supabase-js';

const tabela = 'preferencias_jogador';
const chaveLegada = /^(?:dungeons-arena:(?:filtro-loot:|grimorio:|mundo-silenciados$)|dungeons\.mochila\.leitura\.v1|mapa:|loja:protegidos:)/;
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
  let ocupado = false;
  let carregado = false;
  const sincronizar = async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      if (!carregado) {
        const { data: linhas, error } = await cliente.from(tabela).select('chave,valor').eq('conta', conta).abortSignal(AbortSignal.timeout(4000));
        if (error) return;
        const existentes = new Set<string>();
        const registros: readonly unknown[] = linhas;
        for (const linha of registros) {
          if (!ehObjeto(linha)) continue;
          const { chave, valor } = linha;
          if (typeof chave !== 'string' || typeof valor !== 'string') continue;
          existentes.add(chave);
          if (localStorage.getItem(fila + chave) === null) localStorage.setItem(prefixo + chave, valor);
        }
        if (migrar) {
          for (const [chave, valor] of Object.entries(antigas)) {
            if (chave === 'config:skinsLiberadas' && existentes.has(chave)) {
              const antigasSkins: unknown = JSON.parse(valor);
              const daConta: unknown = JSON.parse(lerOpcao(chave) ?? '[]');
              if (Array.isArray(antigasSkins) && Array.isArray(daConta)) salvarOpcao(chave, JSON.stringify([...new Set([...daConta.filter((v): v is string => typeof v === 'string'), ...antigasSkins.filter((v): v is string => typeof v === 'string')])]));
            }
            if (!existentes.has(chave) && localStorage.getItem(fila + chave) === null) localStorage.setItem(fila + chave, lerOpcao(chave) ?? valor);
          }
          localStorage.setItem(migracao, conta);
        }
        revisao++;
        carregado = true;
      }
      const lote = chavesLocais().filter(k => k.startsWith(fila)).map(k => ({ conta, chave: k.slice(fila.length), valor: localStorage.getItem(k) ?? '' }));
      if (!lote.length) return;
      const { error } = await cliente.from(tabela).upsert(lote).abortSignal(AbortSignal.timeout(5000));
      if (error) return;
      for (const { chave, valor } of lote) if (localStorage.getItem(fila + chave) === valor) localStorage.removeItem(fila + chave);
    } finally { ocupado = false; }
  };
  let temporizador: ReturnType<typeof setTimeout>;
  enviar = () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { void sincronizar().catch(() => undefined); }, 250);
  };
  window.addEventListener('online', enviar);
  setInterval(() => { if (!carregado || chavesLocais().some(k => k.startsWith(fila))) enviar?.(); }, 15000);
  cliente.auth.onAuthStateChange((_evento, sessao) => {
    if (sessao?.user.id !== conta) location.reload();
  });
  await sincronizar();
}
