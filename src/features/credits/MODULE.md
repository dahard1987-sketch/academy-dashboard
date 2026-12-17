# features/credits

반 크레딧: 학생 카드에서 주기와 쓰기, 최근 내역 되돌리기(실제 삭제), 반 사유 추가와 숨기기. 잔액은 모든 내역의 합.

- 공개: `CreditsBoard({ classId, students, me })`, `useClassCredits(classId, ids)`(내역과 `total(id)`), `creditKeys`
- 테이블: credit_events, credit_reasons
- 지급마다 `created_at`을 먼저 정한다. 응답을 못 받은 지급은 다시 시도할 때 같은 작성자, 반, 시각의 행을 대조하고, 저장 직후에도 한 번 대조해 브라우저가 스스로 다시 보낸 중복 행을 지운다
- 사유 이름을 note에도 남긴다(반을 옮긴 학생은 예전 반 사유를 읽을 수 없다). 표시는 `creditLabel`
