-- Estatísticas de cada dupla. Só números: nada do que foi falado, visto ou ouvido.
-- Cada lado anota a sua versão da mesma ligação (mesmo id); a leitura junta as duas.
create table public.cv_ligacoes (
  id uuid not null,
  quem uuid not null references public.cv_perfis (id) on delete cascade,
  com uuid not null references public.cv_perfis (id) on delete cascade,
  inicio timestamptz not null default now(),
  segundos int not null default 0 check (segundos between 0 and 604800),
  tela int not null default 0 check (tela between 0 and 604800), -- segundos que eu transmiti
  musicas int not null default 0 check (musicas between 0 and 10000),
  primary key (id, quem),
  check (quem <> com)
);
create index cv_ligacoes_quem on public.cv_ligacoes (quem);
create index cv_ligacoes_com on public.cv_ligacoes (com);
alter table public.cv_ligacoes enable row level security;
create policy "ve as suas ligacoes" on public.cv_ligacoes for select to authenticated
  using ((select auth.uid()) in (quem, com));
revoke all on public.cv_ligacoes from anon, authenticated;
grant select on public.cv_ligacoes to authenticated; -- anotar, só pela função abaixo

-- O app chama de tempos em tempos durante a ligação e no fim: se o PC desligar no meio, pouco se perde
create function public.cv_anotar_ligacao(p_id uuid, p_com uuid, p_segundos int, p_tela int, p_musicas int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  if not exists (select 1 from public.cv_amizades where a = least(eu, p_com) and b = greatest(eu, p_com) and aceita) then return; end if;
  insert into public.cv_ligacoes as l (id, quem, com, inicio, segundos, tela, musicas)
  values (p_id, eu, p_com, now() - make_interval(secs => p_segundos), p_segundos, p_tela, p_musicas)
  on conflict (id, quem) do update set
    segundos = greatest(l.segundos, excluded.segundos), tela = greatest(l.tela, excluded.tela), musicas = greatest(l.musicas, excluded.musicas)
  where l.com = excluded.com;
end $$;

-- { "<id do amigo>": { ligacoes, segundos, maior, tela_eu, tela_outro, musicas, dias, primeira, semana, hora } }
-- p_de e p_ate servem para a retrospectiva do ano
create function public.cv_estatisticas(p_fuso text default 'America/Sao_Paulo', p_de timestamptz default '-infinity', p_ate timestamptz default 'infinity') returns jsonb
language sql stable security invoker set search_path = '' as $$
  with juntas as (
    select l.id, case when l.quem = auth.uid() then l.com else l.quem end as amigo,
      min(l.inicio) as inicio, max(l.segundos) as segundos, max(l.musicas) as musicas,
      coalesce(max(l.tela) filter (where l.quem = auth.uid()), 0) as tela_eu,
      coalesce(max(l.tela) filter (where l.quem <> auth.uid()), 0) as tela_outro
    from public.cv_ligacoes l
    where auth.uid() in (l.quem, l.com) and l.inicio >= p_de and l.inicio < p_ate
    group by 1, 2
  ), somas as (
    select amigo, jsonb_build_object(
      'ligacoes', count(*), 'segundos', sum(segundos), 'maior', max(segundos),
      'tela_eu', sum(tela_eu), 'tela_outro', sum(tela_outro), 'musicas', sum(musicas),
      'dias', count(distinct (inicio at time zone p_fuso)::date), 'primeira', min(inicio),
      'semana', mode() within group (order by extract(dow from inicio at time zone p_fuso)),
      'hora', mode() within group (order by extract(hour from inicio at time zone p_fuso))) as n
    from juntas group by amigo
  )
  select coalesce(jsonb_object_agg(amigo, n), '{}') from somas
$$;
revoke execute on function public.cv_anotar_ligacao(uuid, uuid, int, int, int), public.cv_estatisticas(text, timestamptz, timestamptz) from public, anon;
grant execute on function public.cv_anotar_ligacao(uuid, uuid, int, int, int), public.cv_estatisticas(text, timestamptz, timestamptz) to authenticated;
