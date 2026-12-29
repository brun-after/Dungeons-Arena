import { existsSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { iniciarServidor } from '../../server/servidor';
import { reinoDoMundo } from '../../server/coordenador-mundo';
import { conteudoOficial } from '../../src/core/conteudo';
import { nuvemLan } from './nuvem';
import { PersistenciaLan } from './persistencia';
import { iniciarPonte } from './ponte';

if (existsSync('.env.lan')) process.loadEnvFile('.env.lan');
if (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Não use credenciais administrativas na LAN.');
delete process.env.MUNDO_HORA_MIN;
const { sala, pedir } = nuvemLan(process.env.SUPABASE_URL ?? '');
await pedir('abrir');
const lan = new PersistenciaLan(pedir, reinoDoMundo(conteudoOficial()));
const servidor = await iniciarServidor({ porta:0, regiao:'privado', aquecerMundo:true, lan, dirDados:'dados/lan/' + sala });
const controle = new AbortController();
for (const sinal of ['SIGINT','SIGTERM'] as const) process.on(sinal,() => { controle.abort(); });
try {
  const ponte = await iniciarPonte(pedir,lan,servidor.porta,servidor.aguardarGravacao);
  try {
    let renovada = Date.now(), ultimo = Date.now(), aberto = false;
    while (!controle.signal.aborted) {
      try {
        if (Date.now() - renovada > 90000) {
          await pedir('abrir');
          renovada = Date.now();
        }
        await ponte.pulso();
        ultimo = Date.now();
        if (!aberto && (await fetch('http://127.0.0.1:' + String(servidor.porta) + '/saude/mundo')).ok) {
          aberto = true;
          console.log('Abra primeiro com sua conta e depois compartilhe com o grupo da casa.');
          console.log('https://brun-after.github.io/Dungeons-Arena/?jogo=mundo&lan=' + sala);
        }
      } catch (erro) {
        console.warn('Não foi possível renovar a autorização do Mundo privado.');
        if (Date.now() - ultimo > 35000 || (erro instanceof Error && ['recusado','expirou'].includes(erro.message))) throw erro;
      }
      await esperar(2000);
    }
  } finally { await ponte.encerrar(); }
} finally { await servidor.encerrar(); }
