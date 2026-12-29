-- 학생이 자기 단어 암기도를 처음으로 되돌린다. 세트 하나(p_test) 또는 내 세트 모두(null).
-- 지운 것은 선생님 리셋(030)과 똑같이 7일 동안 보관해 선생님이 되돌릴 수 있다(이미 보관한 것이 더 많으면 그것을 남긴다). 끝낸 회차, 별표, 점수는 남는다
-- 보관한 진도의 크기: 외운 단계의 합과 해결한 카드 수(하던 회차에서 맞힌 것도)
create or replace function private.vocab_weight(p_state jsonb, p_runs jsonb, p_phases jsonb) returns bigint language sql immutable set search_path = '' as $$
  select coalesce((select sum((e->>'level')::int) from jsonb_array_elements(p_state) e), 0) + coalesce((select sum(jsonb_array_length(e->'solved')) from jsonb_array_elements(p_phases) e), 0)
    + coalesce((select sum(jsonb_array_length(e->'state'->'known')) from jsonb_array_elements(p_runs) e where jsonb_typeof(e->'state'->'known') = 'array'), 0)
$$;
create or replace function private.vocab_reset_keep(p_test int, p_who text, p_mine boolean) returns void language plpgsql security definer set search_path = '' as $$
declare o record; weak uuid[];
begin
  perform private.vocab_lock(p_who);
  delete from public.vocab_undo where made_at < now() - interval '7 days';
  select * into o from private.vocab_clear(p_test, p_who);
  if o.st = '[]' and o.ru = '[]' and o.ph = '[]' then return; end if; -- 지운 것이 없으면 앞서 보관한 것을 덮지 않는다
  -- 범위가 겹친 다른 시험: 아직 약했던 카드는 거기서 다시 쓰게 한다(암기도와 함께 약함 표시도 지워지므로)
  weak := array(select (e->>'card_id')::uuid from jsonb_array_elements(o.st) e where (e->>'debt')::int > 0);
  update public.study_phases p set solved = array(select x from unnest(p.solved) x where x <> all (weak))
    where p.student_id = p_who and p.test_id <> p_test and p.mode in ('typing', 'example', 'irregular') and p.solved && weak;
  insert into public.vocab_undo (student_id, test_id, state, runs, phases) values (p_who, p_test, o.st, o.ru, o.ph)
  on conflict (student_id, test_id) do update set made_at = now(), state = excluded.state, runs = excluded.runs, phases = excluded.phases, batch = null
    where not p_mine or private.vocab_weight(excluded.state, excluded.runs, excluded.phases) > private.vocab_weight(public.vocab_undo.state, public.vocab_undo.runs, public.vocab_undo.phases);
end $$;

create or replace function public.vocab_reset(p_test int, p_student text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.word_tests t join public.enrollments e on e.class_id = t.class_id
                 where t.id = p_test and e.student_id = p_student) then
    raise exception 'not_assigned' using errcode = 'P0002';
  end if;
  perform private.vocab_reset_keep(p_test, p_student, false);
end $$;

create or replace function public.vocab_my_reset(p_test int default null) returns void language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me(); t int;
begin
  if me is null or me like 'staff:%' then raise exception 'not_student' using errcode = '42501'; end if;
  if p_test is not null and not private.vocab_enrolled(p_test, me) then raise exception 'not_assigned' using errcode = '42501'; end if;
  for t in select w.id from public.word_tests w join public.enrollments e on e.class_id = w.class_id and e.student_id = me
           where (p_test is null or w.id = p_test) and private.vocab_enrolled(w.id, me) order by w.id loop
    perform private.vocab_reset_keep(t, me, true);
  end loop;
end $$;
revoke execute on function private.vocab_weight(jsonb, jsonb, jsonb) from public, anon, authenticated, service_role;
revoke execute on function private.vocab_reset_keep(int, text, boolean) from public, anon, authenticated, service_role;
revoke execute on function public.vocab_my_reset(int) from public, anon, service_role;
grant execute on function public.vocab_my_reset(int) to authenticated;
