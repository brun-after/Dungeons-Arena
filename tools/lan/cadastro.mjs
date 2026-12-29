// Preparação administrativa local. Nunca inclui o endereço de e-mail no SQL nem nas saídas.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync,writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
const publica=JSON.parse(execFileSync('pwsh.exe',['-NoProfile','-File','tools/lan/tpm.ps1','conferir'],{encoding:'utf8',windowsHide:true}));
if (publica.kty!=='RSA' || !/^[\w-]{342}$/.test(publica.n) || publica.e!=='AQAB') throw new Error('Chave inválida.');
const linha=createInterface({input:process.stdin,output:process.stdout,terminal:false});
const conta=(await linha.question('Conta Google do anfitrião: ')).trim().toLowerCase();
linha.close();
if(!/^[^@\s]+@[^@\s]+$/.test(conta)) throw new Error('Conta inválida.');
const hash=createHash('sha256').update(conta).digest('hex');
const jwk=JSON.stringify({kty:'RSA',n:publica.n,e:publica.e});
mkdirSync('dados/lan',{recursive:true});
writeFileSync('dados/lan/cadastro.sql',`-- Usar apenas após publicar o servidor Web com reserva de slot.
do $$
declare titular uuid;
begin
  select id into strict titular from auth.users u where
    encode(sha256(convert_to(lower(trim(u.email)),'UTF8')),'hex')='${hash}'
    and u.email_confirmed_at is not null and u.deleted_at is null
    and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='google');
  insert into dungeon_lan.pc(dono,publica,habilitado) values(titular,'${jwk}'::jsonb,true);
end $$;
`,{flag:'wx'});
console.log('Cadastro administrativo gerado em dados/lan/cadastro.sql.');
