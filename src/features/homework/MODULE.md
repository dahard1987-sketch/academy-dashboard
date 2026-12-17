# features/homework

- `LessonCheckPanel` + `useHomeworkRecords(classId, studentIds)`: 교재 숙제 확인. 반 기록을 한 번에 받아 표의 기록 수와 패널이 같이 쓴다
- `ClassHomework({ cls, students, date, onDate })`: 반 숙제 규칙과 날짜별 체크
- `PersonalHomework({ classId, students })`: 개별 숙제
- `StudentHomework({ id, staff?, limit? })`: 학생 한 명의 세 종류를 한 목록으로. 학생 홈과 `/s`가 같이 쓴다. 보기만 한다
- `OxSheet`: 반 한 달치 숙제 OX 체크표(A4 가로, 쪽당 14칸). `/print/handout?doc=ox`
- 테이블: homework_records, class_homework_rules, class_homework_checks, student_homework (읽기: lesson_items, timetable_slots, word_tests, calendar_events, enrollments)
- 조회와 저장은 `api.ts`, 학생용 조회는 `studentApi.ts`. 반 숙제 날짜는 `occurrences.ts` 한 곳에서만 계산한다
- 저장하면 `["student", id]`를 무효화한다
