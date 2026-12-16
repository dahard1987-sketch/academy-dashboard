// ─────────────────────────────────────────────────────────────
//  SchoolBell 4.1 (M-Pick) — M5Stack Atom VoiceS3R 자동 타종 펌웨어
//
//  [올리기 전] settings.example.h를 settings.h로 복사해 Wi-Fi, 서버 주소, 기기 토큰을 입력하세요.
//              chimes_midi.h, prebell_audio.h는 로컬판(v3.4) 폴더에서 그대로 복사합니다.
//              라이브러리: M5Unified, ESP8266Audio(종 MP3 재생)
//  [보드]      M5AtomS3R / PSRAM: OPI PSRAM / USB CDC On Boot: Enabled
//
//  [버튼]
//    짧게 누르기 : 재생 중이면 그 소리만 멈춤, 평소에는 타종 차단/해제
//    1.2초 누르기 : 시험 타종(차단 중에도 울림)
//  [전원] 켜지면 작게 "삐" 한 번
//
//  파일 구성
//    SchoolBell.ino  시작(setup)과 반복(loop), 버튼, 정해진 시각에 타종
//    player.h        소리 재생
//    mp3.h           종 MP3 저장과 재생
//    soundsync.h     종 MP3 내려받기
//    schedule.h      시간표 저장과 조회
//    link.h          Wi-Fi와 M-Pick 서버 통신(HTTPS, 별도 태스크)
//    roots.h         서버 인증서 확인용 루트 인증서
// ─────────────────────────────────────────────────────────────
#include <M5Unified.h>
#include <time.h>
#include "link.h"

int64_t lastRung = -1;     // 마지막으로 자동 타종한 분. 재부팅해도 같은 종을 두 번 울리지 않습니다.
int64_t lastChecked = -1;  // 마지막으로 일정을 확인한 분

// 정해진 시각이 되었는지 확인합니다.
void tickSchedule() {
  time_t now = time(nullptr);
  if (now < 1700000000) return;          // 아직 시각을 모르면 울리지 않습니다.
  if (!enabled || muted || !plan.startsWith("P1;")) return;
  if (now % 60 > 5) return;              // 정각에서 5초가 지나면 늦게 울리지 않습니다.

  int64_t minute = now / 60;
  if (lastRung > minute + 10) lastRung = -1;  // 시계가 잘못 앞서 있었던 기록은 버립니다.
  if (minute <= lastRung || minute == lastChecked) return;
  lastChecked = minute;

  int64_t local = minute + 9 * 60;       // 한국 시간(UTC+9)
  int64_t day = local / 1440;
  int m = local % 1440, vol = 0, sound = 0, vol2 = 0, sound2 = 0;
  bool found = eventAt(day, m, vol, sound);
  // 자정 직후 수업의 예비종은 전날 밤에 울리므로 다음 날 표의 음수 분도 확인합니다.
  if (m >= 1320 && eventAt(day + 1, m - 1440, vol2, sound2) && (!found || vol2 > vol)) {
    vol = vol2;
    sound = sound2;
    found = true;
  }
  if (!found) return;

  lastRung = minute;
  prefs.putLong64("lastMinute", minute);
  commandEnded("stopped");               // 시험 타종 중이었다면 실제 종이 우선입니다.
  M5.Speaker.setVolume(vol);
  bool ok = startBell(sound);
  helloNow = true;
  Serial.printf("Bell %02d:%02d sound=%d volume=%d %s\n", m / 60, m % 60, sound, vol, ok ? "" : "FAILED");
}

void shortPress() {
  if (playing) {
    stopBell();
    commandEnded("stopped");
    Serial.println("Stopped by button");
  } else {
    muted = !muted;
    lastChecked = -1;
    prefs.putBool("muted", muted);       // 전원을 껐다 켜도 차단 상태가 유지됩니다.
    Serial.println(muted ? "Muted by button" : "Unmuted by button");
  }
  helloNow = true;                       // 화면에 바로 반영되도록 알립니다.
}

void longPress() {
  if (volume <= 0) {
    Serial.println("Local test skipped: volume is 0");
    return;
  }
  commandEnded("stopped");
  M5.Speaker.setVolume(volume);
  startBell(0);
  helloNow = true;
}

