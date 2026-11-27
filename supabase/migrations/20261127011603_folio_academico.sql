create schema if not exists folio_private;
revoke all on schema folio_private from public;
grant usage on schema folio_private to authenticated;

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  university text not null check (length(trim(university)) between 1 and 160),
  sector text not null, career text not null, active_term text not null,
  class_alerts boolean not null default false
);
create table public.terms (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  starts date not null, ends date not null check (ends >= starts),
  primary key(user_id,name)
);
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  creator uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('course','thesis')),
  title text not null check (length(trim(title)) between 1 and 140),
  term text not null, objective text not null default '' check (length(objective)<=4000)
);
create unique index module_owner_title on public.modules(creator,term,kind,lower(trim(title)));
create table public.memberships (
  user_id uuid not null references auth.users on delete cascade,
  module_id uuid not null references public.modules on delete cascade,
  term text not null, primary key(user_id,module_id),
  foreign key(user_id,term) references public.terms(user_id,name)
);
create index membership_module on public.memberships(module_id,user_id);
create index membership_term on public.memberships(user_id,term);
create table public.classes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(),
  module_id uuid not null, weekday int not null check(weekday between 1 and 7),
  starts time not null, ends time not null check(ends > starts), room text not null default '',
  foreign key(user_id,module_id) references public.memberships on delete cascade,
  unique(user_id,module_id,weekday,starts)
);
create table public.entries (
  id uuid primary key default gen_random_uuid(), module_id uuid not null references public.modules on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check(kind in ('task','note','progress','log','reminder')),
  title text not null check(length(trim(title)) between 1 and 180),
  body text not null default '' check(length(body)<=16000),
  category text not null default '', quantity numeric, unit text not null default '',
  event_at timestamptz not null default now(), done boolean not null default false,
  photo text check (photo is null or photo like (module_id::text || '/' || author::text || '/%')),
  created_at timestamptz not null default now()
);
create index entry_feed on public.entries(module_id,kind,event_at desc,id);
create index entry_upcoming on public.entries(module_id,event_at) where kind in ('task','reminder') and not done;
create index entry_author on public.entries(author);
create table public.grades (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(),
  module_id uuid not null, title text not null check(length(trim(title)) between 1 and 140),
  score numeric not null check(score between 0 and 5), final boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key(user_id,module_id) references public.memberships on delete cascade
);
create index grades_module on public.grades(user_id,module_id);
create unique index one_final_grade on public.grades(user_id,module_id) where final;
create table folio_private.invites (
  module_id uuid primary key references public.modules on delete cascade,
  code uuid unique not null default gen_random_uuid(), expires_at timestamptz not null
);

alter table public.profiles enable row level security;
alter table public.terms enable row level security;
alter table public.modules enable row level security;
alter table public.memberships enable row level security;
alter table public.classes enable row level security;
alter table public.entries enable row level security;
alter table public.grades enable row level security;
alter table folio_private.invites enable row level security;

revoke all on public.profiles, public.terms, public.modules, public.memberships, public.classes, public.entries, public.grades from anon, authenticated, public;
grant select,insert,update on public.profiles,public.terms to authenticated;
grant select on public.modules,public.memberships to authenticated;
grant update(objective) on public.modules to authenticated;
grant select,delete on public.classes to authenticated;
grant select,insert,delete on public.grades,public.entries to authenticated;
grant update(done) on public.entries to authenticated;
create policy profile_own on public.profiles for all to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy terms_own on public.terms for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy own_memberships on public.memberships for select to authenticated using(user_id=(select auth.uid()));
create policy module_read on public.modules for select to authenticated using(id in (select module_id from public.memberships where user_id=(select auth.uid())));
create policy module_objective on public.modules for update to authenticated using(creator=(select auth.uid())) with check(creator=(select auth.uid()));
create policy classes_own on public.classes for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy grades_own on public.grades for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy entry_read on public.entries for select to authenticated using(module_id in (select module_id from public.memberships where user_id=(select auth.uid())));
create policy entry_create on public.entries for insert to authenticated with check(author=(select auth.uid()) and module_id in (select module_id from public.memberships where user_id=(select auth.uid())));
create policy entry_remove on public.entries for delete to authenticated using(author=(select auth.uid()) and module_id in (select module_id from public.memberships where user_id=(select auth.uid())));
create policy entry_complete on public.entries for update to authenticated using(kind in ('task','reminder') and module_id in (select module_id from public.memberships where user_id=(select auth.uid()))) with check(module_id in (select module_id from public.memberships where user_id=(select auth.uid())));

