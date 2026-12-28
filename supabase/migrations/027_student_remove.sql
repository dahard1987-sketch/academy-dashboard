-- 027: 원장이 학생, 학부모 계정과 학생을 지운다. 되돌릴 수 없다(선생님과 달리 행을 남기지 않는다)
-- 계정만: 로그인과 profiles(auth.users에 딸려 지워짐). 학생 기록은 그대로
create or replace function public.account_remove(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_director() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where user_id = p_user and role in ('student', 'parent')) then
    raise exception 'no_user' using errcode = 'P0002';
  end if;
  delete from auth.users where id = p_user;
end $$;

-- 학생과 그 학생의 로그인, 기록 모두. profiles 외래키가 막으므로 계정부터 지운다
create or replace function public.student_remove(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_director() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from auth.users where id in (select user_id from public.profiles where student_id = p_id and role = 'student');
  delete from public.students where id = p_id;
  if not found then raise exception 'no_student' using errcode = 'P0002'; end if;
end $$;

revoke all on function public.account_remove(uuid), public.student_remove(text) from public, anon, service_role;
grant execute on function public.account_remove(uuid), public.student_remove(text) to authenticated;
