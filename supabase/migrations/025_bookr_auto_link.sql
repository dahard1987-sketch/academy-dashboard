-- 025: 새로 생긴 Bookr 계정을 자동으로 학생과 연결. 긁어오기가 끝날 때(bookr_sync_runs에 한 줄이 들어올 때)마다 아직 안 붙은 계정만 본다.
-- 사람이 안 보는 사이에 도니 001보다 조심한다: 이미 다른 계정이 붙은 학생이나, 한 번에 두 계정이 같은 학생을 가리키면 비워 둔다.
create or replace function private.bookr_auto_link() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  with b as (
    select bookr_id, substring(name from '^[가-힣]+') ko,
           lower(regexp_replace(coalesce(class_name, ''), '[^A-Za-z0-9]', '', 'g')) cn
    from public.bookr_students where campus = '마포' and student_id is null),
  c as (
    select b.bookr_id, s.id sid,
      count(*) over (partition by b.bookr_id) n,
      exists (select 1 from public.enrollments e join public.classes k on k.id = e.class_id
              where e.student_id = s.id and b.cn like '%' || lower(regexp_replace(k.name, '[^A-Za-z0-9]', '', 'g')) || '%') cls_ok
    from b join public.students s on s.name_ko = b.ko),
  one as (
    select bookr_id, min(sid) sid from c where n = 1 or cls_ok
    group by bookr_id having count(*) = 1),
  pick as (
    select min(bookr_id) bookr_id, sid from one
    where not exists (select 1 from public.bookr_students x where x.student_id = one.sid)
    group by sid having count(*) = 1)
  update public.bookr_students bs set student_id = pick.sid from pick where bs.bookr_id = pick.bookr_id;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- 연결이 실패해도 긁어오기 기록은 남는다
create or replace function private.bookr_run_done() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.bookr_auto_link();
  return null;
exception when others then
  raise warning 'bookr_auto_link: %', sqlerrm;
  return null;
end $$;
drop trigger if exists bookr_run_auto_link on public.bookr_sync_runs;
create trigger bookr_run_auto_link after insert on public.bookr_sync_runs for each statement execute function private.bookr_run_done();
revoke execute on function private.bookr_auto_link(), private.bookr_run_done() from public, anon, authenticated;
