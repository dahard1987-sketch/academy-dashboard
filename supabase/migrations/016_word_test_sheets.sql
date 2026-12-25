-- 016: 단어시험지. 반의 단어 교재는 교재 사용 이력(textbook_uses)에 연결하고, 시험일 기준으로 찾는다.
alter table public.textbook_uses
  add column if not exists vocab_book_id int references public.vocab_books(id) on delete set null;
create index if not exists textbook_uses_vocab_book_idx on public.textbook_uses (vocab_book_id) where vocab_book_id is not null;

-- 만든 시험지. 같은 코드로 같은 시험지를 다시 인쇄한다(카드를 고쳐도 그대로)
create table if not exists public.word_test_sheets (
  id bigint generated always as identity primary key,
  test_id int not null references public.word_tests(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{3}-[A-Z0-9]{4}$'),
  kind text not null check (kind in ('class', 'retest')),
  book_id int references public.vocab_books(id) on delete set null,
  day_from int not null, day_to int not null check (day_to >= day_from),
  sheet jsonb not null check (jsonb_typeof(sheet) = 'object' and octet_length(sheet::text) < 200000),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists word_test_sheets_test_idx on public.word_test_sheets (test_id, created_at desc);
alter table public.word_test_sheets enable row level security;
create policy staff_all on public.word_test_sheets for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.word_test_sheets from anon;
grant select, insert, delete on public.word_test_sheets to authenticated;

-- 단어장 첫 화면: 기간 안의 단어시험마다 반, 범위(교재, Day), 학생 학습 진도, 만든 시험지 수.
-- mine: 내가 담임이거나 시간표에 내 수업이 있는 반
create or replace function public.vocab_upcoming(p_from date, p_to date)
returns table (test_id int, class_id text, class_name text, date date, range text, mine boolean,
  book_id int, book_title text, day_from int, day_to int, days int, cards int,
  students int, started int, done int, known int, sheets int)
language sql stable security definer set search_path = '' as $$
  with me as (select p.teacher_id from public.profiles p where p.user_id = auth.uid()),
  t as (
    select w.* from public.word_tests w
    where (select private.is_staff()) and w.date between p_from and p_to
  ), scope as (
    select d.test_id, c.id card_id, vd.n, vd.book_id from public.word_test_days d
      join t on t.id = d.test_id
      join public.vocab_days vd on vd.id = d.day_id
      join public.vocab_cards c on c.day_id = d.day_id and c.active
  ), rng as (
    select s.test_id, min(s.book_id) book_id, min(s.n) day_from, max(s.n) day_to,
      count(distinct s.n)::int days, count(*)::int cards from scope s group by s.test_id
  ), per as (
    select t.id test_id, e.student_id, count(v.card_id) seen, count(v.card_id) filter (where v.status = 'known') known
    from t join public.enrollments e on e.class_id = t.class_id
      left join scope s on s.test_id = t.id
      left join public.vocab_state v on v.card_id = s.card_id and v.student_id = e.student_id
    group by t.id, e.student_id
  )
  select t.id, t.class_id, c.name, t.date, t.range,
    coalesce(c.homeroom_teacher_id = (select teacher_id from me), false) or exists (
      select 1 from public.timetable_slots ts where ts.class_id = t.class_id and ts.teacher_id = (select teacher_id from me)),
    r.book_id, b.title, r.day_from, r.day_to, coalesce(r.days, 0), coalesce(r.cards, 0),
    (select count(*)::int from per where per.test_id = t.id),
    (select count(*)::int from per where per.test_id = t.id and per.seen > 0),
    (select count(*)::int from per where per.test_id = t.id and r.cards > 0 and per.known >= r.cards),
    (select coalesce(sum(per.known), 0)::int from per where per.test_id = t.id),
    (select count(*)::int from public.word_test_sheets ws where ws.test_id = t.id)
  from t join public.classes c on c.id = t.class_id
    left join rng r on r.test_id = t.id
    left join public.vocab_books b on b.id = r.book_id
  order by t.date, c.sort, c.name $$;
revoke execute on function public.vocab_upcoming(date, date) from public, anon, service_role;
grant execute on function public.vocab_upcoming(date, date) to authenticated;
