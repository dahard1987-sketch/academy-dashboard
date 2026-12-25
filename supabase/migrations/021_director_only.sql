-- 021: 원장만 바꿀 수 있는 표. 강사는 읽기만.
-- profiles(역할, 학생 연결), parent_links(학부모와 자녀), terms(학기), enrollment_history(수강 이력, 트리거가 쓴다),
-- bell_firmware(종 기기가 자동 설치하는 펌웨어). 화면에서 이 표들을 직접 쓰는 곳은 없다(계정은 원장 RPC, 이력은 트리거, 펌웨어는 함수).
create or replace function private.is_director() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'director' from public.profiles where user_id = (select auth.uid())), false) $$;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'parent_links', 'terms', 'enrollment_history', 'bell_firmware'] loop
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_read on public.%I for select to authenticated using ((select private.is_staff()))', t);
    execute format('create policy director_all on public.%I for all to authenticated using ((select private.is_director())) with check ((select private.is_director()))', t);
  end loop;
end $$;

-- 다음 학기 만들기(term_next)는 호출자 권한으로 terms에 넣으므로 이 정책으로 원장만 된다
