# apps/grammar

문법 활동 22개. 활동은 문법 주제 하나이고 난이도, 세부 포인트, 푸는 방법은 과제마다 고르는 설정(`config.params`)이다. 교재 단원은 활동이 아니라 설정을 채워 주는 프리셋. 비슷한 활동을 난이도나 교재별로 나눠 만들지 않는다. 과제 배정과 기록은 `features/learning`, 풀이 화면은 `/learn`.

- `types.ts`: 활동 약속(prepare, grade, Question, Explain). 같은 seed면 같은 문항과 순서
- `registry.ts`: 활동 목록(메타만: settings, size, presets)과 `useActivity(key)`. 활동 데이터는 고를 때만 불러온다. 숫자가 문항과 같은지는 `npm test`가 확인한다
- `choice.tsx`: 고르기 활동 틀(`choice()`), 답별 균등 출제 `balanced()`. `only`가 설정으로 문항을 거른다
- `Runner.tsx`: 공통 풀이(진행 칸, 해설, Enter), `Solve.tsx`: 학생 제출과 이어 풀기(처음 뽑은 문항을 브라우저에 함께 저장해, 문항이 고쳐지거나 늘어도 풀던 것은 그대로), 직원 미리보기
- `activities/<key>/data.ts`: 변환기로 만든 문항(줄 수 상한 예외). 실명은 변환 때 바꾼다
- `activities/form`: 5형식 묶음. 문장 표 한 벌(`SENTENCES`, [S ...] 표시)과 활동별 참조 배열. `Paint.tsx`는 성분 칠하기(답은 역할 글자 문자열)
- `activities/cats`: 고양이 훈련법(one, some, another, other(s), the other(s)). `boards.ts`가 판 순서와 보기, `Cat.tsx`가 그림. 23문항 고정, 통과 19(다시 나오지 않는 유일한 예외). 맞을 수도 있는 말(남은 전부일 때 others)은 보기에 넣지 않는다
- `activities/bank`: 문장 은행 11주제(직접 쓴 660문장). `<주제>.ts`가 "포인트|난이도|문장 [맞는 말=다른 답/틀린 말]|해석", `list.ts`가 주제, 포인트별 문장 수, 교재 단원 프리셋, `items.ts`가 출제와 채점(번호는 문장에서 계산). 문장을 더하면 `list.ts`의 수도 고친다. 기본은 54문항
- 새 활동의 해설은 정답과 해석까지만. 문법 설명은 쓰지 않는다(학생이 찾거나 강사에게 묻는다)
- 해설은 Runner가 처음부터 안 보이게 자리를 잡아 둔다(문제가 밀리지 않게)
- `retry`: 틀린 문항이 다섯 문항 뒤에 다시 나오고 모두 맞혀야 끝난다. 점수와 `wrong`은 처음 답 기준(고르기 활동과 문장 은행 전부). 푸는 순서는 `queueOf`가 답에서 계산한다
- `flow`: 맞으면 해설 없이 저절로 다음 문항으로 넘어가는 활동(지금은 cats만)
- 문항을 늘리거나 고쳐도 낸 과제는 그대로 열린다. contentVersion은 기록용
