-- 종 소리 목록: 이름(화면에서 변경), 미리듣기용 악보(notes)와 안내 음성(audio, base64 mp3).
-- 악보와 음성은 사용자 자료라 저장소에 넣지 않고 DB에만 둔다(직원만 읽음). 기기는 펌웨어에 내장된 소리를 쓴다.
create table if not exists public.bell_sounds (
  id text primary key check (id ~ '^(CHIME([0-9]|1[0-5])|PREVOICE)$'),
  name text not null check (length(trim(name)) between 1 and 40),
  notes jsonb,             -- [[[midi, ms], ...], ...] 성부별. 0 = 쉼표
  audio text,              -- PREVOICE만: base64 mp3
  updated_at timestamptz not null default now());

alter table public.bell_sounds enable row level security;
drop policy if exists staff_all on public.bell_sounds;
create policy staff_all on public.bell_sounds for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
grant select, insert, update, delete on public.bell_sounds to authenticated;
revoke all on public.bell_sounds from anon;

insert into public.bell_sounds (id, name)
  select id, case id when 'CHIME0' then '소녀의 기도' when 'PREVOICE' then '안내 음성' else '종 ' || substr(id, 6) end
  from unnest(array['CHIME0','CHIME1','CHIME2','CHIME3','CHIME4','CHIME5','CHIME6','CHIME7','CHIME8','CHIME9','CHIME10','CHIME11','CHIME12','CHIME13','CHIME14','CHIME15','PREVOICE']) id
  on conflict (id) do nothing;
