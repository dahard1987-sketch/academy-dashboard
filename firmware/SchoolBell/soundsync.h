#pragma once
// ─────────────────────────────────────────────────────────────
//  종 MP3 내려받기 (통신 태스크에서만 실행)
//  서버 응답의 "sounds":"번호:해시:크기,..." 와 다른 파일은 지우고, 없는 파일을 한 번에 하나씩 받습니다.
//  다 받으면 목록 요약 해시(snd)를 저장하고 서버에 알립니다. 그 뒤로는 서버가 목록을 보내지 않습니다.
//  재생 중에는 받지 않습니다.
// ─────────────────────────────────────────────────────────────
#include <Preferences.h>
#include "mp3.h"

char sndHave[9] = "";       // 다 받은 목록의 해시(보고용). reportLock으로 보호
String sndWant, sndList;    // 서버가 보낸 해시와 목록(통신 태스크만 씀)
Preferences sndPrefs;       // loop()의 prefs와 따로 엽니다

void loadSoundState() {
  sndPrefs.begin("sbsnd", false);
  strlcpy(sndHave, sndPrefs.getString("snd", "").c_str(), sizeof(sndHave));
}

struct Want { String hash; uint32_t size; };

// 목록에 없는 파일, 받다 만 파일을 지웁니다.
void pruneSounds(const Want* want) {
  xSemaphoreTake(fsLock, portMAX_DELAY);
  File root = LittleFS.open("/");
  String gone[24];
  int g = 0;
  for (File f = root.openNextFile(); f && g < 24; f = root.openNextFile()) {
    int n;
    String h, name = f.name();
    if (!name.startsWith("/")) name = "/" + name;
    if (!parseSoundName(name.c_str(), n, h) || want[n].hash != h) gone[g++] = name;
  }
  root.close();
  for (int i = 0; i < g; i++) LittleFS.remove(gone[i]);
  xSemaphoreGive(fsLock);
  if (g) Serial.printf("Sounds: removed %d file(s)\n", g);
}

bool downloadSound(WiFiClientSecure& tls, HTTPClient& http, int n, const Want& w) {
  if (LittleFS.totalBytes() - LittleFS.usedBytes() < w.size + 16384) {
    Serial.printf("Sounds: no room for %d (%u bytes)\n", n, (unsigned)w.size);
    return false;
  }
  String url = String(BELL_URL) + "?id=" + deviceId + "&sound=" + n;
  if (!http.begin(tls, url)) return false;
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  int code = http.GET();
  bool ok = false;
  if (code == 200) {
    File f = LittleFS.open("/dl.tmp", "w");
    int got = f ? http.writeToStream(&f) : -1;
    if (f) f.close();
    ok = got == (int)w.size || (got > 0 && w.size == 0);
    if (ok) {
      xSemaphoreTake(fsLock, portMAX_DELAY);
      ok = LittleFS.rename("/dl.tmp", String("/c") + n + "_" + w.hash + ".mp3");
      xSemaphoreGive(fsLock);
    }
    Serial.printf("Sounds: %d %s (%d bytes)\n", n, ok ? "saved" : "FAILED", got);
  } else {
    Serial.printf("Sounds: %d HTTP %d\n", n, code);
  }
  http.end();
  LittleFS.remove("/dl.tmp");
  return ok;
}

// 할 일이 남았으면 true(곧 다시 부름).
bool syncSounds(WiFiClientSecure& tls, HTTPClient& http) {
  if (!fsReady || !sndWant.length() || sndWant == sndHave || playing) return false;
  Want want[16];
  int from = 0;
  while (from < (int)sndList.length()) {
    int e = sndList.indexOf(',', from);
    if (e < 0) e = sndList.length();
    String item = sndList.substring(from, e);
    int a = item.indexOf(':'), b = item.indexOf(':', a + 1);
    int n = item.substring(0, a).toInt();
    if (a > 0 && b > a && n >= 0 && n <= 15) want[n] = {item.substring(a + 1, b), (uint32_t)item.substring(b + 1).toInt()};
    from = e + 1;
  }
  pruneSounds(want);
  for (int n = 0; n < 16; n++) {
    if (!want[n].hash.length() || LittleFS.exists(String("/c") + n + "_" + want[n].hash + ".mp3")) continue;
    return downloadSound(tls, http, n, want[n]);  // 하나씩. 그 사이에 일정과 명령을 확인합니다. 실패하면 다음 주기에 다시.
  }
  // 모두 있음
  sndPrefs.putString("snd", sndWant);
  portENTER_CRITICAL(&reportLock);
  strlcpy(sndHave, sndWant.c_str(), sizeof(sndHave));
  portEXIT_CRITICAL(&reportLock);
  helloNow = true;                         // 다 받았다고 바로 알림
  Serial.printf("Sounds: up to date (%s), %u bytes used\n", sndHave, (unsigned)LittleFS.usedBytes());
  return false;
}
