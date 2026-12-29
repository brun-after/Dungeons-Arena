-- O schema não é exposto pelo PostgREST. Somente a função de serviço tem acesso.
create schema if not exists dungeon_lan;
revoke all on schema dungeon_lan from public, authenticated, anon;
create table dungeon_lan.pc (
  unico boolean primary key default true check (unico),
  dono uuid not null references auth.users(id) on delete cascade,
  publica jsonb not null check (publica->>'kty' = 'RSA'),
  habilitado boolean not null default false
);
create table dungeon_lan.sessao (
  id uuid primary key, chave jsonb not null, publica jsonb not null, dono uuid not null,
  conteudo text not null, aprovada boolean not null default false,
  criada timestamptz default now(), ate timestamptz not null
);
create table dungeon_lan.usados (id uuid primary key, criado timestamptz default now());
create table dungeon_lan.convite (
  id uuid primary key, sala uuid not null references dungeon_lan.sessao(id) on delete cascade,
  conta uuid not null, slot int not null, criado timestamptz default now(),
  oferta text, resposta text, unique(sala,conta)
);
create table dungeon_lan.reserva (
  conta uuid not null, slot int not null, origem uuid not null, lan boolean not null,
  ate timestamptz not null, inicio timestamptz default now(), revisao int not null default 0,
  primary key(conta,slot)
);
create table dungeon_lan.historico (
  id uuid primary key, conta uuid not null, slot int not null, inicio timestamptz default now(),
  anterior jsonb not null, ultimo timestamptz, revisao int default 0,
  credito bigint not null default 0
);
create table dungeon_lan.recibo (
  id uuid primary key, origem uuid not null, assinatura bytea not null,
  resultado jsonb not null, criado timestamptz default now()
);
create index on dungeon_lan.recibo(criado);
create index on dungeon_lan.reserva(origem);

