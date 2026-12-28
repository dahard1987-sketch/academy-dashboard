-- 024: 온라인 학습 길. 단어 세트의 단계(study_phases), 학생별 학습 속도(study_pace)와 날짜별 학습 시간(study_days), 불규칙동사 학습.
-- 불규칙동사 140개는 숨은 단어장(kind = 'verbs')의 카드다. 회차, 단계, 부채, 시간 기록을 일반 단어와 같이 쓰되
-- 단어시험 범위(word_test_days)에는 들어가지 않으므로 외움 수, 직원 진도, 시험지에는 섞이지 않는다.

-- 1. 불규칙동사 단어장
alter table public.vocab_books
  add column kind text not null default 'words' check (kind in ('words', 'verbs')),
  add column verbs_book_id int references public.vocab_books(id) on delete set null;
insert into public.vocab_books (title, hidden, sort, kind) values ('불규칙동사', true, 999, 'verbs');
-- k회(vocab_days.n = k)는 교재 Day 2k-1과 2k. 순서와 번호는 src/features/wordsheet/irregular.ts와 같다. 뜻 칸은 "과거, 과거분사"
with src (k, line) as (values
  (1, 'be|was/were|been; have|had|had; do|did|done; put|put|put; go|went|gone; come|came|come; get|got|gotten/got'),
  (2, 'make|made|made; see|saw|seen; say|said|said; let|let|let; take|took|taken; know|knew|known; give|gave|given'),
  (3, 'think|thought|thought; eat|ate|eaten; run|ran|run; read|read|read; find|found|found; tell|told|told; write|wrote|written'),
  (4, 'buy|bought|bought; leave|left|left; begin|began|begun; cut|cut|cut; feel|felt|felt; speak|spoke|spoken; drink|drank|drunk'),
  (5, 'bring|brought|brought; drive|drove|driven; keep|kept|kept; hit|hit|hit; hear|heard|heard; swim|swam|swum; send|sent|sent'),
  (6, 'sing|sang|sung; break|broke|broken; meet|met|met; set|set|set; become|became|become; sleep|slept|slept; build|built|built'),
  (7, 'fly|flew|flown; lose|lost|lost; sit|sat|sat; cost|cost|cost; choose|chose|chosen; win|won|won; teach|taught|taught'),
  (8, 'grow|grew|grown; stand|stood|stood; pay|paid|paid; hurt|hurt|hurt; forget|forgot|forgotten/forgot; catch|caught|caught; fall|fell|fallen'),
  (9, 'spend|spent|spent; draw|drew|drawn; hold|held|held; shut|shut|shut; wear|wore|worn; sell|sold|sold; ride|rode|ridden'),
  (10, 'mean|meant|meant; show|showed|shown/showed; throw|threw|thrown; quit|quit/quitted|quit/quitted; fight|fought|fought; understand|understood|understood; wake|woke|woken'),
  (11, 'hide|hid|hidden; lead|led|led; steal|stole|stolen; spread|spread|spread; feed|fed|fed; rise|rose|risen; lend|lent|lent'),
  (12, 'bite|bit|bitten; hang(걸다, 매달다)|hung|hung; shake|shook|shaken; split|split|split; shoot|shot|shot; blow|blew|blown; ring|rang|rung'),
  (13, 'deal|dealt|dealt; freeze|froze|frozen; stick|stuck|stuck; burst|burst|burst; lie(거짓말하다)|lied|lied; bend|bent|bent; tear|tore|torn'),
  (14, 'light|lit|lit; forgive|forgave|forgiven; dig|dug|dug; bet|bet|bet; lie(눕다, 놓여 있다)|lay|lain; strike|struck|struck; beat|beat|beaten'),
  (15, 'seek|sought|sought; sink|sank|sunk; shine|shone|shone; upset|upset|upset; overcome|overcame|overcome; sweep|swept|swept; lay|laid|laid'),
  (16, 'arise|arose|arisen; slide|slid|slid; swear|swore|sworn; broadcast|broadcast|broadcast; bleed|bled|bled; breed|bred|bred; swing|swung|swung'),
  (17, 'shrink|shrank|shrunk; overtake|overtook|overtaken; bear|bore|borne/born; cast|cast|cast; flee|fled|fled; forbid|forbade|forbidden; spin|spun|spun'),
  (18, 'sew|sewed|sewn/sewed; bind|bound|bound; found|founded|founded; bid|bid|bid; kneel|knelt/kneeled|knelt/kneeled; weave|wove|woven; wind|wound|wound'),
  (19, 'spring|sprang|sprung; creep|crept|crept; speed|sped/speeded|sped/speeded; shed|shed|shed; weep|wept|wept; stink|stank|stunk; grind|ground|ground'),
  (20, 'swell|swelled|swollen/swelled; sting|stung|stung; hang(교수형에 처하다)|hanged|hanged; spit|spat/spit|spat/spit; sow|sowed|sown/sowed; cling|clung|clung; wound|wounded|wounded')
), days as (
  insert into public.vocab_days (book_id, n, title)
    select b.id, k, lpad(k::text, 2, '0') || '회' from src, public.vocab_books b where b.kind = 'verbs'
  returning id, n
), verbs as (
  select s.k, v.ord, string_to_array(v.item, '|') f from src s, unnest(string_to_array(s.line, '; ')) with ordinality v(item, ord)
)
insert into public.vocab_cards (id, day_id, word, meaning, sort, no)
  select ('00000000-0000-4000-a000-' || lpad(((k - 1) * 7 + ord)::text, 12, '0'))::uuid, d.id, f[1], f[2] || ', ' || f[3], ord, 'V' || lpad(((k - 1) * 7 + ord)::text, 3, '0')
  from verbs join days d on d.n = k;
