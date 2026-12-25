-- 014: 비밀번호 바꾸기(본인)와 초기화(원장)
-- 로그인 이메일이 아이디@mpick.local이라 메일로 되찾을 수 없다. 화면에서 직접 바꾼다.
-- 해시는 GoTrue와 같은 bcrypt($2a$, cost 10). 바꾸면 그 계정의 다른 로그인은 끊는다.

create or replace function private.password_ok(p text) returns boolean language sql immutable set search_path = '' as $$
  select length(coalesce(p, '')) >= 6 and octet_length(p) <= 72 $$;

-- 계정의 세션을 지운다(refresh_tokens도 함께 지워짐). 지금 쓰는 세션은 남긴다.
-- auth.sessions는 운영(Supabase)에만 있다
create or replace function private.drop_sessions(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare keep text := nullif(current_setting('request.jwt.claims', true), '')::json->>'session_id';
begin
  if to_regclass('auth.sessions') is null then return; end if;
  execute 'delete from auth.sessions where user_id = $1 and id::text is distinct from $2' using p_user, keep;
end $$;

-- 본인: 지금 비밀번호를 확인한 뒤 바꾼다
create or replace function public.change_my_password(p_old text, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  h text;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.password_ok(p_new) then raise exception 'password_rule' using errcode = '22023'; end if;
  select u.encrypted_password into h from auth.users u where u.id = uid for update;
  if h is null or h !~ '^\$2[aby]\$' or octet_length(coalesce(p_old, '')) > 72
     or h <> extensions.crypt(coalesce(p_old, ''), h) then
    raise exception 'wrong_password' using errcode = '28P01';
  end if;
  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf', 10)) where id = uid;
  perform private.drop_sessions(uid);
end $$;

-- 원장: 누구든 새 비밀번호로 초기화한다
create or replace function public.reset_password(p_user uuid, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and role = 'director') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not private.password_ok(p_new) then raise exception 'password_rule' using errcode = '22023'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf', 10)) where id = p_user;
  if not found then raise exception 'no_user' using errcode = 'P0002'; end if;
  perform private.drop_sessions(p_user);
end $$;

revoke all on function private.password_ok(text) from public;
revoke all on function private.drop_sessions(uuid) from public;
revoke all on function public.change_my_password(text, text) from public, anon, service_role;
revoke all on function public.reset_password(uuid, text) from public, anon, service_role;
grant execute on function public.change_my_password(text, text) to authenticated;
grant execute on function public.reset_password(uuid, text) to authenticated;
