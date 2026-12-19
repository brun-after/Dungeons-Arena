create table public.preferencias_jogador (
  conta uuid not null references auth.users(id) on delete cascade,
  chave text not null check (length(chave) between 1 and 512),
  valor text not null check (octet_length(valor) <= 262144),
  primary key (conta, chave)
);
alter table public.preferencias_jogador enable row level security;
revoke all on public.preferencias_jogador from public, anon;
grant select, insert, update on public.preferencias_jogador to authenticated;
create policy preferencias_da_propria_conta on public.preferencias_jogador
  for all to authenticated using (conta = (select auth.uid())) with check (conta = (select auth.uid()));
