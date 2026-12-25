-- 학기와 교재 사용 이력. 학기는 3개월(봄 3-5, 여름 6-8, 가을 9-11, 겨울 12-2), 시작 포함 끝 제외, 서울 날짜 기준.

-- 날짜가 속한 학기 id (예 2026-winter: 2026-12-01부터 2027-02-28)
create or replace function private.term_id_of(d date) returns text language sql immutable set search_path = '' as $$
  select case
    when extract(month from d) in (1, 2) then (extract(year from d)::int - 1)::text || '-winter'
    when extract(month from d) = 12 then extract(year from d)::int::text || '-winter'
    when extract(month from d) between 3 and 5 then extract(year from d)::int::text || '-spring'
    when extract(month from d) between 6 and 8 then extract(year from d)::int::text || '-summer'
    else extract(year from d)::int::text || '-fall' end $$;
create or replace function private.seoul_today() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Seoul')::date $$;

create table public.terms (
  id text primary key, name text not null, start_date date not null, end_date date not null,
  check (end_date > start_date));
insert into public.terms values ('2026-winter', '2026 겨울', '2026-12-01', '2027-03-01');
alter table public.terms enable row level security;
create policy staff_all on public.terms for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy read_all on public.terms for select to authenticated using (true);

-- 반은 학기에 속한다. 다음 학기 반은 이전 반을 가리킨다.
alter table public.classes add column term_id text references public.terms(id);
update public.classes set term_id = '2026-winter';
alter table public.classes alter column term_id set not null;
alter table public.classes alter column term_id set default private.term_id_of(private.seoul_today());
alter table public.classes add column prev_class_id text references public.classes(id) on delete set null;
create index classes_term_idx on public.classes (term_id);

-- 담임반은 수강 행에 둔다. 학생마다 학기별 하나.
alter table public.enrollments add column is_homeroom boolean not null default false;
update public.enrollments e set is_homeroom = true from public.students s where s.id = e.student_id and s.homeroom_class_id = e.class_id;

create or replace function private.enrollment_homeroom_check() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.is_homeroom then return new; end if;
  perform 1 from public.students where id = new.student_id for update;  -- 동시 저장도 한 줄씩
  if exists (
    select 1 from public.enrollments e join public.classes c on c.id = e.class_id
    where e.student_id = new.student_id and e.is_homeroom and e.class_id <> new.class_id
      and c.term_id = (select term_id from public.classes where id = new.class_id)
      and (tg_op = 'INSERT' or e.class_id <> old.class_id)) then
    raise exception 'homeroom_taken' using errcode = '23505';
  end if;
  return new;
end $$;
create trigger enrollments_homeroom before insert or update on public.enrollments
  for each row execute function private.enrollment_homeroom_check();

-- 수강 이력: 명단(enrollments)이 바뀔 때 트리거가 남긴다. 시작 전 학기 행은 지우면 이력도 지운다.
create table public.enrollment_history (
  id bigint generated always as identity primary key,
  class_id text not null references public.classes(id) on delete cascade,
  student_id text not null references public.students(id) on delete cascade,
  started_at timestamptz not null, ended_at timestamptz,
  check (ended_at is null or ended_at >= started_at));
create index enrollment_history_student_idx on public.enrollment_history (student_id);
create index enrollment_history_class_idx on public.enrollment_history (class_id);
alter table public.enrollment_history enable row level security;
create policy staff_all on public.enrollment_history for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy own_rows on public.enrollment_history for select to authenticated using (student_id in (select private.my_student_ids()));

create or replace function private.class_start(cid text) returns timestamptz language sql stable set search_path = '' as $$
  select (t.start_date::timestamp at time zone 'Asia/Seoul') from public.classes c join public.terms t on t.id = c.term_id where c.id = cid $$;

create or replace function private.enrollment_log() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('DELETE', 'UPDATE') and (tg_op = 'DELETE' or new.class_id <> old.class_id) then
    delete from public.enrollment_history where class_id = old.class_id and student_id = old.student_id and ended_at is null and started_at > now();
    update public.enrollment_history set ended_at = now() where class_id = old.class_id and student_id = old.student_id and ended_at is null;
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.class_id <> old.class_id) then
    insert into public.enrollment_history (class_id, student_id, started_at)
      values (new.class_id, new.student_id, greatest(now(), coalesce(private.class_start(new.class_id), now())));
  end if;
  return null;
