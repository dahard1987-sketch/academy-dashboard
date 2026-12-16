#pragma once
// ─────────────────────────────────────────────────────────────
//  종 MP3 (펌웨어 4.1)
//  서버에서 받은 MP3를 내부 저장공간(LittleFS, "spiffs" 영역 1.5MB)에 "/c번호_해시.mp3"로 둡니다.
//  재생할 때는 파일 전체를 PSRAM에 읽어 두고 풀어서 스피커로 보냅니다. 그래서 재생 중 저장공간에 쓰는 일이 있어도 끊기지 않습니다.
//  MP3가 없는 번호는 예전처럼 음표(MIDI)로, 예비종 음성(16)은 내장 음성으로 울립니다.
//  필요한 라이브러리: ESP8266Audio (2.4 이상)
// ─────────────────────────────────────────────────────────────
#include <M5Unified.h>
#include <LittleFS.h>
#include <AudioOutput.h>
#include <AudioGeneratorMP3.h>
#include <AudioFileSourcePROGMEM.h>

constexpr uint8_t MP3_CH = 0;              // 스피커 가상 채널
bool fsReady = false;
SemaphoreHandle_t fsLock = nullptr;        // loop()(읽기)와 통신 태스크(쓰기, 지우기)가 함께 씀

// 풀린 소리를 버퍼 셋에 번갈아 담아 스피커로 보냅니다. 스피커 대기열이 차 있으면 잠깐 기다립니다.
class Mp3Out : public AudioOutput {
 public:
  bool cut = false;                        // true면 멈출 때 남은 소리를 버림(버튼 등)
  bool begin() override { return true; }
  bool ConsumeSample(int16_t s[2]) override {
    if (idx < N) { buf[cur][idx++] = s[0]; return true; }  // 모노
    flush();
    return false;
  }
  void flush() override {
    if (!idx) return;
    while (M5.Speaker.isPlaying(MP3_CH) == 2) vTaskDelay(1);
    M5.Speaker.playRaw(buf[cur], idx, hertz, false, 1, MP3_CH);
    cur = (cur + 1) % 3;
    idx = 0;
  }
  bool stop() override {
    if (cut) { idx = 0; M5.Speaker.stop(MP3_CH); }
    else flush();                          // 끝까지 재생: 남은 것까지 보내고 대기열이 비면 끝
    return true;
  }
 private:
  static constexpr size_t N = 1024;        // 22.05kHz에서 약 46ms
  int16_t buf[3][N];
  size_t idx = 0, cur = 0;
};

Mp3Out mp3Out;
AudioGeneratorMP3* mp3 = nullptr;
AudioFileSourcePROGMEM* mp3Src = nullptr;
uint8_t* mp3Buf = nullptr;
bool mp3Playing = false;

void startStorage() {
  fsLock = xSemaphoreCreateMutex();
  fsReady = LittleFS.begin(true, "/littlefs", 10, "spiffs");  // 처음에는 포맷(몇 초)
  Serial.printf("Storage %s: %u / %u bytes\n", fsReady ? "ok" : "FAILED", fsReady ? (unsigned)LittleFS.usedBytes() : 0, fsReady ? (unsigned)LittleFS.totalBytes() : 0);
}

// "/c3_aaaa1111.mp3" 같은 파일 이름에서 번호와 해시를 읽습니다.
bool parseSoundName(const char* name, int& n, String& hash) {
  if (name[0] == '/') name++;
  if (name[0] != 'c') return false;
  char* end;
  n = strtol(name + 1, &end, 10);
  if (end == name + 1 || *end != '_' || strlen(end) != 13 || strcmp(end + 9, ".mp3")) return false;
  hash = String(end + 1).substring(0, 8);
  return n >= 0 && n <= 16;  // 16 = 예비종 음성
}

// 번호에 해당하는 파일 경로. 없으면 빈 문자열. fsLock을 잡은 상태에서 부릅니다.
String soundPath(uint8_t n) {
  File root = LittleFS.open("/");
  String found;
  for (File f = root.openNextFile(); f && !found.length(); f = root.openNextFile()) {
    int k;
    String h;
    if (parseSoundName(f.name(), k, h) && k == n) found = String("/") + (f.name()[0] == '/' ? f.name() + 1 : f.name());
  }
  return found;
}

void endMp3() {
  if (mp3) { if (mp3->isRunning()) mp3->stop(); delete mp3; mp3 = nullptr; }
  delete mp3Src; mp3Src = nullptr;
  free(mp3Buf); mp3Buf = nullptr;
  mp3Playing = false;
}

// MP3로 재생을 시작합니다. 파일이 없거나 읽지 못하면 false(음표로 대신 울림).
bool startMp3(uint8_t n) {
  if (!fsReady || n > 16) return false;
  xSemaphoreTake(fsLock, portMAX_DELAY);
  String path = soundPath(n);
  File f = path.length() ? LittleFS.open(path, "r") : File();
  size_t len = f ? f.size() : 0;
  uint8_t* data = len ? (uint8_t*)ps_malloc(len) : nullptr;
  bool ok = data && f.read(data, len) == len;
  if (f) f.close();
  xSemaphoreGive(fsLock);
  if (!ok) { free(data); return false; }
  mp3Buf = data;
  mp3Src = new AudioFileSourcePROGMEM(mp3Buf, len);
  mp3 = new AudioGeneratorMP3();
  mp3Out.cut = false;
  if (!mp3->begin(mp3Src, &mp3Out)) { endMp3(); return false; }
  mp3Playing = true;
  return true;
}

// loop()에서 부릅니다. 끝나면 false.
bool tickMp3() {
  if (mp3 && mp3->isRunning()) {
    if (!mp3->loop()) mp3->stop();         // 파일 끝: 남은 소리를 보내고 대기열이 비기를 기다림
    return true;
  }
  return M5.Speaker.isPlaying(MP3_CH);
}

void cutMp3() {
  mp3Out.cut = true;
  endMp3();
}
