-- 020: 교직원 단어 학습 키(staff:)와 학생 id가 겹치지 않게
alter table public.students add constraint students_id_not_staff check (id not like 'staff:%');
