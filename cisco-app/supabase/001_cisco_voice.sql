-- Cisco Voice: contas, perfis, temas e canais de ligação.
-- Tudo com prefixo cv_, para conviver com outro sistema no mesmo projeto do Supabase (hoje, o DecantsPatricia).
-- Só vale dividir com um projeto que não dê acesso a "authenticated" nas outras tabelas (nunca o da loja).

-- ---------------------------------------------------------------- limite de contas
create table public.cv_config (
  id int primary key default 1 check (id = 1),
  max_contas int not null default 2
);
insert into public.cv_config default values;
alter table public.cv_config enable row level security; -- sem policy: ninguém lê nem muda pelo app
revoke all on public.cv_config from anon, authenticated;

-- ---------------------------------------------------------------- perfis
create table public.cv_perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  usuario text not null unique check (usuario ~ '^[a-z0-9_.]{2,20}$'),
  nome text not null check (char_length(nome) between 1 and 32),
  pronomes text not null default '' check (char_length(pronomes) <= 24),
  frase text not null default '' check (char_length(frase) <= 80),
  bio text not null default '' check (char_length(bio) <= 300),
  avatar text check (char_length(avatar) <= 200),
  capa text check (char_length(capa) <= 200),
  visual jsonb not null default '{}' check (pg_column_size(visual) < 4096),
  atualizado timestamptz not null default now()
);
alter table public.cv_perfis enable row level security;
create policy "contas veem os perfis" on public.cv_perfis for select to authenticated using (true);
create policy "cada um muda o seu perfil" on public.cv_perfis for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke all on public.cv_perfis from anon, authenticated;
grant select on public.cv_perfis to authenticated;
grant update (nome, pronomes, frase, bio, avatar, capa, visual, atualizado) on public.cv_perfis to authenticated;

-- ---------------------------------------------------------------- tema (só o dono vê)
create table public.cv_temas (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  tema jsonb not null default '{}' check (pg_column_size(tema) < 4096)
);
alter table public.cv_temas enable row level security;
create policy "cada um com o seu tema" on public.cv_temas for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke all on public.cv_temas from anon, authenticated;
grant select, insert, update on public.cv_temas to authenticated;

-- ---------------------------------------------------------------- cadastro
create function public.cv_criar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(727274);
  if (select count(*) from public.cv_perfis) >= (select max_contas from public.cv_config) then
    raise exception 'limite de contas atingido';
  end if;
  insert into public.cv_perfis (id, usuario, nome)
  values (new.id, lower(new.raw_user_meta_data ->> 'usuario'), new.raw_user_meta_data ->> 'nome');
  return new;
end $$;
revoke execute on function public.cv_criar_perfil() from public, anon, authenticated;
-- Conta nasce confirmada: o e-mail embutido do Supabase só entrega para a equipe do projeto,
-- então o link de confirmação nunca chegaria. Quem segura estranhos é o limite de contas.
create function public.cv_confirmar_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  return new;
end $$;
revoke execute on function public.cv_confirmar_email() from public, anon, authenticated;
create trigger cv_antes_de_criar_conta before insert on auth.users
  for each row execute function public.cv_confirmar_email();

create trigger cv_ao_criar_conta after insert on auth.users
  for each row execute function public.cv_criar_perfil();

-- O app pergunta antes de cadastrar, para dar uma mensagem clara
create function public.cv_cadastro_situacao(p_usuario text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when (select count(*) from public.cv_perfis) >= (select max_contas from public.cv_config) then 'cheio'
    when exists (select 1 from public.cv_perfis where usuario = lower(p_usuario)) then 'usado'
    else 'ok' end
$$;
revoke execute on function public.cv_cadastro_situacao(text) from public;
grant execute on function public.cv_cadastro_situacao(text) to anon, authenticated;

-- ---------------------------------------------------------------- fotos, capas e fundos (com GIF)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cv-perfis', 'cv-perfis', true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
create policy "cv: ve os proprios arquivos" on storage.objects for select to authenticated
  using (bucket_id = 'cv-perfis' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cv: envia na propria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'cv-perfis' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cv: apaga da propria pasta" on storage.objects for delete to authenticated
  using (bucket_id = 'cv-perfis' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------- canais ao vivo (quem está online, ligações)
create policy "cv: contas escutam os canais" on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and realtime.topic() like 'cv-%');
create policy "cv: contas falam nos canais" on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and realtime.topic() like 'cv-%');
