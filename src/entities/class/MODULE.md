# entities/class

반 하나를 한눈에: 시간표 칸 클릭 시 옆 패널(`ClassPeek`).

- 공개: `ClassPeek`, `useClassPeek(id)`, `useRoster(ids)`, `useClassStudents(id)`
- 테이블: classes, timetable_slots, enrollments, students, lesson_items, word_tests
- 패널 안 선생님·교실·반 이름은 `onPick`으로 화면 필터를 바꾼다(정보 상호 이동). 반 화면 이동은 `to.class`
- `base.ts`: 기준 정보(반, 선생님, 교실) `useBase` `useBaseFor` `useAllClasses` `useBaseRetry`
