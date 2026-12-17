# features/reading

반 독서 누적 권수 입력. 기록은 날짜별로 쌓이고 마지막 값이 지금 누적이다.

- 공개: `ReadingBoard({ students, platform, me, focus })`, `readingStat(logs, today)`(누적과 이번 주 증가, 학생 홈과 반 카드도 쓴다), `fetchReading(ids, since?)`, `fetchReadingStats(ids, today)`(반 카드)
- 테이블: reading_logs. `recorded_by`가 비어 있는 행은 Bookr 자동 기록(001 마이그레이션의 트리거)이고 여기서 지우거나 고치지 않는다
- 권수가 같아도 오늘 기록이 없으면 저장한다(금요일 확인). 이번 주 증가는 월요일 직전 기록 기준, 그런 기록이 없으면 "-"
- 학생 한 명의 목록은 `entities/student`의 `ReadingList`
