-- 쓰기 단계는 낼 수 있는 카드를 모두 낸다. 20개만 대상으로 열어 둔 단계는 다시 열 때 빠진 카드를 더한다(해결한 기록은 그대로)
create or replace function public.study_open(p_test int, p_mode text, p_dir text, p_cards uuid[])
returns public.study_phases language plpgsql security definer set search_path = '' as $$
declare me text := private.vocab_me(); r public.study_phases;
  d int[] := array(select day_id from public.word_test_days where test_id = p_test order by day_id);
begin
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  if not private.vocab_enrolled(p_test, me) then raise exception 'not_assigned' using errcode = '42501'; end if;
  if not private.vocab_cards_ok(p_test, p_mode, p_cards) then raise exception 'bad_cards' using errcode = '22023'; end if;
  insert into public.study_phases (student_id, test_id, mode, dir, targets, days) values (me, p_test, p_mode, p_dir, p_cards, d) on conflict do nothing;
  select * into r from public.study_phases where student_id = me and test_id = p_test and mode = p_mode for update;
  if r.days <> d then
    update public.study_phases set targets = p_cards, solved = array(select x from unnest(p_cards) x where x = any (r.solved)), days = d, dir = p_dir, opened_at = now()
      where student_id = me and test_id = p_test and mode = p_mode returning * into r;
  elsif p_mode = 'typing' and not p_cards <@ r.targets then
    update public.study_phases set targets = r.targets || array(select x from unnest(p_cards) x where x <> all (r.targets))
      where student_id = me and test_id = p_test and mode = p_mode returning * into r;
  end if;
  return r;
end $$;
