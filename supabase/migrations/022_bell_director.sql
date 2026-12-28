-- 종: 설정, 기기, 소리는 원장만 바꾼다. 강사는 보기와 시험 타종, 멈춤, 기기 찾기(bell_command)만.
-- 설정, 이력, 명령은 함수로만 쓰므로 직접 쓰는 정책을 두지 않는다. 기기 통신(bell-sync)은 service_role이라 그대로다.
do $$
declare t text;
begin
  foreach t in array array['bell_config', 'bell_config_history', 'bell_devices', 'bell_commands', 'bell_sounds'] loop
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('drop policy if exists staff_read on public.%I', t);
    execute format('create policy staff_read on public.%I for select to authenticated using ((select private.is_staff()))', t);
  end loop;
  foreach t in array array['bell_devices', 'bell_sounds'] loop
    execute format('drop policy if exists director_all on public.%I', t);
    execute format('create policy director_all on public.%I for all to authenticated using ((select private.is_director())) with check ((select private.is_director()))', t);
  end loop;
end $$;

-- 004와 같고 역할 확인만 원장으로
create or replace function public.bell_save(p_data jsonb, p_base integer, p_save_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare cur public.bell_config;
begin
  if not private.is_director() then raise exception 'forbidden' using errcode = '42501'; end if;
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

create or replace function public.bell_issue_token(p_device text)
returns text language plpgsql security definer set search_path = '' as $$
declare tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not private.is_director() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.bell_devices (id, token_hash) values (upper(p_device), encode(sha256(convert_to(tok, 'UTF8')), 'hex'))
    on conflict (id) do update set token_hash = excluded.token_hash;
  return tok;
end $$;
