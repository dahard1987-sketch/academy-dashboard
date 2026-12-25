-- 013 단어 학습: 교재, Day, 카드. 단어시험(word_tests)에 범위 Day를 붙이면 그 반 수강생의 학습 세트가 된다.
-- 학생 기록(상태, 별표, 회차)은 RPC로만 쓴다. 채점은 브라우저(참고 기록), 서버는 소유, 수강, 범위, 재전송을 검증한다.
-- 교재 단어 자체는 저장소에 없다. scripts/vocab/import.mjs가 .local의 자료로 넣는다.

create table public.vocab_books (
  id serial primary key,
  title text not null check (length(trim(title)) > 0),
  hidden boolean not null default false,
  sort int not null default 0
);

create table public.vocab_days (
  id serial primary key,
  book_id int not null references public.vocab_books(id) on delete cascade,
  n int not null,
  title text not null,
  unique (book_id, n)
);

create table public.vocab_cards (
  id uuid primary key default gen_random_uuid(),
  day_id int not null references public.vocab_days(id) on delete cascade,
  word text not null check (length(trim(word)) > 0),
  meaning text not null check (length(trim(meaning)) > 0),
  pron jsonb,
  audio jsonb,
  sort int not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index vocab_cards_day_idx on public.vocab_cards (day_id, sort);

create table public.word_test_days (
  test_id int not null references public.word_tests(id) on delete cascade,
  day_id int not null references public.vocab_days(id) on delete cascade,
  primary key (test_id, day_id)
);
create index word_test_days_day_idx on public.word_test_days (day_id);

create table public.vocab_state (
  student_id text not null references public.students(id) on delete cascade,
  card_id uuid not null references public.vocab_cards(id) on delete cascade,
  status text not null check (status in ('learning', 'known')),
  hard boolean not null default false,
  seen int not null default 0,
  last_at timestamptz not null default now(),
  primary key (student_id, card_id)
);

create table public.vocab_stars (
  student_id text not null references public.students(id) on delete cascade,
  card_id uuid not null references public.vocab_cards(id) on delete cascade,
  primary key (student_id, card_id)
);

create table public.vocab_runs (
  id uuid primary key,
  student_id text not null references public.students(id) on delete cascade,
  test_id int not null references public.word_tests(id) on delete cascade,
  mode text not null check (mode in ('flash', 'choice', 'typing')),
  dir text not null check (dir in ('en', 'ko')),
  cards uuid[] not null check (cardinality(cards) between 1 and 2000),
  state jsonb not null default '{}'::jsonb,
  version int not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  summary jsonb
);
create index vocab_runs_student_idx on public.vocab_runs (student_id, test_id, started_at desc);

-- 학생 본인(학생 계정만)
create or replace function private.vocab_me() returns text language sql stable security definer set search_path = '' as $$
  select student_id from public.profiles where user_id = (select auth.uid()) and role = 'student' $$;

-- 내(학생, 학부모의 자녀) 반 단어시험에 걸린 Day
create or replace function private.vocab_my_day_ids() returns setof int language sql stable security definer set search_path = '' as $$
  select d.day_id from public.word_test_days d join public.word_tests t on t.id = d.test_id
  where t.class_id in (select private.my_class_ids()) $$;

-- 한 시험 범위의 카드(활성)
create or replace function private.vocab_test_cards(p_test int) returns setof uuid language sql stable security definer set search_path = '' as $$
  select c.id from public.word_test_days d join public.vocab_cards c on c.day_id = d.day_id
  where d.test_id = p_test and c.active $$;

-- 학생이 지금 그 시험 반 수강생이고 반 학기가 시작됐나
create or replace function private.vocab_enrolled(p_test int, p_student text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.word_tests t join public.enrollments e on e.class_id = t.class_id
                 where t.id = p_test and e.student_id = p_student and private.class_start(t.class_id) <= now()) $$;

alter table public.vocab_books enable row level security;
alter table public.vocab_days enable row level security;
alter table public.vocab_cards enable row level security;
alter table public.word_test_days enable row level security;
alter table public.vocab_state enable row level security;
alter table public.vocab_stars enable row level security;
alter table public.vocab_runs enable row level security;

create policy staff_all on public.vocab_books for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_all on public.vocab_days for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_all on public.vocab_cards for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_all on public.word_test_days for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_read on public.vocab_state for select to authenticated using ((select private.is_staff()));
create policy staff_read on public.vocab_runs for select to authenticated using ((select private.is_staff()));

create policy my_days on public.vocab_days for select to authenticated using (id in (select private.vocab_my_day_ids()));
create policy my_books on public.vocab_books for select to authenticated
  using (id in (select book_id from public.vocab_days where id in (select private.vocab_my_day_ids())));
create policy my_cards on public.vocab_cards for select to authenticated using (active and day_id in (select private.vocab_my_day_ids()));
create policy my_class on public.word_test_days for select to authenticated
  using (test_id in (select id from public.word_tests where class_id in (select private.my_class_ids())));
create policy own_rows on public.vocab_state for select to authenticated using (student_id in (select private.my_student_ids()));
create policy own_rows on public.vocab_runs for select to authenticated using (student_id in (select private.my_student_ids()));
create policy own_rows on public.vocab_stars for select to authenticated using (student_id = (select private.vocab_me()));

-- 회차 시작: 카드는 그 시험 범위 안(일부만 골라도 된다: 틀린 것만, 별표만). 같은 id 재전송은 기존 행.
create or replace function public.vocab_start(p_id uuid, p_test int, p_mode text, p_dir text, p_cards uuid[])
returns public.vocab_runs language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me(); r public.vocab_runs;
begin
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  select * into r from public.vocab_runs where id = p_id;
  if found then
    if r.student_id = me and r.test_id = p_test and r.mode = p_mode and r.dir = p_dir and r.cards = p_cards then return r; end if;
    raise exception 'duplicate_id' using errcode = '23505';
  end if;
  if not private.vocab_enrolled(p_test, me) then raise exception 'not_assigned' using errcode = '42501'; end if;
  if cardinality(p_cards) is null or cardinality(p_cards) <> (select count(distinct x) from unnest(p_cards) x)
     or exists (select 1 from unnest(p_cards) x where x not in (select private.vocab_test_cards(p_test))) then
    raise exception 'bad_cards' using errcode = '22023';
  end if;
  insert into public.vocab_runs (id, student_id, test_id, mode, dir, cards) values (p_id, me, p_test, p_mode, p_dir, p_cards)
    on conflict (id) do nothing returning * into r;
  if r.id is null then
    select * into r from public.vocab_runs where id = p_id;
    if r.student_id <> me or r.test_id <> p_test or r.cards <> p_cards then raise exception 'duplicate_id' using errcode = '23505'; end if;
  end if;
  return r;
end $$;

-- 중간 저장: 버전이 맞을 때만. 끝난 회차는 거부.
create or replace function public.vocab_save(p_run uuid, p_version int, p_state jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me(); v int;
begin
  update public.vocab_runs r set state = coalesce(p_state, '{}'::jsonb), version = r.version + 1
    where r.id = p_run and r.student_id = me and r.version = p_version and r.finished_at is null
      and private.vocab_enrolled(r.test_id, me)
    returning r.version into v;
  if v is null then raise exception 'conflict' using errcode = '40001'; end if;
  return v;
end $$;

-- 완료: 카드별 결과 [{card, known, hard}]로 상태 갱신(어려움은 누적). 이미 끝났으면 그대로 돌려준다.
create or replace function public.vocab_finish(p_run uuid, p_version int, p_results jsonb, p_summary jsonb)
returns public.vocab_runs language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me(); r public.vocab_runs;
begin
  select * into r from public.vocab_runs where id = p_run and student_id = me for update;
  if not found then raise exception 'not_found' using errcode = '42501'; end if;
  if r.finished_at is not null then return r; end if;
  if r.version is distinct from p_version then raise exception 'conflict' using errcode = '40001'; end if;
  if not private.vocab_enrolled(r.test_id, me) then raise exception 'not_assigned' using errcode = '42501'; end if;
  if jsonb_typeof(p_results) <> 'array'
     or exists (select 1 from jsonb_array_elements(p_results) e
                where jsonb_typeof(e->'known') <> 'boolean' or jsonb_typeof(e->'hard') <> 'boolean'
                   or (e->>'card')::uuid <> all (r.cards))
     or (select count(*) from jsonb_array_elements(p_results)) <> (select count(distinct e->>'card') from jsonb_array_elements(p_results) e) then
    raise exception 'bad_results' using errcode = '22023';
  end if;
  insert into public.vocab_state (student_id, card_id, status, hard, seen, last_at)
    select me, (e->>'card')::uuid, case when (e->>'known')::boolean then 'known' else 'learning' end, (e->>'hard')::boolean, 1, now()
    from jsonb_array_elements(p_results) e
  on conflict (student_id, card_id) do update
    set status = excluded.status, hard = public.vocab_state.hard or excluded.hard,
        seen = public.vocab_state.seen + 1, last_at = now();
  update public.vocab_runs set finished_at = now(), summary = coalesce(p_summary, '{}'::jsonb), version = version + 1
    where id = p_run returning * into r;
  return r;
end $$;

-- 별표: 내 시험 범위 카드만
create or replace function public.vocab_star(p_card uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me();
begin
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  if p_on then
    if not exists (select 1 from public.vocab_cards c where c.id = p_card and c.day_id in (select private.vocab_my_day_ids())) then
      raise exception 'not_assigned' using errcode = '42501';
    end if;
    insert into public.vocab_stars values (me, p_card) on conflict do nothing;
  else
    delete from public.vocab_stars where student_id = me and card_id = p_card;
  end if;
end $$;

-- 직원: 반의 단어시험별 학생 진도(범위 카드 수, 본 카드, 알고 있음)
create or replace function public.vocab_class_progress(p_class text)
returns table (test_id int, student_id text, total int, seen int, known int) language sql stable security definer set search_path = '' as $$
  with scope as (
    select d.test_id, c.id card_id from public.word_test_days d
      join public.word_tests t on t.id = d.test_id and t.class_id = p_class
      join public.vocab_cards c on c.day_id = d.day_id and c.active
    where (select private.is_staff())
  ), totals as (select s.test_id, count(*)::int total from scope s group by s.test_id)
  select tt.test_id, e.student_id, tt.total,
    count(v.card_id)::int, count(v.card_id) filter (where v.status = 'known')::int
  from totals tt cross join public.enrollments e
    left join scope s on s.test_id = tt.test_id
    left join public.vocab_state v on v.card_id = s.card_id and v.student_id = e.student_id
  where e.class_id = p_class
  group by tt.test_id, e.student_id, tt.total $$;

grant select, insert, update, delete on public.vocab_books, public.vocab_days, public.vocab_cards, public.word_test_days to authenticated;
grant usage on sequence public.vocab_books_id_seq, public.vocab_days_id_seq to authenticated;
grant select on public.vocab_state, public.vocab_runs, public.vocab_stars to authenticated;
revoke execute on function public.vocab_start(uuid, int, text, text, uuid[]), public.vocab_save(uuid, int, jsonb),
  public.vocab_finish(uuid, int, jsonb, jsonb), public.vocab_star(uuid, boolean), public.vocab_class_progress(text) from public, anon;
grant execute on function public.vocab_start(uuid, int, text, text, uuid[]), public.vocab_save(uuid, int, jsonb),
  public.vocab_finish(uuid, int, jsonb, jsonb), public.vocab_star(uuid, boolean), public.vocab_class_progress(text) to authenticated;

-- 음성 파일(비공개 버킷 vocab-audio, 경로 <card id>/<m|f>.mp3): 직원, 또는 그 카드를 읽을 수 있는 사람
do $$ begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public) values ('vocab-audio', 'vocab-audio', false) on conflict (id) do nothing;
    execute $p$create policy vocab_audio_read on storage.objects for select to authenticated using (
      bucket_id = 'vocab-audio' and ((select private.is_staff()) or exists (
        select 1 from public.vocab_cards c where c.id::text = split_part(name, '/', 1)
          and c.active and c.day_id in (select private.vocab_my_day_ids()))))$p$;
  end if;
end $$;
