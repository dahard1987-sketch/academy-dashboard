# apps/listening

받아쓰기 화면. `/learn?assignment=`(학생), `/learn?activity=회차&app=listening`(직원 미리보기).

- `Solve`: 과제 풀이. 답은 이 브라우저에, 맞힌 칸은 서버에도 저장. 마감 뒤에는 복습(제출 없음). 통과하지 못하면 맞힌 칸은 두고 이어서. 점수는 다 맞힌 빈칸 구절 수
- `Player`: 누르기와 끌기(단어: 거기부터, 두 번: 그 단어 반복, 이어 다른 단어: 거기까지, 끌기: 그 구간, 번호와 화자: 그 구간), 저장, 제출
- `playback.ts` 재생기(휴대폰이 재생을 막으면 준비한 채 멈춘다), `wave.ts` 구간을 WAV로, `Sheet` 대본, `Blank` 빈칸, `Bar` 위 조작 줄, `hangul.ts` 한글 자판으로 친 영어
