-- D-231 (23/12/2026): limites no que uma conta logada grava direto pela chave pública. Nada é apagado nem alterado.

-- 1. As preferências tinham teto por linha (256 KB) e nenhum por conta: um laço enchia o banco do projeto. O jogo usa
--    dezenas de linhas (configurações, filtro de loot, pastas do Grimório, pontos do mapa).
create or replace function public.limitar_preferencias()
returns trigger language plpgsql set search_path = '' as $$
declare
  linhas bigint;
  bytes bigint;
begin
  select count(*), coalesce(sum(octet_length(p.valor)), 0) into linhas, bytes
    from public.preferencias_jogador p where p.conta = new.conta and p.chave <> new.chave;
  if linhas >= 2000 or bytes + octet_length(new.valor) > 16777216 then
    raise exception 'preferencias_no_limite';
  end if;
  return new;
end;
$$;

create trigger preferencias_no_limite
before insert or update on public.preferencias_jogador
for each row execute function public.limitar_preferencias();

-- 2. As primeiras descobertas aceitavam qualquer texto, em qualquer quantidade. Agora só o formato das entradas do
--    diário (progression/diario.ts, TIPOS_DE_ENTRADA; tests/unit/limites-da-conta.test.ts confere) e até 600 novas por
--    hora. Passado o limite, a resposta segue dizendo quem descobriu primeiro, sem registrar.
create index if not exists descobertas_por_conta on public.descobertas (user_id, criado_em);

create or replace function public.registrar_descoberta(p_entrada text)
returns table (nome text, criado_em timestamptz, minha boolean)
language plpgsql security definer set search_path = '' as $$
declare
  conta uuid := auth.uid();
begin
  if conta is null then raise exception 'sem_login'; end if;
  if p_entrada is null or char_length(p_entrada) > 80
    or p_entrada !~ '^(reacao|combo|ressonancia|sinergia|estilo|marco|fusao|item|conjunto|buff|missao|origem|evento|criatura):[a-z0-9][a-z0-9_:@-]*$' then
    raise exception 'entrada_invalida';
  end if;
  if (select count(*) from public.descobertas d where d.user_id = conta and d.criado_em > now() - interval '1 hour') < 600 then
    insert into public.descobertas (entrada, user_id, nome)
      values (p_entrada, conta, 'Explorador')
      on conflict (entrada) do nothing;
  end if;
  return query select d.nome, d.criado_em, d.user_id = conta
    from public.descobertas d where d.entrada = p_entrada;
end;
$$;
revoke all on function public.registrar_descoberta(text) from public;
grant execute on function public.registrar_descoberta(text) to authenticated;
