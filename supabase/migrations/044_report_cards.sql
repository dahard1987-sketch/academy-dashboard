-- 044: 성적표를 학생과 학부모에게 공개. 선생님이 공개한 것만, 본인 줄 하나짜리 확정본을 따로 저장한다
-- 가족은 이 표만 읽는다. 시험 원본(exam_*)과 monthly_report는 계속 직원만. 반평균과 응시 인원은 넣지 않는다(적은 반에서는 남의 점수가 계산된다)

-- 1. 학부모 연결은 학부모 계정일 때만 힘이 있다
create or replace function private.my_student_ids() returns setof text language sql stable security definer set search_path = '' as $$
  select student_id from public.profiles where user_id = (select auth.uid()) and role = 'student' and student_id is not null
  union select l.student_id from public.parent_links l join public.profiles p on p.user_id = l.parent_user_id
    where l.parent_user_id = (select auth.uid()) and p.role = 'parent' $$;

-- 2. 답안 검사가 권한보다 먼저 돌아 문항 정보를 오류로 알려 주지 않게. auth.uid()가 없는 일괄 입력은 그대로
create or replace function private.exam_answer_check() returns trigger language plpgsql security definer set search_path = '' as $$
declare i public.exam_items;
begin
  if (select auth.uid()) is not null and private.is_staff() is not true then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into i from public.exam_items where paper_id = new.paper_id and no = new.no;
  if i.kind = 'choice' and (new.mark is not null or new.response !~ '^[1-5]$') then raise exception 'bad_choice' using errcode = '23514'; end if;
  if new.points >= i.points then raise exception 'bad_points' using errcode = '23514'; end if;
  new.updated_at := now(); new.updated_by := (select auth.uid());
  return new;
end $$;

-- 3. 반 전체 리포트는 직원만. 계산은 private으로 옮기고 앞에서 막는다
alter function public.monthly_report(text, date, date) set schema private;
revoke all on function private.monthly_report(text, date, date) from public, anon;
grant execute on function private.monthly_report(text, date, date) to authenticated;
create function public.monthly_report(p_class text, p_from date, p_to date) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if private.is_staff() is not true then raise exception 'forbidden' using errcode = '42501'; end if;
  return private.monthly_report(p_class, p_from, p_to);
end $$;
revoke all on function public.monthly_report(text, date, date) from public, anon;
grant execute on function public.monthly_report(text, date, date) to authenticated;

