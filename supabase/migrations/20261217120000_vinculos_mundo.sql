-- 17/12/2026. Os vínculos são do personagem. Somente o servidor lê e escreve.
create table public.vinculos_mundo (
  id uuid primary key,
  dados jsonb not null check (dados->>'tipo' in ('amizade', 'guilda') and dados->>'id' = id::text)
);
alter table public.vinculos_mundo enable row level security;
revoke all on public.vinculos_mundo from public, anon, authenticated;
grant select, insert, update, delete on public.vinculos_mundo to service_role;
create unique index vinculos_nome_guilda on public.vinculos_mundo (lower(dados->>'nome'))
  where dados->>'tipo' = 'guilda';

-- Entrar em uma guilda descarta os outros convites na mesma transação.
create function public.gravar_vinculos_mundo(gravar jsonb, excluir uuid[])
returns void language sql security invoker set search_path = '' as $$
  delete from public.vinculos_mundo where id = any(excluir);
  insert into public.vinculos_mundo (id, dados)
    select (item->>'id')::uuid, item from jsonb_array_elements(gravar) as item
    on conflict (id) do update set dados = excluded.dados;
$$;
revoke all on function public.gravar_vinculos_mundo(jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.gravar_vinculos_mundo(jsonb, uuid[]) to service_role;

-- Caso a exclusão da ficha falhe, a liderança e as amizades também ficam intactas.
create function public.excluir_personagem_mundo(conta uuid, posicao integer, gravar jsonb, excluir uuid[])
returns void language sql security invoker set search_path = '' as $$
  delete from public.personagens_mundo where user_id = conta and slot = posicao;
  select public.gravar_vinculos_mundo(gravar, excluir);
$$;
revoke all on function public.excluir_personagem_mundo(uuid, integer, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.excluir_personagem_mundo(uuid, integer, jsonb, uuid[]) to service_role;