void tickButton() {
  static bool down = false, held = false;
  static uint32_t pressedAt = 0;
  if (M5.BtnA.wasPressed()) {
    down = true;
    held = false;
    pressedAt = millis();
  }
  if (down && !held && M5.BtnA.isPressed() && millis() - pressedAt >= 1200) {
    held = true;
    longPress();
  }
  if (M5.BtnA.wasReleased()) {
    if (down && !held) shortPress();
    down = false;
  }
}

// 전원이 들어온 것을 알 수 있도록 작게 "삐" 한 번 울립니다(차단 중에도 울림).
constexpr uint8_t POWER_BEEP_VOLUME = 48;  // 0~128. 0으로 바꾸면 나지 않습니다.
void powerBeep() {
  delay(150);                            // 스피커(코덱)가 켜질 시간. 바로 울리면 첫 소리가 묻힙니다.
  M5.Speaker.setVolume(POWER_BEEP_VOLUME);
  M5.Speaker.setChannelVolume(0, 255);
  M5.Speaker.tone(1760, 200);
  uint32_t t = millis();
  while (M5.Speaker.isPlaying() && millis() - t < 500) delay(10);  // 시작할 때 한 번만 기다리므로 타종에는 영향이 없습니다.
}

// 전원이 켜질 때 한 번 실행됩니다.
void setup() {
  auto cfg = M5.config();
  M5.begin(cfg);
  Serial.begin(115200);
#if ARDUINO_USB_MODE && ARDUINO_USB_CDC_ON_BOOT
  Serial.setTxTimeoutMs(0);              // PC 없이 전원만 연결했을 때 로그 출력이 동작을 늦추지 않게 합니다.
#endif
  M5.Speaker.begin();

  // 저장된 일정과 상태를 불러옵니다. 서버가 꺼져 있어도 이 일정으로 동작합니다.
  prefs.begin("schoolbell", false);
  muted = prefs.getBool("muted", false);
  lastRung = prefs.getLong64("lastMinute", -1);
  restoreSchedule();
  powerBeep();                           // 저장공간 준비(처음엔 포맷 몇 초)보다 먼저 울려 전원이 들어온 걸 바로 알 수 있게
  startStorage();                        // 종 MP3 저장공간
  loadSoundState();
  M5.Speaker.setVolume(volume);

  uint64_t chip = ESP.getEfuseMac();
  char id[13];
  snprintf(id, sizeof(id), "%012llX", (unsigned long long)(chip & 0xffffffffffffULL));
  deviceId = id;
  bootId = randomHex().substring(0, 8);
  Serial.printf("SchoolBell %s  device=%s  muted=%d  plan=%s\n", FW_VERSION, id, muted, planCrc.c_str());
  if (String(WIFI_SSID) == "YOUR_WIFI_NAME") Serial.println("settings.h: Wi-Fi name is not set!");
  if (String(DEVICE_TOKEN).startsWith("REPLACE")) Serial.println("settings.h: device token is not set!");

  WiFi.persistent(false);                // 매번 플래시에 Wi-Fi 정보를 쓰지 않습니다.
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);                  // 절전을 끄면 명령을 늦게 받지 않습니다(USB 전원 사용).
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  lastWiFiTry = millis();
  // 서버가 없어도 인터넷이 되면 시각을 맞춥니다.
  configTime(0, 0, "pool.ntp.org", "time.google.com");
  startNetwork();                        // 통신은 별도 태스크. 서버가 느려도 종과 버튼은 그대로 동작합니다.
}

// 계속 반복 실행됩니다. 오래 걸리는 작업이 없어 버튼이 항상 반응합니다.
void loop() {
  M5.update();
  tickButton();
  bool was = playing;
  tickBell();
  if (was && !playing) {                 // 방금 끝까지 재생됨
    commandEnded("done");
    helloNow = true;
  }
  tickNetwork();
  tickSchedule();

  static uint32_t lastLog = 0;
  if (millis() - lastLog >= 10000) {
    lastLog = millis();
    Serial.printf("RUNNING heap=%u wifi=%d server=%d\n", (unsigned)ESP.getFreeHeap(), WiFi.status() == WL_CONNECTED, serverKnown);
  }
  delay(2);
}
