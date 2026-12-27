# features/timetable

시간표 보기와 편집, 강의실 점유.

- 공개: `ScheduleBoard({ initial, myTeacher })` 시간표 화면, `RoomsBoard` 강의실 점유, `SlotWeek({ by, id })` 선생님(`/t`)이나 교실(`/r`) 하나의 주간 시간표, `useSlots`, `useClassSlots`
- 테이블: timetable_slots, courses(과목 이름 → id, 없으면 만듦)
- 같은 교실을 같은 시간에 두 반이 써도 저장한다(겹침 검사 없음, `010`). 점유 타임라인은 겹친 반을 위아래 줄로, 점유율은 겹친 시간을 한 번만 센다(운영 14:30–21:00, 390분)
- 추가는 `useFormDraft` + `insertOnce`(`created_at`, 시각은 HH:MM:SS로 보냄). 수정은 바뀐 칸만 보낸다(마지막 저장이 이김). 삭제는 확인 후. 실패는 패널 안 `SaveFailed`, 입력 유지
- 토요일 수업이 있으면 토요일 열을 보인다(`weekDays`)
- 그리는 부품(`WeekGrid`, `DayStrip`, `pack`, `tintOf`)은 `@ui`
