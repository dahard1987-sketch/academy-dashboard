# entities/teacher

선생님 하나: 이름 링크와 기본 정보.

- 공개: `TeacherLink({ t })` 누르면 바로 `/t` (옆 패널 없음, 순서 4 결정), `useTeacher(id)` → 선생님 행과 담임 반, 없으면 null
- 테이블: teachers, classes
- 화면 `/t?id=`는 `app/t/page.tsx`가 이 모듈과 `@features/timetable`을 조립
