# features/learning

온라인 학습 과제: 반이나 학생 한 명에게 내고(012, 035), 제출을 기록한다. 문제 화면은 `src/apps/grammar`, `src/apps/listening`(이 모듈은 apps를 import하지 않는다, 활동 목록은 app 층에서 넘긴다).

- `ActivityCatalog({ activities })`: `/learn` 활동 목록(직원). 내지 않은 활동도 열고, 지금 받은 반과 학생을 보고, 낸다
- `Settings`: 활동마다 고르는 설정(세부, 난이도, 방법). `ActivityOption.settings`가 줄, `size(params)`가 그때 낼 수 있는 문항 수, `presets`가 교재 단원(고르면 활동과 설정이 채워진다). 고른 값은 `config.params`
- `AssignPanel({ target, activities })`: target이 `{ classId }`면 반 과제(반 숙제 탭), `{ students }`면 그 학생들의 개인 과제(개별 숙제 탭, 학생 화면). 내는 폼은 `AssignForm` 하나
- 활동 목록은 `app/activities.ts`(문법과 리스닝)
- `StudentAssignments({ id, solve })`: 숙제 목록 위 온라인 과제. 학생 본인만 풀기 버튼
- `useAssignment(id)`, `submitAttempt(...)`: 풀이 화면용
- 테이블: learning_assignments(config: questionCount, passCorrect, params), class_id와 student_id 중 하나만), learning_recipients(트리거만 쓴다: 반이면 수강생 전원과 그 뒤 수강 변경, 학생이면 그 학생, learning_attempts(RPC `submit_attempt`로만 쓴다)
- 개인 과제: 여러 학생을 골라도 학생마다 한 건. 반을 옮기거나 학기가 바뀌어도 남고 날짜로만 열고 닫는다. 낸 뒤에는 대상과 활동을 바꾸지 못한다
- 규칙: 서울 날짜, 여는 날부터 마감일까지(포함). 한 번이라도 통과하면 완료. 점수는 브라우저 채점(참고 기록)
