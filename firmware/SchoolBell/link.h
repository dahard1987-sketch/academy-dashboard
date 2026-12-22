#pragma once
// ─────────────────────────────────────────────────────────────
//  M-Pick 서버와의 통신 (Wi-Fi, HTTPS)   펌웨어 4.2
//
//  요청 하나(POST bell-sync)로 상태 보고, 시각, 일정, 시험 타종 명령을 모두 처리합니다.
//    기기 → 서버 : {"id","boot","fw","muted","playing","enabled","volume","crc","rssi","snd","ack":{"seq","state"}}
//    서버 → 기기 : {"now","enabled","volume","crc","plan"(바뀐 경우만),"snd","sounds"(기기에 없는 MP3가 있을 때만),"command":{"seq","action","sound"}(있을 때만),"ota"(새 펌웨어가 있을 때만)}
//    종 MP3 받기 : GET bell-sync?id=기기&sound=번호  (soundsync.h)
//    펌웨어 받기 : GET bell-sync?id=기기&fw=버전      (ota.h)
//
//  * TLS 연결은 1초 넘게 걸릴 수 있어 통신은 별도 태스크(netTask)에서 합니다.
//    결과는 큐로 loop()에 넘기고, 일정/저장공간/스피커는 loop()에서만 만집니다. 그래서 종이 늦거나 끊기지 않습니다.
//  * 서버 인증서를 루트 인증서 묶음(roots.h)으로 확인합니다. setInsecure()를 쓰지 않습니다.
//  * 같은 명령 번호(seq)는 한 번만 실행합니다. 응답이 유실돼 다시 받아도 두 번 울리지 않습니다.
// ─────────────────────────────────────────────────────────────
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <esp_system.h>
#include <esp_sntp.h>
#include <sys/time.h>
#include "creds.h"
#include "roots.h"
#include "player.h"
#include "schedule.h"

#define FW_VERSION "4.2.0"
constexpr uint32_t SYNC_EVERY = 10000;      // 평소 간격
constexpr uint32_t SYNC_FAST = 1500;        // 명령 직후 15초 동안 간격
constexpr uint32_t BACKOFF[] = {5000, 10000, 30000, 60000};  // 실패하면 점점 늘림

uint32_t lastWiFiTry = 0;
bool wasConnected = false, serverKnown = false;
String deviceId;              // 칩 고유 번호
String bootId;                // 켤 때마다 바뀌는 번호. 재부팅 전의 오래된 명령을 막습니다.
bool muted = false;           // 물리 버튼 차단 상태
bool helloNow = true;         // 상태가 바뀜: 바로 보고

uint64_t cmdSeq = 0;          // 마지막으로 실행한 명령 번호와 상태
String cmdState = "none";
uint32_t fastUntil = 0;

volatile bool ntpSynced = false;
void onNtp(struct timeval*) { ntpSynced = true; }

// ── loop() ↔ netTask 사이에 오가는 값 ─────────────────────────
struct Report { char body[320]; };           // 보낼 내용(loop가 만듦)
struct Reply {                               // 받은 내용(netTask가 만듦)
  bool ok; int64_t now; uint32_t rtt;
  bool hasConfig; bool enabled; int volume; char crc[9];
  String* plan;                              // 바뀐 경우만, 받은 쪽이 delete
  bool hasCmd; uint64_t seq; char action[10]; int sound;
};
QueueHandle_t replies;
portMUX_TYPE reportLock = portMUX_INITIALIZER_UNLOCKED;
Report report;
TaskHandle_t netHandle;
#include "soundsync.h"

String randomHex() {
  char n[17];
  snprintf(n, sizeof(n), "%08lx%08lx", (unsigned long)esp_random(), (unsigned long)esp_random());
  return String(n);
}

// loop()가 현재 상태를 적어 둡니다. 짧은 복사만 하므로 소리에 영향이 없습니다.
void updateReport() {
  char b[320], have[9];
  portENTER_CRITICAL(&reportLock);
  memcpy(have, sndHave, sizeof(have));
  portEXIT_CRITICAL(&reportLock);
  int n = snprintf(b, sizeof(b), "{\"id\":\"%s\",\"boot\":\"%s\",\"fw\":\"" FW_VERSION "\",\"muted\":%s,\"playing\":%s,\"enabled\":%s,\"volume\":%d,\"crc\":\"%s\",\"rssi\":%d,\"snd\":\"%s\"",
                   deviceId.c_str(), bootId.c_str(), muted ? "true" : "false", playing ? "true" : "false", enabled ? "true" : "false", volume, planCrc.c_str(), (int)WiFi.RSSI(), have);
  if (cmdSeq) n += snprintf(b + n, sizeof(b) - n, ",\"ack\":{\"seq\":%llu,\"state\":\"%s\"}", (unsigned long long)cmdSeq, cmdState.c_str());
  snprintf(b + n, sizeof(b) - n, "}");
  portENTER_CRITICAL(&reportLock);
  memcpy(report.body, b, sizeof(b));
  portEXIT_CRITICAL(&reportLock);
}

