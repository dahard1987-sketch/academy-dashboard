-- 같은 교실을 같은 시간에 두 반이 쓸 수 있다. 겹침 금지 제약을 없앤다.
alter table public.timetable_slots drop constraint if exists no_room_overlap;
-- 수업 추가를 한 번만 남기려고(insertOnce) 제출 시각을 둔다. 기존 행은 알 수 없으므로 비워 둔다.
alter table public.timetable_slots add column if not exists created_at timestamptz;
alter table public.timetable_slots alter column created_at set default now();
