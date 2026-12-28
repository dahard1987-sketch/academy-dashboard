# features/todo

학생의 할 일 한 줄로: 단어 세트(`features/vocab`), 문법 과제(`features/learning`), 선생님이 확인하는 숙제(`features/homework`).

- `useTodo(student)`: open(급한 순), done, paper. 순서는 기한, 하던 것, 짧은 것. 홈과 완료 화면이 같은 순서를 쓴다
- 단어는 단계(`stepsOf`)가 다 끝나면 완료. 외운 수와는 다르다. 앞으로 2주 것만(없으면 가장 가까운 하나)
- `NextUp({ student, current })`: 끝낸 화면에서 다음 활동과 홈
- 색은 급함: 오늘 빨강, 내일 주황, 2에서 3일 노랑
