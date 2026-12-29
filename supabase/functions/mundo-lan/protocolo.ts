type Dados = Record<string, unknown>;
interface Servicos {
  usuario(token: string): Promise<string>;
  rpc(args: Dados): Promise<Dados>;
}
const navegador = ['aprovar','listar','oferecer','resposta'];
const anfitriao = ['abrir','pulso','responder','sair'];
export const operacoesVm = ['entrar','integrar','livro','quadro'];
const headers = {
  'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type',
  'access-control-allow-methods': 'POST,OPTIONS', 'cache-control': 'no-store',
};
function bytes(s: string) {
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
export async function atender(req: Request, servicos: Servicos, vm=false): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  try {
    const limite=vm?6000000:1500000;
    if (req.method !== 'POST' || Number(req.headers.get('content-length')) > limite) throw new Error('pedido');
    const texto = await req.text();
    if (texto.length > limite) throw new Error('pedido');
    const envelope = JSON.parse(texto) as Dados;
    const { corpo, assinatura } = envelope;
    const args: Dados = {};
    if (typeof corpo === 'string' && typeof assinatura === 'string') {
      const p = JSON.parse(corpo) as Dados;
      if (typeof p.acao !== 'string' || !(vm?operacoesVm:anfitriao).includes(p.acao) || typeof p.sala !== 'string') throw new Error('pedido');
      const { pin, chave } = await servicos.rpc({ p: { acao: 'config', sala: p.sala } });
      const abrir = p.acao === 'abrir';
      const algoritmo = abrir ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : { name: 'ECDSA', namedCurve:'P-256', hash:'SHA-256' };
      const publica = await crypto.subtle.importKey('jwk', (abrir ? pin : chave) as JsonWebKey, algoritmo, false, ['verify']);
      const cod = new TextEncoder();
      const hash = await crypto.subtle.digest('SHA-256', cod.encode(corpo));
      const desafio = 'Dungeon-LAN/1:' + btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
      if (!await crypto.subtle.verify(algoritmo, publica, bytes(assinatura), cod.encode(desafio))) throw new Error('assinatura');
      Object.assign(args, { p, pin, efemera: chave });
    } else {
      if (vm) throw new Error('pedido');
      const token = req.headers.get('authorization');
      if (!token?.startsWith('Bearer ') || typeof envelope.acao !== 'string' || !navegador.includes(envelope.acao)) throw new Error('login');
      const usuario = await servicos.usuario(token);
      if (!usuario) throw new Error('login');
      Object.assign(args, { usuario, p: envelope });
    }
    return Response.json(await servicos.rpc(args), { headers });
  } catch (erro) {
    const motivo = erro instanceof Error && ['expirou','cheia','versao','ja_jogando','expedicao','login','ficha','revisao'].includes(erro.message)
      ? erro.message : 'recusado';
    return Response.json({ motivo }, { status: 403, headers });
  }
}
