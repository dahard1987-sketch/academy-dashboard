# features/study

학생별 학습 속도와 시간(024). 단어(`apps/vocab`)와 문법(`apps/grammar`)이 같이 쓴다.

- 테이블: study_pace(학습자 x 활동, 해결한 문항 시간 합과 수, 최근 200개까지), study_days(날짜별 쓴 시간). 쓰기는 서버만: `vocab_finish`의 summary.ms와 solvedMs, `submit_attempt`의 payload.ms
- 활동 이름: 단어는 모드 이름, 문법은 `grammar:<활동>`, 리스닝은 `listening:<회차>`
- `useClock(key)`: 문제 하나에 머문 시간. 화면이 보일 때만, 최대 45초
- `perCard(활동, 속도, 지금 회차)`: 기본값 10개 + 지난 평균 최대 30개 + 지금 회차 x3을 섞은 문항당 시간. 남은 시간 = 남은 문항 x perCard. 다시 푸는 시간은 이미 들어 있다
- `StudyTime({ id })`: 최근 2주 하루 평균과 막대(학생 내 기록, 직원 학생 화면)
