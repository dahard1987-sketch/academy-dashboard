#pragma once
// 종 MP3가 아직 없을 때 쓰는 기본 "딩동" (로컬판 악보 chimes_midi.h가 없는 빌드용. 원격 업데이트 파일에는 사용자 자료를 넣지 않습니다)
#include <stdint.h>
struct Note { uint8_t midi; uint16_t duration; };
struct Chime { const Note* const* voices; const uint16_t* lengths; uint8_t count; };
const Note DINGDONG_V1[] = {{76, 600}, {72, 1100}};
const Note* const DINGDONG_VOICES[] = {DINGDONG_V1};
const uint16_t DINGDONG_LENS[] = {2};
const Chime CHIMES[] = {{DINGDONG_VOICES, DINGDONG_LENS, 1}};
