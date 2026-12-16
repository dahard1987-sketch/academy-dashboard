-- 원격 public 스키마 사본 (2026-12-10, 읽기 전용 추출). 로컬 DB 구성용.
-- 외부 동기화: bookr_students·bookr_reads·bookr_sync_runs만 포함(RPC·elt_*·private 비밀 함수 제외). 데이터는 .local/ 스냅샷에서 적재.
create schema if not exists private;

create table academy_state (id text primary key, data jsonb not null, updated_at timestamptz default now() not null);
create table rooms (id text primary key, name text not null, capacity integer);
create table teachers (id text primary key, name text not null, kind text not null check (kind in ('KT','FT')),
  room_id text references rooms(id), honorific text check (honorific in ('Mr.','Ms.')));
create table classes (id text primary key, name text not null,
  program text not null check (program in ('elementary','middle')),
  days text not null check (days in ('MWF','TTH','MF')),
  room_id text references rooms(id), homeroom_teacher_id text references teachers(id),
  reading_platform text check (reading_platform in ('myON','Bookr')), sort integer default 0 not null);
create table students (id text primary key, name_ko text not null, name_en text, grade text, school text,
  status text default 'active' not null check (status in ('active','new','moving','leaving','on_leave')),
  note text, homeroom_class_id text references classes(id));
create table courses (id serial primary key, name text not null unique, textbook text);
create table profiles (user_id uuid primary key references auth.users(id) on delete cascade,
  login_id text not null unique, role text not null check (role in ('director','teacher','student','parent')),
  display_name text not null, teacher_id text references teachers(id), student_id text references students(id));
create table parent_links (parent_user_id uuid references profiles(user_id) on delete cascade,
  student_id text references students(id) on delete cascade, primary key (parent_user_id, student_id));
create table enrollments (class_id text references classes(id) on delete cascade,
  student_id text references students(id) on delete cascade, primary key (class_id, student_id));
create index on enrollments (student_id);
create table timetable_slots (id serial primary key, class_id text not null references classes(id) on delete cascade,
  weekday integer not null check (weekday between 1 and 6), start_time time not null, end_time time not null,
  course_id integer references courses(id), teacher_id text references teachers(id), room_id text references rooms(id),
  check (end_time > start_time),
  constraint no_room_overlap exclude using gist (room_id with =, weekday with =,
    tsrange('2000-01-01'::date + start_time, '2000-01-01'::date + end_time) with &&) where (room_id is not null));
create index on timetable_slots (class_id);
create table class_exam_periods (id serial primary key, class_id text not null references classes(id) on delete cascade,
  start_date date not null, end_date date not null, note text, check (end_date >= start_date));
create table calendar_events (id serial primary key, title text not null, start_date date not null, end_date date not null,
  kind text not null check (kind in ('holiday','session','lesson_no','exam','event','no_word_test','staff','meeting','consultation','weekly_focus')),
  audience text default 'staff' not null check (audience in ('all','staff')), note text);
create index on calendar_events (start_date);
create table lesson_items (id serial primary key, class_id text not null references classes(id) on delete cascade,
  date date not null, lesson_no integer, course text, progress text, homework text, homework_due date,
  actual_progress text, actual_done boolean default false not null, updated_at timestamptz default now() not null);
create index on lesson_items (class_id, date);
create table homework_records (lesson_item_id integer references lesson_items(id) on delete cascade,
  student_id text references students(id) on delete cascade,
  completion text not null check (completion in ('done','partial','none')),
  recorded_at timestamptz default now() not null, recorded_by uuid references auth.users(id),
  primary key (lesson_item_id, student_id));
create table onehour_checks (class_id text references classes(id) on delete cascade, date date,
  student_id text references students(id) on delete cascade,
  word boolean default false not null, sentence boolean default false not null, speaking boolean default false not null,
  updated_at timestamptz default now() not null, primary key (class_id, date, student_id));
create table attendance (class_id text references classes(id) on delete cascade, date date,
  student_id text references students(id) on delete cascade,
  status text not null check (status in ('present','late','early_leave','absent')), reason text,
  recorded_by uuid references auth.users(id), updated_at timestamptz default now() not null,
  primary key (class_id, date, student_id));
create index on attendance (student_id);
create table reading_logs (id serial primary key, student_id text not null references students(id) on delete cascade,
  books_total integer not null check (books_total >= 0), recorded_on date default current_date not null,
  recorded_by uuid references auth.users(id), created_at timestamptz default now() not null);
create index on reading_logs (student_id, recorded_on);
create table word_tests (id serial primary key, class_id text not null references classes(id) on delete cascade,
  date date not null, range text, max_score numeric, pass_score numeric, unique (class_id, date));
create table word_test_results (test_id integer references word_tests(id) on delete cascade,
  student_id text references students(id) on delete cascade, score numeric,
  retest_result text check (retest_result in ('pass','fail','unable')), retest_score numeric,
  updated_at timestamptz default now() not null, primary key (test_id, student_id));
