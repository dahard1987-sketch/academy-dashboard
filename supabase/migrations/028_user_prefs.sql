-- 028: 계정별 학습 설정(카드 앞면, 섞기, 자동 발음, 채점음, 자판 소리). 모양은 src/apps/vocab/prefs.ts가 정한다
create table public.user_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  vocab jsonb not null default '{}' check (jsonb_typeof(vocab) = 'object' and pg_column_size(vocab) < 2000),
  updated_at timestamptz not null default now());
alter table public.user_prefs enable row level security;
create policy own_row on public.user_prefs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.user_prefs from anon, authenticated;
grant select, insert, update on public.user_prefs to authenticated;
