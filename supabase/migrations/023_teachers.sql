-- 023: 선생님 추가와 삭제(원장만), 담임 이력
-- 삭제해도 선생님 행과 계정 행은 남긴다(지난 학기 반, 수강 이력, 상담 작성자 이름). removed_at이 있으면 고르는 목록에서 빠지고 로그인과 직원 권한이 막힌다.
alter table public.teachers add column removed_at timestamptz;
drop policy if exists staff_all on public.teachers;
create policy director_all on public.teachers for all to authenticated using ((select private.is_director())) with check ((select private.is_director()));

create or replace function private.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role = 'director' or (p.role = 'teacher' and t.removed_at is null)
    from public.profiles p left join public.teachers t on t.id = p.teacher_id where p.user_id = (select auth.uid())), false) $$;

-- 018과 같고, 삭제한 선생님은 남은 토큰으로도 단어 학습을 못 한다
create or replace function private.vocab_me() returns text language sql stable security definer set search_path = '' as $$
  select case when p.role = 'student' then p.student_id
              when p.role in ('director', 'teacher') and private.is_staff() then 'staff:' || p.user_id::text end
  from public.profiles p where p.user_id = (select auth.uid()) $$;

-- 014와 같고, 삭제한 선생님의 비밀번호는 바꾸지 않는다
create or replace function public.reset_password(p_user uuid, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_director() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not private.password_ok(p_new) then raise exception 'password_rule' using errcode = '22023'; end if;
  if exists (select 1 from public.profiles p join public.teachers t on t.id = p.teacher_id where p.user_id = p_user and t.removed_at is not null) then
    raise exception 'no_user' using errcode = 'P0002';
  end if;
  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf', 10)) where id = p_user;
  if not found then raise exception 'no_user' using errcode = 'P0002'; end if;
  perform private.drop_sessions(p_user);
end $$;

-- 담임 이력: 학기 중에 담임이 바뀌어도 수강 이력에 그때 선생님이 나온다. classes 트리거만 쓴다.
create table public.class_homerooms (
  id bigint generated always as identity primary key,
  class_id text not null references public.classes(id) on delete cascade,
  teacher_id text not null references public.teachers(id),
  started_at timestamptz not null, ended_at timestamptz,
  check (ended_at is null or ended_at >= started_at));
create index class_homerooms_class_idx on public.class_homerooms (class_id);
create index class_homerooms_teacher_idx on public.class_homerooms (teacher_id);
alter table public.class_homerooms enable row level security;
create policy staff_read on public.class_homerooms for select to authenticated using ((select private.is_staff()));
create policy own_rows on public.class_homerooms for select to authenticated using (class_id in (
  select h.class_id from public.enrollment_history h where h.student_id in (select private.my_student_ids())));
revoke all on public.class_homerooms from anon, authenticated;
grant select on public.class_homerooms to authenticated;

create or replace function private.homeroom_log() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.homeroom_teacher_id is not distinct from old.homeroom_teacher_id then return null; end if;
    -- 아직 시작하지 않은 학기의 담임은 맡은 적이 없으므로 남기지 않는다
    delete from public.class_homerooms where class_id = new.id and ended_at is null and started_at > now();
    update public.class_homerooms set ended_at = now() where class_id = new.id and ended_at is null;
  end if;
  if new.homeroom_teacher_id is not null then
    insert into public.class_homerooms (class_id, teacher_id, started_at)
      values (new.id, new.homeroom_teacher_id, greatest(now(), coalesce(private.class_start(new.id), now())));
  end if;
  return null;
end $$;
create trigger classes_homeroom_log after insert or update of homeroom_teacher_id on public.classes
  for each row execute function private.homeroom_log();
insert into public.class_homerooms (class_id, teacher_id, started_at)
  select c.id, c.homeroom_teacher_id, coalesce(private.class_start(c.id), now()) from public.classes c where c.homeroom_teacher_id is not null;

-- 추가: 선생님, 로그인, 계정을 한 번에. 삭제한 선생님과 아이디와 이름이 모두 같으면 되살린다
create or replace function public.teacher_add(p_id text, p_name text, p_kind text, p_room text, p_honorific text, p_pw text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid;
  mail text := p_id || '@mpick.local';
  hash text;
begin
  if not private.is_director() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null or p_id !~ '^[a-z][a-z0-9._-]{1,19}$' or coalesce(trim(p_name), '') = '' then raise exception 'bad_input' using errcode = '22023'; end if;
  if not private.password_ok(p_pw) then raise exception 'password_rule' using errcode = '22023'; end if;
  hash := extensions.crypt(p_pw, extensions.gen_salt('bf', 10));

  update public.teachers set removed_at = null, kind = p_kind, room_id = p_room, honorific = p_honorific
    where id = p_id and name = trim(p_name) and removed_at is not null;
  if found then
    select user_id into uid from public.profiles where teacher_id = p_id and role = 'teacher';
    if uid is not null then
      update auth.users set encrypted_password = hash where id = uid;
      return;
    end if;
  else
    if exists (select 1 from public.teachers where id = p_id) then raise exception 'taken' using errcode = '23505'; end if;
    insert into public.teachers (id, name, kind, room_id, honorific) values (p_id, trim(p_name), p_kind, p_room, p_honorific);
  end if;

  if exists (select 1 from public.profiles where lower(login_id) = p_id) or exists (select 1 from auth.users where lower(email) = mail) then
    raise exception 'taken' using errcode = '23505';
  end if;
  uid := gen_random_uuid();
  if to_regclass('auth.identities') is null then  -- 로컬 DB의 간단한 auth
    insert into auth.users (id, email, encrypted_password) values (uid, mail, hash);
  else
    execute $q$insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', $1, 'authenticated', 'authenticated', $2, $3, now(),
        '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')$q$ using uid, mail, hash;
    execute $q$insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
      values ($1::text, $1, jsonb_build_object('sub', $1::text, 'email', $2, 'email_verified', true), 'email', now(), now())$q$ using uid, mail;
  end if;
  insert into public.profiles (user_id, login_id, role, display_name, teacher_id) values (uid, p_id, 'teacher', trim(p_name), p_id);
end $$;

-- 삭제: 이번 학기와 다음 학기 반의 담임과 시간표 칸을 p_to(없으면 비움)로 넘기고 로그인을 막는다. 지난 학기는 그대로
create or replace function public.teacher_remove(p_id text, p_to text) returns void
language plpgsql security definer set search_path = '' as $$
declare u record;
begin
  if not private.is_director() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_to = p_id or (p_to is not null and not exists (select 1 from public.teachers where id = p_to and removed_at is null)) then
    raise exception 'bad_input' using errcode = '22023';
  end if;
  update public.teachers set removed_at = now() where id = p_id and removed_at is null;
  if not found then raise exception 'no_teacher' using errcode = 'P0002'; end if;
  update public.classes c set homeroom_teacher_id = p_to from public.terms t
    where t.id = c.term_id and t.end_date > private.seoul_today() and c.homeroom_teacher_id = p_id;
  update public.timetable_slots s set teacher_id = p_to from public.classes c join public.terms t on t.id = c.term_id
    where c.id = s.class_id and t.end_date > private.seoul_today() and s.teacher_id = p_id;
  for u in select user_id from public.profiles where teacher_id = p_id and role = 'teacher' loop
    update auth.users set encrypted_password = extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf', 10)) where id = u.user_id;
    perform private.drop_sessions(u.user_id);
  end loop;
end $$;

revoke all on function private.homeroom_log() from public;
revoke all on function public.teacher_add(text, text, text, text, text, text), public.teacher_remove(text, text) from public, anon, service_role;
grant execute on function public.teacher_add(text, text, text, text, text, text), public.teacher_remove(text, text) to authenticated;
