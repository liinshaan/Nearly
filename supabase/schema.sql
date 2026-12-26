-- Nearly: cuentas, amigos, progreso compartido, fotos y ánimos.
-- Pégalo entero en Supabase > SQL Editor y ejecútalo una vez.
create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 40)
);
-- El código de invitación solo lo ve su dueño
create table public.invites (
  user_id uuid primary key references public.profiles on delete cascade,
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
);
create table public.friendships (
  from_id uuid not null references public.profiles on delete cascade,
  to_id uuid not null references public.profiles on delete cascade,
  accepted boolean not null default false,
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create unique index friendships_pair on public.friendships (least(from_id, to_id), greatest(from_id, to_id));
-- Solo llega aquí lo que cada persona ha decidido compartir
create table public.snapshots (
  user_id uuid primary key references public.profiles on delete cascade,
  data jsonb not null check (octet_length(data::text) < 200000),
  updated_at timestamptz not null default now()
);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null default '' check (char_length(body) <= 280),
  habit text check (char_length(habit) <= 40),
  photo text check (photo is null or split_part(photo, '/', 1) = user_id::text),
  created_at timestamptz not null default now(),
  check (body <> '' or photo is not null)
);
create index posts_recent on public.posts (created_at desc);
create table public.cheers (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null default auth.uid() references public.profiles on delete cascade,
  to_id uuid not null references public.profiles on delete cascade,
  post_id uuid references public.posts on delete cascade,
  body text not null check (char_length(body) between 1 and 140),
  created_at timestamptz not null default now()
);
create index cheers_inbox on public.cheers (to_id, created_at desc);

create function private.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.accepted
    and ((f.from_id = auth.uid() and f.to_id = other) or (f.to_id = auth.uid() and f.from_id = other)));
$$;
create function private.knows(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f
    where (f.from_id = auth.uid() and f.to_id = other) or (f.to_id = auth.uid() and f.from_id = other));
$$;
create function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'name'), 40), ''), 'Sin nombre'));
  insert into public.invites (user_id) values (new.id);
  return new;
end $$;
create trigger nearly_new_user after insert on auth.users for each row execute function private.new_user();

-- Pedir amistad con un código. Si la otra persona ya te la había pedido, queda aceptada.
create function public.request_friend(invite text) returns void
language plpgsql security definer set search_path = '' as $$
declare other uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select user_id into other from public.invites where code = upper(trim(invite));
  if other is null then raise exception 'codigo_no_encontrado'; end if;
  if other = auth.uid() then raise exception 'es_tu_codigo'; end if;
  update public.friendships set accepted = true where from_id = other and to_id = auth.uid();
  if not found then
    insert into public.friendships (from_id, to_id) values (auth.uid(), other) on conflict do nothing;
  end if;
end $$;
create function public.renew_code() returns text
language sql security definer set search_path = '' as $$
  update public.invites set code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
  where user_id = auth.uid() returning code;
$$;
create function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.friendships enable row level security;
alter table public.snapshots enable row level security;
alter table public.posts enable row level security;
alter table public.cheers enable row level security;

create policy "yo y mis contactos" on public.profiles for select to authenticated using (id = auth.uid() or private.knows(id));
create policy "mi código" on public.invites for select to authenticated using (user_id = auth.uid());
create policy "ver mis amistades" on public.friendships for select to authenticated using (auth.uid() in (from_id, to_id));
create policy "aceptar" on public.friendships for update to authenticated using (to_id = auth.uid()) with check (to_id = auth.uid());
create policy "dejar" on public.friendships for delete to authenticated using (auth.uid() in (from_id, to_id));
create policy "ver progreso" on public.snapshots for select to authenticated using (user_id = auth.uid() or private.is_friend(user_id));
create policy "mi progreso" on public.snapshots for insert to authenticated with check (user_id = auth.uid());
create policy "cambiar mi progreso" on public.snapshots for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ver publicaciones" on public.posts for select to authenticated using (user_id = auth.uid() or private.is_friend(user_id));
create policy "publicar" on public.posts for insert to authenticated with check (user_id = auth.uid());
create policy "borrar lo mío" on public.posts for delete to authenticated using (user_id = auth.uid());
create policy "ver mis ánimos" on public.cheers for select to authenticated using (auth.uid() in (from_id, to_id));
create policy "animar a amigos" on public.cheers for insert to authenticated with check (
  from_id = auth.uid() and private.is_friend(to_id)
  and (post_id is null or exists (select 1 from public.posts p where p.id = post_id and p.user_id = to_id)));
create policy "borrar ánimos" on public.cheers for delete to authenticated using (auth.uid() in (from_id, to_id));

revoke all on public.profiles, public.invites, public.friendships, public.snapshots, public.posts, public.cheers from anon, authenticated;
grant select on public.profiles, public.invites, public.friendships, public.snapshots, public.posts, public.cheers to authenticated;
grant update (accepted), delete on public.friendships to authenticated;
grant insert, update on public.snapshots to authenticated;
grant insert, delete on public.posts, public.cheers to authenticated;
revoke all on function public.request_friend(text), public.renew_code(), public.delete_account() from public, anon;
grant execute on function public.request_friend(text), public.renew_code(), public.delete_account() to authenticated;
grant usage on schema private to authenticated;
revoke all on function private.new_user() from public;

-- Copia sincronizada del planificador: un registro por propósito, plan, día de hábito…
-- «ts» es la hora del cambio en el dispositivo (gana el más reciente) y «seq» el orden de llegada.
create sequence private.record_seq;
create table public.records (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  year int not null check (year between 2000 and 2100),
  path text not null check (char_length(path) between 3 and 120),
  data jsonb check (octet_length(data::text) < 20000),
  ts bigint not null,
  seq bigint not null default 0,
  primary key (user_id, year, path)
);
create index records_seq on public.records (user_id, year, seq);
create function private.stamp_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.ts <= old.ts then return null; end if;
  new.ts := least(new.ts, (extract(epoch from now()) * 1000)::bigint + 60000);
  new.seq := nextval('private.record_seq');
  return new;
end $$;
revoke all on function private.stamp_record() from public;
create trigger stamp_record before insert or update on public.records for each row execute function private.stamp_record();
alter table public.records enable row level security;
create policy "mi planificador" on public.records for select to authenticated using (user_id = (select auth.uid()));
create policy "guardar mi planificador" on public.records for insert to authenticated with check (user_id = (select auth.uid()));
create policy "cambiar mi planificador" on public.records for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.records from anon, authenticated;
grant select, insert, update on public.records to authenticated;

-- Fotos: carpeta privada por persona, visible solo para sus amigos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg']);
create policy "ver fotos" on storage.objects for select to authenticated using (
  bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or exists (
    select 1 from public.profiles p where p.id::text = (storage.foldername(objects.name))[1] and private.is_friend(p.id))));
create policy "subir fotos" on storage.objects for insert to authenticated with check (
  bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "borrar fotos" on storage.objects for delete to authenticated using (
  bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
