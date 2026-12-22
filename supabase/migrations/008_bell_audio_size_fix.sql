-- 006의 audio_size가 base64 끝의 '='(1~2바이트)를 빼지 않아 실제보다 컸다. 기기가 크기 불일치로 MP3를 버림.
alter table public.bell_sounds drop column if exists audio_size;
alter table public.bell_sounds add column audio_size integer generated always as ((length(audio) * 3) / 4 - (length(audio) - length(rtrim(audio, '=')))) stored;
