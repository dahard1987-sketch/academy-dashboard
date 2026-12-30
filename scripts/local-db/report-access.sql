-- 성적표가 다른 학생에게 새지 않는지: 역할마다 실제 정책으로 읽어 본다. 끝나면 되돌린다. 로컬 DB 전용
-- psql -h 127.0.0.1 -p 54322 -U postgres -d mpick -v ON_ERROR_STOP=1 -q -f scripts/local-db/report-access.sql > /dev/null
begin;
create schema t; grant usage on schema t to public;
create function t.be(p uuid, r text default 'authenticated') returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', case when p is null then '{}' else json_build_object('sub', p, 'role', r)::text end, true); perform set_config('role', r, true); end $$;
create function t.is(name text, got text, want text) returns void language plpgsql as $$ begin
  if got is distinct from want then raise exception '실패: % (나온 값 %, 맞는 값 %)', name, got, want; end if; raise notice '통과: %', name; end $$;
-- q를 돌려 오류 번호를, 오류가 없으면 ok를
create function t.err(q text) returns text language plpgsql as $$ begin execute q; return 'ok'; exception when others then return sqlstate; end $$;
create function t.seen() returns text language sql as $$ select coalesce(string_agg(student_id || ':' || class_id, ',' order by student_id, class_id), '') from public.report_cards $$;
grant execute on all functions in schema t to public;

-- 계정: 원장 1, 선생님 2, 학생 S1 3, S1과 S3의 학부모 4 (seed). 여기에 S2 학생, 연결 없는 학부모, 잘못 연결된 학생, 그만둔 선생님
insert into auth.users (id, email, encrypted_password) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@test.local', '-' from unnest(array['a2', 'a5', 'a6', 'a7']) x;
insert into teachers (id, name, kind, removed_at) values ('TGONE', 'Gone', 'KT', now());
insert into profiles (user_id, login_id, role, display_name, student_id, teacher_id) values
  ('00000000-0000-0000-0000-0000000000a2', 'ta2', 'student', 'x', 'S2', null), ('00000000-0000-0000-0000-0000000000a5', 'ta5', 'parent', 'x', null, null),
  ('00000000-0000-0000-0000-0000000000a6', 'ta6', 'student', 'x', 'S4', null), ('00000000-0000-0000-0000-0000000000a7', 'ta7', 'teacher', 'x', null, 'TGONE');
insert into parent_links (parent_user_id, student_id) values ('00000000-0000-0000-0000-0000000000a6', 'S1');

\set D '\'00000000-0000-0000-0000-000000000001\''
\set S '\'00000000-0000-0000-0000-000000000003\''
\set P '\'00000000-0000-0000-0000-000000000004\''
delete from report_cards;
-- 공개 전
select t.be(:S); select t.is('공개 전에는 학생에게 없음', t.seen(), ''); reset role;
-- 직원이 공개
select t.be(:D);
select t.is('원장이 C1 공개, 명단에 없는 학생은 빠짐', publish_reports('C1', '2026-12-15', array['S1', 'S2', 'S4', 'S3', 'NOPE'], true)::text, '3');
select t.is('C2 공개', publish_reports('C2', '2026-12-01', array['S3'], true)::text, '1');
select t.is('직원은 모두 봄', t.seen(), 'S1:C1,S2:C1,S3:C2,S4:C1');
select t.is('직원도 표에 바로 못 씀', t.err($$insert into report_cards (student_id, class_id, month, body) values ('S1', 'C1', '2026-11-01', '{}')$$), '42501');
select t.is('바뀐 것 없음', (select count(*) filter (where stale)::text from report_states('C1', '2026-12-01')), '0');
reset role;

-- 가족
select t.be(:S); select t.is('학생은 본인 것만', t.seen(), 'S1:C1');
select t.is('남의 번호로 찾으면 없음', (select count(*)::text from report_cards where student_id = 'S2'), '0'); reset role;
select t.be('00000000-0000-0000-0000-0000000000a2'); select t.is('같은 반 학생은 자기 것만', t.seen(), 'S2:C1'); reset role;
select t.be(:P); select t.is('학부모는 연결된 자녀 모두', t.seen(), 'S1:C1,S3:C2'); reset role;
select t.be('00000000-0000-0000-0000-0000000000a5'); select t.is('연결 없는 학부모', t.seen(), ''); reset role;
select t.be('00000000-0000-0000-0000-0000000000a6'); select t.is('학생 계정에 잘못 붙은 연결은 힘이 없음', t.seen(), 'S4:C1');
select t.is('그 연결로 출결도 못 봄', (select count(*)::text from attendance where student_id = 'S1'), '0'); reset role;
select t.be('00000000-0000-0000-0000-0000000000a7'); select t.is('그만둔 선생님', t.seen(), '');
select t.is('그만둔 선생님은 공개 못 함', t.err($$select publish_reports('C1', '2026-12-01', array['S1'], true)$$), '42501'); reset role;
select t.be(null, 'anon'); select t.is('로그인 안 함', t.err('select body from report_cards'), '42501');
select t.is('로그인 안 함: 함수', t.err($$select monthly_report('C1', '2026-12-01', '2026-12-31')$$), '42501'); reset role;
select t.be('00000000-0000-0000-0000-0000000000ff'); select t.is('프로필 없는 계정', t.seen(), ''); reset role;

