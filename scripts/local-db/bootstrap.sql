-- 로컬 전용: Supabase가 제공하는 auth 스키마·역할의 최소 대체물
create schema if not exists extensions;  -- Supabase처럼 pgcrypto는 extensions 스키마에
create extension if not exists pgcrypto schema extensions;
create extension if not exists btree_gist;
create role anon nologin;
create role authenticated nologin;
create role authenticator login password 'local' noinherit;
create role service_role nologin bypassrls;  -- Edge Function(bell-sync)용
grant anon, authenticated, service_role to authenticator;

create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null,
  encrypted_password text not null, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

-- 게이트웨이가 쓰는 로그인 확인 (PostgREST 밖, psql로 호출)
create function auth.check_login(p_email text, p_pw text) returns uuid language sql stable as $$
  select id from auth.users where email = lower(p_email) and encrypted_password = extensions.crypt(p_pw, encrypted_password) $$;
