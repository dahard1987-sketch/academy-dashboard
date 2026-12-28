# features/learning

온라인 학습 과제: 반에 배정, 대상 학생, 제출 기록(012). 문제 화면은 `src/apps/grammar`, `src/apps/listening`(이 모듈은 apps를 import하지 않는다, 활동 목록은 app 층에서 넘긴다).

- `AssignPanel({ classId, students, activities })`: 반 숙제 탭. 배정 목록, 통과 n/m, 학생별 최고 점수, 새 과제, 삭제, 미리보기
- `StudentAssignments({ id, solve })`: 숙제 목록 위 온라인 과제. 학생 본인만 풀기 버튼
- `useAssignment(id)`, `submitAttempt(...)`: 풀이 화면용
- 테이블: learning_assignments(config: questionCount, passCorrect, params), learning_recipients(배정 때 그 반 수강생, 트리거), learning_attempts(RPC `submit_attempt`로만 쓴다)
- 규칙: 서울 날짜, 여는 날부터 마감일까지(포함). 한 번이라도 통과하면 완료. 점수는 브라우저 채점(참고 기록)
