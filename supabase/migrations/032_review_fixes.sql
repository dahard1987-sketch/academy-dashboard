-- 032: 전체 점검에서 찾은 것. 학생 삭제 권한, 시작 전 학기 배정 노출, 학생 id 재사용, 단어 진도가 겹치거나 되돌릴 때 사라지는 일
-- 학생 삭제는 원장 전용 함수(student_remove), 등록은 아래 student_add로만
revoke insert, delete, truncate on public.students from anon, authenticated;
revoke execute on function public.submit_attempt(uuid, bigint, int, int, jsonb) from public, anon;
grant execute on function public.submit_attempt(uuid, bigint, int, int, jsonb) to authenticated;

-- 학생, 학부모는 시작 전 학기의 자기 배정도 읽지 못한다(class_homerooms는 이력 정책을 따라간다)
create function private.started_class_ids() returns setof text language sql stable security definer set search_path = '' as $$
  select c.id from public.classes c join public.terms t on t.id = c.term_id where t.start_date <= private.seoul_today() $$;
revoke all on function private.started_class_ids() from public, anon;
grant execute on function private.started_class_ids() to authenticated;
drop policy if exists own_enrollments on public.enrollments; -- 운영에서 쓰던 이름
drop policy if exists own_rows on public.enrollments;
create policy own_rows on public.enrollments for select to authenticated using (
  student_id in (select private.my_student_ids()) and class_id in (select private.started_class_ids()));
alter policy own_rows on public.enrollment_history using (
  student_id in (select private.my_student_ids()) and class_id in (select private.started_class_ids()));

-- 새 학생(담임반은 수강 행의 is_homeroom): 번호는 다시 쓰지 않고, 학생과 수강을 한 번에(하나라도 실패하면 둘 다 없음)
create sequence private.student_no;
select setval('private.student_no', coalesce(max(substr(id, 2)::int), 0) + 1, false) from public.students where id ~ '^s[0-9]+$';
create function public.student_add(p_class text, p_name_ko text, p_name_en text, p_grade text, p_school text) returns text
language plpgsql security definer set search_path = '' as $$
declare n bigint; v text;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(trim(p_name_ko), '') = '' then raise exception 'bad_name' using errcode = '22023'; end if;
  n := nextval('private.student_no');
  v := 's' || case when n < 1000 then lpad(n::text, 3, '0') else n::text end;
  insert into public.students (id, name_ko, name_en, grade, school, status)
    values (v, trim(p_name_ko), nullif(trim(p_name_en), ''), nullif(trim(p_grade), ''), nullif(trim(p_school), ''), 'new');
  insert into public.enrollments (class_id, student_id, is_homeroom) values (p_class, v, true);
  return v;
end $$;
revoke all on function public.student_add(text, text, text, text, text) from public, anon, service_role;
grant execute on function public.student_add(text, text, text, text, text) to authenticated;

-- 한 학생의 단어 진도는 한 번에 하나씩 바꾼다(두 기기에서 함께 끝내도 단계가 빠지지 않게)
create function private.vocab_lock(p_who text) returns void language sql volatile set search_path = '' as $$
  select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('vocab:' || p_who, 0)) $$;
-- 반 전체 작업은 표를 건드리기 전에 학생 순서대로 모두 잠근다(한 명 작업과 서로 기다리지 않게)
create function private.vocab_lock_class(p_test int) returns void language plpgsql volatile set search_path = '' as $$
declare s text;
begin
  for s in select e.student_id from public.word_tests t join public.enrollments e on e.class_id = t.class_id where t.id = p_test
           union select student_id from public.vocab_undo where test_id = p_test order by 1 loop
    perform private.vocab_lock(s);
  end loop;
end $$;
revoke all on function private.vocab_lock(text), private.vocab_lock_class(int) from public, anon, authenticated;

create or replace function public.vocab_finish(p_run uuid, p_version int, p_results jsonb, p_summary jsonb)
returns public.vocab_runs language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me(); r public.vocab_runs;
begin
  perform private.vocab_lock(me);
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

