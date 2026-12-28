-- 030: 학생 진도 리셋을 한 번 되돌린다. 지운 것을 7일 동안 보관(학생과 시험마다 마지막 리셋 하나)
create table public.vocab_undo (
  student_id text not null references public.students(id) on delete cascade,
  test_id int not null references public.word_tests(id) on delete cascade,
  made_at timestamptz not null default now(),
  state jsonb not null, runs jsonb not null, phases jsonb not null,
  primary key (student_id, test_id));
create index vocab_undo_test_idx on public.vocab_undo (test_id);
alter table public.vocab_undo enable row level security;
create policy staff_read on public.vocab_undo for select to authenticated using ((select private.is_staff()));
revoke all on public.vocab_undo from anon, authenticated;
grant select (student_id, test_id, made_at) on public.vocab_undo to authenticated;

-- 지운 행을 돌려준다(보관용)
drop function private.vocab_clear(int, text);
create function private.vocab_clear(p_test int, p_who text, out st jsonb, out ru jsonb, out ph jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  with x as (delete from public.vocab_state where student_id = p_who and card_id in (
    select private.vocab_test_cards(p_test)
    union select c.id from (
      select b.verbs_book_id book, max(ceil(d.n / 2.0)) k from public.word_test_days t
        join public.vocab_days d on d.id = t.day_id join public.vocab_books b on b.id = d.book_id
      where t.test_id = p_test and b.verbs_book_id is not null group by 1) m
    join public.vocab_days vd on vd.book_id = m.book and vd.n = m.k
    join public.vocab_cards c on c.day_id = vd.id) returning *) select coalesce(jsonb_agg(to_jsonb(x)), '[]') into st from x;
  with x as (delete from public.vocab_runs where student_id = p_who and test_id = p_test and finished_at is null returning *)
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into ru from x;
  with x as (delete from public.study_phases where student_id = p_who and test_id = p_test returning *)
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into ph from x;
end $$;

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
  on conflict (student_id, test_id) do update set made_at = now(), state = excluded.state, runs = excluded.runs, phases = excluded.phases;
end $$;

-- 되돌리기: 리셋 뒤에 새로 외운 단어는 더 높은 단계를 남긴다. 한 번 쓰면 없어진다
create function public.vocab_unreset(p_test int, p_student text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.vocab_undo;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.vocab_undo where student_id = p_student and test_id = p_test and made_at >= now() - interval '7 days' returning * into u;
  if not found then raise exception 'no_undo' using errcode = 'P0002'; end if;
  insert into public.vocab_state as s select r.* from jsonb_populate_recordset(null::public.vocab_state, u.state) r
    where exists (select 1 from public.vocab_cards c where c.id = r.card_id)
  on conflict (student_id, card_id) do update set status = excluded.status, hard = s.hard or excluded.hard, seen = s.seen + excluded.seen,
    last_at = greatest(s.last_at, excluded.last_at), level = excluded.level, debt = excluded.debt where excluded.level >= s.level;
  insert into public.vocab_runs select * from jsonb_populate_recordset(null::public.vocab_runs, u.runs) on conflict (id) do nothing;
  insert into public.study_phases as p select * from jsonb_populate_recordset(null::public.study_phases, u.phases)
  on conflict (student_id, test_id, mode) do update set dir = excluded.dir, targets = excluded.targets, solved = excluded.solved,
    opened_at = excluded.opened_at, days = excluded.days;
end $$;

revoke all on function private.vocab_clear(int, text) from public, anon, authenticated, service_role;
revoke all on function public.vocab_unreset(int, text) from public, anon, service_role;
grant execute on function public.vocab_unreset(int, text) to authenticated;
