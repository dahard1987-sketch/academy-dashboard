-- 가짜 데이터 (스냅샷 없을 때 smoke용). 실명 아님. 비밀번호는 모두 "local".
insert into auth.users (id, email, encrypted_password) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, e, extensions.crypt('local', extensions.gen_salt('bf'))
  from (values (1,'director@mpick.local'),(2,'teacher@mpick.local'),(3,'student@mpick.local'),(4,'parent@mpick.local')) v(n,e);
insert into rooms values ('R1','Room 1',10),('R2','Room 2',8);
insert into teachers values ('T1','Kim','KT','R1',null),('T2','Smith','FT','R2','Mr.');
insert into classes values ('C1','Alpha','elementary','MWF','R1','T1',null,1),('C2','Beta','middle','TTH','R2','T2','Bookr',2);
insert into students values ('S1','가나다','Ana','5',null,'active',null,'C1'),('S2','라마바','Ben','6',null,'new',null,'C1'),('S3','사아자','Cara','7',null,'active',null,'C2');
insert into enrollments values ('C1','S1'),('C1','S2'),('C2','S3');
insert into courses (name, textbook) values ('Reading 1','Book A'),('Grammar 1','Book B');
insert into timetable_slots (class_id, weekday, start_time, end_time, course_id, teacher_id, room_id) values
  ('C1',1,'16:00','16:50',1,'T1','R1'),('C1',3,'16:00','16:50',2,'T2','R1'),('C2',2,'17:00','17:50',1,'T2','R2');
insert into profiles values ('00000000-0000-0000-0000-000000000001','director','director','원장',null,null),
  ('00000000-0000-0000-0000-000000000002','teacher','teacher','Kim','T1',null),
  ('00000000-0000-0000-0000-000000000003','student','student','가나다',null,'S1'),
  ('00000000-0000-0000-0000-000000000004','parent','parent','학부모',null,null);
insert into parent_links values ('00000000-0000-0000-0000-000000000004','S1');
insert into lesson_items (class_id, date, lesson_no, course, progress, homework) values
  ('C1','2026-12-07',1,'Reading 1','p.1-4','WB p.1'),('C1','2026-12-09',2,'Grammar 1','Unit 1','WB p.2'),('C1','2026-12-11',3,'Reading 1','p.5-8',null);
insert into word_tests (class_id, date, range, max_score) values ('C1','2026-12-09','Day 1',20);
insert into calendar_events (title, start_date, end_date, kind, audience) values ('겨울방학','2026-12-28','2026-12-31','holiday','all');
