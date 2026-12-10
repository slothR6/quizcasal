-- Quiz do casal: cole tudo no SQL Editor do Supabase e clique em Run.
-- Pode rodar de novo sem problema.

create table if not exists public.quiz_salas (
  codigo     text primary key,
  jogador1   text not null,
  jogador2   text,
  perguntas  jsonb not null,
  criada_em  timestamptz not null default now()
);

create table if not exists public.quiz_respostas (
  sala       text not null references public.quiz_salas(codigo) on delete cascade,
  passo      int  not null,
  jogador    smallint not null check (jogador in (1, 2)),
  valor      jsonb not null,
  criada_em  timestamptz not null default now(),
  primary key (sala, passo, jogador)
);

grant select, insert         on public.quiz_salas     to anon, authenticated;
grant select, insert, update on public.quiz_respostas to anon, authenticated;

alter table public.quiz_salas     enable row level security;
alter table public.quiz_respostas enable row level security;

-- Sem login: qualquer um com o código consegue jogar. Ninguém consegue apagar nada pelo site.
drop policy if exists "quiz ler salas"     on public.quiz_salas;
drop policy if exists "quiz criar salas"   on public.quiz_salas;
drop policy if exists "quiz ler respostas" on public.quiz_respostas;
drop policy if exists "quiz responder"     on public.quiz_respostas;
drop policy if exists "quiz corrigir"      on public.quiz_respostas;

create policy "quiz ler salas"     on public.quiz_salas     for select to anon, authenticated using (true);
create policy "quiz criar salas"   on public.quiz_salas     for insert to anon, authenticated with check (jogador2 is null);
create policy "quiz ler respostas" on public.quiz_respostas for select to anon, authenticated using (true);
create policy "quiz responder"     on public.quiz_respostas for insert to anon, authenticated with check (true);
create policy "quiz corrigir"      on public.quiz_respostas for update to anon, authenticated using (true) with check (true);

-- Entrar na sala: preenche o jogador 2 só se a vaga estiver livre.
create or replace function public.quiz_entrar(p_codigo text, p_nome text)
returns setof public.quiz_salas
language sql
security definer
set search_path = public
as $$
  update quiz_salas set jogador2 = left(trim(p_nome), 30)
   where codigo = upper(p_codigo) and jogador2 is null
     and lower(trim(jogador1)) <> lower(trim(p_nome));
  select * from quiz_salas where codigo = upper(p_codigo);
$$;

grant execute on function public.quiz_entrar(text, text) to anon, authenticated;

-- Tempo real
do $$
begin
  begin alter publication supabase_realtime add table public.quiz_salas;     exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.quiz_respostas; exception when duplicate_object then null; end;
end $$;

-- Faxina opcional (rode quando quiser): apaga salas com mais de 30 dias
-- delete from public.quiz_salas where criada_em < now() - interval '30 days';
