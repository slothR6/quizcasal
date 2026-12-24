-- Conversas entre dois amigos: texto, resposta, anexo, fixar, editar, apagar e buscar.
-- Só os dois leem. Escrever, só pelas funções abaixo, que conferem a amizade.
create table public.cv_mensagens (
  id uuid primary key, -- quem cria é o app: mandar de novo depois de uma queda não duplica
  n bigint generated always as identity unique, -- a ordem na conversa
  de uuid not null references public.cv_perfis (id) on delete cascade,
  para uuid not null references public.cv_perfis (id) on delete cascade,
  texto text not null default '' check (char_length(texto) <= 4000),
  anexo jsonb check (pg_column_size(anexo) < 2048), -- { caminho, nome, tipo, tam, l, a, dur, onda }
  responde uuid references public.cv_mensagens (id) on delete set null,
  criada timestamptz not null default now(),
  editada timestamptz,
  fixada timestamptz,
  check (de <> para),
  check (texto <> '' or anexo is not null)
);
create index cv_mensagens_par on public.cv_mensagens (least(de, para), greatest(de, para), n desc);
create index cv_mensagens_de on public.cv_mensagens (de);
create index cv_mensagens_para on public.cv_mensagens (para);
create index cv_mensagens_responde on public.cv_mensagens (responde) where responde is not null;
alter table public.cv_mensagens enable row level security;
create policy "os dois leem a conversa" on public.cv_mensagens for select to authenticated
  using ((select auth.uid()) in (de, para));
revoke all on public.cv_mensagens from anon, authenticated;
grant select on public.cv_mensagens to authenticated;

-- Até onde cada um leu cada conversa
create table public.cv_leituras (
  quem uuid not null references public.cv_perfis (id) on delete cascade,
  com uuid not null references public.cv_perfis (id) on delete cascade,
  ate bigint not null,
  primary key (quem, com)
);
create index cv_leituras_com on public.cv_leituras (com);
alter table public.cv_leituras enable row level security;
create policy "cada um ve as suas leituras" on public.cv_leituras for select to authenticated using (quem = (select auth.uid()));
revoke all on public.cv_leituras from anon, authenticated;
grant select on public.cv_leituras to authenticated;

