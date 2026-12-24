-- Segurança: uma pessoa só não enche o servidor, nem de mensagens nem de arquivos.

-- Limite de ritmo: 30 mensagens a cada 10 segundos por conta
create index cv_mensagens_ritmo on public.cv_mensagens (de, criada desc);
create function public.cv_ritmo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from (select 1 from public.cv_mensagens where de = new.de and criada > now() - interval '10 seconds' limit 30) x) >= 30 then
    raise exception 'muito_rapido';
  end if;
  return new;
end $$;
revoke execute on function public.cv_ritmo() from public, anon, authenticated;
create trigger cv_mensagem_ritmo before insert on public.cv_mensagens for each row when (auth.uid() is not null) execute function public.cv_ritmo();

-- Espaço: 900 MB no total e, por conta, no máximo 450 MB. Vale também para fotos de perfil.
create or replace function public.cv_cabe_mais() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(t), 0) < 943718400 and coalesce(sum(t) filter (where dono = auth.uid()::text), 0) < 471859200
  from (
    select (metadata ->> 'size')::bigint as t, split_part(name, '/', case bucket_id when 'cv-anexos' then 2 else 1 end) as dono
    from storage.objects where bucket_id in ('cv-anexos', 'cv-perfis')
  ) x
$$;
alter policy "cv: envia na propria pasta" on storage.objects
  with check (bucket_id = 'cv-perfis' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.cv_cabe_mais()));

-- Quem deixou de ser amigo não abre mais os anexos (cv_pasta_minha já cuida) e ninguém troca um arquivo depois de enviado:
-- não existe regra de UPDATE em storage.objects, de propósito.
