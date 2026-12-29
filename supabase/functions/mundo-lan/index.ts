// A função recebe dois tipos de prova separados. O cliente nunca escolhe usuario, pin ou efemera.
import { atender } from './protocolo.ts';
const runtime = (globalThis as unknown as {
  Deno: { env: { get(k: string): string }; serve(fn: (r: Request) => Promise<Response>): void };
}).Deno;
const url = runtime.env.get('SUPABASE_URL');
const chave = runtime.env.get('SUPABASE_SERVICE_ROLE_KEY');
runtime.serve(req => atender(req, {
  async usuario(token) {
    const r = await fetch(url + '/auth/v1/user', { headers: { apikey: chave, authorization: token } });
    if (!r.ok) throw new Error('login');
    const u = await r.json() as { id?: string; email_confirmed_at?: string; identities?: {provider: string}[] };
    if (!u.id || !u.email_confirmed_at || !u.identities?.some(i => i.provider === 'google')) throw new Error('login');
    return u.id;
  },
  async rpc(args) {
    const r = await fetch(url + '/rest/v1/rpc/mundo_lan', {
      method: 'POST', headers: { apikey: chave, authorization: 'Bearer ' + chave, 'content-type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!r.ok) {
      const e = await r.json() as {message?: string};
      throw new Error(e.message ?? 'recusado');
    }
    return await r.json() as Record<string, unknown>;
  },
}));
