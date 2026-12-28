# features/attendance

반 출결: 날짜 하나의 학생별 출결과 사유. 저장 버튼을 눌러야 보낸다. 날짜는 그 반 학기 안에서만 고른다.

- 공개: `AttendanceBoard({ classId, days, students, me, date?, onDate })`, `attendanceKeys`
- 테이블: attendance (그날 기록이 있으면 반을 옮긴 학생도 보인다)
- 고친 값은 `holdDraft`로 `att|반|날짜|학생`마다 남는다. 날짜와 탭을 옮겨도 유지, 새로고침하면 사라짐
- 고친 학생만 보낸다. 새 행은 충돌을 무시하는 insert, 있던 행은 `updated_at` 조건부 update. 그사이 바뀐 행은 현재 값과 "다시 저장"을 보인다
