-- 독서 기록 사이트(bookr-dashboard): 포털에 로그인한 원장, 강사는 따로 비밀번호를 묻지 않는다.
-- 아무나 볼 수 있게 되는 것은 아니다. 로그인하지 않았으면 예전 비밀번호가 맞아야 한다.
-- 로컬에는 독서 사이트 표가 없어 건너뛴다.
do $do$ begin
  if to_regclass('private.bookr_site') is null then return; end if;
  create or replace function private.bookr_pw_ok(p_password text)
  returns boolean language sql stable security definer set search_path to '' as $$
    select private.is_staff() or coalesce((select extensions.crypt(coalesce(p_password, ''), password_hash) = password_hash
                     from private.bookr_site where id), false)
  $$;
end $do$;
