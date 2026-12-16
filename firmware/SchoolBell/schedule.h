#pragma once
// ─────────────────────────────────────────────────────────────
//  시간표 보관과 조회
//
//  서버가 보내는 일정 문자열(plan)의 모양:
//    P1;W:0,1,2,1,2,1,0;O:시작일:종료일:표,...;S:;S:분:음량:소리,...;S:...
//      W = 일~토요일에 쓸 표 번호 (0번은 종 없는 날)
//      O = 날짜 예외(휴일·시험 등). 앞에 있는 것이 우선
//      S = 표. "868:38:16"은 14시 28분에 음량 38로 16번 소리라는 뜻
//
//  주간 반복과 날짜 예외가 모두 들어 있어, 서버가 꺼져 있어도 기한 없이 동작합니다.
// ─────────────────────────────────────────────────────────────
#include <Arduino.h>
#include <Preferences.h>

constexpr size_t PLAN_LIMIT = 8000;  // server.py의 PLAN_LIMIT과 같아야 합니다.

Preferences prefs;        // 전원이 꺼져도 남는 저장 공간(NVS)
String plan;              // 현재 일정
String planCrc = "0";     // 서버와 같은 일정인지 비교하는 값
bool enabled = false;     // 자동 타종 사용 여부
bool savedEnabled = false; // 플래시에 저장된 사용 여부
int volume = 64;          // 시험 타종 음량(0~128)

// 파이썬 zlib.crc32와 같은 값을 계산합니다.
String crcOf(const String& s) {
  uint32_t c = 0xFFFFFFFF;
  for (size_t i = 0; i < s.length(); i++) {
    c ^= (uint8_t)s[i];
    for (int k = 0; k < 8; k++) c = (c >> 1) ^ ((c & 1) ? 0xEDB88320 : 0);
  }
  char out[9];
  snprintf(out, sizeof(out), "%08lx", (unsigned long)~c);
  return String(out);
}

// 일정과 설정을 한 덩어리로 저장합니다. v3.3과 같은 형식이라 업데이트 후에도 일정이 남습니다.
bool saveSchedule(const String& p, bool e, int vol) {
  String blob = String("0,") + (e ? "1," : "0,") + String(vol) + ";" + p;
  if (prefs.putBytes("plan4", blob.c_str(), blob.length()) != blob.length()) return false;
  savedEnabled = e;
  return true;
}

void restoreSchedule() {
  size_t n = prefs.getBytesLength("plan4");
  if (!n || n > PLAN_LIMIT + 64) return;
  char* b = (char*)malloc(n + 1);
  if (!b) return;
  bool ok = prefs.getBytes("plan4", b, n) == n;
  b[n] = 0;
  String x = ok ? String(b) : String();
  free(b);
  int a = x.indexOf(','), z = x.indexOf(',', a + 1), k = x.indexOf(';', z + 1);
  if (a < 0 || z < 0 || k < 0 || !x.substring(k + 1).startsWith("P1;W:")) return;
  enabled = savedEnabled = x.substring(a + 1, z) == "1";
  volume = constrain(x.substring(z + 1, k).toInt(), 0, 128);
  plan = x.substring(k + 1);
  planCrc = crcOf(plan);
}

// 그 날짜에 쓸 표 번호. day는 한국 시간 기준 1970-01-01부터 센 날짜 수입니다.
int tableForDay(int64_t day) {
  int w = plan.indexOf(";W:"), o = plan.indexOf(";O:"), s = plan.indexOf(";S:");
  if (w < 0 || o < 0 || s < 0) return -1;
  // 1) 날짜 예외를 먼저 확인합니다.
  for (int pos = o + 3; pos < s;) {
    int end = plan.indexOf(',', pos);
    if (end < 0 || end > s) end = s;
    String r = plan.substring(pos, end);
    int a = r.indexOf(':'), b = r.indexOf(':', a + 1);
    if (a > 0 && b > a && day >= r.substring(0, a).toInt() && day <= r.substring(a + 1, b).toInt()) return r.substring(b + 1).toInt();
    pos = end + 1;
  }
  // 2) 예외가 없으면 요일 표를 씁니다. 1970-01-01은 목요일(4)입니다.
  int dow = (day + 4) % 7, pos = w + 3;
  for (int i = 0; i < dow; i++) {
    pos = plan.indexOf(',', pos) + 1;
    if (pos <= 0 || pos >= o) return -1;
  }
  int end = plan.indexOf(',', pos);
  if (end < 0 || end > o) end = o;
  return plan.substring(pos, end).toInt();
}

// 그 날짜의 minute분에 울릴 종이 있으면 음량과 소리 번호를 채우고 true를 돌려줍니다.
bool eventAt(int64_t day, int minute, int& vol, int& sound) {
  int table = tableForDay(day);
  if (table < 0) return false;
  int s = 0;
  for (int i = 0; i <= table; i++) {
    s = plan.indexOf(";S:", s);
    if (s < 0) return false;
    s += 3;
  }
  int limit = plan.indexOf(';', s);
  if (limit < 0) limit = plan.length();
  for (int pos = s; pos < limit;) {
    int end = plan.indexOf(',', pos);
    if (end < 0 || end > limit) end = limit;
    String r = plan.substring(pos, end);
    int a = r.indexOf(':'), b = r.indexOf(':', a + 1);
    if (a > 0 && b > a && r.substring(0, a).toInt() == minute) {
      vol = constrain(r.substring(a + 1, b).toInt(), 0, 128);
      sound = r.substring(b + 1).toInt();
      return vol > 0 && sound >= 0 && sound <= 16;
    }
    pos = end + 1;
  }
  return false;
}
