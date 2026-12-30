-- 월간 리포트 자료(12/30에 운영에 먼저 들어간 네 번을 한 파일로 옮김): 문장시험, 미응시, 숙제 일부 완료, 반 한 달 집계 함수
alter table public.word_tests add column if not exists sentence_max numeric;
alter table public.word_test_results add column if not exists sentence_score numeric;
alter table public.word_test_results add column if not exists status text not null default 'taken';
alter table public.word_test_results drop constraint if exists word_test_results_status_check;
alter table public.word_test_results add constraint word_test_results_status_check check (status in ('taken','skipped','absent'));
alter table public.class_homework_checks add column if not exists completion text;
alter table public.class_homework_checks drop constraint if exists class_homework_checks_completion_check;
alter table public.class_homework_checks add constraint class_homework_checks_completion_check check (completion is null or completion in ('done','partial','none'));

create or replace function public.exam_item_points(p_kind text, p_answer text, p_points numeric, p_response text, p_mark text, p_partial numeric)
returns numeric language sql immutable set search_path = public as $$
  select case
    when p_mark = 'right' then p_points
    when p_mark = 'partial' then coalesce(p_partial, 0)
    when p_mark = 'wrong' then 0
    when p_kind = 'choice' and p_response is not null
         and replace(p_response, ' ', '') = replace(p_answer, ' ', '') then p_points
    else 0 end
$$;

