# entities/student

학생 이름 링크, 옆 패널 미리보기, 학생 화면(`/s?id=&tab=`)의 조회 목록. 직원 전용.

- 공개: `StudentLink({ s, tab? })`, `StudentPeek`, `StudentSummary`, `AttendanceList`, `CreditList`, `HomeworkList`, `ReadingList`, `STUDENT_TABS`, `useStudent(id)`
- 테이블(읽기만): students, enrollments, attendance, credit_events, credit_reasons, reading_logs, student_homework, lesson_items, homework_records
- query key는 모두 `["student", id, …]`. 학생 기록을 저장하는 기능은 `["student", id]`를 무효화한다
- 화면 조립은 `app/s/page.tsx`, 미리보기 조립은 `app/PeekHost.tsx`. 단어시험과 상담은 각 기능 모듈이 꽂는다