update public.vocab_books set verbs_book_id = (select id from public.vocab_books where kind = 'verbs') where title = '더블보카 Core';

-- 그 시험에서 낼 수 있는 불규칙동사: 이번 회와 앞 회 전부
create or replace function private.vocab_verb_cards(p_test int) returns setof uuid language sql stable security definer set search_path = '' as $$
  select c.id from (
    select b.verbs_book_id book, max(ceil(d.n / 2.0)) k from public.word_test_days t
      join public.vocab_days d on d.id = t.day_id join public.vocab_books b on b.id = d.book_id
    where t.test_id = p_test and b.verbs_book_id is not null group by 1) m
  join public.vocab_days vd on vd.book_id = m.book and vd.n <= m.k
  join public.vocab_cards c on c.day_id = vd.id and c.active $$;

-- 읽을 수 있는 Day에 불규칙동사 회차도
create or replace function private.vocab_my_day_ids() returns setof int language sql stable security definer set search_path = '' as $$
  with mine as (
    select distinct d.id, d.n, b.verbs_book_id from public.word_test_days w join public.word_tests t on t.id = w.test_id
      join public.vocab_days d on d.id = w.day_id join public.vocab_books b on b.id = d.book_id
    where t.class_id in (select private.my_class_ids()))
  select id from mine
  union
  select vd.id from (select verbs_book_id book, max(ceil(n / 2.0)) k from mine where verbs_book_id is not null group by 1) m
    join public.vocab_days vd on vd.book_id = m.book and vd.n <= m.k $$;

alter table public.vocab_runs drop constraint if exists vocab_runs_mode_check,
  add constraint vocab_runs_mode_check check (mode in ('flash', 'choice', 'typing', 'example', 'listen', 'irregular'));

-- 그 모드로 낼 수 있는 카드인가
create or replace function private.vocab_cards_ok(p_test int, p_mode text, p_cards uuid[]) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(cardinality(p_cards), 0) between 1 and 2000
    and cardinality(p_cards) = (select count(distinct x) from unnest(p_cards) x)
    and not exists (select 1 from unnest(p_cards) x
      where case when p_mode = 'irregular' then x not in (select private.vocab_verb_cards(p_test)) else x not in (select private.vocab_test_cards(p_test)) end) $$;