// ── 응답 읽기 (서버가 만든 JSON. 값에 따옴표나 역슬래시가 들어가지 않습니다) ──
int findKey(const String& s, const char* key, int from = 0) {
  String k = String("\"") + key + "\":";
  int i = s.indexOf(k, from);
  return i < 0 ? -1 : i + k.length();
}
bool jsonInt(const String& s, const char* key, int64_t& out, int from = 0) {
  int i = findKey(s, key, from);
  if (i < 0) return false;
  out = strtoll(s.c_str() + i, nullptr, 10);
  return true;
}
bool jsonBool(const String& s, const char* key, bool& out) {
  int i = findKey(s, key);
  if (i < 0) return false;
  out = s.startsWith("true", i);
  return true;
}
bool jsonStr(const String& s, const char* key, String& out, int from = 0) {
  int i = findKey(s, key, from);
  if (i < 0 || s[i] != '"') return false;
  int e = s.indexOf('"', i + 1);
  if (e < 0) return false;
  out = s.substring(i + 1, e);
  return true;
}

#include "ota.h"

// ── 통신 태스크 ───────────────────────────────────────────────
bool syncOnce(WiFiClientSecure& tls, HTTPClient& http) {
  Report r;
  portENTER_CRITICAL(&reportLock);
  r = report;
  portEXIT_CRITICAL(&reportLock);
  uint32_t t0 = millis();
  if (!http.begin(tls, BELL_URL)) return false;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + devToken);
  int code = http.POST((uint8_t*)r.body, strlen(r.body));
  String body = code == 200 ? http.getString() : String();
  http.end();
  if (code != 200) { Serial.printf("sync HTTP %d\n", code); return false; }

  Reply* x = new Reply();
  x->ok = true;
  x->rtt = millis() - t0;
  jsonInt(body, "now", x->now);
  int64_t v;
  String s;
  x->hasConfig = jsonBool(body, "enabled", x->enabled) && jsonInt(body, "volume", v) && jsonStr(body, "crc", s);  // 없으면 기존 일정 유지
  x->volume = constrain((int)v, 0, 128);
  strlcpy(x->crc, s.c_str(), sizeof(x->crc));
  String p;
  if (jsonStr(body, "plan", p) && p.length() <= PLAN_LIMIT) x->plan = new String(p);
  String snd, list;
  if (jsonStr(body, "snd", snd) && snd.length() == 8) {   // 종 MP3 목록(통신 태스크에서 바로 처리)
    if (jsonStr(body, "sounds", list)) { sndWant = snd; sndList = list; }
    else if (snd != sndWant) sndWant = "";             // 목록 없이 해시만 바뀌면 다음 응답을 기다림
  }
  otaParse(body);
  int c = findKey(body, "command");
  if (c >= 0) {
    int64_t seq = 0, snd = 0;
    String act;
    x->hasCmd = jsonInt(body, "seq", seq, c) && jsonStr(body, "action", act, c) && jsonInt(body, "sound", snd, c);
    x->seq = (uint64_t)seq;
    x->sound = (int)snd;
    strlcpy(x->action, act.c_str(), sizeof(x->action));
  }
  if (xQueueSend(replies, &x, 0) != pdTRUE) { delete x->plan; delete x; }
  return true;
}

void netTask(void*) {
  WiFiClientSecure tls;
  tls.setCACert(ROOT_CAS);
  tls.setTimeout(8);
  HTTPClient http;
  http.setReuse(true);                       // 연결을 유지해 매번 TLS 연결을 새로 하지 않습니다.
  http.setTimeout(8000);
  uint8_t fails = 0;
  for (;;) {
    if (WiFi.status() == WL_CONNECTED) {
      bool ok = syncOnce(tls, http);
      fails = ok ? 0 : min<uint8_t>(fails + 1, 4);
      serverKnown = ok;
      if (ok) { otaMarkGood(); runOta(tls, http); }  // 새 펌웨어가 있으면 받아 설치(성공하면 재시작)
      if (ok && syncSounds(tls, http)) { vTaskDelay(pdMS_TO_TICKS(200)); continue; }  // 받을 MP3가 남음: 곧 이어서
    }
    uint32_t wait = fails ? BACKOFF[fails - 1] : (millis() < fastUntil ? SYNC_FAST : SYNC_EVERY);
    ulTaskNotifyTake(pdTRUE, pdMS_TO_TICKS(wait));   // helloNow면 loop()가 깨웁니다.
  }
}

// ── 명령 ─────────────────────────────────────────────────────
void setCommandState(const char* state) {
  cmdState = state;
  Serial.printf("Command %llu %s\n", (unsigned long long)cmdSeq, state);
  helloNow = true;
}

