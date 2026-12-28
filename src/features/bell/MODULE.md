# features/bell

교실 종. 종 시각표(프리셋)와 교실별 설정을 편집하고, 기기(M5 Atom VoiceS3R, 펌웨어 4.0)가 Edge Function `bell-sync`로 일정을 받아 스스로 울린다.

- 공개: `BellPage`, `makePlan`, `devicePlan`, `validateConfig`, `linkRoom`, `linkedDevicePlan`
- 라우트: `/bell` (`to.bell()`). 원장은 전부, 선생님은 상태 보기, 시험 타종, 멈춤, 기기 찾기, 소리 미리듣기만(`canEdit`, DB는 022_bell_director.sql)
- 테이블: bell_config(설정 jsonb + revision), bell_config_history, bell_devices(토큰 해시, 상태), bell_commands(시험 타종)
- 읽기만: rooms(교실 목록), timetable_slots(시간표 연계)
- 함수: `bell_save`(리비전 비교 저장), `bell_issue_token`, `bell_command` (supabase/migrations/004_bell.sql)
- 설정 저장: `configSync.ts`(화면 밖 하나). 리비전이 다르면 최신을 읽어 `merge.ts`로 항목 단위로 합쳐 다시 저장한다. 같은 값이면 지금 고친 쪽, 삭제와 수정이 부딪히면 삭제. 조회 결과는 더 새것일 때만 받는다. 못 보낸 수정은 계정과 탭마다 브라우저에 보관하고, 다시 열면 합친다(같은 값은 서버 쪽)
- 기기 통신: `sync.ts`의 `handleSync` + `supabase/functions/bell-sync`. 펌웨어는 `firmware/SchoolBell`
- 시간표 연계: 교실 `link`가 켜지면 그 교실에 그 요일 그 시각 수업(timetable_slots)이 있는 종만 정상 음량
- 시험: `npm run test:bell` (server.py 대조 250개 설정 + 시간표 연계 + 기기 통신). 가상 기기: `scripts/bell/sim-device.mjs`
- 규칙: 미배정/시각 모름/버튼 차단 기기는 자동 타종 안 함, 지난 종 소급 안 함. `schedule.ts`는 server.py와 결과가 같아야 한다(바꾸면 vectors 대조)
- 배포(2026-12-16, 원격 적용됨): 004_bell.sql, 함수 bell-sync v1 (verify_jwt 끔). 배포는 `src/features/bell/{sync,timetable,schedule,types}.ts`를 함수 폴더 `bell/`로 복사하고 index.ts import를 `./bell/sync.ts`로 바꿔 올린다

## 종 MP3 (006)
- `bell_sounds.audio`(base64 mp3)에 CHIME0~15 MP3를 둔다. `audio_hash`, `audio_size`는 생성 열.
- 소리 탭에서 올리면 `encode.ts`가 모노 22.05kHz 32kbps로 줄인다(기기 저장 1.5MB). 여러 파일을 끌어 놓으면 이름의 CHIME 번호로 짝짓는다.
- bell-sync 응답의 `snd`/`sounds`로 기기가 바뀐 MP3만 내려받는다(펌웨어 4.1, soundsync.h).

## 원격 업데이트 (007)
- `bell_firmware(version, url, md5, size, active)`. active 한 줄만 기기에 알린다(`ota`). 기기 fw가 다르면 4.2부터 스스로 받아 설치.
- url은 저장소 `firmware/bin/버전/SchoolBell.bin`의 raw 주소. 비밀값, 사용자 자료가 없는 클라우드 빌드만 올린다.