-- 학생과 학부모가 직접 부르거나 쓰기
create function t.closed(who text) returns void language plpgsql as $$ declare q text; begin
  foreach q in array array[
    $q$select monthly_report('C1', '2026-12-01', '2026-12-31')$q$, $q$select publish_reports('C1', '2026-12-01', array['S1', 'S2'], true)$q$,
    $q$select publish_reports('C1', '2026-12-01', array['S1'], false)$q$, $q$select * from report_states('C1', '2026-12-01')$q$,
    $q$select private.report_card('{}', 'S2')$q$, $q$select private.month_report('C1', '2026-12-01')$q$,
    $q$select published_by from report_cards$q$, $q$update report_cards set student_id = 'S1'$q$, $q$delete from report_cards$q$,
    $q$insert into report_cards (student_id, class_id, month, body) values ('S1', 'C1', '2026-10-01', '{}')$q$,
    $q$insert into exam_answers (student_id, paper_id, no, response) values ('S1', 1, 1, 'x')$q$] loop
    perform t.is(who || ': ' || left(q, 60), t.err(q), '42501');
  end loop;
  perform t.is(who || ': 시험 원본', (select (select count(*) from exam_papers) + (select count(*) from exam_items) + (select count(*) from exam_answers))::text, '0');
  perform t.is(who || ': 안쪽 함수로도 남의 이름이 안 나옴', (select count(*)::text from jsonb_array_elements(private.monthly_report('C1', '2026-12-01', '2026-12-31')->'students') x where x->>'id' in ('S2', 'S4')), '0');
end $$; grant execute on function t.closed(text) to public;
select t.be(:S); select t.closed('학생'); reset role;
select t.be(:P); select t.closed('학부모'); reset role;

-- 내용: 다른 학생의 번호와 이름, 평균, 틀리지 않은 문항의 정답이 없다
select t.is('다른 학생의 번호나 이름이 없음', (select count(*)::text from report_cards c join students o on o.id <> c.student_id
  where c.body::text like '%"' || o.id || '"%' or c.body::text like '%' || o.name_ko || '%'), '0');
