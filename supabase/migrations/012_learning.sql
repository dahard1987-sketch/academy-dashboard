-- 012 온라인 학습 과제: 반에 배정한 과제, 대상 학생, 제출 기록.
-- 과제는 반(학기 소속)에 붙는다. 배정하면 그 반 수강생이 대상이 된다(트리거). 날짜는 서울 날짜, 마감일 포함.
-- 제출은 submit_attempt RPC로만. 점수는 브라우저가 채점한 참고 기록이다.

create table public.learning_assignments (
  id bigint generated always as identity primary key,
  class_id text not null references public.classes(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  app text not null default 'grammar',
  activity text not null,
  content_version int not null default 1,
  config jsonb not null,
  opens_on date not null,
  due_on date not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (opens_on <= due_on),
  check ((config->>'questionCount')::int between 1 and 200 and (config->>'passCorrect')::int between 0 and (config->>'questionCount')::int)
);
create index learning_assignments_class_idx on public.learning_assignments (class_id);

create table public.learning_recipients (
  assignment_id bigint not null references public.learning_assignments(id) on delete cascade,
  student_id text not null references public.students(id) on delete cascade,
  revoked_at timestamptz,
  primary key (assignment_id, student_id)
);
create index learning_recipients_student_idx on public.learning_recipients (student_id);

create table public.learning_attempts (
  id uuid primary key,
  assignment_id bigint not null,
  student_id text not null,
  score int not null,
  max_score int not null,
  passed boolean not null,
  payload jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default now(),
  foreign key (assignment_id, student_id) references public.learning_recipients(assignment_id, student_id) on delete cascade,
  check (score between 0 and max_score)
);
create index learning_attempts_target_idx on public.learning_attempts (assignment_id, student_id);
create index learning_attempts_student_idx on public.learning_attempts (student_id);

-- 배정하면 그 반 수강생 전원이 대상
create or replace function private.learning_fill_recipients() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.learning_recipients (assignment_id, student_id)
    select new.id, e.student_id from public.enrollments e where e.class_id = new.class_id
  on conflict do nothing;
  return new;
end $$;
create trigger learning_fill after insert on public.learning_assignments
  for each row execute function private.learning_fill_recipients();

-- 직원이 대상을 직접 넣을 때(전입생)는 그 반 수강생이어야 한다
create or replace function private.learning_recipient_check() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.enrollments e join public.learning_assignments a on a.class_id = e.class_id
                 where a.id = new.assignment_id and e.student_id = new.student_id) then
    raise exception 'not_enrolled' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger learning_recipient_check before insert on public.learning_recipients
  for each row execute function private.learning_recipient_check();

-- 학생, 학부모가 볼 수 있는 과제: 대상이었고(전출해도 기록은 보인다), 열렸고, 반 학기가 시작됨
create or replace function private.my_assignment_ids() returns setof bigint language sql stable security definer set search_path = '' as $$
  select r.assignment_id from public.learning_recipients r join public.learning_assignments a on a.id = r.assignment_id
  where r.student_id in (select private.my_student_ids()) and a.opens_on <= private.seoul_today()
    and private.class_start(a.class_id) <= now() $$;

-- 수강이 바뀌면 대상도: 빠지면 그 반 과제 대상 취소(기록은 남김), 들어오면 아직 마감 안 된 과제 대상으로
create or replace function private.learning_follow_enrollment() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.learning_recipients r set revoked_at = now()
      from public.learning_assignments a
      where a.id = r.assignment_id and a.class_id = old.class_id and r.student_id = old.student_id and r.revoked_at is null;
    return old;
  end if;
  insert into public.learning_recipients (assignment_id, student_id)
    select a.id, new.student_id from public.learning_assignments a where a.class_id = new.class_id and a.due_on >= private.seoul_today()
  on conflict (assignment_id, student_id) do update set revoked_at = null;
  return new;
end $$;
create trigger learning_follow after insert or delete on public.enrollments
  for each row execute function private.learning_follow_enrollment();

alter table public.learning_assignments enable row level security;
alter table public.learning_recipients enable row level security;
alter table public.learning_attempts enable row level security;
create policy staff_all on public.learning_assignments for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy own_rows on public.learning_assignments for select to authenticated using (id in (select private.my_assignment_ids()));
create policy staff_all on public.learning_recipients for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy own_rows on public.learning_recipients for select to authenticated
  using (student_id in (select private.my_student_ids()) and assignment_id in (select private.my_assignment_ids()));
create policy staff_read on public.learning_attempts for select to authenticated using ((select private.is_staff()));
create policy staff_delete on public.learning_attempts for delete to authenticated using ((select private.is_staff()));
create policy own_rows on public.learning_attempts for select to authenticated using (student_id in (select private.my_student_ids()));

-- 제출: 학생 본인만, 대상이고 취소 안 됐고 열림에서 마감일 사이. 같은 제출 id를 같은 내용으로 다시 보내면 기존 행을 돌려준다(마감 뒤에도).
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
  if not exists (select 1 from public.enrollments where class_id = a.class_id and student_id = me) then raise exception 'not_assigned' using errcode = '42501'; end if;
  if private.seoul_today() < a.opens_on or private.seoul_today() > a.due_on or private.class_start(a.class_id) > now() then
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

grant select, insert, update, delete on public.learning_assignments, public.learning_recipients to authenticated;
grant select, delete on public.learning_attempts to authenticated;
grant execute on function public.submit_attempt(uuid, bigint, int, int, jsonb) to authenticated;
