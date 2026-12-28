-- 029: 원장, 강사가 학생 한 명의 단어시험 진도를 지운다(다시 처음부터). 되돌릴 수 없다
-- 지움: 범위 단어와 그 회 불규칙동사의 상태, 학습 길 단계, 끝나지 않은 회차. 남김: 별표, 끝낸 회차, 학습 시간, 단어시험 점수
create or replace function private.vocab_clear(p_test int, p_who text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.vocab_state where student_id = p_who and card_id in (
    select private.vocab_test_cards(p_test)
    union select c.id from (
      select b.verbs_book_id book, max(ceil(d.n / 2.0)) k from public.word_test_days t
        join public.vocab_days d on d.id = t.day_id join public.vocab_books b on b.id = d.book_id
      where t.test_id = p_test and b.verbs_book_id is not null group by 1) m
    join public.vocab_days vd on vd.book_id = m.book and vd.n = m.k
    join public.vocab_cards c on c.day_id = vd.id);
  delete from public.vocab_runs where student_id = p_who and test_id = p_test and finished_at is null;
  delete from public.study_phases where student_id = p_who and test_id = p_test;
end $$;

create or replace function public.vocab_reset(p_test int, p_student text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.word_tests t join public.enrollments e on e.class_id = t.class_id
                 where t.id = p_test and e.student_id = p_student) then
    raise exception 'not_assigned' using errcode = 'P0002';
  end if;
  perform private.vocab_clear(p_test, p_student);
end $$;

-- 교직원 자기 진도 리셋도 같은 것을 지운다
create or replace function public.vocab_staff_reset(p_test int) returns void
language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me();
begin
  if me is null or me not like 'staff:%' then raise exception 'not_staff' using errcode = '42501'; end if;
  perform private.vocab_clear(p_test, me);
end $$;

revoke all on function private.vocab_clear(int, text) from public, anon, authenticated, service_role;
revoke all on function public.vocab_reset(int, text) from public, anon, service_role;
grant execute on function public.vocab_reset(int, text) to authenticated;
