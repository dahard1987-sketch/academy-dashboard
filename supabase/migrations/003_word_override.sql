-- 단어시험 예외 처리: 봐줌(leniency) · 면제권(ticket). 값이 있으면 점수와 상관없이 통과로 본다.
alter table public.word_test_results
  add column if not exists override text check (override in ('leniency', 'ticket'));
