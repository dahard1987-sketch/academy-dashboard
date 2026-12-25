# apps/grammar

Quick Tap에서 옮긴 문법 활동 15개. 과제 배정과 기록은 `features/learning`, 풀이 화면은 `/learn`.

- `types.ts`: 활동 약속(prepare, grade, Question, Explain). 같은 seed면 같은 문항과 순서
- `registry.ts`: 활동 목록(메타만)과 `useActivity(key, version)`. 활동 데이터는 고를 때만 불러온다. maxQuestions는 모듈 값과 같아야 한다
- `choice.tsx`: 고르기 활동 틀(`choice()`), 답별 균등 출제 `balanced()`(규칙 고정, 바꾸면 이어 풀기가 깨진다)
- `Runner.tsx`: 공통 풀이(진행 칸, 해설, Enter), `Solve.tsx`: 학생 제출과 이어 풀기, 직원 미리보기
- `activities/<key>/data.ts`: 변환기로 만든 문항(줄 수 상한 예외). 실명은 변환 때 바꾼다
- `activities/form`: 5형식 묶음. 문장 표 한 벌(`SENTENCES`, [S ...] 표시)과 활동별 참조 배열. `Paint.tsx`는 성분 칠하기(답은 역할 글자 문자열)
- 문항이나 출제 규칙을 바꾸면 그 활동의 contentVersion을 올린다(registry와 모듈 둘 다)
