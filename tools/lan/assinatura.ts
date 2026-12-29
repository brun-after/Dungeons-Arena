import { spawn } from 'node:child_process';
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export function assinarNoPC(desafio: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const caminho = fileURLToPath(new URL('tpm.ps1', import.meta.url));
    const proc = spawn('pwsh.exe', ['-NoProfile','-NonInteractive','-File',caminho,'assinar'], { windowsHide: true, timeout: 15000 });
    let saida = '';
    proc.stdout.on('data', (b: Buffer) => { saida += b.toString(); });
    proc.on('error', reject);
    proc.on('close', code => {
      if (code === 0 && /^[A-Za-z0-9+/]+=*$/.test(saida.trim())) resolve(saida.trim());
      else reject(new Error('Falha na assinatura do TPM. Confira npm run lan:preparar.'));
    });
    proc.stdin.end(desafio + '\n');
  });
}

export function criarSessao(assinar = assinarNoPC) {
  const sala = randomUUID();
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const chave = publicKey.export({ format: 'jwk' });
  return {
    sala,
    async envelope(acao: string, dados: Record<string, unknown> = {}) {
      const abrir = acao === 'abrir';
      const corpo = JSON.stringify({ ...dados, acao, sala, ms: Date.now(), nonce: randomUUID(), ...(abrir && { chave }) });
      const desafio = 'Dungeon-LAN/1:' + createHash('sha256').update(corpo).digest('base64url');
      const assinatura = abrir ? await assinar(desafio) :
        sign('sha256', Buffer.from(desafio), { key: privateKey, dsaEncoding:'ieee-p1363' }).toString('base64');
      return { corpo, assinatura };
    },
  };
}
