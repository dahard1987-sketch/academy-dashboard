-- 036 성취도 평가 성적: 평가(assessments) 하나에 과목별 시험지, 문항별 정답과 배점, 학생의 문항별 답을 둔다.
-- 점수는 저장하지 않고 답에서 계산한다(정답을 고치면 다시 채점된다). 성적표를 내기 전이라 직원만 본다
create table public.exam_papers (
  id bigint generated always as identity primary key,
  assessment_id int not null references public.assessments(id) on delete cascade,
  subject text not null check (length(subject) between 1 and 40),
  sort int not null default 0,
  unique (assessment_id, subject)
);

create table public.exam_items (
  paper_id bigint not null references public.exam_papers(id) on delete cascade,
  no smallint not null check (no between 1 and 100),
  kind text not null check (kind in ('choice', 'written')),
  answer text not null check (length(answer) between 1 and 500),
  points numeric not null default 5 check (points > 0),
  -- 성적표에서 묶을 영역(예: 시제, 추론). 나중에 채운다
  topic text,
  primary key (paper_id, no),
  check (kind = 'written' or answer ~ '^[1-5]$')
);

-- 객관식은 고른 번호(response, 무응답은 null)만, 서술형은 판정(mark)과 쓴 답. 부분 점수는 정하기 전이면 null
create table public.exam_answers (
  paper_id bigint not null,
  no smallint not null,
  student_id text not null references public.students(id) on delete cascade,
  response text check (length(response) <= 500),
  mark text check (mark in ('right', 'partial', 'wrong')),
  points numeric check (points > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (student_id, paper_id, no),
  foreign key (paper_id, no) references public.exam_items(paper_id, no) on delete cascade,
  check (points is null or mark = 'partial')
);
create index exam_answers_item_idx on public.exam_answers (paper_id, no);

create function private.exam_answer_check() returns trigger language plpgsql security definer set search_path = '' as $$
declare i public.exam_items;
begin
  select * into i from public.exam_items where paper_id = new.paper_id and no = new.no;
  if i.kind = 'choice' and (new.mark is not null or new.response !~ '^[1-5]$') then raise exception 'bad_choice' using errcode = '23514'; end if;
  if new.points >= i.points then raise exception 'bad_points' using errcode = '23514'; end if;
  new.updated_at := now(); new.updated_by := (select auth.uid());
  return new;
end $$;
revoke all on function private.exam_answer_check() from public, anon, authenticated;
create trigger exam_answer_check before insert or update on public.exam_answers for each row execute function private.exam_answer_check();

alter table public.exam_papers enable row level security;
alter table public.exam_items enable row level security;
alter table public.exam_answers enable row level security;
create policy staff_all on public.exam_papers for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_all on public.exam_items for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_all on public.exam_answers for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.exam_papers, public.exam_items, public.exam_answers from anon, authenticated;
grant select, insert, update, delete on public.exam_papers, public.exam_items, public.exam_answers to authenticated;
