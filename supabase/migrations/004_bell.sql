-- 교실 종(bell). 종 데이터는 bell_* 표에만 둔다. 학생/성적 표는 읽지도 쓰지도 않는다.
-- 화면(원장/선생님)은 RLS staff 정책과 아래 함수로, 기기는 Edge Function bell-sync(service role)로만 접근한다.

create table if not exists public.bell_config (
  id integer primary key default 1 check (id = 1),
  revision integer not null,
  data jsonb not null,
  save_id text,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid());

create table if not exists public.bell_config_history (
  revision integer primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  created_by uuid);

create table if not exists public.bell_devices (
  id text primary key check (id ~ '^[A-F0-9]{12}$'),
  token_hash text unique,                 -- 기기 토큰의 SHA-256(hex). 토큰 자체는 저장하지 않는다
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  state jsonb);                           -- 마지막 보고 {boot, fw, muted, playing, enabled, volume, crc, rssi}

create table if not exists public.bell_commands (
  seq bigint generated always as identity primary key,
  device_id text not null references public.bell_devices(id) on delete cascade,
  boot text not null,                     -- 이 부팅에서만 유효. 재부팅하면 버린다
  action text not null check (action in ('play', 'stop', 'identify')),
  sound integer not null default 0 check (sound between 0 and 16),
  -- queued → sent → received → playing → done. 그 외 끝: failed, blocked(버튼 차단), stopped, timeout(12초 안에 못 받음)
  state text not null default 'queued' check (state in ('queued', 'sent', 'received', 'playing', 'done', 'failed', 'blocked', 'stopped', 'timeout')),
  detail text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create index if not exists bell_commands_device on public.bell_commands (device_id, seq);

do $$ declare t text; begin
  foreach t in array array['bell_config', 'bell_config_history', 'bell_devices', 'bell_commands'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
  end loop;
end $$;
grant select, insert, update, delete on public.bell_config, public.bell_config_history, public.bell_devices, public.bell_commands to authenticated;
revoke all on public.bell_config, public.bell_config_history, public.bell_devices, public.bell_commands from anon;

-- 저장: base 리비전이 같을 때만 바꾼다(다르면 conflict). 같은 save_id 재시도는 한 번만 반영. 최근 50개만 보관.
create or replace function public.bell_save(p_data jsonb, p_base integer, p_save_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare cur public.bell_config;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into cur from public.bell_config where id = 1 for update;
  if cur.id is not null and cur.save_id = p_save_id then return jsonb_build_object('revision', cur.revision, 'repeat', true); end if;
  if coalesce(cur.revision, 0) <> p_base then return jsonb_build_object('conflict', true, 'revision', cur.revision); end if;
  if cur.id is not null then
    insert into public.bell_config_history (revision, data, created_by) values (cur.revision, cur.data, cur.updated_by) on conflict do nothing;
    delete from public.bell_config_history where revision <= cur.revision - 50;
  end if;
  insert into public.bell_config (id, revision, data, save_id, updated_at, updated_by)
    values (1, p_base + 1, p_data - 'revision', p_save_id, now(), auth.uid())
    on conflict (id) do update set revision = excluded.revision, data = excluded.data, save_id = excluded.save_id,
      updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  return jsonb_build_object('revision', p_base + 1);
end $$;

-- 기기 토큰 발급(재발급하면 이전 토큰은 즉시 무효). 반환값은 한 번만 보여 준다.
create or replace function public.bell_issue_token(p_device text)
returns text language plpgsql security definer set search_path = '' as $$
declare tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.bell_devices (id, token_hash) values (upper(p_device), encode(sha256(convert_to(tok, 'UTF8')), 'hex'))
    on conflict (id) do update set token_hash = excluded.token_hash;
  return tok;
end $$;

-- 시험 타종/멈춤/기기 찾기. 기기의 현재 부팅에 묶고, 진행 중인 앞 명령은 멈춤 처리한다. 버튼으로 차단된 기기는 바로 blocked.
create or replace function public.bell_command(p_ids text[], p_action text, p_sound integer default 0)
returns setof bigint language plpgsql security definer set search_path = '' as $$
declare dev public.bell_devices; blocked boolean;
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  for dev in select * from public.bell_devices where id = any(p_ids) and token_hash is not null and state ? 'boot' loop
    update public.bell_commands set state = 'stopped', detail = '다른 명령으로 바뀌었습니다', updated_at = now()
      where device_id = dev.id and state in ('queued', 'sent', 'received', 'playing');
    blocked := p_action <> 'stop' and coalesce((dev.state->>'muted')::boolean, false);
    return query insert into public.bell_commands (device_id, boot, action, sound, state, detail)
      values (dev.id, dev.state->>'boot', p_action, p_sound, case when blocked then 'blocked' else 'queued' end,
              case when blocked then '기기 버튼으로 차단된 상태입니다' else '' end) returning seq;
  end loop;
end $$;

revoke execute on function public.bell_save(jsonb, integer, text), public.bell_issue_token(text), public.bell_command(text[], text, integer) from public, anon;
grant execute on function public.bell_save(jsonb, integer, text), public.bell_issue_token(text), public.bell_command(text[], text, integer) to authenticated;
