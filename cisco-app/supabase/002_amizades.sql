-- Cisco Voice aberto para mais gente: cada um só vê e só fala com quem aceitou a amizade.

update public.cv_config set max_contas = 20; -- trava de segurança do plano grátis, não regra do app

create table public.cv_amizades (
  a uuid not null references public.cv_perfis (id) on delete cascade,
  b uuid not null references public.cv_perfis (id) on delete cascade,
  pediu uuid not null,
  aceita boolean not null default false,
  criada timestamptz not null default now(),
  primary key (a, b),
  check (a < b),
  check (pediu in (a, b))
);
create index cv_amizades_b on public.cv_amizades (b);
alter table public.cv_amizades enable row level security;
create policy "cada um ve as suas amizades" on public.cv_amizades for select to authenticated
  using ((select auth.uid()) in (a, b));
revoke all on public.cv_amizades from anon, authenticated;
grant select on public.cv_amizades to authenticated; -- mudar, só pelas funções abaixo

-- Perfil: o meu, o dos amigos e o de quem tem pedido em aberto comigo
drop policy "contas veem os perfis" on public.cv_perfis;
create policy "ve o seu e o de quem tem laco" on public.cv_perfis for select to authenticated
  using (id = (select auth.uid()) or exists (
    select 1 from public.cv_amizades m
    where m.a = least(cv_perfis.id, (select auth.uid())) and m.b = greatest(cv_perfis.id, (select auth.uid()))));

-- ---------------------------------------------------------------- avisos
-- Toda mudança de amizade avisa os dois na hora, no canal que só o dono escuta (cv-u-<id>)
create function public.cv_avisar_amizade() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r public.cv_amizades := coalesce(new, old);
begin
  perform realtime.send(jsonb_build_object('tipo', 'amizades', 'por', auth.uid(), 'como', lower(tg_op)), 'm', 'cv-u-' || r.a, true);
  perform realtime.send(jsonb_build_object('tipo', 'amizades', 'por', auth.uid(), 'como', lower(tg_op)), 'm', 'cv-u-' || r.b, true);
  return null;
end $$;
revoke execute on function public.cv_avisar_amizade() from public, anon, authenticated;
create trigger cv_amizade_mudou after insert or update or delete on public.cv_amizades
  for each row execute function public.cv_avisar_amizade();

-- ---------------------------------------------------------------- pedir, aceitar, remover
-- p_quem: @usuario. Devolve: pedido | amigos | ja_pedido | ja_amigos | nao_existe | voce | muitos
create function public.cv_pedir_amizade(p_quem text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  alvo uuid;
  quem text := lower(trim(p_quem));
  m public.cv_amizades;
begin
  if eu is null then raise exception 'sem conta'; end if;
  select id into alvo from public.cv_perfis where usuario = ltrim(quem, '@');
  if alvo is null then return 'nao_existe'; end if;
  if alvo = eu then return 'voce'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(eu, alvo)::text || greatest(eu, alvo)::text, 0));
  select * into m from public.cv_amizades where a = least(eu, alvo) and b = greatest(eu, alvo);
  if found then
    if m.aceita then return 'ja_amigos'; end if;
    if m.pediu = eu then return 'ja_pedido'; end if;
    update public.cv_amizades set aceita = true where a = m.a and b = m.b; -- os dois pediram: já viram amigos
    return 'amigos';
  end if;
  if (select count(*) from public.cv_amizades where pediu = eu and not aceita) >= 20 then return 'muitos'; end if;
  insert into public.cv_amizades (a, b, pediu) values (least(eu, alvo), greatest(eu, alvo), eu);
  return 'pedido';
end $$;

create function public.cv_aceitar_amizade(p_outro uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.cv_amizades set aceita = true
  where a = least(auth.uid(), p_outro) and b = greatest(auth.uid(), p_outro) and pediu = p_outro and not aceita;
  return found;
end $$;

-- Recusar um pedido, desistir dele ou desfazer a amizade
create function public.cv_remover_amizade(p_outro uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.cv_amizades where a = least(auth.uid(), p_outro) and b = greatest(auth.uid(), p_outro);
  return found;
end $$;
revoke execute on function public.cv_pedir_amizade(text), public.cv_aceitar_amizade(uuid), public.cv_remover_amizade(uuid) from public, anon;
grant execute on function public.cv_pedir_amizade(text), public.cv_aceitar_amizade(uuid), public.cv_remover_amizade(uuid) to authenticated;

-- ---------------------------------------------------------------- canais
-- cv-u-<id>                 avisos: só o dono escuta, ninguém fala (só o banco)
-- cv-par-<a>-<b>            presença e toques entre dois amigos
-- cv-call-<a>-<b>-<ligação> a sinalização de uma call entre os dois
create function public.cv_canal_do_par(p_topico text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  p text[] := regexp_match(p_topico, '^cv-(?:par|call)-([0-9a-f-]{36})-([0-9a-f-]{36})(?:-[0-9a-f-]{36})?$');
begin
  return p is not null and auth.uid()::text in (p[1], p[2])
    and exists (select 1 from public.cv_amizades where a = p[1]::uuid and b = p[2]::uuid and aceita);
exception when invalid_text_representation then
  return false;
end $$;
revoke execute on function public.cv_canal_do_par(text) from public, anon;
grant execute on function public.cv_canal_do_par(text) to authenticated;

drop policy "cv: contas escutam os canais" on realtime.messages;
drop policy "cv: contas falam nos canais" on realtime.messages;
create policy "cv: escuta os seus canais" on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and (
    (select realtime.topic()) = 'cv-u-' || (select auth.uid())
    or (select public.cv_canal_do_par((select realtime.topic())))));
create policy "cv: fala com os amigos" on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and (select public.cv_canal_do_par((select realtime.topic()))));