-- Only these bounded operations may write memberships or read invitation codes.
create function folio_private.make_module(p_title text,p_kind text,p_term text,p_objective text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); m uuid;
begin
  if u is null or not exists(select 1 from public.terms where user_id=u and name=p_term) then raise exception 'Semestre inválido'; end if;
  insert into public.modules(creator,title,kind,term,objective) values(u,trim(p_title),p_kind,p_term,p_objective)
    on conflict (creator,term,kind,(lower(trim(title)))) do update set title=excluded.title returning id into m;
  insert into public.memberships values(u,m,p_term) on conflict do nothing;
  return m;
end $$;
create function public.make_module(p_title text,p_kind text,p_term text,p_objective text default '') returns uuid language sql security invoker set search_path='' as $$ select folio_private.make_module($1,$2,$3,$4) $$;

create function folio_private.save_schedule(p_term text,p_rows jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare r record; m uuid; u uuid := auth.uid();
begin
  if u is null or jsonb_array_length(p_rows) not between 1 and 100 then raise exception 'Horario inválido'; end if;
  for r in select * from jsonb_to_recordset(p_rows) as x(title text,weekday int,starts time,ends time,room text) loop
    m := folio_private.make_module(r.title,'course',p_term,'');
    insert into public.classes(user_id,module_id,weekday,starts,ends,room) values(u,m,r.weekday,r.starts,r.ends,coalesce(r.room,''))
      on conflict(user_id,module_id,weekday,starts) do update set ends=excluded.ends,room=excluded.room;
  end loop;
end $$;
create function public.save_schedule(p_term text,p_rows jsonb) returns void language sql security invoker set search_path='' as $$select folio_private.save_schedule($1,$2)$$;

create function folio_private.team_code(p_module uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare token uuid;
begin
  if not exists(select 1 from public.modules where id=p_module and creator=auth.uid()) then raise exception 'Solo el creador puede invitar'; end if;
  insert into folio_private.invites(module_id,expires_at) values(p_module,now()+interval '48 hours')
    on conflict(module_id) do update set code=gen_random_uuid(),expires_at=excluded.expires_at returning code into token;
  return token;
end $$;
create function public.team_code(p_module uuid) returns uuid language sql security invoker set search_path='' as $$select folio_private.team_code($1)$$;
create function folio_private.join_team(p_code uuid,p_term text) returns uuid language plpgsql security definer set search_path='' as $$
declare m uuid; u uuid := auth.uid();
begin
  if u is null then raise exception 'Inicia sesión'; end if;
  select module_id into m from folio_private.invites where code=p_code and expires_at>now();
  if m is null then raise exception 'Invitación inválida o vencida'; end if;
  insert into public.memberships values(u,m,p_term) on conflict do nothing;
  return m;
end $$;
create function public.join_team(p_code uuid,p_term text) returns uuid language sql security invoker set search_path='' as $$select folio_private.join_team($1,$2)$$;

revoke all on all functions in schema folio_private from public,anon;
grant execute on all functions in schema folio_private to authenticated;
revoke all on function public.make_module(text,text,text,text),public.save_schedule(text,jsonb),public.team_code(uuid),public.join_team(uuid,text) from public,anon;
grant execute on function public.make_module(text,text,text,text),public.save_schedule(text,jsonb),public.team_code(uuid),public.join_team(uuid,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('folio-photos','folio-photos',false,2097152,array['image/jpeg']);
create policy folio_photo_read on storage.objects for select to authenticated using(bucket_id='folio-photos' and (storage.foldername(name))[1] in (select module_id::text from public.memberships where user_id=(select auth.uid())));
create policy folio_photo_add on storage.objects for insert to authenticated with check(bucket_id='folio-photos' and (storage.foldername(name))[2]=(select auth.uid())::text and (storage.foldername(name))[1] in (select module_id::text from public.memberships where user_id=(select auth.uid())));
create policy folio_photo_remove on storage.objects for delete to authenticated using(bucket_id='folio-photos' and owner_id=(select auth.uid())::text);
alter publication supabase_realtime add table public.entries;
