-- Bookr 완독 권수 → reading_logs 자동 기록 (마포 캠퍼스만)
-- 권수 = 완독(status='completed')한 서로 다른 책 수. 같은 책 재독은 1권.

-- 1) Bookr 계정 ↔ 학생 자동 연결: 한글 이름이 하나로 맞으면 연결, 여럿이면 반 이름으로 가른다. 못 가르면 비워 둔다.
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
  pick as (
    select bookr_id, min(sid) sid from c where n = 1 or cls_ok
    group by bookr_id having count(*) = 1)
  update public.bookr_students bs set student_id = pick.sid from pick where bs.bookr_id = pick.bookr_id;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- 2) 학생별 누계를 오늘(서울) 날짜로 기록. 값이 직전 기록과 같으면 남기지 않는다. 자동 기록은 recorded_by가 비어 있다.
create or replace function private.bookr_apply_reading(p_bookr_ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  create temp table _cnt on commit drop as
    select bs.student_id, count(distinct r.title) filter (where r.status = 'completed')::int n
    from public.bookr_students bs left join public.bookr_reads r on r.bookr_id = bs.bookr_id
    where bs.student_id in (select student_id from public.bookr_students where bookr_id = any(p_bookr_ids) and student_id is not null)
    group by bs.student_id;
  delete from public.reading_logs l using _cnt where l.student_id = _cnt.student_id and l.recorded_on = d and l.recorded_by is null;
  insert into public.reading_logs (student_id, books_total, recorded_on)
    select c.student_id, c.n, d from _cnt c
    where c.n is distinct from (select l.books_total from public.reading_logs l where l.student_id = c.student_id
                                order by l.recorded_on desc, l.id desc limit 1);
  drop table _cnt;
end $$;

create or replace function private.bookr_reads_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.bookr_apply_reading(array(select distinct bookr_id from new_rows));
  return null;
end $$;
drop trigger if exists bookr_reads_to_reading on public.bookr_reads;
create trigger bookr_reads_to_reading after insert on public.bookr_reads
  referencing new table as new_rows for each statement execute function private.bookr_reads_changed();

create or replace function private.bookr_link_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.student_id is not null then perform private.bookr_apply_reading(array[new.bookr_id]); end if;
  return null;
end $$;
drop trigger if exists bookr_link_to_reading on public.bookr_students;
create trigger bookr_link_to_reading after update of student_id on public.bookr_students
  for each row when (new.student_id is distinct from old.student_id) execute function private.bookr_link_changed();

-- 3) 처음 한 번: 자동 연결(연결 트리거가 오늘 누계를 기록) + 지난 8주 금요일 누계로 "이번 주 +n"이 바로 맞게
select private.bookr_auto_link();
insert into public.reading_logs (student_id, books_total, recorded_on)
select bs.student_id,
       count(distinct r.title) filter (where r.status = 'completed' and r.completed_at < (g.f + 1)::timestamp at time zone 'Asia/Seoul')::int,
       g.f
from (select (date_trunc('week', (now() at time zone 'Asia/Seoul')::date)::date - 3 - 7 * k) f from generate_series(0, 7) k) g
cross join public.bookr_students bs
left join public.bookr_reads r on r.bookr_id = bs.bookr_id
where bs.student_id is not null and g.f < (now() at time zone 'Asia/Seoul')::date
group by bs.student_id, g.f;
