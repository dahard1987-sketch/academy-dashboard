-- 단어별 단계(0에서 3, 3이면 외움)와 학습 부채(0에서 2).
-- 한 회차에서 처음에 바로 맞히면(known, not hard): 부채부터 갚고 남으면 단계가 오른다(듣기 2, 그 밖 1).
-- 낱말카드(스스로 알아요)는 부채를 갚지 못하고, 부채가 없을 때 1단계까지만 올린다.
-- 처음에 헤맸으면(hard): 단계 -1, 부채 +1. 회차 안에서 결국 맞힌 것은 단계를 올리지 않는다.
-- 듣기 회차에서 "지금은 못 들어요"로 쓰기로 푼 카드(heard=false)는 1만 오른다.
alter table public.vocab_state
  add column level smallint not null default 0 check (level between 0 and 3),
  add column debt smallint not null default 0 check (debt between 0 and 2);
update public.vocab_state set level = 3 where status = 'known';

alter table public.vocab_runs drop constraint if exists vocab_runs_mode_check,
  add constraint vocab_runs_mode_check check (mode in ('flash', 'choice', 'typing', 'example', 'listen'));

create or replace function public.vocab_finish(p_run uuid, p_version int, p_results jsonb, p_summary jsonb)
returns public.vocab_runs language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me(); r public.vocab_runs;
begin
  select * into r from public.vocab_runs where id = p_run and student_id = me for update;
  if not found then raise exception 'not_found' using errcode = '42501'; end if;
  if r.finished_at is not null then return r; end if;
  if r.version is distinct from p_version then raise exception 'conflict' using errcode = '40001'; end if;
  if not private.vocab_enrolled(r.test_id, me) then raise exception 'not_assigned' using errcode = '42501'; end if;
  if jsonb_typeof(p_results) <> 'array'
     or exists (select 1 from jsonb_array_elements(p_results) e
                where jsonb_typeof(e->'known') <> 'boolean' or jsonb_typeof(e->'hard') <> 'boolean'
                   or (e ? 'heard' and jsonb_typeof(e->'heard') <> 'boolean')
                   or (e->>'card')::uuid <> all (r.cards))
     or (select count(*) from jsonb_array_elements(p_results)) <> (select count(distinct e->>'card') from jsonb_array_elements(p_results) e) then
    raise exception 'bad_results' using errcode = '22023';
  end if;
  with res as (
    select (e->>'card')::uuid card, (e->>'known')::boolean and not (e->>'hard')::boolean clean, (e->>'hard')::boolean hard,
      case when r.mode = 'listen' and coalesce((e->>'heard')::boolean, true) then 2 else 1 end gain
    from jsonb_array_elements(p_results) e
  ), cur as (
    select res.*, coalesce(s.level, 0) lv, coalesce(s.debt, 0) db
    from res left join public.vocab_state s on s.student_id = me and s.card_id = res.card
  ), nxt as (
    select card, hard,
      case when hard then greatest(lv - 1, 0)
           when not clean then lv
           when r.mode = 'flash' then case when db = 0 then greatest(lv, 1) else lv end
           else least(lv + greatest(gain - db, 0), 3) end lv,
      case when hard then least(db + 1, 2) when clean and r.mode <> 'flash' then greatest(db - gain, 0) else db end db
    from cur
  )
  insert into public.vocab_state (student_id, card_id, status, hard, seen, last_at, level, debt)
    select me, card, case when lv = 3 then 'known' else 'learning' end, hard, 1, now(), lv, db from nxt
  on conflict (student_id, card_id) do update
    set status = excluded.status, level = excluded.level, debt = excluded.debt,
        hard = public.vocab_state.hard or excluded.hard, seen = public.vocab_state.seen + 1, last_at = now();
  update public.vocab_runs set finished_at = now(), summary = coalesce(p_summary, '{}'::jsonb), version = version + 1
    where id = p_run returning * into r;
  return r;
end $$;