-- Uma expedição não pode avançar em duas simulações ao mesmo tempo.
create function dungeon_lan.verificar_sino(livro_id text, origem_atual uuid) returns void
language plpgsql set search_path=dungeon_lan,pg_catalog as $$
begin
  if livro_id is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(livro_id,1));
  if exists(select 1 from reserva r join public.personagens_mundo f on f.user_id=r.conta and f.slot=r.slot
     left join convite c on c.id=r.origem
     where r.ate>now() and coalesce(c.sala,r.origem)<>origem_atual
       and f.ficha#>>'{sino,expedicao}'=livro_id) then raise exception 'expedicao'; end if;
end $$;

-- As duas origens usam a mesma trava, inclusive quando ainda não existe a linha.
create function dungeon_lan.travar(u uuid, s int) returns void language sql set search_path='' as $$
  select pg_advisory_xact_lock(hashtextextended(u::text || '#' || s::text, 0))
$$;
create function public.acampamentos_web() returns setof public.personagens_mundo
language sql stable security definer set search_path=dungeon_lan,pg_catalog as $$
  select f.* from public.personagens_mundo f
    where (f.ficha->'acampamento' is not null or f.ficha#>'{acampamentos,0}' is not null)
      and not exists(select 1 from reserva r where r.conta=f.user_id and r.slot=f.slot and r.lan and r.ate>now())
$$;
revoke all on function public.acampamentos_web() from public,anon,authenticated;
grant execute on function public.acampamentos_web() to service_role;

create function public.mundo_web(acao text, processo uuid, jogador uuid default null, posicao int default null,
  dados jsonb default null, resumo_novo jsonb default null) returns boolean
language plpgsql security definer set search_path = dungeon_lan, pg_catalog as $$
declare r reserva;
begin
  if acao = 'pulso' then
    delete from recibo where criado<now()-interval '14 days';
    update reserva set ate=now()+interval '2 minutes'
      where origem=processo and not lan and ate>now();
    return true;
  end if;
  perform travar(jogador,posicao);
  select * into r from reserva where conta=jogador and slot=posicao for update;
  if acao='sair' then
    delete from reserva where conta=jogador and slot=posicao and origem=processo and not lan;
    return true;
  end if;
  if r.ate>now() and (r.lan or r.origem<>processo) then return false; end if;
  if acao='entrar' then
    perform verificar_sino((select ficha#>>'{sino,expedicao}' from public.personagens_mundo
      where user_id=jogador and slot=posicao),processo);
    insert into reserva(conta,slot,origem,lan,ate) values(jogador,posicao,processo,false,now()+interval '2 minutes')
    on conflict(conta,slot) do update set origem=excluded.origem,lan=false,ate=excluded.ate,inicio=now();
    return true;
  end if;
  if acao='conferir' then return coalesce(r.origem=processo and not r.lan and r.ate>now(),false); end if;
  if acao='salvar' and (r.origem is distinct from processo or r.lan or r.ate<=now()) then return false; end if;
  if acao in ('salvar','externo') then
    -- Para edição fora de uma sessão, só atualiza a versão efetivamente lida.
    if acao='externo' and not exists(select 1 from public.personagens_mundo
      where user_id=jogador and slot=posicao and atualizado_em=(dados->>'lida')::timestamptz) then return false; end if;
    insert into public.personagens_mundo(user_id,slot,ficha,resumo,vila_salva,atualizado_em)
    values(jogador,posicao,dados->'ficha',resumo_novo,dados#>>'{ficha,vilaSalva}',clock_timestamp())
    on conflict(user_id,slot) do update set ficha=excluded.ficha,resumo=excluded.resumo,
      vila_salva=excluded.vila_salva,atualizado_em=excluded.atualizado_em;
    return true;
  end if;
  return false;
end $$;

-- A VM não pode editar nem excluir uma ficha em uso na LAN, mesmo pelo caminho legado.
create function dungeon_lan.proteger() returns trigger language plpgsql security definer
set search_path=dungeon_lan,pg_catalog as $$
declare u uuid:=coalesce(new.user_id,old.user_id); s int:=coalesce(new.slot,old.slot);
begin
  perform travar(u,s);
  if exists(select 1 from reserva where conta=u and slot=s and lan and ate>now()
    and origem::text is distinct from current_setting('dungeon.lan',true)) then
    raise exception 'ja_jogando';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger bloquear_web_na_lan before insert or update or delete on public.personagens_mundo
for each row execute function dungeon_lan.proteger();

-- Limites cumulativos sobre a ficha de entrada, não uma folga nova a cada checkpoint.
create function dungeon_lan.medidas(f jsonb) returns table(nivel int,xp bigint,ouro bigint,itens bigint)
language sql immutable set search_path=pg_catalog as $$
  select (f#>>'{personagem,nivel}')::int,
    (f#>>'{personagem,xp}')::bigint + coalesce((select sum(round(round(10*(1+.25*i)*(3+6.25*i))*1.5))
      from generate_series(0,least(100,(f#>>'{personagem,nivel}')::int)-2) i),0)::bigint,
    (f#>>'{personagem,bolsa,ouro}')::bigint+(f#>>'{banco,ouro}')::bigint+
      coalesce((select sum(coalesce((a#>>'{caixa,ouro}')::bigint,0)+coalesce((a#>>'{compartilhado,bau,ouro}')::bigint,0))
        from jsonb_array_elements(jsonb_build_array(f->'acampamento')||coalesce(f->'acampamentos','[]')) a),0)::bigint,
    coalesce((select sum((t->>'qtd')::bigint) from jsonb_array_elements(
      (f#>'{personagem,bolsa,mochila}') || (f#>'{banco,itens}') ||
      (select coalesce(jsonb_agg(value),'[]'::jsonb) from jsonb_each(f#>'{personagem,bolsa,equipamento}') where value<>'null'::jsonb)
    ) t),0)::bigint
$$;

create function public.mundo_lan(p jsonb, usuario uuid default null, pin jsonb default null, efemera jsonb default null)
returns jsonb language plpgsql security definer set search_path=dungeon_lan,pg_catalog as $$
declare
  a text:=p->>'acao'; sid uuid:=(p->>'sala')::uuid; cid uuid:=(p->>'id')::uuid;
  pc_atual pc; partida sessao; c convite; r reserva; f jsonb; antes jsonb; b jsonb; s int; n int;
  base record; nova record; minutos numeric;
begin
  select * into pc_atual from pc where habilitado for share;
  if not found then raise exception 'indisponivel'; end if;
  select * into partida from sessao where id=sid;
  if a='config' then return jsonb_build_object('pin',pc_atual.publica,'chave',partida.chave); end if;
  if usuario is null then
    if pin is distinct from pc_atual.publica or abs(extract(epoch from clock_timestamp())*1000-(p->>'ms')::bigint)>45000
       or p->>'ms' is null then raise exception 'negado'; end if;
    if a<>'abrir' and efemera is distinct from partida.chave then raise exception 'negado'; end if;
    insert into usados(id) values ((p->>'nonce')::uuid);
    if a='abrir' then
      delete from usados where criado < now()-interval '3 minutes';
      delete from sessao where ate < now()-interval '3 minutes';
      delete from historico where inicio < now()-interval '14 days';
      delete from recibo where criado < now()-interval '14 days';
      insert into sessao(id,chave,publica,dono,conteudo,ate)
        values(sid,p->'chave',pin,pc_atual.dono,p->>'conteudo',now()+interval '3 minutes')
        on conflict(id) do update set ate=excluded.ate where sessao.chave=excluded.chave
          and sessao.dono=excluded.dono and sessao.publica=excluded.publica and sessao.ate>now()
          and sessao.criada>now()-interval '12 hours';
      if not found then raise exception 'expirou'; end if;
      return '{}'::jsonb;
    end if;
  elsif a not in ('aprovar','listar','oferecer','resposta') then raise exception 'negado';
  end if;
  if partida.ate is null or partida.ate<=now() or partida.dono<>pc_atual.dono
    or partida.publica<>pc_atual.publica then raise exception 'expirou'; end if;
  if usuario is not null and partida.conteudo is distinct from p->>'conteudo' then raise exception 'versao'; end if;
  if a='aprovar' and usuario=pc_atual.dono then
    update sessao set aprovada=true where id=sid;
    return '{}'::jsonb;
  end if;
  if a='listar' and not partida.aprovada then
    return jsonb_build_object('autorizar',usuario=pc_atual.dono,'esperar',true);
  end if;
  if a='pulso' then
    delete from convite where sala=sid and criado<now()-interval '90 seconds'
      and not exists(select 1 from reserva where origem=convite.id and ate>now());
    update reserva set ate=now()+interval '90 seconds' where lan and ate>now() and origem in
      (select id from convite where sala=sid and id in (select value::uuid from jsonb_array_elements_text(p->'ativos')));
    return jsonb_build_object('ofertas',coalesce((select jsonb_agg(jsonb_build_object('id',id,'oferta',oferta))
      from convite where sala=sid and resposta is null),'[]'::jsonb));
  end if;
  if not partida.aprovada then raise exception 'aguarde'; end if;
  if a='listar' then
    return jsonb_build_object('personagens',coalesce((select jsonb_agg(resumo || jsonb_build_object('slot',slot) order by slot)
      from public.personagens_mundo where user_id=usuario and slot<=coalesce((select limite from public.slots_mundo where user_id=usuario),5)),'[]'::jsonb));
  end if;
  if a='oferecer' then
    s:=(p->>'slot')::int;
    perform 1 from sessao where id=sid for update;
    if not exists(select 1 from public.personagens_mundo where user_id=usuario and slot=s
       and slot<=coalesce((select limite from public.slots_mundo where user_id=usuario),5))
       or length(p->>'oferta') not between 1 and 16384 then raise exception 'slot'; end if;
    delete from convite where sala=sid and conta=usuario and not exists(
      select 1 from reserva where origem=convite.id and ate>now());
    if (select count(*) from convite where sala=sid)>=10 then raise exception 'cheia'; end if;
    cid:=gen_random_uuid();
    insert into convite(id,sala,conta,slot,oferta) values(cid,sid,usuario,s,p->>'oferta');
    return jsonb_build_object('id',cid);
  end if;
  if a='integrar' and usuario is null then
    if partida.conteudo is distinct from p->>'conteudo' then raise exception 'versao'; end if;
    return public.mundo_lote(sid,true,p->'lote');
  end if;
  select * into c from convite where id=cid and sala=sid for update;
  if not found then raise exception 'invalido'; end if;
  if a='resposta' and c.conta=usuario then return jsonb_build_object('resposta',c.resposta); end if;
  if usuario is not null then raise exception 'negado'; end if;
  if a='responder' and c.resposta is null then
    update convite set resposta=p->>'resposta',oferta=null where id=cid;
    return '{}'::jsonb;
  end if;
  perform travar(c.conta,c.slot);
  select * into r from reserva where conta=c.conta and slot=c.slot for update;
  if a='sair' then
    delete from reserva where origem=cid and lan;
    delete from convite where id=cid;
    return '{}'::jsonb;
  end if;
  select ficha into antes from public.personagens_mundo where user_id=c.conta and slot=c.slot for update;
  if not found then raise exception 'sem_personagem'; end if;
  if a='entrar' and c.criado>now()-interval '90 seconds' then
    if r.ate>now() then raise exception 'ja_jogando'; end if;
    perform verificar_sino(antes#>>'{sino,expedicao}',sid);
    insert into reserva(conta,slot,origem,lan,ate) values(c.conta,c.slot,cid,true,now()+interval '90 seconds')
      on conflict(conta,slot) do update set origem=cid,lan=true,ate=excluded.ate,inicio=now(),revisao=0;
    insert into historico(id,conta,slot,anterior) values(cid,c.conta,c.slot,antes);
    return jsonb_build_object('ficha',antes,'conta',c.conta,'slot',c.slot);
  end if;
  if r.origem is distinct from cid or not r.lan or r.ate<=now() then raise exception 'expirou'; end if;
  if a='quadro' then return jsonb_build_object('quem',c.conta::text||'#'||c.slot); end if;
  if a='livro' then
    if antes#>>'{sino,expedicao}' is distinct from p->>'livro' then raise exception 'expedicao'; end if;
    return jsonb_build_object('livro',(select livro from public.expedicoes_mundo where id=(p->>'livro')::uuid));
  end if;
  if a<>'salvar' or current_setting('dungeon.lote',true) is distinct from sid::text then raise exception 'negado'; end if;
  n:=(p->>'revisao')::int;
  if n is distinct from r.revisao+1 then raise exception 'revisao'; end if;
  f:=p->'ficha'; b:=f#>'{personagem,bolsa}';
  -- Só a VM pode confirmar o lote. Identidade e prêmio permanente não podem retroceder.
  if antes#>>'{sino,premio}'='true' and f#>>'{sino,premio}' is distinct from 'true' then raise exception 'expedicao'; end if;
  perform verificar_sino(f#>>'{sino,expedicao}',sid);
  if (f#>>'{personagem,bolsa,personagemId}'=antes#>>'{personagem,bolsa,personagemId}'
    and b->>'classeId'=antes#>>'{personagem,bolsa,classeId}' and f#>>'{personagem,nome}'=antes#>>'{personagem,nome}'
    and (f->>'versao')::int=5 and (f#>>'{personagem,nivel}')::int between 1 and 100
    and (f#>>'{personagem,xp}')::bigint>=0 and (b->>'ouro')::bigint>=0 and (f#>>'{banco,ouro}')::bigint>=0
    and jsonb_array_length(b->'mochila')<=500 and jsonb_array_length(f#>'{banco,itens}')<=500
    and length(f->>'vilaSalva') between 1 and 128) is not true then raise exception 'ficha'; end if;
  if exists(select 1 from jsonb_array_elements((b->'mochila') || (f#>'{banco,itens}')) t
    where (length(t->>'itemId')>0 and (t->>'qtd')::int>0 and length(t->>'invId')>0) is not true) then raise exception 'item'; end if;
  select * into base from medidas((select anterior from historico where id=cid));
  select * into nova from medidas(f);
  minutos:=extract(epoch from now()-r.inicio)/60;
  if (nova.nivel-base.nivel<=5+minutos*2
    and nova.xp-base.xp<=(5000+10000*minutos)*(1+0.25*(nova.nivel-1))
    and nova.ouro-base.ouro<=20000+5000*minutos+(select credito from historico where id=cid)
    and nova.itens-base.itens<=1000+500*minutos) is not true
    then raise exception 'ficha'; end if;
  perform set_config('dungeon.lan',cid::text,true);
  update public.personagens_mundo set ficha=f,vila_salva=f->>'vilaSalva',atualizado_em=clock_timestamp(),
    resumo=jsonb_build_object('nome',f#>>'{personagem,nome}','nivel',f#>'{personagem,nivel}',
      'classeId',b->>'classeId','slot',c.slot,'vilaSalva',f->>'vilaSalva')
    where user_id=c.conta and slot=c.slot;
  update reserva set revisao=n where origem=cid;
  update historico set ultimo=now(),revisao=n where id=cid;
  return jsonb_build_object('revisao',n);
end $$;

revoke all on function public.mundo_lan(jsonb,uuid,jsonb,jsonb),public.mundo_web(text,uuid,uuid,int,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.mundo_lan(jsonb,uuid,jsonb,jsonb),public.mundo_web(text,uuid,uuid,int,jsonb,jsonb) to service_role;

-- A reserva já foi debitada pela simulação. O anúncio e a contrapartida no banco
-- pertencem ao mesmo commit da ficha. Se a sala vive, ela entrega em mãos e o
-- próximo snapshot substitui o depósito de recuperação.
create function dungeon_lan.negociar(quem text, pedido jsonb, regras jsonb) returns jsonb
language plpgsql set search_path=dungeon_lan,pg_catalog as $$
declare
  ac jsonb:=pedido->'acao'; op text:=ac->>'op'; preco int:=(ac->>'preco')::int;
  item jsonb:=pedido#>'{reserva,item}'; ouro int:=(pedido#>>'{reserva,ouro}')::int;
  anuncio public.mercado_mundo; itens jsonb:='[]'; banco bigint:=0; volta int:=0; motivo text;
  alvo uuid:=case when ac->>'id' ~ '^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$' then (ac->>'id')::uuid end;
begin
  if op='anunciar' then
    if (preco between 1 and (regras->>'precoMax')::int and
        ouro=greatest(1,ceil(preco*(regras->>'taxaAnuncioPct')::numeric/100))
        and (item->>'qtd')::int=(ac->>'qtd')::int and (item->>'qtd')::int>0
        and item->>'invId'=ac->>'invId' and item->>'ref' is distinct from 'resgate_dungeon') is not true
      then raise exception 'ficha'; end if;
    if (select count(*) from public.mercado_mundo where vendedor=quem and estado='aberto' and expira_em>now())
       >=(regras->>'anunciosPorPersonagem')::int then
      motivo:='mercado_cheio'; itens:=jsonb_build_array(item); volta:=ouro;
    else
      insert into public.mercado_mundo(id,vendedor,vendedor_nome,item,preco,liquido,expira_em,estado)
        values(gen_random_uuid(),quem,pedido->>'nome',item,preco,
          preco-floor(preco*(regras->>'taxaVendaPct')::numeric/100),
          now()+make_interval(hours=>(regras->>'duracaoH')::int),'aberto');
    end if;
  elsif op='comprar' then
    if (ouro=preco and preco>0) is not true then raise exception 'ficha'; end if;
    update public.mercado_mundo m set estado='vendido',comprador=quem
      where id=alvo and m.preco=ouro and vendedor<>quem and estado='aberto' and expira_em>now()
      returning * into anuncio;
    if found then itens:=jsonb_build_array(anuncio.item);
    else motivo:='anuncio_indisponivel'; volta:=ouro; end if;
  elsif op='cancelar' then
    update public.mercado_mundo set estado='recebido' where id=alvo and vendedor=quem and estado='aberto'
      returning * into anuncio;
    if found then itens:=jsonb_build_array(anuncio.item); else motivo:='anuncio_indisponivel'; end if;
  elsif op='receber' then
    for anuncio in select * from public.mercado_mundo where vendedor=quem and
      (estado in ('vendido','cancelado') or (estado='aberto' and expira_em<=now())) order by id for update loop
      update public.mercado_mundo set estado='recebido' where id=anuncio.id;
      if anuncio.estado='vendido' then banco:=banco+anuncio.liquido;
      else itens:=itens||jsonb_build_array(anuncio.item); end if;
    end loop;
  else raise exception 'negado'; end if;
  return jsonb_build_object('identidade',quem,'itens',itens,'ouro',volta,'ouroNoBanco',banco,'motivo',motivo);
end $$;

create function public.mundo_lote(processo uuid, local_lan boolean, lote jsonb) returns jsonb
language plpgsql security definer set search_path=dungeon_lan,pg_catalog as $$
declare
  chave uuid:=(lote->>'id')::uuid; resumo bytea:=sha256(convert_to(lote::text,'UTF8'));
  antigo recibo; x jsonb; u uuid; pos int; cid uuid; quem text; f jsonb; item jsonb; banco jsonb;
  vistos text[]:='{}'; livros uuid[]:='{}'; livro_id uuid; anterior jsonb;
  pedido jsonb; entrega jsonb; entregas jsonb:='[]'; resultado jsonb; partida sessao;
begin
  perform pg_advisory_xact_lock(hashtextextended(chave::text,2));
  select * into antigo from recibo where id=chave;
  if found then
    if antigo.origem<>processo or antigo.assinatura<>resumo then raise exception 'revisao'; end if;
    return antigo.resultado;
  end if;
  if local_lan then
    select * into strict partida from sessao where id=processo and aprovada and ate>now();
    perform set_config('dungeon.lote',processo::text,true);
  end if;
  for x in select value from jsonb_array_elements(lote->'fichas') order by value->>'identidade' loop
    quem:=x->>'identidade'; u:=split_part(quem,'#',1)::uuid; pos:=split_part(quem,'#',2)::int;
    if quem=any(vistos) or quem is distinct from u::text||'#'||pos then raise exception 'ficha'; end if;
    vistos:=array_append(vistos,quem);
    f:=x->'ficha';
    if local_lan then
      select id into strict cid from convite where id=(x->>'id')::uuid and sala=processo and conta=u and slot=pos;
      -- Ouro transferido em troca conferida pela VM não é ouro gerado no combate.
      update historico set credito=credito+coalesce((select sum(case when t#>>'{ids,0}'=quem then
         (t#>>'{troca,b,ouro}')::bigint-(t#>>'{troca,a,ouro}')::bigint else
         (t#>>'{troca,a,ouro}')::bigint-(t#>>'{troca,b,ouro}')::bigint end)
         from jsonb_array_elements(lote->'trocas') t where t->'ids' ? quem),0) where id=cid;
      select ficha#>'{sino,expedicao}' into anterior from public.personagens_mundo where user_id=u and slot=pos;
      if anterior is not null then livros:=array_append(livros,(anterior#>>'{}')::uuid); end if;
      perform public.mundo_lan(jsonb_build_object('acao','salvar','id',cid,'sala',processo,
        'nonce',gen_random_uuid(),'ms',round(extract(epoch from clock_timestamp())*1000),
        'revisao',x->'revisao','ficha',f),null,partida.publica,partida.chave);
    else
      perform verificar_sino(f#>>'{sino,expedicao}',processo);
      if not public.mundo_web('salvar',processo,u,pos,x,x->'resumo') then raise exception 'expirou'; end if;
    end if;
    if f#>>'{sino,expedicao}' is not null then livros:=array_append(livros,(f#>>'{sino,expedicao}')::uuid); end if;
  end loop;
  for x in select value from jsonb_array_elements(lote->'livros') order by value->>'id' loop
    livro_id:=(x->>'id')::uuid;
    perform verificar_sino(livro_id::text,processo);
    if local_lan and not livro_id=any(livros) then
      -- Entrou e desistiu no mesmo intervalo, sem livro persistido.
      if x->'anterior'='null'::jsonb and x#>'{livro,membros}'='[]'::jsonb then continue; end if;
      raise exception 'expedicao';
    end if;
    select livro into anterior from public.expedicoes_mundo where id=livro_id for update;
    if coalesce(anterior,'null'::jsonb) is distinct from x->'anterior' then raise exception 'revisao'; end if;
    insert into public.expedicoes_mundo(id,livro) values(livro_id,x->'livro')
      on conflict(id) do update set livro=excluded.livro;
  end loop;
  for pedido in select value from jsonb_array_elements(lote->'pedidos') loop
    quem:=pedido->>'identidade';
    if (quem=any(vistos)) is not true then raise exception 'ficha'; end if;
    u:=split_part(quem,'#',1)::uuid; pos:=split_part(quem,'#',2)::int;
    if local_lan then
      select origem into strict cid from reserva where conta=u and slot=pos;
      perform set_config('dungeon.lan',cid::text,true);
    end if;
    entrega:=negociar(quem,pedido,lote->'regras');
    if local_lan then
      update historico set credito=credito+(entrega->>'ouroNoBanco')::bigint where id=cid;
    end if;
    entregas:=entregas||jsonb_build_array(entrega);
    select ficha->'banco' into strict banco from public.personagens_mundo where user_id=u and slot=pos;
    banco:=jsonb_set(banco,'{ouro}',to_jsonb((banco->>'ouro')::bigint+
      (entrega->>'ouro')::bigint+(entrega->>'ouroNoBanco')::bigint));
    for item in select value from jsonb_array_elements(entrega->'itens') loop
      banco:=jsonb_set(banco,'{itens}',(banco->'itens')||
        jsonb_build_array(item||jsonb_build_object('invId','m'||gen_random_uuid()::text)));
    end loop;
    if jsonb_array_length(banco->'itens')>500 then raise exception 'ficha'; end if;
    update public.personagens_mundo set ficha=jsonb_set(ficha,'{banco}',banco) where user_id=u and slot=pos;
  end loop;
  resultado:=jsonb_build_object('id',chave,'entregas',entregas);
  insert into recibo(id,origem,assinatura,resultado) values(chave,processo,resumo,resultado);
  return resultado;
end $$;
revoke all on function public.mundo_lote(uuid,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.mundo_lote(uuid,boolean,jsonb) to service_role;
