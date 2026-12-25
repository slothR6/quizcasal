-- Criptografia de ponta a ponta: o banco deixa de saber o que está escrito.
-- Cada aparelho tem o seu par de chaves (src/cofre.js). A chave privada nunca sai dele; aqui fica só a pública.
create table public.cv_aparelhos (
  id uuid primary key,
  dono uuid not null references public.cv_perfis (id) on delete cascade,
  acordo text not null check (char_length(acordo) between 80 and 100), -- pública ECDH P-256, em base64
  assina text not null check (char_length(assina) between 80 and 100), -- pública ECDSA P-256
  nome text not null check (char_length(nome) between 1 and 20),
  criado timestamptz not null default now(),
  visto timestamptz not null default now(),
  saiu timestamptz, -- nunca apaga: quem recebeu mensagens dele ainda precisa da chave pública
  aval jsonb check (pg_column_size(aval) < 512) -- { por, sig }: outro aparelho da mesma conta garantiu este
);
create index cv_aparelhos_dono on public.cv_aparelhos (dono);
alter table public.cv_aparelhos enable row level security;
create policy "ve os seus aparelhos e os dos amigos" on public.cv_aparelhos for select to authenticated
  using (dono = (select auth.uid()) or exists (
    select 1 from public.cv_amizades m
    where m.aceita and m.a = least(dono, (select auth.uid())) and m.b = greatest(dono, (select auth.uid()))));
revoke all on public.cv_aparelhos from anon, authenticated;
grant select on public.cv_aparelhos to authenticated;

