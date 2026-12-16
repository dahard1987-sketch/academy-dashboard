# features/words

반 단어시험: 학생 × 시험 표 한 장에서 점수·재시험 입력. 시험 머리를 누르면 날짜·범위·만점·통과 기준 수정.

- 공개: `WordsGrid({ classId, students })`, `useWords(classId)`, `wordKeys`
- 테이블: word_tests, word_test_results
- 통과 기준: `passScore`(직접 값, 없으면 만점 − ⌊만점×10%⌋)
