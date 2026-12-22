#pragma once
// ─────────────────────────────────────────────────────────────
//  소리 재생 (종 MP3, 없으면 MIDI 음표 + 예비종 안내 음성)
//  delay()를 쓰지 않으므로 재생 중에도 버튼과 통신이 계속 동작합니다.
// ─────────────────────────────────────────────────────────────
#include <M5Unified.h>
#include <math.h>
#if __has_include("chimes_midi.h")
#include "chimes_midi.h"    // CHIME0~15 음표(로컬판에서 복사한 경우만)
#else
#include "fallback.h"       // MP3가 없을 때 기본 딩동
#endif
#if __has_include("prebell_audio.h")
#include "prebell_audio.h"  // "수업 2분 전" 안내 음성 (16kHz PCM, 로컬판에서 복사한 경우만)
#define HAS_PREBELL_PCM 1
#endif
#include "mp3.h"            // 서버에서 받은 종 MP3

constexpr uint8_t SOUND_PREVOICE = 16;  // 안내 음성 번호
constexpr uint8_t SOUND_IDENTIFY = 17;  // 기기 찾기 신호음 번호
constexpr uint8_t MAX_VOICES = 5;       // 동시에 낼 수 있는 성부 수
constexpr unsigned NOTE_GAP = 12;
// 설정 음량(0~128)을 스피커 음량(0~255)으로. 128이면 최대 출력입니다(4.1까지는 절반이라 실제 크기가 1/4).
inline uint8_t speakerVolume(int v) { return (uint8_t)constrain(v * 2, 0, 255); }       // 같은 음이 이어질 때 구분되도록 두는 간격(ms)

// 기기 찾기: 짧은 "삐" 세 번
const Note IDENTIFY_V1[] = {{88, 130}, {0, 90}, {88, 130}, {0, 90}, {93, 260}};
const Note* const IDENTIFY_VOICES[] = {IDENTIFY_V1};
const uint16_t IDENTIFY_LENS[] = {sizeof(IDENTIFY_V1) / sizeof(Note)};
const Chime IDENTIFY = {IDENTIFY_VOICES, IDENTIFY_LENS, 1};

// 성부 하나의 진행 상태
struct Voice {
  const Note* notes;  // 음표 배열
  size_t count;       // 음표 개수
  size_t index;       // 다음에 연주할 음표
  uint32_t next;      // 다음 음표를 시작할 시각(ms)
};

Voice voices[MAX_VOICES];
uint8_t voiceCount = 0;
volatile bool playing = false;  // 무엇이든 재생 중이면 true
bool pcmPlaying = false;    // 안내 음성을 재생 중이면 true
bool toneFailed = false;    // 스피커가 음을 받아 주지 않으면 true

void stopBell() {
  cutMp3();
  M5.Speaker.stop();
  playing = false;
  pcmPlaying = false;
}

// 고음은 줄이고 저음은 그대로 둡니다. 화면 미리듣기(sounds.ts)와 같은 값. 음높이는 바꾸지 않습니다.
float noteGain(uint8_t midi) {
  if (midi <= 72) return 1.0f;
  if (midi <= 84) return 1.0f - (midi - 72) / 12.0f * 0.25f;
  return max(0.5f, 0.75f - (midi - 84) / 16.0f * 0.25f);
}
float voiceHeadroom(uint8_t n) { return n >= 3 ? 0.8f : 1.0f; }

// 음표 묶음의 모든 성부를 같은 시각에 시작합니다.
void startNotes(const Chime& c) {
  uint32_t now = millis();
  voiceCount = min<uint8_t>(c.count, MAX_VOICES);
  for (uint8_t i = 0; i < voiceCount; i++) voices[i] = {c.voices[i], c.lengths[i], 0, now};
  playing = true;
}

// 번호로 소리를 시작합니다. 시작하지 못하면 false를 돌려줍니다.
bool startBell(uint8_t sound) {
  stopBell();
  toneFailed = false;
  if (!M5.Speaker.isEnabled()) return false;
  for (uint8_t ch = 0; ch < 8; ch++) M5.Speaker.setChannelVolume(ch, 255);  // 음표 음량 보정이 남지 않게
  if (sound <= SOUND_PREVOICE && startMp3(sound)) {
    playing = true;
    return true;
  }
#ifdef HAS_PREBELL_PCM
  if (sound == SOUND_PREVOICE) {
    pcmPlaying = M5.Speaker.playRaw(PREBELL_PCM, sizeof(PREBELL_PCM) / sizeof(PREBELL_PCM[0]), PREBELL_RATE, false, 1, 0);
    playing = pcmPlaying;
    return playing;
  }
#endif
  if (sound == SOUND_IDENTIFY) {
    startNotes(IDENTIFY);
    return true;
  }
  constexpr uint8_t count = sizeof(CHIMES) / sizeof(CHIMES[0]);
  startNotes(CHIMES[sound < count ? sound : 0]);
  return true;
}

// loop()에서 계속 호출합니다. 시간이 된 음표만 스피커에 넘기고 바로 돌아옵니다.
void tickBell() {
  if (!playing) return;
  if (mp3Playing) {
    if (!tickMp3()) { endMp3(); playing = false; }
    return;
  }
  if (pcmPlaying) {
    if (!M5.Speaker.isPlaying()) stopBell();
    return;
  }
  uint32_t now = millis();
  bool finished = true;
  for (uint8_t i = 0; i < voiceCount; i++) {
    Voice& v = voices[i];
    // 통신 때문에 조금 늦었더라도 이미 지난 음은 건너뛰어 성부끼리 박자를 맞춥니다.
    while (v.index < v.count && (int32_t)(now - v.next) >= 0) {
      const Note& n = v.notes[v.index++];
      v.next += n.duration;
      int32_t remain = (int32_t)(v.next - now);
      if (n.midi && remain > 0) {
        float hz = 440.0f * powf(2.0f, ((int)n.midi - 69) / 12.0f);
        uint32_t length = remain > (int32_t)NOTE_GAP ? remain - NOTE_GAP : remain;
        M5.Speaker.setChannelVolume(i, (uint8_t)(255.0f * noteGain(n.midi) * voiceHeadroom(voiceCount)));
        if (!M5.Speaker.tone(hz, length, i)) toneFailed = true;
      }
    }
    if (v.index < v.count || (int32_t)(now - v.next) < 0) finished = false;  // 마지막 음의 길이까지 기다림
  }
  if (finished) stopBell();
}