create view word_tests_effective as select id, class_id, date, range, max_score, pass_score,
  coalesce(pass_score, max_score - floor(max_score * 0.1)) as effective_pass_score from word_tests;
create table assessments (id serial primary key, class_id text not null references classes(id) on delete cascade,
  date date not null, title text not null, max_score numeric);
create table assessment_results (assessment_id integer references assessments(id) on delete cascade,
  student_id text references students(id) on delete cascade, score numeric, primary key (assessment_id, student_id));
create table credit_reasons (id serial primary key, class_id text references classes(id) on delete cascade,
  name text not null, points integer not null, icon text, hidden boolean default false not null);
create table credit_events (id serial primary key, student_id text not null references students(id) on delete cascade,
  class_id text references classes(id) on delete set null, reason_id integer references credit_reasons(id) on delete set null,
  points integer not null, note text, created_by uuid references auth.users(id), created_at timestamptz default now() not null);
create index on credit_events (student_id);
create table counseling_notes (id serial primary key, student_id text not null references students(id) on delete cascade,
  kind text not null check (kind in ('counseling','note')), content text not null,
  created_by uuid references auth.users(id), created_at timestamptz default now() not null);
create table class_homework_rules (id bigint generated always as identity primary key,
  class_id text not null references classes(id) on delete cascade, title text not null,
  kind text not null check (kind in ('weekday','course','word_test','every_lesson','dates')),
  weekdays integer[], course text, dates date[], start_date date default current_date not null, end_date date,
  created_by uuid default auth.uid(), created_at timestamptz default now() not null);
create table class_homework_checks (rule_id bigint references class_homework_rules(id) on delete cascade, date date,
  student_id text references students(id) on delete cascade, done boolean not null,
  recorded_by uuid default auth.uid(), recorded_at timestamptz default now() not null, primary key (rule_id, date, student_id));
create table student_homework (id bigint generated always as identity primary key,
  class_id text references classes(id) on delete set null, student_id text not null references students(id) on delete cascade,
  title text not null, due_date date, done boolean default false not null, done_at timestamptz,
  created_by uuid default auth.uid(), created_at timestamptz default now() not null);
create table bookr_students (bookr_id bigint primary key, name text not null, class_name text,
  student_id text references students(id) on delete set null, last_synced_at timestamptz default now() not null,
  campus text default '마포' not null);
create index on bookr_students (student_id);
create table bookr_reads (id bigint generated always as identity primary key,
  bookr_id bigint not null references bookr_students(bookr_id) on delete cascade, title text not null, level smallint,
  status text not null, first_open timestamptz, completed_at timestamptz, minutes integer default 0 not null,
  reading_count integer default 0 not null, exercises integer default 0 not null);
create index on bookr_reads (bookr_id, completed_at);
create table bookr_sync_runs (id bigint generated always as identity primary key, ran_at timestamptz default now() not null,
  students integer, records integer, ran_by uuid default auth.uid(), campus text);

-- RLS 도우미
create function private.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('teacher','director') from public.profiles where user_id = (select auth.uid())), false) $$;
create function private.my_student_ids() returns setof text language sql stable security definer set search_path = '' as $$
  select student_id from public.profiles where user_id = (select auth.uid()) and role = 'student' and student_id is not null
  union select student_id from public.parent_links where parent_user_id = (select auth.uid()) $$;
create function private.my_class_ids() returns setof text language sql stable security definer set search_path = '' as $$
  select distinct class_id from public.enrollments where student_id in (select private.my_student_ids()) $$;
grant usage on schema private to authenticated;

-- RLS: 모든 표 staff_all + 표별 읽기 정책
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'academy_state' loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy staff_all on %I for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
  end loop;
  foreach t in array array['classes','courses','rooms','teachers','timetable_slots','class_exam_periods'] loop
    execute format('create policy read_all on %I for select to authenticated using (true)', t);
  end loop;
  foreach t in array array['assessment_results','attendance','class_homework_checks','credit_events','homework_records','onehour_checks','reading_logs','student_homework','word_test_results','enrollments'] loop
    execute format('create policy own_rows on %I for select to authenticated using (student_id in (select private.my_student_ids()))', t);
  end loop;
  foreach t in array array['assessments','class_homework_rules','lesson_items','word_tests'] loop
    execute format('create policy my_class on %I for select to authenticated using (class_id in (select private.my_class_ids()))', t);
  end loop;
end $$;
alter table academy_state enable row level security;
create policy own_students on students for select to authenticated using (id in (select private.my_student_ids()));
create policy public_events on calendar_events for select to authenticated using (audience = 'all');
create policy my_credit_reasons on credit_reasons for select to authenticated using (class_id is null or class_id in (select private.my_class_ids()));
create policy own_links on parent_links for select to authenticated using (parent_user_id = (select auth.uid()));
create policy own_students on bookr_students for select to authenticated using (student_id in (select private.my_student_ids()));
create policy own_rows on bookr_reads for select to authenticated using (bookr_id in (select b.bookr_id from bookr_students b where b.student_id in (select private.my_student_ids())));
create policy own_profile on profiles for select to authenticated using (user_id = (select auth.uid()));