-- Registra este aparelho, ou só marca que ele foi usado hoje. false: ele já foi tirado da conta.
create function public.cv_aparelho_entrar(p_id uuid, p_acordo text, p_assina text, p_nome text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  if eu is null then raise exception 'sem conta'; end if;
  perform pg_advisory_xact_lock(hashtextextended(eu::text, 6));
  if not exists (select 1 from public.cv_aparelhos where id = p_id) then
    if (select count(*) from public.cv_aparelhos where dono = eu and criado > now() - interval '1 day') >= 30 then raise exception 'muitos_aparelhos'; end if;
    -- até 8 ao mesmo tempo: sai o que está parado há mais tempo
    update public.cv_aparelhos set saiu = now() where id in (
      select id from public.cv_aparelhos where dono = eu and saiu is null order by visto desc offset 7);
    insert into public.cv_aparelhos (id, dono, acordo, assina, nome) values (p_id, eu, p_acordo, p_assina, p_nome);
    return true;
  end if;
  update public.cv_aparelhos set visto = now() where id = p_id and dono = eu and acordo = p_acordo and assina = p_assina and saiu is null;
  return found;
end $$;

create function public.cv_aparelho_avalizar(p_id uuid, p_por uuid, p_sig text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.cv_aparelhos set aval = jsonb_build_object('por', p_por, 'sig', p_sig)
  where id = p_id and dono = auth.uid() and saiu is null and id <> p_por
    and exists (select 1 from public.cv_aparelhos x where x.id = p_por and x.dono = auth.uid() and x.saiu is null);
  return found;
end $$;

create function public.cv_aparelho_sair(p_ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  update public.cv_aparelhos set saiu = now() where id = any (p_ids) and dono = auth.uid() and saiu is null
$$;

create function public.cv_avisar_aparelho() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  quem uuid;
begin
  if tg_op = 'UPDATE' and new.saiu is not distinct from old.saiu and new.aval is not distinct from old.aval then return null; end if;
  for quem in select new.dono union all select case when a = new.dono then b else a end from public.cv_amizades where new.dono in (a, b) and aceita loop
    perform realtime.send(jsonb_build_object('tipo', 'aparelhos', 'de', new.dono), 'm', 'cv-u-' || quem, true);
  end loop;
  return null;
end $$;
create trigger cv_aparelho_mudou after insert or update on public.cv_aparelhos for each row execute function public.cv_avisar_aparelho();

-- ---------------------------------------------------------------- mensagens
-- Texto e anexo saem do banco. No lugar, o pacote cifrado e a chave dele fechada para cada aparelho.
delete from public.cv_mensagens;
drop function public.cv_enviar(uuid, uuid, text, jsonb, uuid);
drop function public.cv_editar(uuid, text);
drop function public.cv_buscar(uuid, text); -- a busca agora é dentro do aparelho
drop function public.cv_sem_acento(text);
drop function public.cv_conversas();
alter table public.cv_mensagens
  drop column texto, -- leva junto as regras que falavam dele
  drop column anexo,
  add column cifra text not null check (char_length(cifra) between 20 and 26000),
  add column chaves jsonb not null check (jsonb_typeof(chaves) = 'object' and pg_column_size(chaves) < 8192),
  add column aparelho uuid not null references public.cv_aparelhos (id);
create index cv_mensagens_aparelho on public.cv_mensagens (aparelho);

create function public.cv_enviar(p_id uuid, p_para uuid, p_cifra text, p_chaves jsonb, p_aparelho uuid, p_responde uuid default null) returns public.cv_mensagens
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  m public.cv_mensagens;
begin
  if eu is null or not public.cv_sao_amigos(eu, p_para) then raise exception 'nao_amigos'; end if;
  if not exists (select 1 from public.cv_aparelhos where id = p_aparelho and dono = eu and saiu is null) then raise exception 'aparelho_saiu'; end if;
  if p_responde is not null and not exists (select 1 from public.cv_mensagens x where x.id = p_responde and least(x.de, x.para) = least(eu, p_para) and greatest(x.de, x.para) = greatest(eu, p_para)) then
    p_responde := null; -- a original foi apagada
  end if;
  insert into public.cv_mensagens (id, de, para, cifra, chaves, aparelho, responde) values (p_id, eu, p_para, p_cifra, p_chaves, p_aparelho, p_responde)
  on conflict (id) do nothing returning * into m;
  if m.id is null then select * into m from public.cv_mensagens where id = p_id and de = eu; end if;
  return m;
end $$;

create function public.cv_editar(p_id uuid, p_cifra text, p_chaves jsonb, p_aparelho uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.cv_mensagens set cifra = p_cifra, chaves = p_chaves, aparelho = p_aparelho, editada = now()
  where id = p_id and de = auth.uid() and public.cv_sao_amigos(de, para)
    and exists (select 1 from public.cv_aparelhos where id = p_aparelho and dono = auth.uid() and saiu is null);
  return found;
end $$;

-- { "<id do amigo>": { m: a última mensagem, ainda cifrada, novas: quantas faltam ler } }
create function public.cv_conversas() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with ultimas as (
    select distinct on (amigo) amigo, m from (
      select case when x.de = auth.uid() then x.para else x.de end as amigo, x.n, to_jsonb(x) as m from public.cv_mensagens x where auth.uid() in (x.de, x.para)
    ) t order by amigo, n desc
  ), novas as (
    select s.de as amigo, count(*) as q from public.cv_mensagens s
    left join public.cv_leituras l on l.quem = auth.uid() and l.com = s.de
    where s.para = auth.uid() and s.n > coalesce(l.ate, 0) group by 1
  )
  select coalesce(jsonb_object_agg(u.amigo, jsonb_build_object('m', u.m, 'novas', coalesce(v.q, 0))), '{}') from ultimas u left join novas v using (amigo)
$$;

create or replace function public.cv_avisar_mensagem() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m public.cv_mensagens := coalesce(new, old);
  aviso jsonb;
begin
  if tg_op = 'UPDATE' and new.cifra = old.cifra and new.fixada is not distinct from old.fixada then return null; end if;
  aviso := jsonb_build_object('tipo', 'msg', 'como', lower(tg_op), 'm', case when tg_op = 'DELETE' then jsonb_build_object('id', m.id, 'n', m.n, 'de', m.de, 'para', m.para) else to_jsonb(m) end);
  perform realtime.send(aviso, 'm', 'cv-u-' || m.de, true);
  perform realtime.send(aviso, 'm', 'cv-u-' || m.para, true);
  return null;
end $$;

revoke execute on function public.cv_avisar_aparelho() from public, anon, authenticated;
revoke execute on function public.cv_aparelho_entrar(uuid, text, text, text), public.cv_aparelho_avalizar(uuid, uuid, text), public.cv_aparelho_sair(uuid[]),
  public.cv_enviar(uuid, uuid, text, jsonb, uuid, uuid), public.cv_editar(uuid, text, jsonb, uuid), public.cv_conversas() from public, anon;
grant execute on function public.cv_aparelho_entrar(uuid, text, text, text), public.cv_aparelho_avalizar(uuid, uuid, text), public.cv_aparelho_sair(uuid[]),
  public.cv_enviar(uuid, uuid, text, jsonb, uuid, uuid), public.cv_editar(uuid, text, jsonb, uuid), public.cv_conversas() to authenticated;
