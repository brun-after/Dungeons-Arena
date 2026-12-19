import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, expect, it, vi } from 'vitest';

function aparelho() {
  const dados: Record<string, string> = {};
  Object.defineProperties(dados, {
    getItem: { value: (k: string) => dados[k] ?? null },
    setItem: { value: (k: string, v: string) => { dados[k] = v; } },
    removeItem: { value: (k: string) => { Reflect.deleteProperty(dados, k); } },
  });
  return dados;
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('migra skins, reenvia a alteração offline e mantém os perfis separados no segundo aparelho', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('window', new EventTarget());
  const nuvem = new Map<string, Map<string, string>>();
  let offline = false;
  async function entrar(dados: Record<string, string>, conta: string, iniciais: Record<string, string> = {}) {
    vi.clearAllTimers();
    vi.resetModules();
    vi.stubGlobal('localStorage', dados);
    const linhas = nuvem.get(conta) ?? new Map<string, string>();
    nuvem.set(conta, linhas);
    const cliente = {
      auth: { getSession: () => ({ data: { session: { user: { id: conta } } } }), onAuthStateChange: () => undefined },
      from: () => ({
        select: () => ({ eq: () => ({ abortSignal: () => ({ data: [...linhas].map(([chave, valor]) => ({ chave, valor })), error: offline }) }) }),
        upsert: (lote: { chave: string; valor: string }[]) => ({ abortSignal: () => {
          if (!offline) for (const linha of lote) linhas.set(linha.chave, linha.valor);
          return { error: offline };
        } }),
      }),
    };
    const perfil = await import('../../src/plataforma/perfil-da-conta');
    await perfil.conectarPerfil(cliente as unknown as SupabaseClient, iniciais);
    return perfil;
  }
  const a = aparelho(), b = aparelho();
  const primeiro = await entrar(a, 'bruxa', { 'config:skinsLiberadas': '["noite"]' });
  offline = true;
  primeiro.salvarOpcao('config:mudo', 'true');
  await vi.advanceTimersByTimeAsync(300);
  expect(nuvem.get('bruxa')?.has('config:mudo')).toBe(false);
  offline = false;
  await entrar(a, 'bruxa');
  const segundo = await entrar(b, 'bruxa', { 'config:skinsLiberadas': '["gelo"]' });
  expect(JSON.parse(segundo.lerOpcao('config:skinsLiberadas') ?? '[]')).toEqual(['noite', 'gelo']);
  expect(segundo.lerOpcao('config:mudo')).toBe('true');
  const outra = await entrar(b, 'outra');
  expect(outra.lerOpcao('config:mudo')).toBeNull();
  expect(outra.lerOpcao('config:skinsLiberadas')).toBeNull();
});