create or replace function private.vocab_clear(p_test int, p_who text, out st jsonb, out ru jsonb, out ph jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.vocab_lock(p_who);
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

-- 되돌리기: 리셋 뒤에 새로 한 것은 남긴다. 단계는 높은 쪽(같으면 새것), 본 횟수와 푼 카드는 합친다
create or replace function public.vocab_unreset(p_test int, p_student text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.vocab_undo;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform private.vocab_lock(p_student);
  delete from public.vocab_undo where student_id = p_student and test_id = p_test and made_at >= now() - interval '7 days' returning * into u;
  if not found then raise exception 'no_undo' using errcode = 'P0002'; end if;
  insert into public.vocab_state as s select r.* from jsonb_populate_recordset(null::public.vocab_state, u.state) r
    where exists (select 1 from public.vocab_cards c where c.id = r.card_id)
  on conflict (student_id, card_id) do update set hard = s.hard or excluded.hard, seen = s.seen + excluded.seen,
    last_at = greatest(s.last_at, excluded.last_at), level = greatest(s.level, excluded.level),
    status = case when excluded.level > s.level then excluded.status else s.status end,
    debt = case when excluded.level > s.level then excluded.debt else s.debt end;
  insert into public.vocab_runs select * from jsonb_populate_recordset(null::public.vocab_runs, u.runs) on conflict (id) do nothing;
  -- 새로 푼 카드가 앞의 대상에 없었으면 대상에도 넣는다. 그사이 시험 범위가 바뀌었으면 지금 범위에서 연 단계를 둔다
  insert into public.study_phases as p select * from jsonb_populate_recordset(null::public.study_phases, u.phases)
  on conflict (student_id, test_id, mode) do update set dir = excluded.dir, opened_at = excluded.opened_at,
    targets = excluded.targets || array(select x from unnest(p.solved) x where x <> all (excluded.targets)),
    solved = excluded.solved || array(select x from unnest(p.solved) x where x <> all (excluded.solved))
    where p.days = excluded.days;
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
  perform private.vocab_lock(p_student);
  delete from public.vocab_undo where made_at < now() - interval '7 days';
  select * into o from private.vocab_clear(p_test, p_student);
  if o.st = '[]' and o.ru = '[]' and o.ph = '[]' then return; end if; -- 지운 것이 없으면 앞서 보관한 것을 덮지 않는다
  insert into public.vocab_undo (student_id, test_id, state, runs, phases) values (p_student, p_test, o.st, o.ru, o.ph)
  on conflict (student_id, test_id) do update set made_at = now(), state = excluded.state, runs = excluded.runs, phases = excluded.phases, batch = null;
end $$;

-- 실제로 지운 학생이 있을 때만 앞선 묶음을 푼다
create or replace function public.vocab_reset_class(p_test int) returns void
language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform private.vocab_lock_class(p_test);
  for s in select e.student_id from public.word_tests t join public.enrollments e on e.class_id = t.class_id where t.id = p_test order by 1 loop
    perform public.vocab_reset(p_test, s);
    update public.vocab_undo set batch = now() where student_id = s and test_id = p_test and made_at = now(); -- 이번에 지운 것이 있는 학생만
  end loop;
  update public.vocab_undo set batch = null where test_id = p_test and batch <> now()
    and exists (select 1 from public.vocab_undo x where x.test_id = p_test and x.batch = now());
end $$;

create or replace function public.vocab_unreset_class(p_test int) returns void
language plpgsql security definer set search_path = '' as $$
declare s text; n int := 0;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform private.vocab_lock_class(p_test);
  for s in select student_id from public.vocab_undo where test_id = p_test and made_at >= now() - interval '7 days'
      and batch = (select max(batch) from public.vocab_undo where test_id = p_test) order by 1 loop
    perform public.vocab_unreset(p_test, s); n := n + 1;
  end loop;
  if n = 0 then raise exception 'no_undo' using errcode = 'P0002'; end if;
end $$;

create or replace function public.vocab_staff_pass(p_test int)
returns void language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me();
begin
  if me is null or me not like 'staff:%' then raise exception 'not_staff' using errcode = '42501'; end if;
  perform private.vocab_lock(me);
  insert into public.vocab_state (student_id, card_id, status, hard, seen, last_at, level, debt)
    select me, c, 'known', false, 0, now(), 3, 0 from private.vocab_test_cards(p_test) c
  on conflict (student_id, card_id) do update set status = 'known', level = 3, debt = 0, last_at = now();
  delete from public.vocab_runs where student_id = me and test_id = p_test and finished_at is null;
end $$;