select t.is('학생 줄은 하나이고 본인', (select count(*)::text from report_cards where jsonb_array_length(body->'students') <> 1 or body#>>'{students,0,id}' <> student_id), '0');
select t.is('평균이 없음', (select count(*)::text from report_cards c, jsonb_path_query(jsonb_build_array(c.body->'papers', c.body->'word_tests'), '$[*][*]') v where coalesce(v->>'avg', v->>'sentence_avg') is not null), '0');
select t.is('문항 번호, 점수, 쓴 답의 수가 같음', (select count(*)::text from report_cards c, jsonb_path_query(c.body, '$.students[0].exams[*]') e where jsonb_array_length(e->'nos') <> jsonb_array_length(e->'responses') or jsonb_array_length(e->'nos') <> jsonb_array_length(e->'gains')), '0');
select t.is('틀린 문항의 쓴 답은 원본과 같음', (select count(*)::text from report_cards c, jsonb_path_query(c.body, '$.students[0].exams[*]') e, jsonb_array_elements_text(e->'responses') with ordinality r(v, k)
  where v is not null and v <> (select response from exam_answers a where a.student_id = c.student_id and a.paper_id = (e->>'paper_id')::int and a.no = (e->'nos'->>(k::int - 1))::int)), '0');
select t.is('틀린 문항에만 정답', (select count(*)::text from report_cards c, jsonb_array_elements(c.body->'papers') p, jsonb_array_elements(p->'item_list') i
  where i ? 'answer' and not exists (select 1 from exam_answers a join exam_items x using (paper_id, no) where a.student_id = c.student_id and a.paper_id = (p->>'id')::int and a.no = (i->>'no')::int
    and exam_item_points(x.kind, x.answer, x.points, a.response, a.mark, a.points) < x.points)), '0');

-- 다른 학생의 자료만 바꾸면 내 성적표는 그대로
create temp table was as select student_id, class_id, body from report_cards;
delete from exam_answers where student_id = 'S2'; delete from word_test_results where student_id = 'S2'; delete from homework_records where student_id = 'S2';
delete from class_homework_checks where student_id = 'S2'; delete from attendance where student_id = 'S2';
insert into attendance (class_id, date, student_id, status, reason) values ('C1', '2026-12-31', 'S2', 'absent', 'private');
select t.be(:D);
select t.is('바뀐 학생만 다시 공개할 것으로 나옴', (select string_agg(student_id, ',' order by student_id) from report_states('C1', '2026-12-01') where stale), 'S2');
select publish_reports('C1', '2026-12-01', array['S1', 'S4'], true); reset role;
select t.is('다시 공개해도 내용이 같음', (select count(*)::text from report_cards c join was w using (student_id, class_id) where c.student_id in ('S1', 'S4') and c.body <> w.body), '0');
-- 출결 사유의 글은 시각만
update attendance set status = 'late', reason = 'secret 19:40' where class_id = 'C1' and student_id = 'S1' and date = (select min(date) from attendance where class_id = 'C1' and student_id = 'S1' and date >= '2026-12-01');
select t.be(:D); select publish_reports('C1', '2026-12-01', array['S1'], true); reset role;
select t.is('출결 사유는 시각만', (select (body::text like '%19:40%' and body::text not like '%secret%')::text from report_cards where student_id = 'S1'), 'true');
-- 같은 시험을 아직 안 본 반이 있으면 정답과 문항 내용을 뺀다
with a as (insert into assessments (class_id, date, title) values ('C2', (now() at time zone 'Asia/Seoul')::date + 7, 'copy') returning id),
  p as (insert into exam_papers (assessment_id, subject, sort) select a.id, 'Grammar', 1 from a returning id)
insert into exam_items (paper_id, no, kind, answer, points, topic) select p.id, i.no, i.kind, i.answer, i.points, i.topic from p, exam_items i where i.paper_id = 1;
select t.be(:D); select publish_reports('C1', '2026-12-01', array['S1'], true); reset role;
insert into exam_answers (student_id, paper_id, no, response) select 'S3', max(id), 1, '1' from exam_papers;
select t.is('안 본 반이 있으면 쓴 답도 가림', (select count(*)::text from report_cards c, jsonb_path_query(c.body, '$.students[0].exams[*] ? (@.paper_id == 1).responses[*]') v where c.student_id = 'S1' and v <> 'null'), '0');
select t.be(:D); select publish_reports('C1', '2026-12-01', array['S1'], true); reset role;
select t.is('그 반의 답을 한 줄 넣어도 풀리지 않음, 안 본 반이 있으면 정답을 가림', (select count(*)::text from report_cards c, jsonb_array_elements(c.body->'papers') p, jsonb_array_elements(p->'item_list') i where c.student_id = 'S1' and p->>'id' = '1' and (i->>'answer' is not null or i->>'content' is not null)), '0');

-- 채점이 덜 된 학생은 공개되지 않는다. 명단에서 빠져도 거둘 수 있다
update exam_answers set mark = 'partial', points = null where student_id = 'S4' and (paper_id, no) = (select paper_id, no from exam_items where kind <> 'choice' order by 1, 2 limit 1);
select t.be(:D); select t.is('채점이 덜 된 학생은 빠짐', publish_reports('C1', '2026-12-01', array['S1', 'S4'], true)::text, '1'); reset role;
delete from exam_answers where student_id = 'S1' and paper_id = 1 and no = 20;
select t.be(:D); select t.is('답을 덜 넣은 학생은 빠짐', publish_reports('C1', '2026-12-01', array['S1'], true)::text, '0'); reset role;
delete from enrollments where student_id = 'S4' and class_id = 'C1';
select t.be(:D); select t.is('명단에서 빠진 학생도 목록에 남음', (select stale::text from report_states('C1', '2026-12-01') where student_id = 'S4'), 'true');
select t.is('명단에서 빠진 학생 것도 거둘 수 있음', publish_reports('C1', '2026-12-01', array['S4'], false)::text, '1'); reset role;

-- 거두기: 공개 취소와 연결 해제는 바로 닫힌다
delete from parent_links where parent_user_id = :P and student_id = 'S3';
select t.be(:P); select t.is('연결을 풀면 바로 닫힘', t.seen(), 'S1:C1'); reset role;
select t.be(:D); select publish_reports('C1', '2026-12-01', array['S1'], false); reset role;
select t.be(:S); select t.is('공개를 거두면 바로 닫힘', t.seen(), ''); reset role;
rollback;
