import { criarSessao } from './assinatura';
import { operacoesVm } from '../../supabase/functions/mundo-lan/protocolo';
import { versaoDoConteudo } from '../../src/arena/protocolo';
export type Dados = Record<string, unknown>;
export type Pedir = (acao: string, dados?: Dados) => Promise<Dados>;
export function nuvemLan(url: string) {
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) throw new Error('Defina SUPABASE_URL no arquivo .env.lan.');
  const sessao = criarSessao();
  const conteudo = versaoDoConteudo();
  const pedir: Pedir = async (acao, dados) => {
    const vm=operacoesVm.includes(acao);
    const envelope = await sessao.envelope(acao, vm || acao === 'abrir' ? { ...dados,conteudo } : dados);
    const r = await fetch(vm?'https://dungeons-bruno.duckdns.org/mundo/lan':url + '/functions/v1/mundo-lan', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(envelope),
      signal: AbortSignal.timeout(10000), redirect:'error',
    });
    const resultado = await r.json() as Dados;
    if (!r.ok) throw new Error(typeof resultado.motivo === 'string' ? resultado.motivo : 'indisponivel');
    return resultado;
  };
  return { sala: sessao.sala, pedir };
}
