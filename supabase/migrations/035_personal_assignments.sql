-- 035 개인 과제: 온라인 과제를 반이나 학생 한 명에게 낸다(둘 중 하나). 여러 학생이면 학생마다 한 건.
-- 개인 과제는 학생을 따라간다: 반을 옮기거나 학기가 바뀌어도 남고, 날짜로만 열고 닫는다
alter table public.learning_assignments alter column class_id drop not null;
alter table public.learning_assignments add column student_id text references public.students(id) on delete cascade;
alter table public.learning_assignments add constraint learning_assignments_target_check check (num_nonnulls(class_id, student_id) = 1);
create index learning_assignments_student_idx on public.learning_assignments (student_id) where student_id is not null;
create index learning_assignments_due_idx on public.learning_assignments (due_on);

-- 받는 사람은 트리거만 만든다. 누구에게 낸 무슨 활동인지는 낸 뒤에 바꾸지 않는다(지우고 다시 낸다)
revoke insert, update, delete on public.learning_recipients from authenticated;
revoke update on public.learning_assignments from authenticated;
grant update (title, opens_on, due_on, config) on public.learning_assignments to authenticated;

create or replace function private.learning_fill_recipients() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.learning_recipients (assignment_id, student_id)
    select new.id, new.student_id where new.student_id is not null
    union select new.id, e.student_id from public.enrollments e where e.class_id = new.class_id
  on conflict do nothing;
  return new;
end $$;

create or replace function private.learning_recipient_check() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.learning_assignments a where a.id = new.assignment_id and (a.student_id = new.student_id
       or exists (select 1 from public.enrollments e where e.class_id = a.class_id and e.student_id = new.student_id))) then
    raise exception 'not_enrolled' using errcode = '23514';
  end if;
  return new;
end $$;

-- 반 과제는 그 반의 학기가 시작돼야 열린다. 개인 과제(null)는 늘
create function private.class_open(p_class text) returns boolean language sql stable security definer set search_path = '' as $$
  select p_class is null or coalesce(private.class_start(p_class) <= now(), false) $$;
revoke all on function private.class_open(text) from public, anon, authenticated;

create or replace function private.my_assignment_ids() returns setof bigint language sql stable security definer set search_path = '' as $$
  select r.assignment_id from public.learning_recipients r join public.learning_assignments a on a.id = r.assignment_id
  where r.student_id in (select private.my_student_ids()) and a.opens_on <= private.seoul_today() and private.class_open(a.class_id) $$;

create or replace function private.can_listen(p_key text, p_version int) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
    join public.learning_recipients r on r.student_id = p.student_id and r.revoked_at is null
    join public.learning_assignments a on a.id = r.assignment_id
    where p.user_id = (select auth.uid()) and p.role = 'student' and a.app = 'listening' and a.activity = p_key and a.content_version = p_version
      and a.opens_on <= private.seoul_today() and private.class_open(a.class_id)) $$;

-- 아래 둘은 012, 034와 같고 개인 과제만 더했다
create or replace function public.submit_attempt(p_id uuid, p_assignment bigint, p_score int, p_max int, p_payload jsonb)
returns public.learning_attempts language plpgsql security definer set search_path = '' as $$
declare
  me text; a public.learning_assignments; r public.learning_recipients; old public.learning_attempts; row public.learning_attempts;
begin
  select student_id into me from public.profiles where user_id = (select auth.uid()) and role = 'student';
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  select * into old from public.learning_attempts where id = p_id;
  if found then
    if old.student_id = me and old.assignment_id = p_assignment and old.score = p_score and old.max_score = p_max
       and old.payload = coalesce(p_payload, '{}'::jsonb) then return old; end if;
    raise exception 'duplicate_id' using errcode = '23505';
  end if;
  select * into a from public.learning_assignments where id = p_assignment;
  select * into r from public.learning_recipients where assignment_id = p_assignment and student_id = me;
  if a.id is null or r.assignment_id is null or r.revoked_at is not null then raise exception 'not_assigned' using errcode = '42501'; end if;
  if a.class_id is not null and not exists (select 1 from public.enrollments where class_id = a.class_id and student_id = me) then raise exception 'not_assigned' using errcode = '42501'; end if;
  if private.seoul_today() < a.opens_on or private.seoul_today() > a.due_on or not private.class_open(a.class_id) then
    raise exception 'closed' using errcode = '22023';
  end if;
  if p_max <> (a.config->>'questionCount')::int or p_score < 0 or p_score > p_max or jsonb_typeof(coalesce(p_payload, '{}'::jsonb)) <> 'object'
     or length(coalesce(p_payload, '{}'::jsonb)::text) > 8000 or jsonb_typeof(p_payload->'wrong') is distinct from 'array'
     or jsonb_array_length(p_payload->'wrong') <> p_max - p_score
     or exists (select 1 from jsonb_array_elements(p_payload->'wrong') w where jsonb_typeof(w) <> 'string') then
    raise exception 'bad_result' using errcode = '22023';
  end if;
  begin
    insert into public.learning_attempts (id, assignment_id, student_id, score, max_score, passed, payload)
      values (p_id, p_assignment, me, p_score, p_max, p_score >= (a.config->>'passCorrect')::int, coalesce(p_payload, '{}'::jsonb))
      returning * into row;
  exception when unique_violation then
    select * into old from public.learning_attempts where id = p_id;
    if old.student_id = me and old.assignment_id = p_assignment and old.score = p_score and old.max_score = p_max
       and old.payload = coalesce(p_payload, '{}'::jsonb) then return old; end if;
    raise exception 'duplicate_id' using errcode = '23505';
  end;
  return row;
end $$;

create or replace function public.listening_save(p_assignment bigint, p_words jsonb, p_ms bigint) returns void language plpgsql security definer set search_path = '' as $$
declare me text; a public.learning_assignments;
begin
  select student_id into me from public.profiles where user_id = (select auth.uid()) and role = 'student';
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  -- 제출과 순서를 맞춘다: 통과한 뒤 늦게 온 저장이 초안을 되살리지 않게
  perform 1 from public.learning_recipients where assignment_id = p_assignment and student_id = me and revoked_at is null for update;
  if not found then raise exception 'not_assigned' using errcode = '42501'; end if;
  select * into a from public.learning_assignments where id = p_assignment;
  if a.app <> 'listening' then raise exception 'not_assigned' using errcode = '42501'; end if;
  if private.seoul_today() < a.opens_on or not private.class_open(a.class_id) then raise exception 'closed' using errcode = '22023'; end if;
  if jsonb_typeof(p_words) is distinct from 'object' or length(p_words::text) > 20000
     or exists (select 1 from jsonb_each(p_words) e where e.key !~ '^[0-9]{1,4}$' or jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 32) then
    raise exception 'bad_words' using errcode = '22023';
  end if;
  insert into public.listening_found as f (student_id, key, version, words)
    values (me, a.activity, a.content_version, coalesce((select jsonb_object_agg(k, private.seoul_today()) from jsonb_object_keys(p_words) k), '{}'))
    on conflict (student_id, key, version) do update set words = excluded.words || f.words; -- 처음 맞힌 날을 지킨다
  if private.seoul_today() > a.due_on or exists (select 1 from public.learning_attempts where assignment_id = p_assignment and student_id = me and passed) then return; end if;
  insert into public.listening_drafts as d (assignment_id, student_id, words, ms) values (p_assignment, me, p_words, least(greatest(coalesce(p_ms, 0), 0), 86400000))
    on conflict (assignment_id, student_id) do update set words = d.words || excluded.words, ms = greatest(d.ms, excluded.ms), updated_at = now();
end $$;