create function public.cv_sao_amigos(p_x uuid, p_y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cv_amizades where a = least(p_x, p_y) and b = greatest(p_x, p_y) and aceita)
$$;
revoke execute on function public.cv_sao_amigos(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- escrever
create function public.cv_enviar(p_id uuid, p_para uuid, p_texto text, p_anexo jsonb default null, p_responde uuid default null) returns public.cv_mensagens
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  m public.cv_mensagens;
begin
  if eu is null or not public.cv_sao_amigos(eu, p_para) then raise exception 'nao_amigos'; end if;
  -- o anexo tem de estar na pasta dos dois, enviado por mim
  if p_anexo is not null and not coalesce(starts_with(p_anexo ->> 'caminho', least(eu, p_para) || '_' || greatest(eu, p_para) || '/' || eu || '/'), false) then
    raise exception 'anexo_invalido';
  end if;
  if p_responde is not null and not exists (select 1 from public.cv_mensagens x where x.id = p_responde and least(x.de, x.para) = least(eu, p_para) and greatest(x.de, x.para) = greatest(eu, p_para)) then
    p_responde := null; -- a original foi apagada
  end if;
  insert into public.cv_mensagens (id, de, para, texto, anexo, responde) values (p_id, eu, p_para, btrim(p_texto, E' \n\r\t'), p_anexo, p_responde)
  on conflict (id) do nothing returning * into m;
  if m.id is null then select * into m from public.cv_mensagens where id = p_id and de = eu; end if;
  return m;
end $$;

create function public.cv_editar(p_id uuid, p_texto text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.cv_mensagens set texto = btrim(p_texto, E' \n\r\t'), editada = now() where id = p_id and de = auth.uid() and public.cv_sao_amigos(de, para);
  return found;
end $$;

create function public.cv_apagar(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.cv_mensagens where id = p_id and de = auth.uid();
  return found;
end $$;

-- Os dois podem fixar e soltar
create function public.cv_fixar(p_id uuid, p_sim boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.cv_mensagens set fixada = case when p_sim then coalesce(fixada, now()) end
  where id = p_id and auth.uid() in (de, para) and public.cv_sao_amigos(de, para);
  return found;
end $$;

create function public.cv_ler(p_com uuid, p_ate bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.cv_leituras as l (quem, com, ate) values (auth.uid(), p_com, p_ate)
  on conflict (quem, com) do update set ate = excluded.ate where l.ate < excluded.ate;
  -- os outros aparelhos da mesma conta tiram a bolinha
  if found then perform realtime.send(jsonb_build_object('tipo', 'lida', 'com', p_com, 'ate', p_ate), 'm', 'cv-u-' || auth.uid(), true); end if;
end $$;

-- ---------------------------------------------------------------- ler
-- { "<id do amigo>": { n, de, texto, tipo, criada, novas } }: a última mensagem e quantas faltam ler
create function public.cv_conversas() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with minhas as (
    select m.*, case when m.de = auth.uid() then m.para else m.de end as amigo from public.cv_mensagens m where auth.uid() in (m.de, m.para)
  ), novas as (
    select s.de as amigo, count(*) as q from public.cv_mensagens s
    left join public.cv_leituras l on l.quem = auth.uid() and l.com = s.de
    where s.para = auth.uid() and s.n > coalesce(l.ate, 0) group by 1
  ), ultimas as (
    select distinct on (amigo) amigo, n, de, left(texto, 120) as texto, anexo ->> 'tipo' as tipo, criada from minhas order by amigo, n desc
  )
  select coalesce(jsonb_object_agg(u.amigo, jsonb_build_object('n', u.n, 'de', u.de, 'texto', u.texto, 'tipo', u.tipo, 'criada', u.criada, 'novas', coalesce(v.q, 0))), '{}')
  from ultimas u left join novas v using (amigo)
$$;

-- "acao" acha "Ação"; procura também no nome dos arquivos
create function public.cv_sem_acento(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select translate(lower(t), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn')
$$;
create function public.cv_buscar(p_com uuid, p_texto text) returns setof public.cv_mensagens
language sql stable security invoker set search_path = '' as $$
  select m.* from public.cv_mensagens m
  where auth.uid() in (m.de, m.para)
    and least(m.de, m.para) = least(auth.uid(), p_com) and greatest(m.de, m.para) = greatest(auth.uid(), p_com)
    and position(public.cv_sem_acento(btrim(p_texto)) in public.cv_sem_acento(m.texto || ' ' || coalesce(m.anexo ->> 'nome', ''))) > 0
  order by m.n desc limit 60
$$;

revoke execute on function public.cv_enviar(uuid, uuid, text, jsonb, uuid), public.cv_editar(uuid, text), public.cv_apagar(uuid), public.cv_fixar(uuid, boolean),
  public.cv_ler(uuid, bigint), public.cv_conversas(), public.cv_sem_acento(text), public.cv_buscar(uuid, text) from public, anon;
grant execute on function public.cv_enviar(uuid, uuid, text, jsonb, uuid), public.cv_editar(uuid, text), public.cv_apagar(uuid), public.cv_fixar(uuid, boolean),
  public.cv_ler(uuid, bigint), public.cv_conversas(), public.cv_sem_acento(text), public.cv_buscar(uuid, text) to authenticated;

-- ---------------------------------------------------------------- avisar na hora
create function public.cv_avisar_mensagem() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m public.cv_mensagens := coalesce(new, old);
  aviso jsonb;
begin
  if tg_op = 'UPDATE' and new.texto = old.texto and new.fixada is not distinct from old.fixada then return null; end if;
  aviso := jsonb_build_object('tipo', 'msg', 'como', lower(tg_op), 'm', case when tg_op = 'DELETE' then jsonb_build_object('id', m.id, 'n', m.n, 'de', m.de, 'para', m.para) else to_jsonb(m) end);
  perform realtime.send(aviso, 'm', 'cv-u-' || m.de, true);
  perform realtime.send(aviso, 'm', 'cv-u-' || m.para, true);
  return null;
end $$;
revoke execute on function public.cv_avisar_mensagem() from public, anon, authenticated;
create trigger cv_mensagem_mudou after insert or update or delete on public.cv_mensagens
  for each row execute function public.cv_avisar_mensagem();

-- ---------------------------------------------------------------- arquivos da conversa
-- Caminho: <a>_<b>/<quem enviou>/<nome sorteado>. O plano grátis tem 1 GB para o projeto todo: a trava fica em 900 MB.
insert into storage.buckets (id, name, public, file_size_limit) values ('cv-anexos', 'cv-anexos', false, 26214400);

create function public.cv_pasta_minha(p_pasta text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  p text[] := regexp_match(p_pasta, '^([0-9a-f-]{36})_([0-9a-f-]{36})$');
begin
  return p is not null and auth.uid()::text in (p[1], p[2]) and p[1]::uuid < p[2]::uuid and public.cv_sao_amigos(p[1]::uuid, p[2]::uuid);
exception when invalid_text_representation then
  return false;
end $$;
create function public.cv_cabe_mais() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0) < 943718400 from storage.objects where bucket_id in ('cv-anexos', 'cv-perfis')
$$;
revoke execute on function public.cv_pasta_minha(text), public.cv_cabe_mais() from public, anon;
grant execute on function public.cv_pasta_minha(text), public.cv_cabe_mais() to authenticated;

create policy "cv: os dois veem os anexos" on storage.objects for select to authenticated
  using (bucket_id = 'cv-anexos' and public.cv_pasta_minha((storage.foldername(name))[1]));
create policy "cv: envia anexo na conversa" on storage.objects for insert to authenticated
  with check (bucket_id = 'cv-anexos' and public.cv_pasta_minha((storage.foldername(name))[1])
    and (storage.foldername(name))[2] = (select auth.uid())::text and (select public.cv_cabe_mais()));
create policy "cv: apaga o anexo que enviou" on storage.objects for delete to authenticated
  using (bucket_id = 'cv-anexos' and (storage.foldername(name))[2] = (select auth.uid())::text);
