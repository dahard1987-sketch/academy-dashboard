# features/history

온라인 학습 이력. 직원은 모든 학생, 학생은 자기 것(RLS own_rows). 읽기만 한다(vocab_runs, learning_attempts, study_days, vocab_cards).

- `HistoryBoard({ students })`: 학생 x 날짜(2주씩), 칸은 학습한 분. 반 화면 "온라인 학습" 탭
- `HistoryHub({ href })`: 반을 고르는 줄 + HistoryBoard. 주 메뉴 "학습"과 "단어장"의 기록 탭
- `StudentHistory({ id })`: 날짜별로 한 일. 단어는 회차 하나, 문법과 리스닝은 제출 하나. 줄을 누르면 틀린 단어. 직원의 학생 화면 "온라인 학습" 탭과 학생 본인의 내 기록
- 날짜는 끝낸 날(하는 중이면 시작한 날), 서울 기준. 시간은 끝낸 것은 study_days, 하는 중인 것은 회차에 쌓인 시간
- 틀린 단어는 끝낼 때 `summary.missed`로 남는다(`apps/vocab/useRun`). 그 전에 끝낸 회차는 마지막 저장(10문항마다)의 misses
