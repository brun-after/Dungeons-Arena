// A leitura do corpo dos pedidos HTTP com teto (23/12/2026, D-231). `req.text()` junta tudo na memória antes de alguém
// olhar o tamanho: sem `content-length` (ou com um falso), 60 MB passavam pela conferência de 64 KB e derrubavam a VM.
// Aqui a leitura para no primeiro pedaço que passa do teto.

/** O texto do corpo, ou null se ele passa de `maxBytes` (o resto nem é lido). */
export async function lerCorpo(req: Request, maxBytes: number): Promise<string | null> {
  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) return null;
  if (!req.body) return '';
  const leitor = req.body.getReader() as ReadableStreamDefaultReader<Uint8Array>;
  const pedacos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await leitor.cancel().catch(() => undefined);
      return null;
    }
    pedacos.push(value);
  }
  return Buffer.concat(pedacos).toString('utf8');
}
