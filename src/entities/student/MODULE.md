# entities/student

학생 이름 링크, 옆 패널 미리보기, 학생 화면(`/s?id=&tab=`)의 조회 목록. `AttendanceList`와 `CreditList`는 학생과 학부모 홈에서도 쓴다(`staff`를 주지 않으면 10건, 직원 링크 없음). 나머지는 직원 전용.

- 공개: `StudentLink({ s, tab? })`, `StudentPeek`, `StudentSummary`, `AttendanceList`, `CreditList`, `HomeworkList`, `ReadingList`, `STUDENT_TABS`, `useStudent(id)`, `useCredits(id)`, `creditLabel`, `setStudentStatus`
- 테이블(읽기, students는 상태만 저장): students, enrollments, attendance, credit_events, credit_reasons, reading_logs, student_homework, lesson_items, homework_records
- query key는 모두 `["student", id, …]`. 학생 기록을 저장하는 기능은 `["student", id]`를 무효화한다
- 화면 조립은 `app/s/page.tsx`, 미리보기 조립은 `app/PeekHost.tsx`. 단어시험과 상담은 각 기능 모듈이 꽂는다
