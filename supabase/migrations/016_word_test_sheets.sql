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
