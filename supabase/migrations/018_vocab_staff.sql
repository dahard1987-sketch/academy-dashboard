-- 018: 원장, 강사도 학생처럼 단어 학습 진도와 기록을 쌓는다. 학습자 키는 'staff:' || 로그인 id.
-- 학생 진도 화면(반 수강생 기준)에는 나오지 않는다. 교직원만 시험 범위 진도를 지우거나(리셋) 모두 외움으로(통과) 바꿀 수 있다.

-- 학습자 키가 학생 id가 아닐 수 있으므로 students 외래키를 지우고, 학생 삭제 때 지우는 일은 트리거가 한다
alter table public.vocab_state drop constraint vocab_state_student_id_fkey;
alter table public.vocab_stars drop constraint vocab_stars_student_id_fkey;
alter table public.vocab_runs drop constraint vocab_runs_student_id_fkey;

create or replace function private.vocab_drop_student() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.vocab_state where student_id = old.id;
  delete from public.vocab_stars where student_id = old.id;
  delete from public.vocab_runs where student_id = old.id;
  return old;
end $$;
create trigger vocab_drop_student after delete on public.students for each row execute function private.vocab_drop_student();

-- 나(학생이면 학생 id, 교직원이면 'staff:' || 로그인 id)
create or replace function private.vocab_me() returns text language sql stable security definer set search_path = '' as $$
  select case when p.role = 'student' then p.student_id
              when p.role in ('director', 'teacher') then 'staff:' || p.user_id::text end
  from public.profiles p where p.user_id = (select auth.uid()) $$;

-- 학생은 그 시험 반 수강생이고 반 학기가 시작됐을 때, 교직원은 어느 시험이든
create or replace function private.vocab_enrolled(p_test int, p_student text) returns boolean language sql stable security definer set search_path = '' as $$
  select case when p_student like 'staff:%' then p_student = private.vocab_me() and exists (select 1 from public.word_tests where id = p_test)
    else exists (select 1 from public.word_tests t join public.enrollments e on e.class_id = t.class_id
                 where t.id = p_test and e.student_id = p_student and private.class_start(t.class_id) <= now()) end $$;


create or replace function public.vocab_star(p_card uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me();
begin
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  if p_on then
    if not exists (select 1 from public.vocab_cards c where c.id = p_card
                   and (me like 'staff:%' or c.day_id in (select private.vocab_my_day_ids()))) then
      raise exception 'not_assigned' using errcode = '42501';
    end if;
    insert into public.vocab_stars values (me, p_card) on conflict do nothing;
  else
    delete from public.vocab_stars where student_id = me and card_id = p_card;
  end if;
end $$;

-- 교직원: 내 진도 리셋(시험 범위 카드의 단계, 부채, 끝나지 않은 회차를 지운다. 별표는 둔다)
create or replace function public.vocab_staff_reset(p_test int)
returns void language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me();
begin
  if me is null or me not like 'staff:%' then raise exception 'not_staff' using errcode = '42501'; end if;
  delete from public.vocab_state where student_id = me and card_id in (select private.vocab_test_cards(p_test));
  delete from public.vocab_runs where student_id = me and test_id = p_test and finished_at is null;
end $$;

-- 교직원: 통과(시험 범위 카드를 모두 외움으로)
create or replace function public.vocab_staff_pass(p_test int)
returns void language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me();
begin
  if me is null or me not like 'staff:%' then raise exception 'not_staff' using errcode = '42501'; end if;
  insert into public.vocab_state (student_id, card_id, status, hard, seen, last_at, level, debt)
    select me, c, 'known', false, 0, now(), 3, 0 from private.vocab_test_cards(p_test) c
  on conflict (student_id, card_id) do update set status = 'known', level = 3, debt = 0, last_at = now();
  delete from public.vocab_runs where student_id = me and test_id = p_test and finished_at is null;
end $$;

revoke execute on function public.vocab_staff_reset(int), public.vocab_staff_pass(int) from public, anon, service_role;
grant execute on function public.vocab_staff_reset(int), public.vocab_staff_pass(int) to authenticated;
