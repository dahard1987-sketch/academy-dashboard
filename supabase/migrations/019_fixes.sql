-- 019: 전면 검토 1차 수정
-- 1) 반 이동(enrollments.class_id UPDATE)도 온라인 과제 대상에 반영: 옛 반 과제는 취소, 새 반 미마감 과제는 대상으로
create or replace function private.learning_follow_enrollment() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('DELETE', 'UPDATE') then
    update public.learning_recipients r set revoked_at = now()
      from public.learning_assignments a
      where a.id = r.assignment_id and a.class_id = old.class_id and r.student_id = old.student_id and r.revoked_at is null;
    if tg_op = 'DELETE' then return old; end if;
  end if;
  insert into public.learning_recipients (assignment_id, student_id)
    select a.id, new.student_id from public.learning_assignments a where a.class_id = new.class_id and a.due_on >= private.seoul_today()
  on conflict (assignment_id, student_id) do update set revoked_at = null;
  return new;
end $$;
drop trigger if exists learning_follow on public.enrollments;
create trigger learning_follow after insert or delete on public.enrollments
  for each row execute function private.learning_follow_enrollment();
create trigger learning_follow_move after update of class_id, student_id on public.enrollments
  for each row when (old.class_id is distinct from new.class_id or old.student_id is distinct from new.student_id)
  execute function private.learning_follow_enrollment();

-- 이미 어긋난 자료 맞추기: 지금 반이 아닌 반의 과제 대상은 취소, 지금 반의 미마감 과제는 대상으로
-- (대상을 손으로 취소하는 화면은 없다. 취소는 수강이 빠질 때만 생긴다)
update public.learning_recipients r set revoked_at = now()
  from public.learning_assignments a
  where a.id = r.assignment_id and r.revoked_at is null
    and not exists (select 1 from public.enrollments e where e.class_id = a.class_id and e.student_id = r.student_id);
insert into public.learning_recipients (assignment_id, student_id)
  select a.id, e.student_id from public.learning_assignments a join public.enrollments e on e.class_id = a.class_id
  where a.due_on >= private.seoul_today()
on conflict (assignment_id, student_id) do update set revoked_at = null;