// 재생이 끝나거나 멈췄을 때 호출해 서버에 결과를 알립니다.
void commandEnded(const char* state) {
  if (cmdState == "playing") setCommandState(state);
}

void runCommand(uint64_t seq, const String& action, int arg) {
  if (seq <= cmdSeq) return;      // 이미 실행한 명령(서버가 다시 보낸 것)은 상태만 다시 보고합니다.
  commandEnded("stopped");
  cmdSeq = seq;
  fastUntil = millis() + 15000;
  if (action == "stop") { stopBell(); setCommandState("done"); return; }
  if (muted) { setCommandState("blocked"); return; }
  uint8_t sound = action == "identify" ? SOUND_IDENTIFY : (uint8_t)constrain(arg, 0, 16);
  M5.Speaker.setVolume(speakerVolume(volume));
  bool ok = (action == "play" || action == "identify") && volume > 0 && startBell(sound);
  if (ok) tickBell();             // 첫 음을 실제로 스피커에 넘겨 본 뒤 결과를 보고합니다.
  if (ok && toneFailed) { stopBell(); ok = false; }
  setCommandState(ok ? "playing" : "failed");
}

// ── 일정 적용 ────────────────────────────────────────────────
void applySchedule(const String& p, bool e, int vol) {
  if (p == plan && e == enabled && e == savedEnabled && vol == volume) return;  // 바뀐 것이 없으면 저장하지 않아 플래시 수명을 아낍니다.
  if (!saveSchedule(p, e, vol)) { Serial.println("Schedule save failed; keeping the previous one"); return; }
  plan = p;
  planCrc = crcOf(plan);
  enabled = e;
  volume = vol;
  helloNow = true;
  Serial.printf("Schedule updated: crc=%s enabled=%d volume=%d\n", planCrc.c_str(), enabled, volume);
}

// NTP를 기본으로 하고, NTP가 막힌 곳에서만 서버 시각을 씁니다(왕복 시간의 절반을 더함).
void setClock(int64_t ms, uint32_t rtt) {
  if (ntpSynced || ms < 1700000000000LL) return;
  ms += rtt / 2;
  timeval tv;
  gettimeofday(&tv, nullptr);
  if (llabs((int64_t)tv.tv_sec * 1000 + tv.tv_usec / 1000 - ms) <= 500) return;
  tv.tv_sec = ms / 1000;
  tv.tv_usec = (ms % 1000) * 1000;
  settimeofday(&tv, nullptr);
}

Reply* held = nullptr;  // 재생 중에 받은 새 일정. 끝난 뒤 저장합니다.

void applyReply(Reply* x) {
  setClock(x->now, x->rtt);
  if (x->hasCmd) runCommand(x->seq, String(x->action), x->sound);
  if (x->hasConfig) {
    if (!x->enabled && enabled) enabled = false;  // 끄기는 바로 적용(저장은 아래에서)
    if (playing) {                                 // 플래시 저장이 소리를 끊지 않도록 재생이 끝난 뒤 처리합니다.
      if (held) { delete held->plan; delete held; }
      x->hasCmd = false;
      held = x;
      return;
    }
    if (x->plan) {
      if (crcOf(*x->plan) == String(x->crc) && x->plan->startsWith("P1;W:")) applySchedule(*x->plan, x->enabled, x->volume);  // 온전할 때만 통째로 교체
    } else if (planCrc == String(x->crc)) {
      applySchedule(plan, x->enabled, x->volume);  // 일정은 같으므로 사용 여부와 음량만 반영
    }
  }
  delete x->plan;
  delete x;
}

void startNetwork() {
  updateReport();
  replies = xQueueCreate(4, sizeof(Reply*));
  sntp_set_time_sync_notification_cb(onNtp);
  xTaskCreatePinnedToCore(netTask, "bellnet", 12288, nullptr, 1, &netHandle, 0);  // 소리/버튼(loop, 코어 1)과 다른 코어
}

// loop()에서 계속 호출합니다. 큐 확인과 짧은 복사만 해서 오래 걸리지 않습니다.
void tickNetwork() {
  uint32_t now = millis();
  if (WiFi.status() != WL_CONNECTED) {
    if (wasConnected) { wasConnected = serverKnown = false; Serial.println("WiFi lost; the saved schedule keeps running"); }
    if (now - lastWiFiTry >= 20000) { lastWiFiTry = now; WiFi.reconnect(); }
  } else if (!wasConnected) {
    wasConnected = helloNow = true;
    Serial.print("WiFi connected: ");
    Serial.println(WiFi.localIP());
  }
  if (held && !playing) { Reply* x = held; held = nullptr; applyReply(x); }
  Reply* x;
  if (xQueueReceive(replies, &x, 0) == pdTRUE) applyReply(x);
  static uint32_t lastReport = 0;
  if (helloNow || now - lastReport >= 1000) {
    lastReport = now;
    updateReport();
    if (helloNow) { helloNow = false; xTaskNotifyGive(netHandle); }
  }
}
