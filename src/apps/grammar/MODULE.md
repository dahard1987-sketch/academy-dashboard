# apps/grammar

Quick Tap에서 옮긴 문법 활동 15개와 고양이 훈련법. 과제 배정과 기록은 `features/learning`, 풀이 화면은 `/learn`.

- `types.ts`: 활동 약속(prepare, grade, Question, Explain). 같은 seed면 같은 문항과 순서
- `registry.ts`: 활동 목록(메타만)과 `useActivity(key, version)`. 활동 데이터는 고를 때만 불러온다. maxQuestions는 모듈 값과 같아야 한다
- `choice.tsx`: 고르기 활동 틀(`choice()`), 답별 균등 출제 `balanced()`(규칙 고정, 바꾸면 이어 풀기가 깨진다)
- `Runner.tsx`: 공통 풀이(진행 칸, 해설, Enter), `Solve.tsx`: 학생 제출과 이어 풀기, 직원 미리보기
- `activities/<key>/data.ts`: 변환기로 만든 문항(줄 수 상한 예외). 실명은 변환 때 바꾼다
- `activities/form`: 5형식 묶음. 문장 표 한 벌(`SENTENCES`, [S ...] 표시)과 활동별 참조 배열. `Paint.tsx`는 성분 칠하기(답은 역할 글자 문자열)
- `activities/cats`: 고양이 훈련법(one, some, another, other(s), the other(s)). `boards.ts`가 판 순서와 보기, `Cat.tsx`가 그림. 23문항 고정. 맞을 수도 있는 말(남은 전부일 때 others)은 보기에 넣지 않는다
- `activities/books`: 교재별 활동(쇼츠 12단원, RANK 16문형). `shorts-1.ts`, `shorts-2.ts`, `rank-1.ts`, `rank-2.ts`가 직접 쓴 문장, `list.ts`가 목록(유닛 하나가 활동 하나. 같은 문장을 쇼츠는 두 번, RANK는 세 번 다른 방법으로 푼다: 54문항, 63문항), `items.ts`가 출제와 채점. 문장을 고치면 활동이 모두 따라 바뀐다
- `Meta.tags`(book, type, level): 고르는 화면의 분류. 교재에 매이지 않은 활동은 book이 "공통"
- 새 활동의 해설은 정답과 해석까지만. 문법 설명은 쓰지 않는다(학생이 찾거나 강사에게 묻는다)
- 해설은 Runner가 처음부터 안 보이게 자리를 잡아 둔다(문제가 밀리지 않게)
- `retry`: 틀린 문항이 다섯 문항 뒤에 다시 나오고 모두 맞혀야 끝난다. 점수와 `wrong`은 처음 답 기준(지금은 books만). 푸는 순서는 `queueOf`가 답에서 계산한다
- `flow`: 맞으면 해설 없이 저절로 다음 문항으로 넘어가는 활동(지금은 cats만)
- 문항이나 출제 규칙을 바꾸면 그 활동의 contentVersion을 올린다(registry와 모듈 둘 다)
