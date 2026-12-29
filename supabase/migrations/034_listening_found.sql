-- 034 리스닝 레코드판: 학생이 들어서 맞힌 단어와 처음 맞힌 날. 숙제를 지우거나 취소해도 남고, 줄지 않는다
create table public.listening_found (
  student_id text not null references public.students(id) on delete cascade,
  key text not null,
  version int not null,
  words jsonb not null default '{}'::jsonb, -- {단어 순서: 날짜}
  primary key (student_id, key, version),
  foreign key (key, version) references public.listening_sets(key, version) on delete cascade
);
alter table public.listening_found enable row level security;
create policy staff_read on public.listening_found for select to authenticated using ((select private.is_staff()));
create policy own_rows on public.listening_found for select to authenticated using (student_id in (select private.my_student_ids()));
revoke all on public.listening_found from anon, authenticated;
grant select on public.listening_found to authenticated;

-- 맞힌 칸 저장(033)에 레코드판을 더한다. 마감이 지났거나 이미 통과했으면 초안은 두고 레코드판만 자란다
create or replace function public.listening_save(p_assignment bigint, p_words jsonb, p_ms bigint) returns void language plpgsql security definer set search_path = '' as $$
declare me text; a public.learning_assignments;
begin
  select student_id into me from public.profiles where user_id = (select auth.uid()) and role = 'student';
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  -- 제출과 순서를 맞춘다: 통과한 뒤 늦게 온 저장이 초안을 되살리지 않게
  perform 1 from public.learning_recipients where assignment_id = p_assignment and student_id = me and revoked_at is null for update;
  if not found then raise exception 'not_assigned' using errcode = '42501'; end if;
  select * into a from public.learning_assignments where id = p_assignment;
  if a.app <> 'listening' then raise exception 'not_assigned' using errcode = '42501'; end if;
  if private.seoul_today() < a.opens_on or private.class_start(a.class_id) > now() then raise exception 'closed' using errcode = '22023'; end if;
  if jsonb_typeof(p_words) is distinct from 'object' or length(p_words::text) > 20000
     or exists (select 1 from jsonb_each(p_words) e where e.key !~ '^[0-9]{1,4}$' or jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 32) then
    raise exception 'bad_words' using errcode = '22023';
  end if;
  insert into public.listening_found as f (student_id, key, version, words)
    values (me, a.activity, a.content_version, coalesce((select jsonb_object_agg(k, private.seoul_today()) from jsonb_object_keys(p_words) k), '{}'))
    on conflict (student_id, key, version) do update set words = excluded.words || f.words; -- 처음 맞힌 날을 지킨다
  if private.seoul_today() > a.due_on or exists (select 1 from public.learning_attempts where assignment_id = p_assignment and student_id = me and passed) then return; end if;
  insert into public.listening_drafts as d (assignment_id, student_id, words, ms) values (p_assignment, me, p_words, least(greatest(coalesce(p_ms, 0), 0), 86400000))
    on conflict (assignment_id, student_id) do update set words = d.words || excluded.words, ms = greatest(d.ms, excluded.ms), updated_at = now();
end $$;

-- 모은 판. 대본은 숙제를 받은 동안만 읽을 수 있으므로 판의 모양(문항마다 빈칸 단어의 순서와 길이)만 준다. 답은 없다
create function public.listening_shelf(p_student text) returns table (key text, version int, book text, title text, sort int, words jsonb, shape jsonb)
language sql stable security definer set search_path = '' as $$
  select f.key, f.version, s.book, s.title, s.sort, f.words, (
    select jsonb_agg(z.bars order by z.q) from (
      select w.q, coalesce(jsonb_agg(jsonb_build_array(w.i, w.len) order by w.i) filter (where w.g > 0), '[]') bars from (
        select q.n q, row_number() over (order by q.n, t.n, x.n) - 1 i, (x.v->>3)::int g, coalesce(round((x.v->>2)::numeric - (x.v->>1)::numeric, 2), 0.3) len
          from jsonb_array_elements(s.script) with ordinality q(v, n), jsonb_array_elements(q.v->'turns') with ordinality t(v, n), jsonb_array_elements(t.v->1) with ordinality x(v, n)
          where jsonb_typeof(x.v) = 'array') w group by w.q) z)
  from public.listening_found f join public.listening_sets s on s.key = f.key and s.version = f.version
  where f.student_id = p_student and f.words <> '{}' and ((select private.is_staff()) or p_student in (select private.my_student_ids()))
  order by s.book, s.sort $$;
revoke all on function public.listening_shelf(text) from public, anon;
grant execute on function public.listening_shelf(text) to authenticated;
