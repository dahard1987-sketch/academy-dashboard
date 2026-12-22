-- 종 기기 원격 업데이트(펌웨어 4.2부터). active 한 줄만 기기에 알린다. 기기 fw가 다르면 내려받아 스스로 설치.
-- 바이너리는 저장소 firmware/bin/버전/(사용자 자료, 비밀값 없는 클라우드 빌드)에 두고 bell-sync가 대신 받아 기기에 넘긴다.
create table if not exists public.bell_firmware (
  version text primary key check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  url text not null check (url ~ '^https://(github\.com|raw\.githubusercontent\.com)/'),
  md5 text not null check (md5 ~ '^[0-9a-f]{32}$'),
  size integer not null check (size between 100000 and 3342336),
  active boolean not null default false,
  created_at timestamptz not null default now());
create unique index if not exists bell_firmware_one_active on public.bell_firmware (active) where active;

alter table public.bell_firmware enable row level security;
drop policy if exists staff_all on public.bell_firmware;
create policy staff_all on public.bell_firmware for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
grant select, insert, update, delete on public.bell_firmware to authenticated;
revoke all on public.bell_firmware from anon;
