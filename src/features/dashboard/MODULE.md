# features/dashboard

홈 화면 블록.
- `ClassCards`: 반 카드(출결·숙제·단어·재시험·독서/주 숫자), 누르면 `onOpen(classId)` → 보통 `ClassPeek`
- `WeekStrip`: 이번 주 일정 띠 (`@features/calendar`의 weekBars)
- `usePulse(classIds)`: 테이블 enrollments, attendance, lesson_items, homework_records, word_tests, word_test_results, reading_logs
