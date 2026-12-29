-- 037: 불규칙동사를 누적하지 않는 교재(verbs_past = false). 이번 시험 Day의 회차만 낸다. 기본은 지금처럼 앞 회까지
alter table public.vocab_books add column verbs_past boolean not null default true;
update public.vocab_books set verbs_past = false, verbs_book_id = (select id from public.vocab_books where kind = 'verbs')
  where title = '능률VOCA 중등 고난도';

create or replace function private.vocab_verb_cards(p_test int) returns setof uuid language sql stable security definer set search_path = '' as $$
  select distinct c.id from public.word_test_days t
    join public.vocab_days d on d.id = t.day_id join public.vocab_books b on b.id = d.book_id
    join public.vocab_days vd on vd.book_id = b.verbs_book_id and (vd.n = ceil(d.n / 2.0) or (b.verbs_past and vd.n < ceil(d.n / 2.0)))
    join public.vocab_cards c on c.day_id = vd.id and c.active
  where t.test_id = p_test $$;

create or replace function private.vocab_my_day_ids() returns setof int language sql stable security definer set search_path = '' as $$
  with mine as (
    select distinct d.id, d.n, b.verbs_book_id, b.verbs_past from public.word_test_days w join public.word_tests t on t.id = w.test_id
      join public.vocab_days d on d.id = w.day_id join public.vocab_books b on b.id = d.book_id
    where t.class_id in (select private.my_class_ids()))
  select id from mine
  union
  select vd.id from mine m join public.vocab_days vd on vd.book_id = m.verbs_book_id
    and (vd.n = ceil(m.n / 2.0) or (m.verbs_past and vd.n < ceil(m.n / 2.0))) $$;

-- 리셋: 누적 교재는 마지막 회차만(앞 회는 다른 시험 것), 아니면 이 시험의 회차를 모두 지운다
create or replace function private.vocab_clear(p_test int, p_who text, out st jsonb, out ru jsonb, out ph jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.vocab_lock(p_who);
  with x as (delete from public.vocab_state where student_id = p_who and card_id in (
    select private.vocab_test_cards(p_test)
    union select c.id from (
      select b.verbs_book_id book, b.verbs_past past, ceil(d.n / 2.0) k, max(ceil(d.n / 2.0)) over (partition by b.verbs_book_id) top from public.word_test_days t
        join public.vocab_days d on d.id = t.day_id join public.vocab_books b on b.id = d.book_id
      where t.test_id = p_test and b.verbs_book_id is not null) m
    join public.vocab_days vd on vd.book_id = m.book and vd.n = m.k and (m.k = m.top or not m.past)
    join public.vocab_cards c on c.day_id = vd.id) returning *) select coalesce(jsonb_agg(to_jsonb(x)), '[]') into st from x;
  with x as (delete from public.vocab_runs where student_id = p_who and test_id = p_test and finished_at is null returning *)
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into ru from x;
  with x as (delete from public.study_phases where student_id = p_who and test_id = p_test returning *)
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into ph from x;
end $$;
