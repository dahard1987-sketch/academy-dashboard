# SchoolBell 4.0 (M-Pick 직접 연결)

로컬판 v3.4에서 통신(`link.h`)만 HTTPS로 바꾼 펌웨어. 소리 재생(`player.h`), 일정 저장/조회(`schedule.h`), 버튼, 타종 코드는 그대로다.

## 준비
1. 이 폴더에 로컬판 v3.4의 `chimes_midi.h`, `prebell_audio.h`를 복사한다(공개 저장소라 넣지 않음).
2. `settings.example.h`를 `settings.h`로 복사하고 Wi-Fi, `BELL_URL`, `DEVICE_TOKEN`을 채운다.
   토큰은 M-Pick 종 화면에서 기기 ID로 기기를 추가하면 한 번만 보인다. 기기 ID는 시리얼 로그 첫 줄 `device=`.
3. 업로드 전에 지금 기기의 펌웨어를 백업한다. 예비 기기가 있으면 거기에 먼저 올린다.

## 빌드
```
arduino-cli compile -b m5stack:esp32:m5stack_atoms3r:PSRAM=opi --build-path <짧은 경로> SchoolBell
arduino-cli upload -p COM3 -b m5stack:esp32:m5stack_atoms3r:PSRAM=opi --input-dir <짧은 경로> SchoolBell
```
- 확인한 환경: m5stack:esp32 3.3.10, M5Unified 0.3.1 / M5GFX 0.3.1, ESP8266Audio 2.4.3 (컴파일만)
- 4.1: 종 MP3. 종 화면 소리 탭에 올린 MP3를 기기가 `GET bell-sync?id=&sound=`로 받아 LittleFS("spiffs" 영역 1.5MB)에 `/c번호_해시.mp3`로 저장하고 재생한다. MP3가 없는 번호는 음표(MIDI)로 울린다. 화면에서 올릴 때 모노 22.05kHz 32kbps로 줄인다.
- NVS 이름 `schoolbell`, 키 `plan4`/`muted`/`lastMinute`가 같아 업데이트 후에도 저장된 일정과 차단 상태가 남는다. 파티션 구성은 바꾸지 않는다.

## 3.4와 달라진 점
- 서버 PC 없이 기기가 Supabase Edge Function `bell-sync`에 직접 접속(10초 간격, 명령 직후 15초 동안 1.5초, 실패 시 5/10/30/60초)
- 통신은 코어 0의 별도 태스크. 결과는 큐로 `loop()`에 넘긴다. 일정 저장과 스피커는 `loop()`에서만
- 서버 인증서를 `roots.h`의 루트 인증서 8개로 확인(가장 이른 만료 2035-06)
- 시각은 NTP 우선. NTP가 막힌 곳에서만 응답의 `now`(+왕복 절반)를 쓴다
- 3.4 서버(UDP)와는 통신하지 않는다