-- 2. 단계, 속도, 날짜별 시간. 학습자 키는 vocab_me()와 같다. 쓰기는 RPC와 트리거만
create table public.study_phases (
  student_id text not null,
  test_id int not null references public.word_tests(id) on delete cascade,
  mode text not null check (mode in ('flash', 'choice', 'typing', 'example', 'irregular')),
  dir text not null check (dir in ('en', 'ko')),
  targets uuid[] not null,
  solved uuid[] not null default '{}',
  days int[] not null, -- 열 때의 시험 범위(작은 id부터). 지금 범위와 다르면 안 연 단계로 본다
  opened_at timestamptz not null default now(),
  primary key (student_id, test_id, mode)
);
-- 해결한 문항 한 개에 걸린 시간(다시 푼 것 포함). 최근 200개만큼만 남겨 지금 속도를 따라간다
create table public.study_pace (
  student_id text not null,
  activity text not null,
  ms bigint not null,
  cards int not null check (cards > 0),
  updated_at timestamptz not null default now(),
  primary key (student_id, activity)
);
create table public.study_days (
  student_id text not null,
  day date not null,
  ms bigint not null,
  primary key (student_id, day)
);
alter table public.study_phases enable row level security;
alter table public.study_pace enable row level security;
alter table public.study_days enable row level security;
create policy own_rows on public.study_phases for select to authenticated using (student_id in (select private.my_student_ids()));
create policy own_rows on public.study_pace for select to authenticated using (student_id in (select private.my_student_ids()));
create policy own_rows on public.study_days for select to authenticated using (student_id in (select private.my_student_ids()));
create policy staff_read on public.study_phases for select to authenticated using ((select private.is_staff()));
create policy staff_read on public.study_pace for select to authenticated using ((select private.is_staff()));
create policy staff_read on public.study_days for select to authenticated using ((select private.is_staff()));
revoke all on public.study_phases, public.study_pace, public.study_days from anon, authenticated;
grant select on public.study_phases, public.study_pace, public.study_days to authenticated;

create or replace function private.vocab_drop_student() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.vocab_state where student_id = old.id;
  delete from public.vocab_stars where student_id = old.id;
  delete from public.vocab_runs where student_id = old.id;
  delete from public.study_phases where student_id = old.id;
  delete from public.study_pace where student_id = old.id;
  delete from public.study_days where student_id = old.id;
  return old;
end $$;

-- jsonb 숫자(아니거나 음수면 0)
create or replace function private.study_ms(j jsonb, k text) returns numeric language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(j->k) = 'number' then greatest((j->>k)::numeric, 0) else 0 end $$;