CREATE OR REPLACE FUNCTION public.monthly_report(p_class text, p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
with cls as (
  select c.id, c.name, t.name teacher_name, t.honorific
  from classes c left join teachers t on t.id = c.homeroom_teacher_id
  where c.id = p_class
),
studs as (
  select s.id, s.name_ko, s.name_en
  from enrollments e join students s on s.id = e.student_id
  where e.class_id = p_class
),
sess as (
  select distinct date from attendance where class_id = p_class and date between p_from and p_to
),
wt as (
  select w.* from word_tests w where w.class_id = p_class and w.date between p_from and p_to
),
wtr as (
  select r.* from word_test_results r join wt on wt.id = r.test_id
),
papers as (
  select p.id, p.subject, p.sort, a.id assessment_id, a.title, a.date,
         (select sum(i.points) from exam_items i where i.paper_id = p.id) max_score
  from assessments a join exam_papers p on p.assessment_id = a.id
  where a.class_id = p_class and a.date between p_from and p_to
),
pscore as (
  select x.paper_id, x.student_id,
         sum(exam_item_points(i.kind, i.answer, i.points, x.response, x.mark, x.points)) score,
         sum(case when i.kind = 'choice' then exam_item_points(i.kind, i.answer, i.points, x.response, x.mark, x.points) else 0 end) choice_score,
         sum(case when i.kind <> 'choice' then exam_item_points(i.kind, i.answer, i.points, x.response, x.mark, x.points) else 0 end) written_score,
         string_agg(case when exam_item_points(i.kind, i.answer, i.points, x.response, x.mark, x.points) = i.points then 'O'
                         when exam_item_points(i.kind, i.answer, i.points, x.response, x.mark, x.points) > 0 then 'P' else 'X' end, '' order by x.no) items,
         jsonb_agg(x.response order by x.no) responses
  from exam_answers x join exam_items i on i.paper_id = x.paper_id and i.no = x.no
  where x.paper_id in (select id from papers)
  group by 1,2
),
hw as (
  select l.id lesson_item_id, l.course, l.date assigned_date, l.homework_due, l.homework, h.student_id, h.completion
  from lesson_items l join homework_records h on h.lesson_item_id = l.id
  where l.class_id = p_class and coalesce(l.homework_due, l.date) between p_from and p_to
),
voc as (
  select k.date, k.student_id, coalesce(k.completion, case when k.done then 'done' else 'none' end) completion, r.title
  from class_homework_checks k join class_homework_rules r on r.id = k.rule_id
  where r.class_id = p_class and k.date between p_from and p_to
)
select jsonb_build_object(
  'class', (select to_jsonb(cls) from cls),
  'from', p_from, 'to', p_to,
  'sessions', (select coalesce(jsonb_agg(date order by date), '[]') from sess),
  'word_tests', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', wt.id, 'date', wt.date, 'range', wt.range, 'max', wt.max_score, 'pass', wt.pass_score,
      'sentence_max', wt.sentence_max,
      'avg', (select round(avg(r.score),1) from wtr r where r.test_id = wt.id and r.status = 'taken' and r.score is not null),
      'sentence_avg', (select round(avg(r.sentence_score),1) from wtr r where r.test_id = wt.id and r.status = 'taken' and r.sentence_score is not null)
    ) order by wt.date), '[]') from wt),
  'papers', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'assessment', p.title, 'date', p.date, 'subject', p.subject, 'max', p.max_score,
      'entered', (select count(*) from pscore s where s.paper_id = p.id),
      'item_list', (select jsonb_agg(jsonb_build_object('no', i.no, 'kind', i.kind, 'topic', i.topic, 'answer', i.answer, 'points', i.points) order by i.no) from exam_items i where i.paper_id = p.id),
      'kinds', (select string_agg(case when i.kind = 'choice' then 'C' else 'W' end, '' order by i.no) from exam_items i where i.paper_id = p.id),
      'choice_max', (select sum(i.points) from exam_items i where i.paper_id = p.id and i.kind = 'choice'),
      'written_max', (select sum(i.points) from exam_items i where i.paper_id = p.id and i.kind <> 'choice'),
      'avg', (select round(avg(s.score),1) from pscore s where s.paper_id = p.id)
    ) order by p.date, p.sort), '[]') from papers p),
  'students', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', st.id, 'name_ko', st.name_ko, 'name_en', st.name_en,
      'attendance', jsonb_build_object(
         'present', (select count(*) from attendance a where a.class_id = p_class and a.student_id = st.id and a.date between p_from and p_to and a.status = 'present'),
         'late', (select count(*) from attendance a where a.class_id = p_class and a.student_id = st.id and a.date between p_from and p_to and a.status = 'late'),
         'early_leave', (select count(*) from attendance a where a.class_id = p_class and a.student_id = st.id and a.date between p_from and p_to and a.status = 'early_leave'),
         'absent', (select count(*) from attendance a where a.class_id = p_class and a.student_id = st.id and a.date between p_from and p_to and a.status = 'absent'),
         'details', (select coalesce(jsonb_agg(jsonb_build_object('date', a.date, 'status', a.status, 'reason', a.reason) order by a.date), '[]')
                     from attendance a where a.class_id = p_class and a.student_id = st.id and a.date between p_from and p_to and a.status <> 'present')),
      'word', (select coalesce(jsonb_agg(jsonb_build_object('test_id', r.test_id, 'score', r.score, 'sentence_score', r.sentence_score,
                 'status', r.status, 'retest_result', r.retest_result, 'retest_score', r.retest_score)), '[]') from wtr r where r.student_id = st.id),
      'exams', (select coalesce(jsonb_agg(jsonb_build_object('paper_id', s.paper_id, 'score', s.score, 'choice', s.choice_score, 'written', s.written_score, 'items', s.items, 'responses', s.responses)), '[]') from pscore s where s.student_id = st.id),
      'homework', (select coalesce(jsonb_agg(jsonb_build_object('course', h.course, 'due', coalesce(h.homework_due, h.assigned_date),
                 'assigned', h.assigned_date, 'title', h.homework, 'completion', h.completion) order by coalesce(h.homework_due, h.assigned_date), h.course), '[]')
                 from hw h where h.student_id = st.id),
      'vocab_homework', (select coalesce(jsonb_agg(jsonb_build_object('date', v.date, 'title', v.title, 'completion', v.completion) order by v.date), '[]')
                 from voc v where v.student_id = st.id)
    ) order by st.name_ko), '[]') from studs st)
);
$function$;
revoke execute on function public.monthly_report(text, date, date) from anon, public;
grant execute on function public.monthly_report(text, date, date) to authenticated;
