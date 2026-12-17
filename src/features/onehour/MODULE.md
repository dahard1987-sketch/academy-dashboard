# features/onehour

반 원아워 체크(단어, 문장, 말하기)와 월 완료율.

- 공개: `OnehourBoard({ classId, days, students })`, `useOnehourRate(studentId, today)`(학생 홈)
- 테이블: onehour_checks (읽기: calendar_events)
- 누른 칸만 upsert한다(초안도 칸마다 따로). 행이 없으면 "-", 있으면 O나 X. 완료율은 기록한 날만 센다
- 날짜는 최근 4주 수업일에서 휴일을 빼고, 기록이 있는 날은 남긴다
