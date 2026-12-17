# features/words

반 단어시험: 학생 × 시험 표 한 장에서 점수·재시험 입력. 시험 머리를 누르면 날짜·범위·만점·통과 기준 수정.

- 공개: `WordsGrid({ classId, students, focusTest? })`, `StudentWords({ studentId, staff?, since?, limit? })`(학생 한 명, 학생·학부모 홈과 공용), `useWords(classId)`, `wordKeys`
- 테이블: word_tests, word_test_results
- 점수 저장은 `saveDraft`. 실패하면 값을 남기고 칸에 "저장 안 됨"(누르면 재시도)
- 판정은 `wordState` 하나만 쓴다. 학생·학부모에게 봐줌은 통과로 보인다
- 통과 기준: `passScore`(직접 값, 없으면 만점 − ⌊만점×10%⌋)
