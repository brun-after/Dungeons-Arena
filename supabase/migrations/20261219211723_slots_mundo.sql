-- O benefício pertence à conta, inclusive quando ela ainda não tem personagens.
-- Sem registro, valem os cinco espaços gratuitos. O cliente não atribui espaços.
create table public.slots_mundo (
  user_id uuid primary key references auth.users(id) on delete cascade,
  limite smallint not null check (limite between 6 and 10)
);
alter table public.slots_mundo enable row level security;
revoke all on public.slots_mundo from public, anon, authenticated;
grant select on public.slots_mundo to service_role;

insert into public.slots_mundo (user_id, limite)
select id, 10 from auth.users
where created_at <= timestamptz '2026-12-19 18:17:23-03'
  and deleted_at is null and not is_anonymous;

alter table public.personagens_mundo
  drop constraint personagens_mundo_slot_check,
  add constraint personagens_mundo_slot_check check (slot between 1 and 10);

-- A chave de serviço ignora RLS. Confira também a conta nas gravações de slots extras.
create function public.conferir_slot_mundo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.slots_mundo where user_id = new.user_id and limite >= new.slot) then
    raise exception 'slot_invalido' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger conferir_slot_mundo
  before insert or update of user_id, slot on public.personagens_mundo
  for each row when (new.slot > 5) execute function public.conferir_slot_mundo();
