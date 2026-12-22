#pragma once
// ─────────────────────────────────────────────────────────────
//  원격 업데이트 (통신 태스크에서만 실행)
//  서버 응답 "ota":{"v","size","md5"}가 오면 GET bell-sync?id=기기&fw=버전으로 받아 다른 앱 영역에 쓰고 재시작합니다.
//  새 펌웨어는 서버와 한 번 통신에 성공해야 정상으로 표시됩니다. 그 전에 꺼지거나 멈추면 이전 펌웨어로 돌아갑니다.
//  재생 중에는 받지 않습니다.
// ─────────────────────────────────────────────────────────────
#include <Update.h>
#include <esp_ota_ops.h>

String otaWant, otaMd5;     // 서버가 알린 버전(통신 태스크만 씀)
uint32_t otaSize = 0;
uint8_t otaFails = 0;
bool otaPending = false;

extern "C" bool verifyRollbackLater() { return true; }  // 시작하자마자 정상 표시하지 않음(아래 otaMarkGood에서)

void otaCheckPending() {
  esp_ota_img_states_t st;
  otaPending = esp_ota_get_state_partition(esp_ota_get_running_partition(), &st) == ESP_OK && st == ESP_OTA_IMG_PENDING_VERIFY;
}

void otaMarkGood() {
  if (!otaPending) return;
  otaPending = false;
  esp_ota_mark_app_valid_cancel_rollback();
  Serial.println("OTA: new firmware confirmed");
}

void otaParse(const String& body) {
  int o = findKey(body, "ota");
  if (o < 0) { otaWant = ""; return; }
  String v, m;
  int64_t size = 0;
  if (!jsonStr(body, "v", v, o) || !jsonStr(body, "md5", m, o) || !jsonInt(body, "size", size, o)) return;
  if (v != otaWant) otaFails = 0;
  otaWant = v; otaMd5 = m; otaSize = (uint32_t)size;
}

// 성공하면 재시작하므로 돌아오지 않습니다.
void runOta(WiFiClientSecure& tls, HTTPClient& http) {
  if (!otaWant.length() || otaWant == FW_VERSION || playing || otaFails >= 3 || otaPending) return;
  String url = String(BELL_URL) + "?id=" + deviceId + "&fw=" + otaWant;
  if (!http.begin(tls, url)) return;
  http.addHeader("Authorization", String("Bearer ") + devToken);
  http.setTimeout(20000);
  int code = http.GET();
  int len = http.getSize();
  bool ok = false;
  if (code == 200 && len > 0 && (uint32_t)len == otaSize && Update.begin(len)) {
    Update.setMD5(otaMd5.c_str());
    ok = Update.writeStream(*http.getStreamPtr()) == (size_t)len && Update.end();
    if (!ok) Update.abort();
  }
  Serial.printf("OTA %s: HTTP %d, %d bytes, %s\n", otaWant.c_str(), code, len, ok ? "installed" : Update.errorString());
  http.end();
  http.setTimeout(8000);
  if (!ok) { otaFails++; return; }
  delay(500);
  ESP.restart();
}