/* 시간 더하기. p_all: 쓴 시간 전부(시작부터 지금까지를 넘을 수 없다), p_ms와 p_cards: 해결한 문항만. 한 문항 0.3초에서 180초 밖이면 속도에는 넣지 않는다 */
create or replace function private.study_add(me text, act text, p_all numeric, p_ms numeric, p_cards int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_all > 0 then
    insert into public.study_days as d values (me, private.seoul_today(), least(p_all, 14400000)::bigint)
      on conflict (student_id, day) do update set ms = least(d.ms + excluded.ms, 86400000);
  end if;
  if p_cards > 0 and p_ms between p_cards * 300 and p_cards * 180000::numeric then
    insert into public.study_pace as p values (me, act, round(p_ms * least(1, 200.0 / p_cards)), least(p_cards, 200), now())
      on conflict (student_id, activity) do update
        set ms = round((p.ms + excluded.ms) * least(1, 200.0 / (p.cards + excluded.cards))), cards = least(200, p.cards + excluded.cards), updated_at = now();
  end if;
end $$;

-- 단계 열기: 대상은 처음 열 때 정해지고 그 뒤로는 그대로(다른 기기가 먼저 열었으면 그것). 시험 범위가 바뀌었으면 새로 정하고, 이미 해결한 카드는 남긴다
create or replace function public.study_open(p_test int, p_mode text, p_dir text, p_cards uuid[])
returns public.study_phases language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me(); r public.study_phases;
  d int[] := array(select day_id from public.word_test_days where test_id = p_test order by day_id);
begin
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  if not private.vocab_enrolled(p_test, me) then raise exception 'not_assigned' using errcode = '42501'; end if;
  if not private.vocab_cards_ok(p_test, p_mode, p_cards) then raise exception 'bad_cards' using errcode = '22023'; end if;
  insert into public.study_phases (student_id, test_id, mode, dir, targets, days) values (me, p_test, p_mode, p_dir, p_cards, d) on conflict do nothing;
  select * into r from public.study_phases where student_id = me and test_id = p_test and mode = p_mode for update;
  if r.days <> d then
    update public.study_phases set targets = p_cards, solved = array(select x from unnest(p_cards) x where x = any (r.solved)), days = d, dir = p_dir, opened_at = now()
      where student_id = me and test_id = p_test and mode = p_mode returning * into r;
  end if;
  return r;
end $$;

-- 3. 회차 시작: 모드별 카드 범위 검사만 바뀜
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
  if not private.vocab_cards_ok(p_test, p_mode, p_cards) then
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

-- 회차 완료: 단계에서 해결한 카드(같은 시험, 모드, 방향)와 걸린 시간을 함께 남긴다. 이미 끝난 회차면 아무것도 더하지 않는다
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
                   or (e ? 'heard' and jsonb_typeof(e->'heard') <> 'boolean')
                   or (e->>'card')::uuid <> all (r.cards))
     or (select count(*) from jsonb_array_elements(p_results)) <> (select count(distinct e->>'card') from jsonb_array_elements(p_results) e) then
    raise exception 'bad_results' using errcode = '22023';
  end if;
  with res as (
    select (e->>'card')::uuid card, (e->>'known')::boolean and not (e->>'hard')::boolean clean, (e->>'hard')::boolean hard,
      case when r.mode = 'listen' and coalesce((e->>'heard')::boolean, true) then 2 else 1 end gain
    from jsonb_array_elements(p_results) e
  ), cur as (
    select res.*, coalesce(s.level, 0) lv, coalesce(s.debt, 0) db
    from res left join public.vocab_state s on s.student_id = me and s.card_id = res.card
  ), nxt as (
    select card, hard,
      case when hard then greatest(lv - 1, 0)
           when not clean then lv
           when r.mode = 'flash' then case when db = 0 then greatest(lv, 1) else lv end
           else least(lv + greatest(gain - db, 0), 3) end lv,
      case when hard then least(db + 1, 2) when clean and r.mode <> 'flash' then greatest(db - gain, 0) else db end db
    from cur
  )
  insert into public.vocab_state (student_id, card_id, status, hard, seen, last_at, level, debt)
    select me, card, case when lv = 3 then 'known' else 'learning' end, hard, 1, now(), lv, db from nxt
  on conflict (student_id, card_id) do update
    set status = excluded.status, level = excluded.level, debt = excluded.debt,
        hard = public.vocab_state.hard or excluded.hard, seen = public.vocab_state.seen + 1, last_at = now();
  update public.study_phases p set solved = array(
      select x from unnest(p.targets) x where x = any (p.solved) or x in (select (e->>'card')::uuid from jsonb_array_elements(p_results) e where (e->>'known')::boolean))
    where p.student_id = me and p.test_id = r.test_id and p.mode = r.mode and p.dir = r.dir;
  perform private.study_add(me, r.mode, least(private.study_ms(p_summary, 'ms'), extract(epoch from now() - r.started_at) * 1000),
    private.study_ms(p_summary, 'solvedMs'), (select count(*)::int from jsonb_array_elements(p_results) e where (e->>'known')::boolean));
  update public.vocab_runs set finished_at = now(), summary = coalesce(p_summary, '{}'::jsonb), version = version + 1
    where id = p_run returning * into r;
  return r;
end $$;

-- 문법 과제: 제출이 새로 들어올 때 한 번
create or replace function private.study_attempt() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.study_add(new.student_id, 'grammar:' || (select activity from public.learning_assignments where id = new.assignment_id),
    private.study_ms(new.payload, 'ms'), private.study_ms(new.payload, 'ms'), new.max_score);
  return new;
end $$;
create trigger study_attempt after insert on public.learning_attempts for each row execute function private.study_attempt();

-- 교직원 리셋: 단계도 처음부터
create or replace function public.vocab_staff_reset(p_test int)
returns void language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me();
begin
  if me is null or me not like 'staff:%' then raise exception 'not_staff' using errcode = '42501'; end if;
  delete from public.vocab_state where student_id = me and card_id in (select private.vocab_test_cards(p_test));
  delete from public.vocab_runs where student_id = me and test_id = p_test and finished_at is null;
  delete from public.study_phases where student_id = me and test_id = p_test;
end $$;

revoke execute on function public.study_open(int, text, text, uuid[]) from public, anon, service_role;
grant execute on function public.study_open(int, text, text, uuid[]) to authenticated;
revoke execute on function private.study_add(text, text, numeric, numeric, int), private.study_attempt(), private.study_ms(jsonb, text),
  private.vocab_verb_cards(int), private.vocab_cards_ok(int, text, uuid[]) from public, anon, authenticated;
