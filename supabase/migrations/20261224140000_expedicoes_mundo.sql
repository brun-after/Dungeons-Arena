-- Lista de presença e votos só podem ser lidos pelo servidor do Mundo.
create table public.expedicoes_mundo (
  id uuid primary key,
  livro jsonb not null
);
alter table public.expedicoes_mundo enable row level security;
revoke all on public.expedicoes_mundo from public, anon, authenticated;
grant select, insert, update on public.expedicoes_mundo to service_role;
