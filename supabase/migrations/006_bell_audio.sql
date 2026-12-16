-- 종 소리를 MP3로: audio(base64 mp3)를 CHIME에도 쓴다. 기기는 audio_hash가 바뀐 소리만 내려받는다.
alter table public.bell_sounds
  add column if not exists audio_hash text generated always as (left(md5(audio), 8)) stored;
alter table public.bell_sounds
  add column if not exists audio_size int generated always as ((length(audio) * 3) / 4) stored;  -- 008에서 base64 패딩을 빼도록 고침
