-- 031: 시험 하나의 진도를 반 전체에서 지우고, 한 번 되돌린다. batch: 반 전체 리셋으로 함께 지운 묶음(한 명 리셋은 null)
alter table public.vocab_undo add column batch timestamptz;
grant select (batch) on public.vocab_undo to authenticated;

-- 한 명 리셋은 묶음에서 빠진다
create or replace function public.vocab_reset(p_test int, p_student text) returns void
language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.word_tests t join public.enrollments e on e.class_id = t.class_id
                 where t.id = p_test and e.student_id = p_student) then
    raise exception 'not_assigned' using errcode = 'P0002';
  end if;
  delete from public.vocab_undo where made_at < now() - interval '7 days';
  select * into o from private.vocab_clear(p_test, p_student);
  if o.st = '[]' and o.ru = '[]' and o.ph = '[]' then return; end if; -- 지운 것이 없으면 앞서 보관한 것을 덮지 않는다
  insert into public.vocab_undo (student_id, test_id, state, runs, phases) values (p_student, p_test, o.st, o.ru, o.ph)
  on conflict (student_id, test_id) do update set made_at = now(), state = excluded.state, runs = excluded.runs, phases = excluded.phases, batch = null;
end $$;

create function public.vocab_reset_class(p_test int) returns void
language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  for s in select e.student_id from public.word_tests t join public.enrollments e on e.class_id = t.class_id where t.id = p_test order by 1 loop
    perform public.vocab_reset(p_test, s);
    update public.vocab_undo set batch = now() where student_id = s and test_id = p_test and made_at = now(); -- 이번에 지운 것이 있는 학생만
  end loop;
end $$;

-- 마지막 반 전체 리셋만 되돌린다. 그 뒤에 한 명씩 되돌리거나 다시 리셋한 학생은 건드리지 않는다
create function public.vocab_unreset_class(p_test int) returns void
language plpgsql security definer set search_path = '' as $$
declare s text; n int := 0;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  for s in select student_id from public.vocab_undo where test_id = p_test and made_at >= now() - interval '7 days'
      and batch = (select max(batch) from public.vocab_undo where test_id = p_test) order by 1 loop
    perform public.vocab_unreset(p_test, s); n := n + 1;
  end loop;
  if n = 0 then raise exception 'no_undo' using errcode = 'P0002'; end if;
end $$;

revoke all on function public.vocab_reset_class(int), public.vocab_unreset_class(int) from public, anon, service_role;
grant execute on function public.vocab_reset_class(int), public.vocab_unreset_class(int) to authenticated;
