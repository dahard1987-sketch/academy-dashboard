#pragma once
// ─────────────────────────────────────────────────────────────
//  Wi-Fi와 기기 토큰 (펌웨어 4.2부터 기기 안 NVS에 저장)
//  펌웨어 파일에는 비밀값을 넣지 않습니다. 그래서 같은 파일을 원격 업데이트로 그대로 보낼 수 있습니다.
//  처음 USB로 올릴 때 PC 스크립트가 settings.h 값을 coredump 영역에 잠깐 적어 두면(SBCRED1\0 이름\0 비밀번호\0 토큰\0)
//  켜질 때 NVS로 옮기고 그 영역을 지웁니다. settings.h에 값이 있는 PC 빌드도 처음 한 번 NVS에 저장합니다.
// ─────────────────────────────────────────────────────────────
#include <Preferences.h>
#include <esp_partition.h>
#include "settings.h"

String wifiSsid, wifiPass, devToken;

bool takeFlashCreds(Preferences& p) {
  const esp_partition_t* part = esp_partition_find_first(ESP_PARTITION_TYPE_DATA, ESP_PARTITION_SUBTYPE_DATA_COREDUMP, nullptr);
  if (!part) return false;
  static char b[512];
  if (esp_partition_read(part, 0, b, sizeof(b)) != ESP_OK || memcmp(b, "SBCRED1", 8) != 0) return false;
  b[sizeof(b) - 1] = 0;
  const char* end = b + sizeof(b) - 1;
  const char* s = b + 8;
  const char* pw = s + strlen(s) + 1;
  const char* tk = pw < end ? pw + strlen(pw) + 1 : end;
  bool ok = *s && tk < end && strlen(tk) >= 16;
  if (ok) { p.putString("ssid", s); p.putString("pass", pw); p.putString("token", tk); }
  memset(b, 0, sizeof(b));
  esp_partition_erase_range(part, 0, 4096);
  Serial.println(ok ? "Credentials stored" : "Credentials blob invalid");
  return ok;
}

void loadCreds() {
  Preferences p;
  p.begin("sbcred", false);
  takeFlashCreds(p);
  if (!p.isKey("token") && String(WIFI_SSID) != "YOUR_WIFI_NAME" && !String(DEVICE_TOKEN).startsWith("REPLACE")) {
    p.putString("ssid", WIFI_SSID); p.putString("pass", WIFI_PASSWORD); p.putString("token", DEVICE_TOKEN);
  }
  wifiSsid = p.getString("ssid", "");
  wifiPass = p.getString("pass", "");
  devToken = p.getString("token", "");
  p.end();
  if (!wifiSsid.length()) Serial.println("No Wi-Fi name stored!");
  if (!devToken.length()) Serial.println("No device token stored!");
}
