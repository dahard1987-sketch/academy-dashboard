# SchoolBell 4.2 (M-Pick 직접 연결)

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
- 4.2: 원격 업데이트. `bell_firmware`의 active 버전이 기기 fw와 다르면 응답에 `ota`가 붙고, 기기가 `GET bell-sync?id=&fw=`로 받아(함수가 저장소 `firmware/bin/버전/`에서 대신 받음, MD5 확인) 설치 후 재시작한다. 새 펌웨어는 서버와 한 번 통신해야 정상 표시되고, 그 전에 다시 켜지면 이전 펌웨어로 돌아간다.
- 4.2: Wi-Fi와 토큰을 기기 NVS(`sbcred`)에 저장한다. 펌웨어 파일에는 비밀값과 사용자 자료(악보, 음성)가 없어 저장소에 올려도 된다. `chimes_midi.h`, `prebell_audio.h`가 없으면 MP3 없는 번호는 기본 딩동으로 울린다.
- 4.2: 음량 0~128을 스피커 0~255로 옮긴다(4.1까지는 128이 스피커 절반이라 실제 크기 1/4).
- 처음 한 번(4.1 이하에서): PC에서 `firmware/tools/flash.ps1`. `firmware/bin/버전/`의 미리 만든 파일을 esptool로 쓰고 settings.h의 접속 정보를 함께 넘긴다. 컴파일 없음.
- NVS 이름 `schoolbell`, 키 `plan4`/`muted`/`lastMinute`가 같아 업데이트 후에도 저장된 일정과 차단 상태가 남는다. 파티션 구성은 바꾸지 않는다.

## 3.4와 달라진 점
- 서버 PC 없이 기기가 Supabase Edge Function `bell-sync`에 직접 접속(10초 간격, 명령 직후 15초 동안 1.5초, 실패 시 5/10/30/60초)
- 통신은 코어 0의 별도 태스크. 결과는 큐로 `loop()`에 넘긴다. 일정 저장과 스피커는 `loop()`에서만
- 서버 인증서를 `roots.h`의 루트 인증서 8개로 확인(가장 이른 만료 2035-06)
- 시각은 NTP 우선. NTP가 막힌 곳에서만 응답의 `now`(+왕복 절반)를 쓴다
- 3.4 서버(UDP)와는 통신하지 않는다
