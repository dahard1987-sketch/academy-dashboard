# features/dashboard

홈 화면 블록.
- `ClassCards`: 반 카드(출결·숙제·단어·재시험·독서/주 숫자), 누르면 `onOpen(classId)` → 보통 `ClassPeek`
- `WeekStrip`: 이번 주 일정 띠 (`@features/calendar`의 weekBars)
- `TodoList({ teacherId, day, nowMin })`: 담임반에서 비어 있는 기록. 조회는 `api.ts`의 `fetchTodoData`, 고르는 규칙은 `todos.ts`의 `todosOf`. 휴일에는 출결, 금요일 확인, 그날 마감 숙제를 띄우지 않는다
- 수를 셀 때는 지금 그 반인 학생만 센다. 조회가 하나라도 실패하면 0이 아니라 "불러오지 못함"
- `usePulse(classIds)`: 테이블 enrollments, attendance, lesson_items, homework_records, word_tests, word_test_results, reading_logs