end $$;
create trigger enrollments_log after insert or update or delete on public.enrollments
  for each row execute function private.enrollment_log();

insert into public.enrollment_history (class_id, student_id, started_at)
  select e.class_id, e.student_id, private.class_start(e.class_id) from public.enrollments e;

-- 학생, 학부모는 시작 전 학기의 반 자료를 읽지 못한다.
create or replace function private.my_class_ids() returns setof text language sql stable security definer set search_path = '' as $$
  select distinct e.class_id from public.enrollments e
    join public.classes c on c.id = e.class_id join public.terms t on t.id = c.term_id
  where e.student_id in (select private.my_student_ids()) and t.start_date <= private.seoul_today() $$;

-- 다음 학기 만들기: 학기 행, 지금 학기 반 복사(이전 반 연결), 시간표 칸 복사. 이미 있으면 그대로 돌려준다.
create or replace function public.term_next() returns text language plpgsql security invoker set search_path = '' as $$
declare
  cur text := private.term_id_of(private.seoul_today());
  nxt text; s date := date_trunc('month', private.seoul_today())::date;
begin
  if not (select private.is_staff()) then raise exception 'staff only' using errcode = '42501'; end if;
  loop s := (s + interval '1 month')::date; exit when private.term_id_of(s) <> cur; end loop;  -- 다음 학기 첫날
  nxt := private.term_id_of(s);
  if exists (select 1 from public.terms where id = nxt) then return nxt; end if;
  insert into public.terms values (nxt,
    split_part(nxt, '-', 1) || ' ' || case split_part(nxt, '-', 2) when 'spring' then '봄' when 'summer' then '여름' when 'fall' then '가을' else '겨울' end,
    s, (s + interval '3 month')::date) on conflict (id) do nothing;
  if not found then return nxt; end if;  -- 동시에 누른 다른 요청이 만들었다
  create temp table _map on commit drop as
    select c.id as old_id, regexp_replace(c.id, '-[0-9]{4}-(spring|summer|fall|winter)$', '') || '-' || nxt as new_id
    from public.classes c where c.term_id = cur;
  insert into public.classes (id, name, program, days, room_id, homeroom_teacher_id, reading_platform, sort, term_id, prev_class_id)
    select m.new_id, c.name, c.program, c.days, c.room_id, c.homeroom_teacher_id, c.reading_platform, c.sort, nxt, c.id
    from public.classes c join _map m on m.old_id = c.id;
  insert into public.timetable_slots (class_id, weekday, start_time, end_time, course_id, teacher_id, room_id)
    select m.new_id, t.weekday, t.start_time, t.end_time, t.course_id, t.teacher_id, t.room_id
    from public.timetable_slots t join _map m on m.old_id = t.class_id;
  return nxt;
end $$;
revoke execute on function public.term_next() from public, anon;
grant execute on function public.term_next() to authenticated;

-- 교재 사용 이력. 반(지금 반 또는 옛 반 이름) 교재와 학생 개인 교재. 직원만.
create table public.textbook_uses (
  id bigint generated always as identity primary key,
  title text not null check (btrim(title) <> ''),
  class_id text references public.classes(id),
  historical_class_name text,
  student_id text references public.students(id) on delete cascade,
  teacher_id text references public.teachers(id) on delete set null,
  start_date date not null, end_date date, note text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  check (class_id is null or historical_class_name is null),
  check (class_id is not null or historical_class_name is not null or student_id is not null));
create index textbook_uses_class_idx on public.textbook_uses (class_id);
create index textbook_uses_student_idx on public.textbook_uses (student_id);
alter table public.textbook_uses enable row level security;
create policy staff_all on public.textbook_uses for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));

grant select, insert, update, delete on public.terms, public.enrollment_history, public.textbook_uses to authenticated;
grant execute on function private.term_id_of(date), private.seoul_today(), private.class_start(text) to authenticated;