-- 4. 확정본. 쓰기는 아래 함수로만
create table public.report_cards (
  student_id text not null references public.students(id) on delete cascade,
  class_id text not null references public.classes(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  body jsonb not null,
  published_at timestamptz not null default now(),
  published_by uuid default auth.uid(),
  primary key (student_id, class_id, month)
);
create index on public.report_cards (class_id, month);
alter table public.report_cards enable row level security;
revoke all on public.report_cards from public, anon, authenticated;
grant select (student_id, class_id, month, body, published_at) on public.report_cards to authenticated;
create policy staff_read on public.report_cards for select to authenticated using ((select private.is_staff()));
create policy own_rows on public.report_cards for select to authenticated using (student_id in (select private.my_student_ids()));

-- 5. 한 학생의 확정본. 원본을 덜어 내지 않고 넣을 칸을 하나씩 적는다. 내용은 그 학생의 자료만으로 정해진다
create function private.report_card(r jsonb, p_student text) returns jsonb language sql stable set search_path = '' as $$
with s as (select x from jsonb_array_elements(r->'students') x where x->>'id' = p_student),
exams as (select e from s, jsonb_array_elements(s.x->'exams') e),
away as (select d->>'date' date from s, jsonb_array_elements(s.x#>'{attendance,days}') d where d->>'status' = 'absent'),
papers as (
  select p, e, n, exists ( -- 같은 시험을 오늘이나 나중에 볼 다른 반이 있으면 문항 내용, 정답, 쓴 답을 뺀다(다른 학생의 입력 여부와 상관없이 날짜로만)
    select 1 from public.exam_papers o join public.assessments a on a.id = o.assessment_id
    where o.id <> (p->>'id')::bigint and a.date >= (now() at time zone 'Asia/Seoul')::date
      and (select jsonb_agg(jsonb_build_array(i.no, i.answer) order by i.no) from public.exam_items i where i.paper_id = o.id)
        = (select jsonb_agg(jsonb_build_array((i->>'no')::int, i->>'answer') order by (i->>'no')::int) from jsonb_array_elements(p->'item_list') i)) held
  from jsonb_array_elements(r->'papers') with ordinality x(p, n) join exams on e->>'paper_id' = p->>'id'
),
gained as ( -- 답을 넣은 문항마다 얻은 점수
  select e->>'paper_id' paper, g.no, (e->'gains'->>(g.k::int - 1))::numeric gain
  from exams, jsonb_array_elements_text(e->'nos') with ordinality g(no, k)
)
select jsonb_build_object('own', true,
  'class', jsonb_build_object('id', r#>>'{class,id}', 'name', r#>>'{class,name}', 'teacher_name', r#>>'{class,teacher_name}', 'honorific', r#>>'{class,honorific}'),
  'from', r->>'from', 'to', r->>'to', 'sessions', '[]'::jsonb,
  'word_tests', (select coalesce(jsonb_agg(jsonb_build_object('id', t->'id', 'date', t->'date', 'range', t->'range', 'max', t->'max', 'pass', t->'pass',
      'sentence_max', t->'sentence_max', 'sentence_pass', t->'sentence_pass', 'avg', null, 'sentence_avg', null) order by n), '[]')
    from jsonb_array_elements(r->'word_tests') with ordinality x(t, n)
    where t->>'date' in (select date from away) or exists (select 1 from s, jsonb_array_elements(s.x->'word') w where w->>'test_id' = t->>'id')),
  'papers', (select coalesce(jsonb_agg(jsonb_build_object('id', p->'id', 'subject', p->'subject', 'max', p->'max', 'entered', 1, 'avg', null,
      'item_list', (select jsonb_agg(jsonb_build_object('no', i->'no', 'kind', i->'kind', 'topic', i->'topic', 'points', i->'points') ||
          case when g.gain < (i->>'points')::numeric then jsonb_build_object('answer', case when held then null else i->'answer' end, 'content', case when held then null else i->'content' end) else '{}' end
          order by (i->>'no')::int)
        from jsonb_array_elements(p->'item_list') i left join gained g on g.paper = p->>'id' and g.no = i->>'no')) order by n), '[]') from papers),
  'students', (select jsonb_agg(jsonb_build_object('id', x->'id', 'name_ko', x->'name_ko', 'name_en', x->'name_en',
    'attendance', jsonb_build_object('days', (select coalesce(jsonb_agg(jsonb_build_object('date', d->'date', 'status', d->'status', 'reason', substring(d->>'reason' from '\d{1,2}:\d{2}')) order by d->>'date'), '[]')
      from jsonb_array_elements(x#>'{attendance,days}') d)),
    'word', (select coalesce(jsonb_agg(jsonb_build_object('test_id', w->'test_id', 'score', w->'score', 'sentence_score', w->'sentence_score', 'status', w->'status', 'retest_result', w->'retest_result') order by (w->>'test_id')::bigint), '[]')
      from jsonb_array_elements(x->'word') w),
    'exams', (select coalesce(jsonb_agg(jsonb_build_object('paper_id', y.e->'paper_id', 'score', y.e->'score', 'nos', y.e->'nos', 'gains', y.e->'gains',
      'responses', (select jsonb_agg(case when not z.held and (y.e->'gains'->>(g.k::int - 1))::numeric < (i->>'points')::numeric then y.e->'responses'->(g.k::int - 1) end order by g.k) -- 쓴 답도 틀린 문항만
        from papers z, jsonb_array_elements_text(y.e->'nos') with ordinality g(no, k), jsonb_array_elements(z.p->'item_list') i
        where z.p->>'id' = y.e->>'paper_id' and i->>'no' = g.no)) order by (y.e->>'paper_id')::bigint), '[]') from exams y),
    'homework', (select coalesce(jsonb_agg(jsonb_build_object('course', h->'course', 'due', h->'due', 'completion', h->'completion') order by h->>'due', h->>'course', h->>'completion'), '[]')
      from jsonb_array_elements(x->'homework') h),
    'vocab_homework', (select coalesce(jsonb_agg(jsonb_build_object('date', v->'date', 'completion', v->'completion') order by v->>'date', v->>'completion'), '[]')
      from jsonb_array_elements(x->'vocab_homework') v))) from s))
where exists (select 1 from s) $$;
revoke all on function private.report_card(jsonb, text) from public, anon, authenticated;

create function private.month_report(p_class text, p_month date) returns jsonb language sql stable set search_path = '' as $$
  select private.monthly_report(p_class, date_trunc('month', p_month)::date, (date_trunc('month', p_month) + interval '1 month - 1 day')::date) $$;
revoke all on function private.month_report(text, date) from public, anon, authenticated;

-- 6. 공개, 공개 취소, 공개 상태(직원). 그 반 명단에 없거나 답이나 부분 점수를 덜 넣은 학생은 공개되지 않는다. 돌려주는 값은 공개하거나 거둔 수
create function public.publish_reports(p_class text, p_month date, p_students text[], p_open boolean) returns integer language plpgsql security definer set search_path = '' as $$
declare r jsonb; n integer; m date := date_trunc('month', p_month)::date;
begin
  if private.is_staff() is not true then raise exception 'forbidden' using errcode = '42501'; end if;
  if not p_open then
    delete from public.report_cards where class_id = p_class and month = m and student_id = any(p_students);
  else
    r := private.month_report(p_class, m);
    insert into public.report_cards (student_id, class_id, month, body)
      select s, p_class, m, private.report_card(r, s) from (select distinct unnest(p_students) s) x where private.report_card(r, s) is not null
        and not exists ( -- 본 시험에 답이나 부분 점수를 덜 넣은 문항이 있다
          select 1 from public.assessments t join public.exam_papers p on p.assessment_id = t.id join public.exam_items i on i.paper_id = p.id
            left join public.exam_answers a on a.paper_id = i.paper_id and a.no = i.no and a.student_id = s
          where t.class_id = p_class and date_trunc('month', t.date)::date = m and (a.no is null or (a.mark = 'partial' and a.points is null))
            and exists (select 1 from public.exam_answers b where b.paper_id = p.id and b.student_id = s))
      on conflict (student_id, class_id, month) do update set body = excluded.body, published_at = now(), published_by = excluded.published_by;
  end if;
  get diagnostics n = row_count;
  return n;
end $$;
-- stale: 공개한 뒤 자료가 바뀌어 다시 공개해야 가족에게 보인다. 반을 옮겨 명단에 없는 학생도 나온다(거둘 수 있게)
create function public.report_states(p_class text, p_month date) returns table (student_id text, name text, stale boolean) language plpgsql stable security definer set search_path = '' as $$
declare r jsonb; m date := date_trunc('month', p_month)::date;
begin
  if private.is_staff() is not true then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.report_cards c where c.class_id = p_class and c.month = m) then return; end if;
  r := private.month_report(p_class, m);
  return query select c.student_id, s.name_ko, private.report_card(r, c.student_id) is distinct from c.body from public.report_cards c join public.students s on s.id = c.student_id where c.class_id = p_class and c.month = m;
end $$;
revoke all on function public.publish_reports(text, date, text[], boolean), public.report_states(text, date) from public, anon;
grant execute on function public.publish_reports(text, date, text[], boolean), public.report_states(text, date) to authenticated;
