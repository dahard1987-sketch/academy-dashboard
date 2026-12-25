# apps/vocab

학생 단어 학습: 세트 화면(`SetView`: 시험까지 남은 날, 남은 단어, 이어 하기나 시작, 접힌 단어 목록) → 풀이(`Study`: `Flash`, `Choice`, `Typing`, `ExampleQuiz`) → 완료(`Done`, 틀린 것만 다시).

- 예문(example): 예문이 있는 카드만. 우리말 굵은 부분을 보고 빈칸을 쓴다. `forms.ts`의 `checkForm`이 같은 단어의 다른 형태(operate / operated, be / was, child / children)를 가려 "형태" 표시 후 한 번 더 고치게 한다. 고쳐서 맞히면 맞음, 오타는 오답

- 규칙은 `engine.ts`(화면 없음): 낱말카드는 몰라요 무더기로 다음 라운드, 문제는 틀리면 3장 뒤 다시. 섞기는 남은 카드만
- 진행 저장 `useRun`: 매 답 localStorage(`vocab-run:<학생>:<회차>`), 10번마다와 화면 숨김, 끝낼 때 서버. 서버 버전이 앞서면 서버 상태
- 조작: Space 뒤집기, 왼쪽 몰라요, 오른쪽 알아요, 끌기. 객관식 1에서 4, 틀리면 Enter. 쓰기는 공백, 대소문자만 무시
- 효과음 없음, 브라우저 기본 음성 없음
